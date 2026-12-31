/* A self-contained tempo estimator. Only samples and rate enter the worker. */
export function estimate(samples,rate,notify=()=>{},meterPass=true){
  const {min,max,abs,round,sqrt,cos,sin,log2,PI}=Math;
  const LO=30,HI=400,N=512,hop=max(1,round(rate/200)),fps=rate/hop;
  const frames=1+Math.floor((samples.length-N)/hop);
  const two=x=>round(x*100)/100;
  const clamp=(x,a,b)=>max(a,min(x,b));
  const tooWeak=()=>{throw Error('没有稳定的拍点。请换一段鼓点清楚的音频，或使用手动测试。')};
  if(samples.length<5*rate)throw Error('音频太短，请至少选择 5 秒，建议包含 15 秒以上的稳定节奏。');
  const tables=new Map();
  function fft(re,im,inverse=false){
    const len=re.length;
    let table=tables.get(len);
    if(!table){
      const real=new Float64Array(len/2),imag=new Float64Array(len/2),rev=new Uint32Array(len);
      for(let j=0;j<len/2;j++){
        const a=2*PI*j/len;real[j]=cos(a);imag[j]=sin(a);
      }
      for(let j=1;j<len;j++)rev[j]=(rev[j>>1]>>1)|((j&1)?len>>1:0);
      tables.set(len,table={real,imag,rev});
    }
    const {real,imag,rev}=table;
    for(let i=1;i<len;i++){
      const j=rev[i];
      if(j<=i)continue;
      let tmp=re[i];re[i]=re[j];re[j]=tmp;
      tmp=im[i];im[i]=im[j];im[j]=tmp;
    }
    for(let half=1;half<len;half*=2){
      const stride=len/(2*half);
      for(let pos=0;pos<len;pos+=2*half){
        for(let i=pos,k=0;i<pos+half;i++,k+=stride){
          const j=i+half,wr=real[k],wi=inverse?imag[k]:-imag[k];
          const a=re[j]*wr-im[j]*wi,b=re[j]*wi+im[j]*wr;
          re[j]=re[i]-a;im[j]=im[i]-b;re[i]+=a;im[i]+=b;
        }
      }
    }
  }
  // Hann STFT, positive log spectral flux in bass, mid and treble bands.
  const hann=Float32Array.from({length:N},(_,i)=>.5-.5*cos(2*PI*i/(N-1)));
  const re=new Float64Array(N),im=new Float64Array(N);
  const bands=Array.from({length:4},()=>new Float32Array(frames));
  const low=round(190*N/rate),mid=round(1700*N/rate),last=min(N/2,round(5900*N/rate));
  const ring=[new Float32Array(last),new Float32Array(last)];
  let peak=0;
  for(let i=0;i<samples.length;i++)peak=max(peak,abs(samples[i]));
  if(peak<1e-6)tooWeak();
  // Reject a flat test tone before spectral leakage masquerades as a pulse.
  let rsum=0,r2=0,blocks=0;
  const chunk=round(rate*.06);
  for(let i=0;i+chunk<samples.length;i+=chunk){
    let energy=0;
    for(let j=i;j<i+chunk;j++)energy+=samples[j]*samples[j];
    const v=sqrt(energy);rsum+=v;r2+=energy;blocks++;
  }
  if(r2*blocks<rsum*rsum*1.0003)tooWeak();
  const gain=7/peak;
  const rmsTrace=meterPass?new Float32Array(frames):null;
  let previous=0;
  for(let i=0;i<frames;i++){
    const start=i*hop;
    // A linear attack channel preserves accents flattened by spectral compression.
    let rms=0;
    for(let k=0;k<2*hop;k++){const v=samples[start+N/2-hop+k];rms+=v*v;}
    rms=sqrt(rms/(2*hop))*gain;
    if(meterPass)rmsTrace[i]=rms;
    bands[3][i]=i?max(0,rms-previous):0;previous=rms;
    for(let j=0;j<N;j++)re[j]=samples[start+j]*hann[j];
    im.fill(0);fft(re,im);
    const prev=ring[i&1];
    let bass=0,body=0,air=0;
    for(let k=1;k<last;k++){
      const v=Math.log1p(gain*sqrt(re[k]*re[k]+im[k]*im[k]));
      const up=max(0,v-prev[k]);prev[k]=v;
      if(k<low)bass+=up;else if(k<mid)body+=up;else air+=up;
    }
    if(i>1){bands[0][i]=bass;bands[1][i]=body;bands[2][i]=air;}
    if(!(i%2048))notify(round(8+58*i/frames));
  }
  // Local compression keeps a quiet intro and a loud drop comparable.
  function means(x,r){
    const sums=new Float64Array(x.length+1),avg=new Float32Array(x.length);
    for(let i=0;i<x.length;i++)sums[i+1]=sums[i]+x[i];
    for(let i=0;i<x.length;i++){
      const left=max(0,i-r),right=min(x.length,i+r+1);
      avg[i]=(sums[right]-sums[left])/(right-left);
    }
    return avg;
  }
  const raw=meterPass?{attack:bands[3].slice(),level:rmsTrace}:null;
  let energy=0;
  for(const band of bands){
    const avg=means(band,round(fps)),floor=band.reduce((a,b)=>a+b,0)/frames*.16+1e-5;
    for(let i=0;i<frames;i++)band[i]=min(band===bands[3]?42:4,band[i]/(avg[i]+floor));
    const base=means(band,round(fps*.095));
    for(let i=0;i<frames;i++){
      const z=band[i]-base[i];band[i]=z;energy+=z*z;
    }
  }
  if(energy/frames<.001)tooWeak();
  // Zero padding makes the correlation linear, not circular. Each band votes
  // separately so interleaved kick and hi-hat patterns need not agree in phase.
  function correlate(from,to){
    const length=to-from;
    let size=1;
    while(size<2*length)size*=2;
    const r=new Float64Array(size),q=new Float64Array(size),power=new Float64Array(size);
    for(let j=0;j<4;j++){
      r.fill(0);q.fill(0);
      r.set(bands[j].subarray(from,to));fft(r,q);
      let norm=0;
      for(let i=0;i<size;i++)norm+=r[i]*r[i]+q[i]*q[i];
      if(norm<size*length*.0001)continue;
      const weight=[.26,.24,.21,.29][j]/norm;
      for(let i=0;i<size;i++)power[i]+=weight*(r[i]*r[i]+q[i]*q[i]);
    }
    q.fill(0);fft(power,q,true);
    const corr=new Float32Array(Math.floor(length*.65)+2);
    for(let i=0;i<corr.length;i++)corr[i]=power[i]*length/(length-i);
    return corr;
  }
  // Cubic interpolation makes the search independent of integral frame lags.
  function read(a,k){
    const i=Math.floor(k),f=k-i;
    if(i<1||i+2>=a.length)return 0;
    const x=a[i-1],y=a[i],z=a[i+1],w=a[i+2];
    return y+.5*f*(z-x+f*(2*x-5*y+4*z-w+f*(3*(y-z)+w-x)));
  }
  function score(a,L,depth){
    let fit=0,den=0;
    for(let n=1;n<=depth&&n*L<a.length-2;n++){
      const w=1/sqrt(n);
      fit+=w*read(a,n*L);den+=w;
    }
    if(den<1.6)return -1;
    const bpm=60*fps/L;
    // Mild preference only at extreme speeds. Do not assume 4/4.
    const edge=bpm>250?Math.pow(250/bpm,.27):bpm<55?Math.pow(bpm/55,.28):1;
    const first=read(a,L),raw=fit/den*.72+.28*first;
    let sub=0;
    for(let div=2;div<=13&&L/div>=fps*.045;div++)sub=max(sub,read(a,L/div));
    // Suppress submultiples only when the faster pulse is comparably strong.
    return edge*(raw-.32*sub*clamp((sub/max(.001,first)-.72)/.28,0,1));
  }
  function search(ac,depth){
    const shortest=60*fps/HI,longest=min(60*fps/LO,(ac.length-3)/2);
    const options=[];
    let before=-2,prior=-2;
    for(let i=shortest;i<=longest+.5;i+=.25){
      const v=i>longest?-2:score(ac,i,depth);
      if(prior>=before&&prior>v&&prior>.016)options.push({lag:i-.25,score:prior});
      before=prior;prior=v;
    }
    options.sort((a,b)=>b.score-a.score);
    const best=options.slice(0,12);
    for(const o of best){
      const initial=o.lag;
      for(let n=-12;n<=12;n++){
        const trial=clamp(initial+n*.02,shortest,longest);
        const v=score(ac,trial,depth);
        if(v>o.score){o.score=v;o.lag=trial;}
      }
    }
    return best.sort((a,b)=>b.score-a.score);
  }
  // Fit a single period through multiple correlation peaks, progressively
  // including more distant beats. Reject sidelobes and inconsistent matches.
  function refine(ac,lag){
    const start=lag;
    for(const limit of [12,32,80,192,512,1024]){
      // Distant lags on a long song can compare different arrangements.
      // Keep at least two thirds overlap, without starving short excerpts.
      const support=max(12*fps,frames/3);
      const nmax=min(limit,Math.floor(min(ac.length-8,support)/lag));
      let num=0,den=0;
      for(let n=1;n<=nmax;n++){
        const k=n*lag,mid=round(k),radius=min(5,round(.1*lag));
        let p=mid;
        for(let i=mid-radius;i<=mid+radius;i++)if(ac[i]>ac[p])p=i;
        if(abs(p-mid)===radius||ac[p]<.022)continue;
        const curve=2*ac[p]-ac[p-1]-ac[p+1];
        if(curve<1e-6)continue;
        const point=p+clamp(.5*(ac[p+1]-ac[p-1])/curve,-.5,.5);
        const error=point-k;
        const w=ac[p]*ac[p]/(1+error*error*.5);
        num+=n*error*w;den+=n*n*w;
      }
      if(den>0)lag=clamp(lag+num/den,start*.985,start*1.015);
      if(nmax<limit)break;
    }
    return clamp(60*fps/lag,LO,HI);
  }
  // On very steady material a nearly integral FFT-frame period can hide a tiny
  // drift. Fit one high-resolution attack per cycle to the original sample clock.
  // Leave the spectral fit alone when a consistent phase cannot be established.
  function lockAttacks(bpm){
    const cycle=rate*60/bpm,block=max(1,round(rate/1000));
    const data=new Float32Array(Math.floor(samples.length/block));
    const peaks=[];
    let largest=0,avg=0,cx=0,cy=0;
    for(let i=0;i<data.length;i++){
      let total=0;
      for(let j=i*block,end=j+block;j<end;j++)total+=samples[j]*samples[j];
      data[i]=sqrt(total/block);
    }
    for(let i=data.length-1;i>=3;i--){
      const v=data[i]=max(0,data[i]-data[i-3]);largest=max(largest,v);avg+=v;
    }
    const threshold=max(.05*largest,3*avg/data.length);
    let at=-100;
    for(let i=4;i<data.length-1;i++){
      if(data[i]<threshold||data[i]<data[i-1]||data[i]<=data[i+1])continue;
      if(i-at<24){
        if(data[at]>=data[i])continue;
        peaks.pop();
      }
      at=i;peaks.push(i);
    }
    if(peaks.length<8)return bpm;
    for(const i of peaks){
      const a=2*PI*i*block/cycle,w=data[i]*data[i];
      cx+=w*cos(a);cy+=w*sin(a);
    }
    const phase=Math.atan2(cy,cx)/(2*PI);
    let count=0,x=0,y=0,xx=0,xy=0,yy=0;
    for(const i of peaks){
      const frac=.5*(data[i+1]-data[i-1])/(2*data[i]-data[i-1]-data[i+1]);
      const u=(i+frac)*block/cycle-phase,n=round(u),e=u-n;
      if(abs(e)>.047)continue;
      count++;x+=n;y+=e;xx+=n*n;xy+=n*e;yy+=e*e;
    }
    if(count<max(8,.48*samples.length/cycle))return bpm;
    const den=count*xx-x*x;
    if(den<=0)return bpm;
    const drift=(count*xy-x*y)/den;
    const jitter=sqrt(max(0,(yy-y*y/count-drift*(xy-x*y/count))/count))*cycle/rate;
    if(jitter>.0016||abs(drift)>.0015)return bpm;
    return clamp(bpm/(1+drift),LO,HI);
  }
  const ac=correlate(0,frames);
  notify(70);
  const list=search(ac,18);
  if(!list.length||list[0].score<.035)tooWeak();
  const leader=refine(ac,list[0].lag);
  const win=min(frames,round(fps*16));
  const count=1+Math.ceil((frames-win)/(win*.5)),parts=[];
  for(let j=0;j<count;j++){
    const i=round((frames-win)*j/max(1,count-1));
    const local=count===1?ac:correlate(i,i+win);
    const peaks=search(local,9);
    if(peaks.length&&peaks[0].score>=.067){
      const {lag,score:power}=peaks[0];
      const localBpm=refine(local,lag), globalFit=score(local,60*fps/leader,9);
      const ratio=leader/localBpm;
      const isCycle=[1,2].some(d=>{const n=round(ratio*d);
        return n>=2&&n<=12&&abs(ratio*d/n-1)<.005;});
      // A repeated multi-beat phrase can dominate a short window. Count it as
      // corroboration only when the underlying pulse is present in that window.
      const weakPhrase=isCycle&&ratio>=2.4&&power<.22;
      const linked=globalFit>(weakPhrase ? .013:.027)&&globalFit>power*(weakPhrase ? .12 : isCycle ? .23 : .74);
      parts.push({id:j,time:(i+.5*win)/fps,bpm:linked?leader:localBpm,power});
    }
    if(!(j%3))notify(round(72+(meterPass?13:26)*(j+1)/count));
  }
  const same=(a,b)=>abs(log2(a/b))<.021;
  for(const item of list){
    item.bpm=refine(ac,item.lag);
    item.support=parts.filter(p=>same(p.bpm,item.bpm)).reduce((acc,p)=>acc+min(.42,p.power),0)/count;
    item.rank=item.score+.23*item.support;
  }
  list.sort((a,b)=>b.rank-a.rank);
  const best=list[0],B=lockAttacks(best.bpm);
  const valid=parts.filter(p=>same(p.bpm,B));
  if(best.score<.074&&(!valid.length||valid.length<count*.24))tooWeak();
  const confidence=clamp(best.score*1.35+.46*valid.length/count,.04,.99);
  // Expose sustained tempo changes, not isolated windows of syncopation.
  const runs=[];
  for(const p of parts){
    const last=runs[runs.length-1];
    if(last&&p.id-last.id<=2&&same(p.bpm,last.bpm)){
      last.bpm=(last.bpm*last.size+p.bpm)/(last.size+1);
      last.id=p.id;last.size++;last.to=p.time;
    }else runs.push({from:p.time,to:p.time,bpm:p.bpm,size:1,id:p.id});
  }
  const regions=runs.filter(r=>r.size>=2);
  const changed=regions.some(r=>!same(r.bpm,B)&&![.5,2,1/3,3].some(x=>same(r.bpm,B*x)));
  const candidates=[two(B)];
  function add(b){
    if(b>=LO&&b<=HI&&!candidates.some(v=>same(v,b)))candidates.push(two(b));
  }
  for(const r of regions.slice(0,6))add(r.bpm);
  add(B/2);add(B*2);
  for(const o of list.slice(1,6)){
    if(candidates.length>=5||o.rank<best.rank*.69)break;
    if(o.support>.04&&o.bpm>B*.36)add(o.bpm);
  }
  // Meter estimation is deliberately independent of the selected display tempo.
  // count/timeBase is the share of the entire decoded track, including quiet parts.
  function meterShare(count,timeBase){
    const unusual=count*10>timeBase;
    const percent=100*count/timeBase;
    let label=percent.toFixed(2);
    if(unusual&&label==="10.00")label=">10.00";
    return {unusual,ratio:count/timeBase,label:label+"%"};
  }

  function regularMeter(beats){
    return beats===2||beats===4||beats===8;
  }

  // A sparse pulse train may have identical timing and spectrum on every beat.
  // Use successive accented attacks for its boundaries, including partial last bars.
  function accentRuns(total,step) {
    const n=round(total);
    if(n<10)return null;
    const x=raw.attack,level=raw.level;
    let vx=0,vy=0,energy=0;
    for(let i=0;i<frames;i++){
      const a=i*2*PI/step,p=x[i]*x[i];
      energy+=p;vx+=p*cos(a);vy+=p*sin(a);
    }
    if(energy<1e-7||Math.hypot(vx,vy)<.80*energy)return null;
    let phase=Math.atan2(vy,vx)*step/(2*PI);
    if(phase<-.12*step)phase+=step;
    const amps=[];
    for(let i=0;i<n;i++){
      const at=phase+i*step;
      let v=0;
      for(let j=max(0,round(at-step*.15));j<min(frames,at+.28*step);j++)v=max(v,level[j]);
      amps.push(v);
    }
    const sorted=amps.slice().sort((a,b)=>a-b);
    // Find a separate, stable loud group even when the backbeat is a
    // third, intermediate intensity. Require at least three examples.
    let cut=0,gap=0;
    for(let i=Math.floor(.46*n);i<=n-3;i++){
      const diff=sorted[i]-sorted[i-1];
      if(diff>gap){cut=i;gap=diff}
    }
    if(!cut||gap<sorted[cut]*.105)return null;
    const high=sorted[Math.floor((cut+n)*.5)];
    if(high<1e-4||high-sorted[cut]>.55*gap)return null;
    const accents=[];
    for(let i=0;i<n;i++)if(amps[i]>=sorted[cut])accents.push(i);
    const spans=accents.slice(1).map((b,i)=>b-accents[i]);
    // At double tempo the high and low subdivisions can be very distinct.
    // Normalize those pulses before testing for a 2, 4 or 8 beat grouping.
    const parity=[0,0];
    for(let i=0;i<n;i++)parity[i%2]+=amps[i];
    const split=min(...parity)<.57*max(...parity)&&spans.every(k=>k%2===0);
    const regular=k=>regularMeter(k)||(split&&regularMeter(k/2));
    let hits=0,explained=0,prev=0;
    for(let i=0;i<spans.length;i++){
      const k=spans[i];
      if(k<2||k>32||k!==spans[i+1]&&k!==spans[i-1])continue;
      explained+=k;
      if(!regular(k))hits+=k;
      prev=k;
    }
    const tail=n-accents[accents.length-1];
    if(explained<.75*(n-tail)||!prev)return null;
    if(tail<=prev&&prev===spans[spans.length-1]&&!regular(prev))hits+=tail;
    return meterShare(hits,n);
  }

  // Sum each delayed product once over all frames, then query the overlapping
  // contexts by subtraction. Only six samples per predicted lag are needed
  // for cubic interpolation and the +/-0.7 frame timing tolerance.
  function beatCurves(N,step){
    const radius=clamp(round(fps*7/step),17,36);
    const length=min(frames,round(2*radius*step));
    const limit=min(40,Math.floor(length/step*.53));
    const windows=Array.from({length:N},(_,i)=>({
      from:clamp(round((i+.5)*frames/N-length*.5),0,frames-length),
      peak:new Float64Array(limit+1), weight:new Float64Array(4)
    }));
    const prefix=new Float64Array(frames+1);
    for(let b=0;b<4;b++){
      const x=bands[b];
      for(let j=0;j<frames;j++)prefix[j+1]=prefix[j]+x[j]*x[j];
      for(const win of windows){
        const power=prefix[win.from+length]-prefix[win.from];
        if(power>length*.0001)win.weight[b]=[.26,.24,.21,.29][b]/power;
      }
    }
    const lags=new Float64Array(6*N);
    for(let k=1;k<=limit;k++){
      const base=Math.floor(step*k)-2;
      lags.fill(0);
      for(let j=0;j<6;j++){
        const d=base+j, scale=length/(length-d);
        for(let b=0;b<4;b++){
          const x=bands[b];
          for(let t=0;t<frames-d;t++)prefix[t+1]=prefix[t]+x[t]*x[t+d];
          for(let i=0;i<N;i++){
            const win=windows[i],lo=win.from;
            lags[i*6+j]+=(prefix[lo+length-d]-prefix[lo])*scale*win.weight[b];
          }
        }
      }
      for(let i=0;i<N;i++){
        const p=step*k-base+i*6;
        windows[i].peak[k]=max(read(lags,p-.7),read(lags,p),read(lags,p+.7));
      }
      if(!(k%3))notify(86+Math.floor(k/limit*13));
    }
    return {windows,length,limit};
  }

  function metering(bpm) {
    const duration=samples.length/rate, step=fps*60/bpm;
    const total=duration*fps/step;
    if(total<9)return null;
    // If the tempo tracker has selected the whole bar in a slow passage,
    // look for strong pulses on both intervening thirds.
    const thirds=min(read(ac,step/3),read(ac,2*step/3));
    const subdivision=bpm<75&&thirds>.38&&thirds>max(read(ac,step/2),read(ac,step/4))+.09
      && thirds>.58*read(ac,step) ? 3 : 1;
    const pulses=accentRuns(total*subdivision,step/subdivision);
    if(pulses)return pulses;
    // Evaluate overlapping context around disjoint, equally long slices.
    const N=max(1,round(duration/.7)), votes=[];
    const {windows,length:size,limit}=beatCurves(N,step/subdivision);
    if(limit<7)return null;
    function vote(peak) {
      const scores=[];
      for(let k=2;k<=min(16,Math.floor((limit-1)/2));k++){
        let s=0,w=0;
        for(let l=k;l<limit && l<=k*6;l+=k){
          const strength=peak[l]-.5*(peak[l-1]+peak[l+1]);
          const weight=(1-l*step/subdivision/size)/sqrt(l/k);
          s+=strength*weight; w+=weight;
        }
        let base=s/w;
        const hits=Math.floor((limit-1)/k);
        scores.push({k,s:base*(1-.016*(k-2))-.012*Math.max(0,4-hits)});
      }
      scores.sort((a,b)=>b.s-a.s);
      const std=scores.find(({k})=>regularMeter(k));
      // A 16-pulse phrase with a clear 2/4/8 subdivision supports the
      // underlying regular meter rather than a new bar signature.
      const odd=scores.find(({k})=>!regularMeter(k)&&(k!==16||std.s<.012));
      return [odd.s,std.s];
    }
    for(const win of windows)votes.push(vote(win.peak));
    // Require a coherent run of evidence. A single fill should not change meter.
    let hits=0;
    for(let i=0;i<N;){
      const start=i;
      let confidence=0,peak=0;
      while(i<N){
        const [s,t]=votes[i];
        if(s<.008||s<t*1.04)break;
        const strength=min(s,s-t);
        confidence+=strength;peak=max(peak,strength);
        i++;
      }
      const span=i-start;
      if(span>=min(N,5)&&confidence/span>.009&&peak>.018){
        hits+=span;
      }
      i++;
    }
    return meterShare(hits,N);
  }
  const meter=meterPass?metering(B):null;

  notify(100);
  return {meter,bpm:two(B),confidence,candidates,changed,windows:count,supported:valid.length,
    regions:regions.slice(0,10).map(p=>({time:round(p.from),bpm:two(p.bpm)}))};
}

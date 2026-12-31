import {estimate} from './rhythm.js';

export const caution='BPM过高，强行练习可能导致身体损伤，建议等效变换BPM或切换曲目';
export const boundTempo=x=>Number.isFinite(+x)?Math.min(400,Math.max(30,Math.round(Number(x)*1000)/1000)):120;

export function speedNote(bpm) {
  if (bpm < 90) return '速度较慢，适合拆解动作'
  if (bpm < 130) return '速度适中，适合跟拍练习'
  if (bpm < 170) return '速度较快，注意动作衔接'
  return '速度很快，注意保护手腕'
}

export function makeEditor(tempo,ref,watch){
  const draft=ref(String(tempo.value)),active=ref(false),warning=ref('');
  watch(tempo,v=>{
    const fixed=boundTempo(v);
    if(fixed!==v)tempo.value=fixed;
    if(!active.value)draft.value=String(fixed);
  });
  const put=x=>{tempo.value=boundTempo(x);draft.value=String(tempo.value);warning.value='';};
  function add(step){
    put((Math.round(tempo.value*1000)+Math.round(step*1000))/1000);
  }
  function focus(ev){
    active.value=true;warning.value='';
    const el=ev.target;
    requestAnimationFrame(()=>{if(document.activeElement===el)el.select();});
  }
  function input(ev){
    if(ev.isComposing)return;
    const el=ev.target;
    let str=el.value.normalize('NFKC').trim().replace(/[,。٫]/g,'.');
    if(!/^\d{0,3}(?:\.\d*)?$/.test(str)){
      el.value=draft.value;
      warning.value='请输入 30 到 400 之间的数字';return;
    }
    const parts=str.split('.');
    const trim=parts[1]?.length>3;
    if(trim)str=parts[0]+'.'+parts[1].slice(0,3);
    if(el.value!==str)el.value=str;
    draft.value=str;
    warning.value=trim?'只保留小数点后 3 位':Number(str)>400?'最高为 400 BPM':'';
  }
  function finish(ev){
    const value=Number(draft.value);
    active.value=false;
    if(value>=30&&value<=400)put(value);
    else{
      draft.value=String(tempo.value);
      warning.value='可用范围为 30–400 BPM，已保留原值';
    }
    ev.target.value=draft.value;
  }
  function key(ev){
    if(ev.isComposing)return;
    if(ev.key==='Enter'||ev.key==='Escape'){
      ev.preventDefault();
      if(ev.key==='Escape')draft.value=String(tempo.value);
      ev.target.blur();
    }else if(ev.key==='ArrowUp'||ev.key==='ArrowDown'){
      ev.preventDefault();
      const value=Number(draft.value);
      if(value>=30&&value<=400)put(value);
      add(ev.key==='ArrowUp' ? .001 : -.001);
    }
  }
  function slide(ev){
    const part=Math.round(tempo.value*1000)%1000;
    put(Math.round(Number(ev.target.value))+part/1000);
  }
  return {draft,active,warning,focus,input,finish,key,slide,add};
}

// Separate analysis from the real-time music & metronome audio context.
export async function scanFile(file,{onStatus,onProgress}={}){
  onStatus?.('decoding');
  const bytes=await file.arrayBuffer();
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const Real=window.AudioContext||window.webkitAudioContext;
  let ctx,decoded;
  try{
    if(Offline)try{ctx=new Offline(2,1,12000);}catch(_){}
    if(!ctx)ctx=new Real();
    decoded=await ctx.decodeAudioData(bytes);
  }catch(_){throw Error('无法解码这个文件，请尝试 MP3、WAV 或 M4A。');}
  finally{if(ctx?.close)ctx.close().catch(()=>{});}
  onStatus?.('analyzing');
  return scanBuffer(decoded,onProgress,false,true);
}
export async function scanBuffer(buffer,notify=()=>{},local=false,meterPass=false){
  if(buffer.sampleRate!==12000){
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    // Use one timebase for player imports and standalone file analysis.
    if(Offline)try{
      const ctx=new Offline(Math.min(2,buffer.numberOfChannels),Math.ceil(buffer.duration*12000),12000);
      const src=ctx.createBufferSource();
      src.buffer=buffer;src.connect(ctx.destination);src.start();
      buffer=await ctx.startRendering();
    }catch(_){/* Low-memory devices can still decimate the playback buffer. */}
  }
  if(buffer.duration<5)throw Error('音频太短，请至少选择 5 秒，建议包含 15 秒以上的稳定节奏。');
  const left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
  const stride=Math.max(1,Math.round(buffer.sampleRate/12000)),rate=buffer.sampleRate/stride;
  const pcm=new Float32Array(Math.floor(buffer.length/stride));
  // Summing opposite-polarity stereo can erase the beat. Check each block.
  for(let offset=0;offset<pcm.length;offset+=65536){
    const end=Math.min(pcm.length,offset+65536);
    let cross=0,ll=0,rr=0;
    if(right)for(let i=offset*stride;i<end*stride;i+=17){
      const x=left[i],y=right[i];ll+=x*x;rr+=y*y;cross+=x*y;
    }
    const mix=right&&cross>-.7*Math.sqrt(ll*rr);
    const mono=ll>=rr?left:right;
    for(let i=offset;i<end;i++){
      let sum=0;
      for(let j=i*stride,k=0;k<stride;k++,j++)sum+=mix ? .5*(left[j]+right[j]):mono[j];
      pcm[i]=sum/stride;
    }
    if(offset%524288===0){
      notify(Math.floor(end/pcm.length*7));
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  if(local)return estimate(pcm,rate,notify,meterPass);
  // Transfer ownership only for our copy. The player retains its AudioBuffer.
  const workerSource='const run='+estimate.toString()+';onmessage=({data})=>{try{const result=run(data.pcm,data.rate,progress=>postMessage({progress}),data.meterPass);postMessage({result})}catch(e){postMessage({error:e.message})}}';
  let url,worker;
  try{
    url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
    worker=new Worker(url);
    const out=await new Promise((resolve,reject)=>{
      worker.onerror=e=>{e.preventDefault();reject(Error('worker unavailable'));};
      worker.onmessage=({data})=>{
        if(data.progress!=null)notify(data.progress);else resolve(data);
      };
      worker.postMessage({pcm,rate,meterPass},[pcm.buffer]);
    });
    if(out.error)throw Error(out.error);
    return out.result;
  }catch(err){
    if(!pcm.byteLength) {
      if(err.message!=='worker unavailable')throw err;
      return scanBuffer(buffer,notify,true,meterPass);
    }
    return estimate(pcm,rate,notify,meterPass);
  }finally{if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);}
}
function median(data){
  const a=data.slice().sort((x,y)=>x-y),mid=a.length>>1;
  return a.length%2?a[mid]:(a[mid-1]+a[mid])/2;
}
// Tap timing uses event timestamps. Fit the full series instead of averaging BPMs.
export function makeTap(ref,computed){
  const bpm=ref(null),tapCount=ref(0),intervals=ref([]),steadiness=ref(null);
  let times=[];
  function reset(){times=[];tapCount.value=0;bpm.value=null;intervals.value=[];steadiness.value=null;}
  function tap(stamp){
    const t=Number.isFinite(stamp)?stamp:performance.now();
    const last=times[times.length-1];
    if(last!=null&&(t-last>2500||t<last))reset();
    if(times.length&&t-last<140)return false;
    times.push(t);tapCount.value++;
    if(times.length>25)times.shift();
    if(times.length<2)return true;
    const raw=times.slice(1).map((v,i)=>v-times[i]);
    let center=median(raw);
    // A real tempo change should not require clearing 24 old intervals.
    if(raw.length>=7){
      const recent=raw.slice(-4),speed=median(recent);
      if(Math.abs(speed/center-1)>.14&&recent.every(d=>Math.abs(d/speed-1)<.09)){
        times=times.slice(-5);raw.splice(0,raw.length-4);center=speed;
      }
    }
    let beats=[0],ts=[times[0]],steps=[];
    for(let i=1;i<times.length;i++){
      const dt=times[i]-ts[ts.length-1],ratio=dt/center;
      if(ratio<.6)continue;
      const n=ratio>1.55&&Math.abs(ratio-Math.round(ratio))<.28?Math.round(ratio):1;
      beats.push(beats[beats.length-1]+n);ts.push(times[i]);steps.push(dt/n);
    }
    intervals.value=steps;
    if(steps.length<2){bpm.value=null;steadiness.value=null;return true;}
    const slopes=[];
    for(let j=1;j<ts.length;j++)for(let i=0;i<j;i++)
      slopes.push((ts[j]-ts[i])/(beats[j]-beats[i]));
    let slope=median(slopes);
    const origin=median(ts.map((v,i)=>v-slope*beats[i]));
    const err=ts.map((v,i)=>Math.abs(v-origin-beats[i]*slope));
    const limit=Math.max(5,median(err)*3.5);
    let n=0,x=0,y=0,xx=0,xy=0;
    for(let i=0;i<ts.length;i++){
      const w=1/(1+(err[i]/limit)**2),v=beats[i];
      n+=w;x+=w*v;y+=w*ts[i];xx+=w*v*v;xy+=w*v*ts[i];
    }
    if(n*xx-x*x>0)slope=(n*xy-x*y)/(n*xx-x*x);
    const guess=60000/slope;
    bpm.value=guess>=29.995&&guess<=400.005?Math.round(guess*100)/100:null;
    const cv=Math.sqrt(steps.reduce((s,d)=>s+(d/slope-1)**2,0)/steps.length);
    steadiness.value=steps.length<3?null:cv<.03?{label:'节奏很稳',cls:'good',cv}:
      cv<.08?{label:'还算稳',cls:'mid',cv}:{label:'节拍有波动',cls:'low',cv};
    return true;
  }
  return {bpm,tapCount,intervals,tap,reset,steadiness,canUse:computed(()=>bpm.value!=null)};
}

// Called once on successful automatic file analysis. The inline result
// remains available after the dialog is dismissed or the tempo is changed.
export const meterWarning='非常规拍型，编排难度较高，请谨慎选择';
export function showMeter(meter,input){
  if(!meter?.unusual||!input?.isConnected||!input.getClientRects().length||
     input.closest('[inert],[hidden]')||document.getElementById('wb-meter-popup'))return;
  const panel=document.createElement('dialog');
  panel.id='wb-meter-popup';
  panel.innerHTML=`<section>
    <div id="wb-meter-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L1.5 21h21zM12 9v5m0 2v2"/></svg>拍型提示</div>
    <div class="wb-meter-measure"><span>非常规拍型占比</span><strong></strong></div>
    <div class="wb-meter-scale" aria-hidden="true"><i></i></div>
    <p id="wb-meter-desc"></p>
    <button type="button" autofocus>知道了</button>
  </section>`;
  panel.querySelector('strong').textContent=meter.label;
  panel.querySelector('i').style.width=(meter.ratio*100)+'%';
  panel.querySelector('p').textContent=meterWarning;
  panel.querySelector('.wb-meter-measure').id='wb-meter-share';
  panel.setAttribute('aria-labelledby','wb-meter-title wb-meter-share');
  panel.setAttribute('aria-describedby','wb-meter-desc');
  document.body.appendChild(panel);
  const close=()=>panel.close();
  panel.querySelector('button').addEventListener('click',close);
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  try{panel.showModal()}catch{
    panel.remove();
    window.alert('非常规拍型占比约 '+meter.label+'\n'+meterWarning);
  }
}

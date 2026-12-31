/* Original one-shot, mono 24 kHz signed 16-bit little-endian.
 * Trimmed at the strike. Rendered with attack partials and a short decay
 * once per accent, then shared by both metronome views. */
const wbDrum = (() => {
 const data = atob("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");
 const body = Float32Array.from({length:data.length/2},(_,i)=>
   ((data.charCodeAt(2*i) | (data.charCodeAt(2*i+1)<<8))<<16>>16)/32768);
 // head speed, tail, peak, beater tone and strength
 const voices={
   beat:      [1,    .139, .80,  820, .13],
   barStart:  [1.035,.138, .885,1250, .405],
   groupStart:[.98,  .144, .94, 1710, .58],
   countIn:   [1.29, .094, .70,  640, .48]
 };
 let level=90;
 const buses=new WeakMap();
 let current;
 function render(ctx,type){
   const [speed,duration,peak,hz,knock]=voices[type]||voices.beat;
   const sr=ctx.sampleRate;
   const buffer=ctx.createBuffer(1,Math.floor(sr*duration),sr);
   const out=buffer.getChannelData(0);
   let dc=0,max=0;
   for(let j=0;j<out.length;j++){
     const t=j/sr,k=t*24000*speed,i=Math.floor(k);
     const x=(body[i]||0)*(1-(k-i))+(body[i+1]||0)*(k-i);
     // A short pitch drop defines the attack on a phone speaker.
     const impact=.28*Math.sin(2*Math.PI*(235*t+1.25*(1-Math.exp(-t/.0017))))*Math.exp(-t/.012);
     const tap=knock*(Math.sin(2*Math.PI*hz*t)+.43*Math.sin(2*Math.PI*hz*1.94*t))*Math.exp(-t/(type==="beat"?.009:.019));
     // Asymmetric saturation puts the second and third partials above
     // the fundamental. Discard its DC component before the output fade.
     const driven=Math.tanh(1.82*x+.43*x*x);
     dc+=(driven-dc)*(1-Math.exp(-2*Math.PI*23/sr));
     const env=Math.min(1,t/.00032)*Math.sin(Math.PI/2*Math.min(1,(out.length-1-j)/(sr*.032)))**2;
     out[j]=Math.tanh((driven-dc)*1.10+impact+tap)*env;
     max=Math.max(max,Math.abs(out[j]));
   }
   for(let j=0;j<out.length;j++)out[j]*=peak/Math.max(max,.001);
   return buffer
 }
 function bus(ctx){
   let b=buses.get(ctx);
   if(!b){
     const mix=ctx.createGain();
     mix.gain.value=(level/100)**1.4;
     mix.connect(ctx.destination);
     b={mix,buffers:new Map()};buses.set(ctx,b);
   }
   current=b;return b
 }
 function set(value){
   if(!Number.isFinite(+value))return;
   level=Math.max(0,Math.min(100,Math.round(+value)));
   if(current){
     const m=current.mix;
     m.gain.setTargetAtTime((level/100)**1.4,m.context.currentTime,.009)
   }
 }
 function hit(ctx,time,kind,live){
   const {mix,buffers}=bus(ctx);
   if(!buffers.has(kind))buffers.set(kind,render(ctx,kind));
   const src=ctx.createBufferSource(),gate=ctx.createGain();
   src.buffer=buffers.get(kind);
   src.connect(gate);gate.connect(mix);
   const entry={stop(){
     const now=ctx.currentTime;
     if(time>=now){src.stop(now);return}
     gate.gain.setValueAtTime(1,now);
     gate.gain.linearRampToValueAtTime(0,now+.004);
     src.stop(now+.005)
   }};
   src.onended=()=>{
      const i=live.indexOf(entry);
      if(i>=0)live.splice(i,1);
      src.disconnect();gate.disconnect();
   };
   src.start(time);live.push(entry)
 }
 return {hit,set,get volume(){return level}}
})();
export {wbDrum};

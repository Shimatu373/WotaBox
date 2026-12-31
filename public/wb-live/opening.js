/* WOTABOX | One startup per document. This script runs before the app mounts. */
(function(){
  'use strict';
  const host=document.getElementById('wb-opening');
  const app=document.getElementById('app'),root=document.documentElement;
  const WB=window.WotaOpening;
  const events=('pointerdown pointerup pointermove pointercancel click auxclick dblclick mousedown mouseup '+
    'contextmenu touchstart touchmove touchend touchcancel wheel keydown keyup keypress dragstart selectstart '+
    'gesturestart gesturechange gestureend').split(' ');
  let released=false,playing=false,scene=null,ac=null,frame=0,needResize=false;
  let wallStart=0,audioStart=0,lastTime=0,slow=0,prevFrame=0;
  let clockAudio=false,holdStart=null;
  const clips=[],nodes=[];
  function block(e) {
    if(e.cancelable)e.preventDefault();
    e.stopImmediatePropagation();
  }
  function resize(){needResize=true;}
  function hidden(){if(playing&&document.hidden)release();}
  function release() {
    if(released)return;
    released=true;
    clearTimeout(window.__wbSafeUnlock);
    cancelAnimationFrame(frame);
    for(const name of events)window.removeEventListener(name,block,true);
    window.removeEventListener('resize',resize);
    window.removeEventListener('pagehide',release);
    document.removeEventListener('visibilitychange',hidden);
    if(host)host.remove();
    if(app){app.removeAttribute('inert');app.removeAttribute('aria-hidden');}
    root.classList.remove('wb-opening','wb-loading');
    const css=document.getElementById('wb-opening-css');
    if(css)css.remove();
    delete window.__wbSafeUnlock;
    delete window.__wbOpeningRelease;
    delete window.WotaOpening;
    try{if(scene)scene.dispose();}catch(_){}
    for(const node of nodes){try{node.stop();node.disconnect();}catch(_){}}
    if(ac&&ac.state!=='closed')ac.close().catch(()=>{});
  }
  window.__wbOpeningRelease=release;
  if(!host||!app||!WB||!WB.makeScene){release();return;}
  const T=WB.timing;
  for(const name of events)window.addEventListener(name,block,{capture:true,passive:false});
  window.addEventListener('resize',resize);
  window.addEventListener('pagehide',release);
  document.addEventListener('visibilitychange',hidden);
  function phase(v){if(host.dataset.phase!==v)host.dataset.phase=v;}
  phase('loading');
  async function loadSound(){
    try{
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return;
      ac=new Context({latencyHint:'interactive'});
      const unlock=ac.resume().catch(()=>{});
      const parts=[['sweep',0],['clash',T.hit-19/60],['call',T.voice]];
      await Promise.all([unlock,...parts.map(async ([name,offset],i)=>{
        try{
          const r=await fetch('/wb-live/'+name+'.wav');
          if(!r.ok||released)return;
          const buf=await ac.decodeAudioData(await r.arrayBuffer());
          if(!released&&!playing)clips[i]={buf,offset};
        }catch(_){/* A missing stem must not suppress the other cues. */}
      })]);
    }catch(_){/* A silent device can still display the full opening. */}
  }
  function startSound(){
    wallStart=performance.now();
    if(!ac||ac.state!=='running'||!clips.length)return;
    // Schedule everything before frame one, independent of the drawing rate.
    audioStart=ac.currentTime+.035;
    wallStart+=35;
    for(const clip of clips){
      if(!clip)continue;
      try{
        const n=ac.createBufferSource();
        n.buffer=clip.buf;n.connect(ac.destination);
        n.start(audioStart+clip.offset);nodes.push(n);
      }catch(_){}
    }
    clockAudio=nodes.length>0;
  }
  function elapsed(){
    const wall=(performance.now()-wallStart)*.001;
    if(clockAudio){
      const sound=ac.currentTime-audioStart;
      if(ac.state==='running'&&Math.abs(sound-wall)<.095)return Math.max(0,lastTime,sound);
      // A stalled or interrupted audio clock must never freeze input.
      clockAudio=false;
    }
    return Math.max(lastTime,wall);
  }
  function tick(stamp){
    if(released)return;
    try{
      // Count the hold from the first rendered final pose, even after a slow frame
      // or a graphics driver reset. The voice and impact always keep their cues.
      let t;
      if(holdStart===null){
        t=lastTime=Math.min(T.hold,elapsed());
        if(t===T.hold)holdStart=performance.now();
      }else t=T.hold+(performance.now()-holdStart)*.001;
      if(t>=T.end){release();return;}
      if(needResize){needResize=false;scene.resize();}
      if(t<T.hold&&prevFrame){
        slow=stamp-prevFrame>30?slow+1:Math.max(0,slow-1);
        if(slow===3)scene.reduce();
      }
      prevFrame=stamp;
      phase(t<T.start?'black':t<T.stop?'flight':t<T.swing?'brake':
        t<T.hit?'swing':t<T.voice?'impact':t<T.hold?'title':t<T.fade?'hold':'fade');
      scene.draw(t);
      if(t>=T.hold&&root.classList.contains('wb-loading'))root.classList.remove('wb-loading');
      if(t>=T.fade){
        const u=(t-T.fade)/(T.end-T.fade);
        host.style.opacity=String(1-u*u*(3-2*u));
      }
      frame=requestAnimationFrame(tick);
    }catch(err){console.warn('WOTABOX opening',err);release();}
  }
  const nextPaint=()=>new Promise(resolve=>{frame=requestAnimationFrame(resolve);});
  async function boot(){
    const sound=loadSound();
    if(document.readyState==='loading')
      await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    if(released)return;
    scene=WB.makeScene(host);
    // Warm up the shaders and let the mounted home screen finish initial layout.
    await nextPaint();
    await Promise.race([sound,new Promise(resolve=>setTimeout(resolve,450))]);
    if(released)return;
    await nextPaint();
    if(released||document.hidden){release();return;}
    clearTimeout(window.__wbSafeUnlock);
    window.__wbSafeUnlock=setTimeout(release,Math.round(T.end*1000)+1350);
    playing=true;
    startSound();
    tick(performance.now());
  }
  boot().catch(err=>{console.warn('WOTABOX startup',err);release();});
})();

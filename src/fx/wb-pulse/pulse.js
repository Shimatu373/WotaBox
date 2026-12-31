/* WotaBox FX 7. A passive branch of the player's AudioBufferSourceNode.
   Only the existing dry connection to destination carries audible sound. */
const wbPulse = (() => {
  const box = document.getElementById('wb-pulse');
  const warm = box?.firstElementChild, cool = box?.lastElementChild;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let enabled = true
  function setEnabled(value) {
    enabled=value
    if (!enabled) idle()
    else if (live && !document.hidden) show()
  }
  function show() {
    if (!enabled) return
    box.classList.add('live');
    schedule();
  }
  const clamp = x => Math.max(0, Math.min(1, x));
  const approach = (a,b,dt,t) => b + (a-b)*Math.exp(-dt/t);
  let live = null, frame = 0, last = 0, amber = 0, blue = 0;
  let beforeA = -1, beforeB = -1;

  function band(hz,from,to,ref) {
    return {start:Math.max(1,Math.ceil(from/hz)), end:Math.ceil(to/hz),
            ref, peak:ref, avg:-64};
  }

  // A fast peak follower normalizes quiet tracks. A slower reference separates
  // a fresh attack from the sustained energy of a compressed mix.
  function energy(spectrum, b, dt) {
    let power = 0;
    for (let k=b.start; k<b.end; k++) power += 10**(spectrum[k]*0.1);
    const db = Math.max(-76,10*Math.log10(power+1e-11));
    b.peak = Math.max(b.ref, db, b.peak-3.6*dt);
    const body = clamp(1+(db-b.peak)/21);
    const attack = clamp((db-b.avg-.65)/5.8);
    b.avg = approach(b.avg,db,dt,db>b.avg ? .115 : .34);
    const gate = clamp((db+69)/26);
    return gate * body * (.48*body + .52*attack);
  }

  function paint() {
    const a = Math.round(amber*255), b = Math.round(blue*255);
    if (a===beforeA && b===beforeB) return;
    if (a!==beforeA) warm.style.opacity = (a/255).toFixed(3);
    if (b!==beforeB) cool.style.opacity = (b/255).toFixed(3);
    beforeA=a; beforeB=b;
  }
  function idle() {
    if (frame) cancelAnimationFrame(frame);
    frame=0; last=0; amber=blue=0;

    box?.classList.remove('live');

    if (warm && cool) paint();
  }
  function schedule() {
    if (enabled && !frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame=0;
    if (document.hidden) { idle(); return; }
    const calm=!!reduce?.matches;
    if (last && now-last < (calm ? 47 : 15)) { schedule(); return; }
    const dt=last ? Math.min(.09,(now-last)/1000) : .016;
    last=now;
    let a=0, b=0;
    if (live && live.node.context.state==='running') {
      try {
        const {node, bins, bass, mid, treble}=live;
        node.getFloatFrequencyData(bins);
        const lo=energy(bins,bass,dt), m=energy(bins,mid,dt), hi=energy(bins,treble,dt);
        a=clamp(lo*.95+m*.30+hi*.12);
        b=clamp(hi*.95+m*.40+lo*.13);
      } catch { detach(); }
    }
    const up=calm ? .24 : .025, down=calm ? .44 : (live ? .11 : .15);
    if (calm) { a*=.32; b*=.32; }
    amber=approach(amber,a,dt,a>amber ? up : down);
    blue=approach(blue,b,dt,b>blue ? up : down);
    if (!live && Math.max(amber,blue)<.005) { idle(); return; }
    paint();
    schedule();
  }
  function detach() {
    if (!live) return;
    const {source,node}=live;
    live=null;
    try { source.disconnect(node); } catch {}
  }
  function stop(source) {
    if (live?.source!==source) return;
    detach();
    if (document.hidden) idle(); else schedule();
  }
  function follow(source) {
    if (!warm || !cool) return;
    detach();
    try {
      const ctx=source.context;
      const node=ctx.createAnalyser();
      node.fftSize=ctx.sampleRate>66000 ? 4096 : (ctx.sampleRate<33000 ? 1024 : 2048);
      node.smoothingTimeConstant=.06;
      const hz=ctx.sampleRate/node.fftSize;
      const bins=new Float32Array(node.frequencyBinCount);
      const hi=Math.min(12000,ctx.sampleRate*.5);
      live={source,node,bins,bass:band(hz,35,210,-28),
            mid:band(hz,210,1750,-32),treble:band(hz,1750,hi,-38)};
      source.connect(node);
      source.addEventListener('ended',()=>stop(source),{once:true});
      if (!document.hidden) show();
    } catch { detach(); idle(); }
  }
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) idle();
    else if (live) show();
  });
  return {follow,stop,setEnabled};
})();
export {wbPulse};

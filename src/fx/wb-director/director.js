/* WotaBox FX 16 — stage, performer timeline, action and movement events */
const openDirector = (() => {
 const paths={
   back:'M14 5 7 12l7 7',add:'M12 4v16M4 12h16',minus:'M5 12h14',close:'M5 5l14 14M5 19 19 5',
   load:'M3 19v-8h6l2-3h10v11z M3 11V5h6l2 3M12 17v-6m-2.5 2.5L12 11l2.5 2.5',
   song:'M8 17V6l12-3v12M8 9l12-3M8 17a3.3 2.7 0 1 1-6.6 0 3.3 2.7 0 1 1 6.6 0M20 15a3.3 2.7 0 1 1-6.6 0 3.3 2.7 0 1 1 6.6 0',
   bars:'M3 9v6M7.5 5v14M12 2v20M16.5 7v10M21 10v4',
   undo:'M9 5 3 11l6 6M4 11h10q6 0 7 8',redo:'M15 5l6 6-6 6M20 11H10q-6 0-7 8',
   remove:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
   play:'M6 3.8 20 12 6 20.2Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
   home:'M5 5v14M19 5 9 12l10 7V5z',grab:'M4 15 12 8l8 7',
   fit:'M3 6v12M21 6v12M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3',
   arrow:'M3 12h17M13 5l7 7-7 7',person:'M4 21c0-5.3 3.3-8 8-8s8 2.7 8 8M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
   event:'M3 4h18v6H3zM3 15h7m-3 4h3m8-6v8m-4-4h8',
   down:'M6 9l6 6 6-6',
   walk:'M10 6q0-5-4-4Q1 3 3 11l1 2 5-1zM5 16h4v3H6zM14 10q0-5 4-4 5 1 3 9l-1 2-5-1zM19 20h-4v2h3z',
   action:'M13 2L4 14h7l-1 8 10-13h-8z',
   stage:'M3 4h18v12H3zM6 20h12M12 16v4'
 };
 const icon=(name,ang=0)=>`<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${ang}deg)"><path d="${paths[name]}"/></svg>`;
 const btn=(name,label,body=icon(name))=>`<button type="button" class="${name}" aria-label="${label}" title="${label}">${body}</button>`;
 const shell=`
  <header class="top">
   <div class="editbar">
    ${btn('add','新增打师',icon('add')+'新增打师')}
    ${btn('events','新增打师事件',icon('event')+'<span>新增<span class="event-word">打师</span>事件</span>'+icon('down'))}
    <div class="history-group">${btn('undo','撤销')}${btn('redo','重做')}${btn('remove','删除选中打师')}</div>
   </div>
   <div class="filebar">
    <div class="song">${icon('stage')}<span>编排</span></div>
    ${btn('tempo','编排 BPM','120 BPM')}
    ${btn('load','导入音频',icon('load')+'<span>导入音频</span>')}
    ${btn('close','返回工具箱',icon('back'))}
   </div>
   <input type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.aac,.m4a" hidden>
  </header>
  <section class="stage-area" aria-label="舞台">
   <canvas class="scenery"></canvas>
   <img class="brand" alt="" src="/wb-type/wordmark.svg" draggable="false">
   <canvas class="people" aria-label="打师站位"></canvas>
   <div class="onstage">在场 <span class="count"></span></div>
   <div class="event-info" hidden>
      <span class="event-summary"></span>
      <button class="mark-start" type="button">起点</button><button class="mark-end" type="button">终点</button>
      ${btn('erase','删除事件',icon('remove'))}${btn('finish','完成编辑',icon('close'))}
   </div>
   <button type="button" class="first-actor" hidden>
     <span>${icon('person')}${icon('add')}</span>添加首位打师
   </button>
   <div class="audience">观众席</div>
   <div class="float" role="status" hidden></div>
  </section>
  <section class="dock" aria-label="轨道栏">
   <div class="tools">${btn('home','回到开头')}${btn('play','播放')}
    <div class="clock"><span class="now"></span><span>/</span><span class="total"></span></div>
    <button class="grab" type="button" role="slider" aria-orientation="vertical" aria-label="轨道栏高度" aria-valuemin="0" aria-valuemax="100">${icon('grab')}<em></em></button>
    <div class="right-tools">
     ${btn('minus','缩小时间轴')}${btn('scale','还原时间轴','1×')}${btn('plus','放大时间轴',icon('add'))}${btn('fit','显示完整主轨')}
    </div>
   </div>
   <div class="strip">
    <div class="wrow ruler"><div class="names">时间轴</div><div class="lane"><canvas></canvas></div></div>
    <div class="rows" role="list" aria-label="打师分轨"></div>
    <div class="trackscroll" hidden></div>
    <div class="wrow master">
     ${btn('names','选择主轨音频',icon('bars')+'主轨')}
     <div class="lane wave-box empty"><canvas></canvas>${btn('import','导入主轨音频',icon('add')+'导入音频')}</div>
    </div>
    <div class="playhead"><div class="pin"></div><div class="snap-guide" hidden aria-hidden="true"><span></span></div></div>
   </div>
  </section>
  <div class="pop" hidden>
   <div class="fly" role="dialog" aria-label="新增打师事件">
    <div class="ev-choices">
     ${btn('action-btn','新增动作',icon('action')+'新增动作'+icon('down'))}
     ${btn('step-btn','新增步伐',icon('walk')+'新增步伐')}
    </div>
    <div class="catalog" hidden>
     <div class="poolnav">
      <button type="button" data-tab="mine">个人技池</button>
      <button type="button" data-tab="all">技图鉴</button>
      <button type="button" data-tab="self">自定义</button>
      <input class="query" type="search" autocomplete="off" placeholder="搜索技名" aria-label="搜索动作">
      ${btn('create','自定义动作',icon('add')+'自定义动作')}
     </div>
     <div class="shelf"></div>
     <div class="catalog-foot"><span class="source-count"></span><span>轻点插入当前时间，长按拖入分轨</span></div>
    </div>
    <form class="new-action" hidden>
      <label>动作名称<input class="action-name" type="text" autocomplete="off" required maxlength="48" placeholder="自定义动作名称"></label>
      <label>时长<input class="length" type="number" inputmode="decimal" step="any" min="0.01" value="4" required></label>
      <select aria-label="时长单位"><option value="bars">个八拍</option><option value="sec">秒</option></select>
      <div class="form-actions"><span class="equiv"></span><button type="button" class="cancel-custom">取消</button><button type="submit" class="ok">创建</button></div>
    </form>
    <form class="tempo-form" hidden>
      <label>编排 BPM<input class="bpm-input" type="number" inputmode="decimal" min="30" max="400" step="0.001" required></label>
      <button type="submit" class="ok">确定</button>
      <div class="tempo-note"></div>
    </form>
   </div>
  </div>
  <div class="ghost" hidden></div>
  <section class="shade" hidden>
    <div class="picker" role="dialog" aria-modal="true" aria-labelledby="wbd-dir-title">
     <h3><span id="wbd-dir-title"></span>${btn('dismiss','取消',icon('close'))}</h3>
     <div class="compass"></div>
    </div>
  </section>`;
 const dirs=[
  ['左后',-1,-1],['后方',0,-1],['右后',1,-1],
  ['左侧',-1,0],['在场',0,0],['右侧',1,0],
  ['左前',-1,1],['前方',0,1],['右前',1,1]
 ];
 const ink=['#ff9b37','#40c9ff','#ae91ff','#2cddbf','#ff7089','#f8cb50','#83afff','#d989ee','#a0e271'];
 const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
 const pad=x=>String(x).padStart(2,'0');
 const clock=t=>{const c=Math.max(0,Math.round(t*100));return pad(Math.floor(c/6000))+':'+pad(Math.floor(c/100)%60)+'.'+pad(c%100)};
 const title=id=>'打师 '+pad(id);
 const hue=id=>ink[(id-1)%ink.length];
 const angle=(side,enter)=>Math.atan2(dirs[side][2],dirs[side][1])*180/Math.PI+(enter?180:0);
 const defer=()=>new Promise(r=>setTimeout(r,0));
 // All clips on a performer share one sorted interval list. Times are seconds.
 let api,eid=0,chosen=0,endpoint=null,tempo=120,tempoSource='default',analysisText='';
 let library=[],pool=[],sourceTab='',menu='',choices=[],holdTimer=0,autoFrame=0;
 const libraryKey='wb.director.actions.v1';
 const validBPM=x=>Number.isFinite(x)&&x>=30&&x<=400;
 const bpmText=()=>String(+tempo.toFixed(3));
 const beat8=()=>480/tempo;
 const selectedEvent=()=>chosen?current()?.events.find(e=>e.id===chosen):null;
 const fmt=n=>String(+n.toFixed(2));
 const spanOf=e=>e.end-e.start;
 const minClip=.05;
 const fullLength=item=>item.kind==='step'?beat8()/2:item.kind==='skill'?beat8()*4:item.unit==='sec'?item.value:item.value*beat8();
 const maxLength=e=>e.kind==='skill'?beat8()*4:e.kind==='step'?Infinity:e.limit;
 const asPoint=p=>({x:p.x,y:p.y});
 function restoreEvents(a){
   const list=Array.isArray(a.events)?a.events:[];
   a.events=[];
   let last=a.start;
   for(const e of list.sort((a,b)=>a.start-b.start)){
     if(!e||!Number.isSafeInteger(e.id)||!Number.isFinite(e.start+e.end)||e.start<last||e.end>a.end||
        e.end<=e.start||typeof e.name!=='string'||!['skill','step','custom'].includes(e.kind))continue;
     if(e.kind==='step'&&!Number.isFinite(e.to?.x+e.to?.y))continue;
     if(e.kind==='custom'&&!(Number.isFinite(e.limit)&&e.limit>0))continue;
     if(!(e.grid>0)||!Number.isFinite(e.origin)){e.grid=spanOf(e)/4;e.origin=e.start}
     eid=Math.max(eid,e.id);a.events.push(e);last=e.end;
   }
 }
 function wouldTrim(dur,bpm){
   return actors.some(a=>a.events.some(e=>e.end>dur+.00001||e.kind==='skill'&&spanOf(e)>1920/bpm+.00001))
 }
 function sanitizeTimeline(dur){
   for(const a of actors){
     a.end=Math.min(a.end,dur);a.start=clamp(a.start,0,Math.max(0,a.end-.001));
     for(const e of a.events)e.end=Math.min(a.end,e.end,e.start+maxLength(e));
     a.events=a.events.filter(e=>spanOf(e)>.00001&&e.start>=a.start);
   }
 }
 function freeRange(a,t,ignore=0){
   let lo=a.start,hi=a.end;
   for(const e of a.events){
     if(e.id===ignore)continue;
     if(e.end<=t)lo=e.end;
     else if(e.start>=t){hi=e.start;break}
     else return null;
   }
   return {lo,hi};
 }
 // Prefer the full event. Snapping at a boundary never moves an existing clip.
 function placement(a,t,item,exact=false,radius=Math.min(.18,5*duration/zoom/tw)){
   const len=fullLength(item),tol=exact?1e-7:radius;
   if(t<a.start-tol||t>a.end+tol)return null;
   t=clamp(t,a.start,a.end);
   // In an open gap, let both ends compete for the closest mark. Only
   // correct the pointer first if it landed just inside an occupied clip.
   let range=freeRange(a,t);
   if(!range){
     for(const e of a.events){
       if(e.end<=t)continue;
       if(e.end-t>tol)break;
       const gap=freeRange(a,e.end);
       if(gap&&gap.hi-gap.lo>=Math.min(len,minClip)){range=gap;t=e.end;break}
     }
     if(!range)return null
   }
   const {lo,hi}=range;
   if(hi-lo<Math.min(len,minClip))return null;
   const start=clamp(t,lo,Math.max(lo,hi-len)),end=Math.min(start+len,hi);
   return {start,end,len};
 }
 function stepStart(a,event){
   let p=a;
   for(const e of a.events){if(e===event)break;if(e.kind==='step')p=e.to}
   return p;
 }
 function restPoint(a,t){
   let p=a;
   for(const e of a.events)if(e.kind==='step'&&t>=(e.start+e.end)/2)p=e.to;
   return p;
 }
 // Consecutive steps share their waypoint. Interpolate the projected foot point
 // so movement stays linear on the perspective stage and while scrubbing.
 function locationAt(a,t){
   let p=a;
   for(const e of a.events){
     if(t<e.start)break;
     if(e.kind!=='step')continue;
     if(t<e.end){
       const u=(t-e.start)/spanOf(e),l=stagePoint(p),r=stagePoint(e.to);
       return [l[0]+u*(r[0]-l[0]),l[1]+u*(r[1]-l[1])];
     }
     p=e.to;
   }
   return stagePoint(p)
 }
 function readLibrary(){
   try{
     const u=JSON.parse(localStorage.getItem(libraryKey));
     if(Array.isArray(u))library=u.filter(a=>a.kind==='custom'&&['sec','bars'].includes(a.unit)&&a.value>0&&Number.isFinite(a.value)&&typeof a.name==='string');
   }catch{}
 }
 function persistLibrary(){
   try{localStorage.setItem(libraryKey,JSON.stringify(library))}catch{tell('无法保存自定义动作',true)}
 }

 const draftKey='wb.director.draft.v1';
 let root, trigger, shown=false, portrait=false, returnByBack=false, tabFocus;
 let scene, humans, rack, rows, modal, move, list=[], actors=[], active=0, seq=0, undo=[], redo=[];
 let sw=0,sh=0, tw=0, minH=0,maxH=0,rowH=0,rulerH=0,dockH=0,anim=0;
 let zoom=1, scroll=0, ratio=-1, zoomMax=1, rotationFrame=0;
 let duration=30, position=0, playing=false, anchor=0, t0=0, audio=null, ctx=null, source=null, analyser=null, spectrum=null, glowA=0, glowB=0;
 let currentKey='',songName='',peaks=null,busy=false,loadId=0,promiseDB,restored=false,toastTimer,preview=null, intent=0, pending=false;
 const q=sel=>root.querySelector(sel);
 const current=()=>actors.find(a=>a.id===active);
 const px=t=>(t/duration*zoom-scroll)*tw;
 const seconds=x=>clamp((x/tw+scroll)*duration/zoom,0,duration);
 const stamp=()=>ctx ? ctx.currentTime : performance.now()*.001;
 function tell(message,isError=false){
  clearTimeout(toastTimer);const el=q('.float');el.textContent=message;el.hidden=false;el.classList.toggle('error',isError);
  toastTimer=setTimeout(()=>el.hidden=true,isError?4000:1800);
 }
 function snapshot(){return JSON.stringify({actors,active,seq,eid,chosen})}
 function remember(before){
  if(before===snapshot())return;
  undo.push(before);if(undo.length>48)undo.shift();redo.length=0;save();tools()
 }
 function historyStep(past,next){
  if(!past.length)return;
  pause();preview=null;next.push(snapshot());({actors,active,seq,eid,chosen}=JSON.parse(past.pop()));endpoint=null;
  buildRows();reveal();save();
 }
 function save(){
  if(!restored)return;
  try{
   localStorage.setItem(draftKey,JSON.stringify({actors,active,seq,eid,tempo,tempoSource,duration,songName,currentKey,position,ratio}));
  }catch{tell('无法保存草稿，请勿刷新页面',true)}
 }
 // Keep one current audio blob independently of the original WotaBox stores.
 function db(){
  return promiseDB||=new Promise((resolve,reject)=>{
    const req=indexedDB.open('WotaBoxDirector',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('session');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('blocked'));
  });
 }
 async function stored(file,key){
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('session',file?'readwrite':'readonly');
    const store=tx.objectStore('session');
    const r=file?store.put({key,file},'audio'):store.get('audio');
    tx.oncomplete=()=>resolve(r.result);
    tx.onabort=()=>reject(tx.error);
  })
 }
 function restore(){
  if(restored)return;
  restored=true;
  try{
    const doc=JSON.parse(localStorage.getItem(draftKey));
    if(!doc||!Array.isArray(doc.actors)||!Number.isFinite(doc.duration)||doc.duration<=0)return;
    for(const a of doc.actors){
     if(!Number.isSafeInteger(a.id)||a.id<1||!(a.start>=0&&a.end<=doc.duration&&a.start<a.end)||
        !dirs[a.enter]||!dirs[a.quit]||!Number.isFinite(a.x+a.y))return;
    }
    tempo=validBPM(doc.tempo)?doc.tempo:120;tempoSource=doc.tempoSource||'default';
    eid=Number.isSafeInteger(doc.eid)?doc.eid:0;
    for(const a of doc.actors)restoreEvents(a);
    actors=doc.actors;duration=doc.duration;active=doc.active;seq=doc.seq;
    ratio=doc.ratio??-1;position=clamp(doc.position||0,0,duration);songName=doc.songName||'';currentKey=doc.currentKey||'';
  }catch{}
 }
 function sound(){
   if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
   return ctx;
 }
 async function envelope(buffer,id){
   const blocks=Math.min(Math.ceil(buffer.duration*240),300000,buffer.length);
   const p=new Float32Array(blocks);
   const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
   const step=buffer.length/blocks;
   let peak=0,last=performance.now();
   for(let i=0;i<blocks;i++){
     let v=0;
     const a=Math.floor(step*i),b=Math.floor(step*(i+1));
     for(const data of channels)for(let k=a;k<b;k++)v=Math.max(v,Math.abs(data[k]));
     p[i]=v;peak=Math.max(peak,v);
     if((i&1023)===0&&performance.now()-last>13){await defer();if(id!==loadId)return;last=performance.now()}
   }
   if(peak>0)for(let i=0;i<p.length;i++)p[i]=Math.pow(p[i]/peak,.73);
   return p;
 }
 async function load(file,revive=false){
   const id=++loadId;
   pause();busy=true;preview=null;stopEditing();tools();
   try{
    if(revive){
     const result=await stored();
     if(!result || result.key!==currentKey)throw Error('missing');
     file=result.file;
    }
    if(id!==loadId)return;
    const context=sound();
    const buf=await context.decodeAudioData(await file.arrayBuffer());
    if(id!==loadId)return;
    if(!(buf.duration>.05))throw Error('short');
    const wave=await envelope(buf,id);
    if(id!==loadId)return;
    const key=[file.name,file.size,file.lastModified].join('|');
    const preserve=revive||key===currentKey;
    let nextBpm=tempo,nextSource=tempoSource;
    if(!preserve||tempoSource==='default'){
      analysisText='正在检测 BPM';tools();
      try{
        const result=await api.scan(buf,p=>{if(id===loadId&&shown)q('.song span').textContent='正在检测 BPM  '+p+'%'});
        if(!validBPM(result.bpm))throw Error('tempo');
        nextBpm=result.bpm;nextSource='auto';
      }catch{nextBpm=tempoSource==='manual'?tempo:120;nextSource=tempoSource==='manual'?'manual':'fallback'}
      if(id!==loadId)return;
    }
    if((!preserve||nextBpm!==tempo)&&wouldTrim(buf.duration,nextBpm)&&!window.confirm('主轨时长或速度改变后，超出曲尾的事件会被裁切或移除，超出四个八拍的技会缩短。继续更换？'))return;
    if(!preserve){
      const dur=buf.duration;
      for(const a of actors){
        a.end=Math.abs(a.end-duration)<.011 ? dur : Math.min(dur,a.end);
        a.start=clamp(a.start,0,Math.max(0,a.end-.1));
      }
      position=scroll=0;zoom=1;undo=[];redo=[];
    }
    tempo=nextBpm;tempoSource=nextSource;sanitizeTimeline(buf.duration);
    duration=buf.duration;position=clamp(position,0,duration);
    audio=buf;peaks=wave;currentKey=key;songName=file.name;
    layout();save();
    if(!revive||!preserve)tell(nextSource==='fallback'?'未测得稳定速度，可点上栏 BPM 调整':('主轨  '+bpmText()+' BPM'));
    if(!revive)stored(file,key).catch(()=>{if(currentKey===key)tell('已载入，重启后需重新选择音频',true)});
   }catch(e){
    if(id===loadId)tell(revive?'音频未恢复，请重新导入原曲':'无法读取这段音频，请选择其他文件',true)
   }finally{if(id===loadId){analysisText="";busy=false;tools();timeView()}}
 }
 function disconnect(){
   if(source){source.onended=null;try{source.stop()}catch{}try{source.disconnect()}catch{}source=null}
   analyser=spectrum=null;glowA=glowB=0
 }
 function pause(){
   intent++;pending=false;
   if(playing)position=clamp(anchor+stamp()-t0,0,duration);
   playing=false;disconnect();tools();timeView();save()
 }
 async function play(){
   if(busy||playing||pending)return;
   preview=null;
   endpoint=null;eventBar();const call=++intent;pending=true;
   try{
    if(audio){
     const engine=sound();
     if(engine.state!=='running')await engine.resume();
     if(call!==intent||!shown)return;
    }
    if(position>=duration-.005)position=0;
    if(audio){
      const node=ctx.createBufferSource();node.buffer=audio;node.connect(ctx.destination);
      source=node;
      try{analyser=ctx.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=.55;spectrum=new Uint8Array(analyser.frequencyBinCount);node.connect(analyser)}catch{analyser=null}
      node.onended=()=>{if(source===node){pause();position=duration;timeView();save()}};
      node.start(0,position);
    }
    anchor=position;t0=stamp();playing=true;pending=false;tools();timeView();requestDraw();
   }catch{if(call===intent){pause();tell('无法播放音频',true)}}
 }
 function seek(t){if(endpoint){endpoint=null;eventBar()}position=clamp(t,0,duration);preview=null;timeView()}
 function requestDraw(){if(!anim&&shown)anim=requestAnimationFrame(tick)}
 function tick(){
   anim=0;if(!shown)return;
   if(playing){
     position=clamp(anchor+stamp()-t0,0,duration);
     if(position>=duration){pause();position=duration;timeView();return}
     if(analyser){
      analyser.getByteFrequencyData(spectrum);
      let lo=0,hi=0;
      for(let k=1;k<5;k++)lo+=spectrum[k];
      for(let k=19;k<85;k++)hi+=spectrum[k];
      glowA=(lo/1020)**2;glowB=(hi/(66*190))**2;
     }
     timeView()
   }else if(preview)drawActors();
   if(playing||preview)requestDraw();
 }


 // Static stage, moving cast and waveform use separate canvases.
 function canvas(el,w,h){
  const res=Math.min(2.4,devicePixelRatio||1);
  const x=Math.max(1,Math.round(w*res)), y=Math.max(1,Math.round(h*res));
  if(el.width!==x||el.height!==y){el.width=x;el.height=y}
  const g=el.getContext('2d');g.setTransform(x/Math.max(1,w),0,0,y/Math.max(1,h),0,0);
  g.clearRect(0,0,w,h);return g
 }
 function line(g,x1,y1,x2,y2,c,w=1){
  g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.strokeStyle=c;g.lineWidth=w;g.stroke()
 }
 function polygon(g,pts,color){
   g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fillStyle=color;g.fill()
 }
 function radial(g,x,y,w,h,c){
  g.save();g.translate(x,y);g.scale(w,h);
  const f=g.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore()
 }
 function oval(g,x,y,w,h,c,stroke=false,l=1){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);
  if(stroke){g.strokeStyle=c;g.lineWidth=l;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 function scenery(){
  const w=sw,h=sh,g=canvas(scene,w,h),back=h*(portrait ? .224 : .258),edge=h*.895;
  const wall=g.createLinearGradient(0,0,0,h);
  wall.addColorStop(0,'#07090e');wall.addColorStop(.26,'#101a2a');wall.addColorStop(.65,'#060a13');wall.addColorStop(1,'#030508');
  g.fillStyle=wall;g.fillRect(0,0,w,h);
  for(const s of [-1,1]){
    const c=s<0?'#ff8427':'#14aeff',X=t=>w*(.5+s*t);
    radial(g,X(.41),back,w*.31,h*.6,c+'35');
    for(let i=0;i<3;i++){
     const x=.165+i*.073, gx=X(x);
     const beam=g.createLinearGradient(gx,-2,gx,h*.61);
     beam.addColorStop(0,c+(i===0?'5c':'30'));beam.addColorStop(.7,c+'04');beam.addColorStop(1,c+'00');
     polygon(g,[[X(x-.009),0],[X(x+.009),0],[X(x-.02),.49*h],[X(x-.19),.49*h]],beam);
     line(g,X(x-.008),1,X(x+.008),1,c+'e8',2);
    }
    for(let i=0;i<4;i++){
     const x=.345+.026*i;
     polygon(g,[[X(x),h*.085],[X(x+.011),h*.085],[X(x+.035),back],[X(x+.022),back]],'#0a101f');
     line(g,X(x),h*.085,X(x+.022),back,c+(i%2?'51':'aa'),1.4);
    }
    for(let i=0;i<18;i++){
      const x=.035+i*.016;
      line(g,X(x),back-5,X(x+.005),back-5,c+(i%3===0?'df':'5b'),1.7)
    }
  }
  const floor=g.createLinearGradient(0,back,0,edge);
  floor.addColorStop(0,'#182940');floor.addColorStop(.47,'#122037');floor.addColorStop(1,'#0b1528');
  polygon(g,[[.18*w,back],[.82*w,back],[.975*w,edge],[.025*w,edge]],floor);
  for(let i=0;i<=16;i++){
   const k=i/16;
   line(g,w*(.18+.64*k),back,w*(.025+.95*k),edge,i===8?'#6d91b49a':i%4?'#33547773':'#3e6089ad',.85)
  }
  for(let j=0;j<=7;j++){
    const p=j/7,t=p*(.68+.32*p),x=w*(.18-.155*t),y=back+(edge-back)*t;
    line(g,x,y,w-x,y,j===7?'#3b5f87':'#49719a72',.85)
  }
  for(const s of [-1,1]){
   const X=t=>w*(.5+t*s),c=s<0?'#ffa130':'#34ccff';
   radial(g,X(.32),back,.21*w,.17*h,c+'33');
   radial(g,X(.437),edge,.29*w,.4*h,c+'1c');
   line(g,X(.32),back,X(.475),edge,c+'cc',1.3);
   line(g,X(.337),back,X(.498),edge,c+'50',.9);
   line(g,X(.02),back,X(.32),back,c+'8c',1);
   for(let j=0;j<7;j++){
    const t=.09+j*.056;
    line(g,X(t),edge+2,X(t+.048),edge+2,c+(j===0||j>4?'d9':'66'),2)
   }
   for(let j=0;j<4;j++){
    let p=.145+j*.208;
    line(g,X(.321+.155*p),back+(edge-back)*p,X(.329+.155*p),back+(edge-back)*(p+.05),c,2.1)
   }
  }
  line(g,w/2-5,back,w/2+5,back,'#b4d7f0',1.5)
 }
 // Artist and waypoint tracks store fractions of the same perspective floor.
 function floorTop(){return portrait ? clamp(68/Math.max(1,sh),.36,.53) : .46}
 function floorDepth(){return portrait ? .81-floorTop() : .34}
 function stagePoint(a){
   return [(0.5+(a.x-.5)*(.61+.23*a.y))*sw,(floorTop()+floorDepth()*a.y)*sh]
 }
 function placeOnStage(a,x,y){
   a.y=clamp((y/sh-floorTop())/floorDepth(),0,1);
   a.x=clamp(.5+(x/sw-.5)/(.61+.23*a.y),.04,.96);drawActors()
 }
 function pose(a,t){
   const editing=endpoint&&a.id===active&&selectedEvent()?.kind==='step';
   let [x,y]=locationAt(a,preview?.id===a.id?(preview.side==='enter'?a.start:a.end):t);
   if(editing)return {x,y,k:0};
   let k=0,side=4;
   if(preview&&preview.id===a.id){
     const u=clamp((performance.now()-preview.at)/820,0,1);
     if(u>=1){preview=null;return pose(a,t)}
     side=a[preview.side];k=preview.side==='enter'?(1-u)**2:u*u
   }else if(t<a.start||t>=a.end)return null;
   else{
     const ramp=Math.min(.62,(a.end-a.start)*.32);
     if(t<a.start+ramp && (playing||t>a.start+.001)){
       const len=Math.min(ramp,(a.events.find(e=>e.kind==='step')?.start??a.end)-a.start);
       if(t<a.start+len){side=a.enter;k=(1-(t-a.start)/len)**2}
     }else if(t>a.end-ramp){
       let len=ramp;
       for(let i=a.events.length-1;i>=0;i--)if(a.events[i].kind==='step'){len=Math.min(len,a.end-a.events[i].end);break}
       if(t>a.end-len){side=a.quit;k=(1-(a.end-t)/len)**2}
     }
   }
   if(k>0){
    const [,i,j]=dirs[side];
    if(i)x+=((i<0?.035:.965)*sw-x)*k;
    if(j)y+=((j<0?.245:.914)*sh-y)*k
   }
   return {x,y,k}
 }
 function dancer(g,a,p,size){
   const selected=a.id===active,c=hue(a.id),u=size/90;
   g.save();g.translate(p.x,p.y);g.globalAlpha=clamp(1-p.k*1.35,0,1);
   g.scale(u,u);
   oval(g,0,0,35,7,'#010509aa');
   if(selected){radial(g,0,-6,57,38,c+'43');oval(g,0,0,35,7,c+'b9',true,1.35)}
   oval(g,0,0,29,5.7,c+'53');oval(g,0,0,29,5.7,c,true,1.2);
   g.lineCap='round';g.lineJoin='round';
   for(const s of [-1,1]){
    line(g,5*s,-40,12*s,-22,'#06101f',12);
    line(g,12*s,-22,17*s,-3,'#06101f',10);
    line(g,5*s,-40,12*s,-22,'#abbed4',9.5);
    line(g,12*s,-22,17*s,-3,'#8097b7',7.4);
    line(g,16*s,-3,21*s,-2,'#d7e8f8',6);
    line(g,10*s,-62,19*s,-49,'#bdd4e9',7.5);line(g,19*s,-49,28*s,-42,'#e1ebff',6);
    const stick=s<0?'#ff8222':'#17baff';
    line(g,27*s,-39,31*s,-50,'#ffffff',3.3);
    radial(g,34*s,-56,11,19,stick+'9a');
    line(g,30*s,-47,37*s,-63,stick,5);line(g,30*s,-47,37*s,-63,'#fff6d7',2);
   }
   polygon(g,[[-5,-69],[5,-69],[14,-64],[12,-53],[9,-52],[9,-37],[-9,-37],[-9,-52],[-12,-53],[-14,-64]],c);
   polygon(g,[[-9,-53],[9,-49],[9,-37],[-9,-37]],'#17213750');
   oval(g,0,-77,9.2,10.6,'#ebf3ff');oval(g,0,-80,9.1,7.3,'#f9fcff');
   g.restore();
   const fs=clamp(size*.215,10,14),w=fs*2.3,h=fs+3,top=p.y+Math.max(3,6*u);
   g.save();g.globalAlpha=clamp(1-p.k*1.35,0,1);
   polygon(g,[[p.x-w/2+3,top],[p.x+w/2,top],[p.x+w/2-3,top+h],[p.x-w/2,top+h]],selected?c:'#0a1729');
   g.fillStyle=selected?'#081323':c;g.font='700 '+fs+'px "WB Tabular",sans-serif';g.textAlign='center';g.textBaseline='middle';
   g.fillText(pad(a.id),p.x,top+h*.52);g.restore()
 }
 function drawActors(){
   if(!shown||sw<=0||sh<=0)return;
   const g=canvas(humans,sw,sh);list=[];
   if(playing){
     radial(g,0,sh*.8,sw*.48,sh*.75,'#ff7600'+Math.min(190,Math.round(glowA*190)).toString(16).padStart(2,'0'));
     radial(g,sw,sh*.8,sw*.48,sh*.75,'#009aff'+Math.min(190,Math.round(glowB*190)).toString(16).padStart(2,'0'));
   }
   paintPath(g);
   for(const a of actors){const p=pose(a,position);if(p)list.push({a,p})}
   list.sort((l,r)=>l.p.y-r.p.y);
   // Use the physical length of the front edge. The height constraint
   // uses the smallest attainable stage, regardless of current drawer height.
   const fieldLength=sw*.95;
   const minStageHeight=Math.max(1,sh+dockH-maxH);
   const size=portrait?Math.min(fieldLength*.085,46,minStageHeight*.26):Math.min(fieldLength*.045,minStageHeight*.34);
   for(const item of list){
     item.size=size;
     dancer(g,item.a,item.p,item.size);
   }
   paintCues(g);
   const txt=pad(list.length)+' / '+pad(actors.length);
   if(q('.count').textContent!==txt)q('.count').textContent=txt;
 }
 // Stagger adjacent rows so name tags stay clear of the row in front.
 function slots(){
  const n=actors.length;if(!n)return;
  const cap=clamp(Math.floor(sw/84),5,8);
  const lines=Math.ceil(n/cap),cols=Math.ceil(n/lines);
  actors.forEach((a,i)=>{
   if(a.fixed)return;
   const row=Math.floor(i/cols),num=Math.min(cols,n-row*cols);
   a.y=lines===1?.56:.13+.62*row/(lines-1);
   if(lines===1){
     a.x=.5+(i-(num-1)/2)*Math.min(.235,.93/Math.max(1,num-1));
   }else{
     const stagger=(cols-num)%2===0 ? (row%2===0?-.25:.25) : 0;
     const spacing=Math.min(.184,.61/(cols-.5));
     const center=i%cols-(num-1)/2+stagger;
     a.x=clamp(.5+(center*spacing)/(.61+.23*a.y),.035,.965);
   }
  })
 }
 function addActor(){
   if(busy)return;
   pause();preview=null;const before=snapshot(),id=++seq;
   stopEditing();actors.push({id,events:[],start:0,end:duration,enter:id%2?3:5,quit:id%2?5:3,x:.5,y:.56});
   active=id;slots();buildRows();reveal(true);remember(before)
 }
 function removeActor(){
   if(!current())return;
   pause();preview=null;
   const before=snapshot(),idx=actors.findIndex(a=>a.id===active);
   stopEditing();actors.splice(idx,1);active=actors[Math.min(idx,actors.length-1)]?.id||0;
   if(!actors.length)seq=0;
   slots();buildRows();reveal();remember(before)
 }


 function tools(){
   if(!shown)return;
   const key=songName||'编排';
   q('.song span').textContent=busy?(analysisText||'正在读取主轨…'):key;
   q('.tempo').textContent=analysisText?'测速中':bpmText()+' BPM';
   q('.tempo').title=(tempoSource==='auto'?'自动测速':tempoSource==='manual'?'手动设置':'初始速度')+'，点按校正';
   q('.events').disabled=q('.tempo').disabled=busy;
   q('.first-actor').hidden=!!actors.length||busy;
   eventBar();
   q('.load span').textContent=audio?'更换音频':'导入音频';
   q('.load').setAttribute('aria-label',audio?'更换音频':'导入音频');
   q('.load').title=audio?'更换音频':'导入音频';
   for(const selector of ['.add','.load','.master .names','.import','.play'])q(selector).disabled=busy;
   q('.remove').disabled=busy||!current()||!!chosen;q('.undo').disabled=busy||!undo.length;q('.redo').disabled=busy||!redo.length;
   q('.play').innerHTML=icon(playing?'pause':'play');q('.play').title=playing?'暂停':'播放';
   q('.play').setAttribute('aria-label',q('.play').title);
   q('.total').textContent=clock(duration);
   q('.wave-box').classList.toggle('empty',!audio);
   q('.import').hidden=!!audio;q('.import').innerHTML=busy?'读取中…':icon('add')+(songName?'重新导入音频':'导入音频');
   zoomLabel()
 }
 function ruler(){
   if(tw<1)return;
   const g=canvas(q('.ruler canvas'),tw,rulerH),pixels=tw*zoom/duration;
   const unit=[.01,.02,.05,.1,.2,.5,1,2,5,10,15,20,30,60,120,300,600,1200,1800,3600].find(t=>t*pixels>=60)||7200;
   const start=seconds(0),end=seconds(tw),step=unit/5;
   rows.style.setProperty('--tick',unit*pixels+'px');rows.style.setProperty('--offset',-(scroll*tw)%(unit*pixels)+'px');
   g.font='500 '+Math.min(11,rulerH*.68)+'px "WB Tabular","Smiley Sans",sans-serif';g.textBaseline='middle';
   for(let i=Math.ceil(start/step-.000001);i*step<=end+.00001;i++){
     const x=Math.round(px(i*step))+.5;
     line(g,x,rulerH,x,rulerH-(i%5===0?7:3),i%5===0?'#99b3ce':'#455976');
     if(i%5===0&&x+50<tw){g.fillStyle='#92abc7';g.fillText(unit>=1?clock(i*step).split('.')[0]:clock(i*step),x+5,rulerH*.46)}
   }
   const wave=q('.wave-box canvas'),wg=canvas(wave,wave.clientWidth,wave.clientHeight);
   if(peaks){
    const w=wave.clientWidth,h=wave.clientHeight;
    const gradient=wg.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#1ea7ff');gradient.addColorStop(.48,'#83deff');gradient.addColorStop(1,'#08a5ff');
    wg.fillStyle=gradient;
    const n=peaks.length;
    for(let i=0;i<w;i+=2){
      let hi=0;
      const a=clamp(Math.floor((scroll+i/w)*n/zoom),0,n-1),b=Math.min(n,Math.ceil((scroll+(i+2)/w)*n/zoom));
      for(let j=a;j<b;j++)hi=Math.max(hi,peaks[j]);
      const len=Math.max(1,hi*(h-2));wg.fillRect(i,(h-len)*.5,1.48,len)
    }
   }
 }
 function paintRow(a,el){
   const x=px(a.start),end=px(a.end),w=end-x;
   const block=el.querySelector('.block'),enter=el.querySelector('.enter'),quit=el.querySelector('.quit');
   block.style.left=x+'px';block.style.width=w+'px';
   const label=el.querySelector('.spantext');
   label.textContent=w>(portrait?230:265)?clock(a.start)+'   –   '+clock(a.end):'';
   const grip=portrait?55:64;
   const slim=w<2*grip+2;
   el.classList.toggle('short',slim);
   let first=x,last=end-grip;
   if(slim){
    const mid=clamp((x+end)*.5,grip+1,tw-grip-1);
    first=mid-grip-1;last=mid+1;
    if(end<0||x>tw){first=last=-200}
   }
   enter.style.left=first+'px';quit.style.left=last+'px';
   el.classList.toggle('selected',a.id===active);paintEvents(a,el);
   enter.setAttribute('aria-label',title(a.id)+' 上场 '+clock(a.start)+' '+dirs[a.enter][0]);
   quit.setAttribute('aria-label',title(a.id)+' 下场 '+clock(a.end)+' '+dirs[a.quit][0]);
 }
 function buildRows(){
   const offset=rows.scrollTop,frag=document.createDocumentFragment();
   for(const a of actors){
    const el=document.createElement('div'),c=hue(a.id);el.className='wrow actor';el.dataset.id=a.id;el.setAttribute('role','listitem');
    el.style.cssText='--ink:'+c+';--wash:'+c+'60;--deep:'+c+'2b;--linecolor:'+c+'91';
    el.innerHTML=`<button class="names" type="button" aria-label="${title(a.id)}">${icon('person')}<span><span class="actor-word">打师 </span>${pad(a.id)}</span></button>
     <div class="lane">
      <div class="block"><span class="spantext"></span></div>
      <div class="sub-lane"></div>
      <button class="trim enter" type="button"><span>Enter</span>${icon('arrow',angle(a.enter,true))}</button>
      <button class="trim quit" type="button">${icon('arrow',angle(a.quit,false))}<span>Quit</span></button>
     </div>`;
    frag.append(el);paintRow(a,el)
   }
   rows.replaceChildren(frag);rows.scrollTop=offset;
   updateScroll();tools();drawActors()
 }
 function redrawTracks(){
   ruler();actors.forEach((a,i)=>paintRow(a,rows.children[i]));cursor()
 }
 function updateScroll(){
   const bar=q('.trackscroll'),all=actors.length*rowH,h=rows.clientHeight;
   bar.hidden=all<=h||h<2;
   if(!bar.hidden){
     const y=Math.max(6,h*h/all);
     bar.style.height=y+'px';bar.style.top=rulerH+rows.scrollTop*(h-y)/(all-h)+'px'
   }
 }
 function select(id){
   active=id;chosen=0;endpoint=null;
   for(const el of rows.children){
     el.classList.toggle('selected',+el.dataset.id===id);
     for(const clip of el.querySelectorAll('.editing')){clip.classList.remove('editing');clip.setAttribute('aria-pressed','false')}
   }
   q('.remove').disabled=!current();eventBar();drawActors()
 }
 function reveal(added=false){
   const i=actors.findIndex(a=>a.id===active);
   if(i<0){if(!actors.length)setHeight(minH);return}
   if(added||rows.clientHeight<rowH-1)setHeight(Math.max(dockH,minH+rowH*Math.min(actors.length,3)));
   if(i*rowH<rows.scrollTop)rows.scrollTop=i*rowH;
   if((i+1)*rowH>rows.scrollTop+rows.clientHeight)rows.scrollTop=(i+1)*rowH-rows.clientHeight;
   updateScroll()
 }
 function cursor(){
   q('.now').textContent=editTime(position);
   q('.pin').style.transform='translateX('+clamp(px(position),0,Math.max(0,tw-2))+'px)';
   q('.pin').hidden=px(position)<-1||px(position)>tw+1
 }
 function timeView(){
   if(!shown)return;
   if(playing&&move?.kind!=='pinch'&&move?.kind!=='rest'&&zoom>1&&(px(position)>tw-1||px(position)<0)){
     const old=scroll;scroll=clamp(position/duration*zoom-.12,0,zoom-1);
     if(old!==scroll)redrawTracks()
   }
   cursor();drawActors()
 }
 function magnify(z){
   const target=clamp(z,1,zoomMax);
   const ratio=clamp(px(position)/tw,0,1);
   zoom=target;scroll=clamp(position/duration*zoom-ratio,0,zoom-1);
   redrawTracks();tools()
 }
 // Keep the requested number of rows when moving to a shorter viewport.
 // A temporary clamp in landscape must not shrink the next portrait view.
 let preferredRows=null;
 function setHeight(h,relayout=false){
   dockH=clamp(Math.round(h),minH,maxH);ratio=(dockH-minH)/Math.max(1,maxH-minH);
   if(!relayout)preferredRows=ratio===1?Infinity:(dockH-minH)/rowH;
   rack.style.height=dockH+'px';rows.style.height=(dockH-minH)+'px';
   q('.grab').classList.toggle('down',ratio>=.5);
   q('.grab').setAttribute('aria-valuenow',Math.round(ratio*100));
   sw=scene.clientWidth;sh=scene.clientHeight;
   if(sw>1&&sh>1){scenery();drawActors()}updateScroll()
 }
 // CSS uses the real viewport in both orientations. Keep the same time range
 // and normalized artist coordinates instead of rotating a landscape view.
 let lastWidth=0,layoutHeight=0;
 function layout(){
   if(!shown)return;
   if(move)dragEnd({pointerId:move.id},true);
   const oldFirst=Math.round(rows.scrollTop/Math.max(1,rowH));
   const wasBottom=rows.scrollTop+rows.clientHeight>=rows.scrollHeight-2;
   const width=innerWidth,height=innerHeight;
   const editing=root.contains(document.activeElement)&&document.activeElement?.matches('input:not([type=file]),select');
   // A soft keyboard can make a portrait window shorter than its width.
   // Preserve the layout while typing, but allow a real rotation.
   const keyboard=editing&&Math.abs(width-lastWidth)<4&&height<layoutHeight-70;
   if(!keyboard){
     portrait=height>=width;
     lastWidth=width;layoutHeight=height
   }
   const frameHeight=keyboard?layoutHeight:height;
   root.style.width=width+'px';root.style.height=frameHeight+'px';
   const style=getComputedStyle(root),v=k=>parseFloat(style.getPropertyValue(k));
   const widthAvailable=width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
   root.classList.toggle('portrait',portrait);
   root.classList.toggle('compact',!portrait&&(height<366||widthAvailable<740));
   root.classList.toggle('tiny',!portrait&&widthAvailable<565);
   root.classList.toggle('large',!portrait&&height>=560&&widthAvailable>=880);
   root.classList.toggle('small',portrait&&(widthAvailable<365||frameHeight<690));
   root.classList.toggle('narrow',widthAvailable<350);
   minH=v('--tool')+v('--wave')+v('--rule');rowH=v('--row');rulerH=v('--rule');
   const usable=frameHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
   maxH=Math.max(minH,Math.floor(usable*.5));
   const available=maxH-minH;
   const count=Math.max(1,Math.floor(available/Math.max(46,rowH-4)));
   const fitted=Math.floor(available/count);
   rowH=clamp(fitted,Math.min(portrait?54:46,Math.max(36,available)),Math.max(70,rowH+12));
   root.style.setProperty('--adj-row',rowH+'px');
   tw=q('.ruler .lane').clientWidth;
   zoomMax=2**clamp(Math.ceil(Math.log2(duration/.8)),1,13);
   zoom=Math.min(zoom,zoomMax);scroll=clamp(scroll,0,zoom-1);
   if(preferredRows===null){
     preferredRows=ratio===1?Infinity:ratio<0?Math.min(actors.length,2):ratio*available/rowH;
   }
   const target=preferredRows===Infinity?available:rowH*preferredRows;
   const floor=actors.length&&preferredRows>0?rowH:0;
   setHeight(minH+Math.max(floor,target),true);
   buildRows();
   rows.scrollTop=wasBottom?rows.scrollHeight:oldFirst*rowH;
   if(actors.length&&rows.clientHeight>0&&!keyboard){
     const idx=actors.findIndex(a=>a.id===active);
     if(idx>=0)rows.scrollTop=clamp(rows.scrollTop,(idx+1)*rowH-rows.clientHeight,idx*rowH)
   }
   updateScroll();ruler();timeView();sizePopup();
 }
 function directions(a,side){
   pause();preview=null;select(a.id);
   tabFocus=rows.querySelector('[data-id="'+a.id+'"] .'+side);
   q('#wbd-dir-title').textContent=title(a.id)+(side==='enter'?'　上场方向':'　下场方向');
   modal.hidden=false;
   q('.compass').innerHTML=dirs.map(([name],i)=>i===4?`<span class="who">${side==='enter'?'Enter':'Quit'}</span>`:
    `<button type="button" class="${a[side]===i?'chosen':''}" aria-pressed="${a[side]===i}" data-side="${i}">${icon('arrow',angle(i,side==='enter'))}${name}</button>`).join('');
   q('.compass').onclick=e=>{
     const option=e.target.closest('button[data-side]');if(!option)return;
     const before=snapshot();a[side]=+option.dataset.side;
     closePicker();buildRows();remember(before);
     preview={id:a.id,at:performance.now(),side};requestDraw()
   };
   q('.compass .chosen')?.focus({preventScroll:true})
 }
 function closePicker(){modal.hidden=true;q('.compass').onclick=null;tabFocus?.focus({preventScroll:true});tabFocus=null}


 function point(e,el){
   const b=el.getBoundingClientRect();
   return {x:e.clientX-b.left,y:e.clientY-b.top}
 }
 function sizePopup(){
   if(!shown||!menu)return;
   const fly=q('.fly'),header=q('.top'),at=q(menu==='tempo'?'.tempo':'.events');
   const r=root.getBoundingClientRect(),hr=header.getBoundingClientRect(),ar=at.getBoundingClientRect();
   const vp=window.visualViewport;
   const top=Math.max(0,(vp?.offsetTop||0)-r.top);
   const bottom=Math.min(r.height,top+(vp?.height||innerHeight));
   const base=header.offsetTop+header.offsetHeight+4;
   fly.style.maxWidth=Math.max(150,hr.width-16)+'px';
   const needed=menu==='custom'?Math.max(164,q('.new-action').offsetHeight+12):164;
   const y=clamp(base,top+3,Math.max(top+3,bottom-needed));
   fly.style.top=y+'px';
   fly.style.maxHeight=Math.max(90,Math.floor(bottom-y-8))+'px';
   const x=portrait&&menu!=='tempo'?hr.left-r.left+(hr.width-fly.offsetWidth)/2:ar.left-r.left;
   fly.style.left=clamp(x,hr.left-r.left+8,hr.right-r.left-fly.offsetWidth-8)+'px';
 }
 function showPop(key, resize=true){
   menu=key;
   q('.pop').hidden=!key;
   q('.events').setAttribute('aria-expanded',String(!!key&&key!=='tempo'));
   q('.fly').dataset.view=key;
   q('.ev-choices').hidden=key==='tempo'||key==='custom';
   q('.catalog').hidden=key!=='list';
   q('.new-action').hidden=key!=='custom';
   q('.tempo-form').hidden=key!=='tempo';
   q('.action-btn').classList.toggle('on',key==='list');
   q('.events').classList.toggle('on',!!key&&key!=='tempo');
   if(!key){
     const shelf=q('.shelf');
     shelf.onscroll=null;
     shelf.replaceChildren()
   }
   if(resize)sizePopup()
 }
 function closePop(){
   if(!menu)return;
   if(q('.pop').contains(document.activeElement))document.activeElement.blur();
   showPop('');
 }
 function backLayer(){
   if(move){dragEnd({pointerId:move.id},true);return true}
   if(menu){if(menu==='custom')showPop('list');else closePop();return true}
   if(chosen){stopEditing();return true}
   return false
 }
 function listActions(){
   const term=q('.query').value.trim().toLowerCase();
   const normalized=sourceTab==='self'?term:term.normalize('NFKC');
   for(const tab of q('.poolnav').querySelectorAll('[data-tab]'))tab.classList.toggle('on',sourceTab===tab.dataset.tab);
   const sets=sourceTab==='self'?library:sourceTab==='mine'?pool.filter(e=>e.status):pool;
   choices=sets.filter(e=>!term||e.search?.includes(normalized)||e.name.toLowerCase().includes(term));
   const shelf=q('.shelf');
   shelf.replaceChildren();shelf.scrollTop=0;
   let shown=0;
   function append(){
     const end=Math.min(shown+60,choices.length);
     const frag=document.createDocumentFragment();
     for(let i=shown;i<end;i++){
       const item=choices[i],el=document.createElement('button');
       el.type='button';el.dataset.index=i;el.className='choice';
       const name=document.createElement('b'),meta=document.createElement('small');
       name.textContent=item.name;
       meta.textContent=item.kind==='custom'?item.unit==='bars'?item.value+' 个八拍  /  '+fmt(fullLength(item))+'s':item.value+' 秒  /  '+fmt(item.value/beat8())+' 个八拍':
         item.subtitle&&item.subtitle!==item.name?item.subtitle:'4 个八拍  /  '+fmt(fullLength(item))+'s';
       el.append(name,meta);el.title=item.name+'  '+fmt(fullLength(item))+' 秒';
       if(item.status)el.classList.add('owned');
       frag.append(el);
     }
     shelf.append(frag);
     shown=end;
     if(shown===choices.length)shelf.onscroll=null
   }
   shelf.onscroll=()=>{if(shelf.scrollHeight-shelf.scrollTop-shelf.clientHeight<480)append()};
   append();
   if(!choices.length)shelf.textContent=term?'没有找到符合的动作':sourceTab==='mine'?'尚无已习得的技，可切换到技图鉴':'点击「自定义动作」创建';
   q('.source-count').textContent=choices.length+' 项  /  '+bpmText()+' BPM';
   sizePopup()
 }
 function catalog(tab){
   sourceTab=tab;q('.query').value='';showPop('list',false);listActions()
 }
 function toggleEvents(){
   if(menu&&menu!=='tempo'){closePop();return}
   pause();preview=null;
   const statuses=new Map(api.pool().map(i=>[i.wazaId,i.status]));
   pool=api.skills.map(s=>({name:s.nameZh||s.nameJa,subtitle:s.nameZh?s.nameJa:s.nameRomaji,
     series:s.series,status:statuses.get(s.id),skillId:s.id,kind:'skill',
     search:s.searchText}));
   showPop('events')
 }
 function bindEvents(on){
   on('.events',toggleEvents);
   on('.action-btn',()=>{if(menu==='list')showPop('events');else catalog(pool.some(v=>v.status)?'mine':'all')});
   for(const el of root.querySelectorAll('.poolnav [data-tab]'))el.onclick=()=>catalog(el.dataset.tab);
   q('.query').oninput=listActions;
   q('.pop').onclick=e=>{if(e.target===q('.pop'))closePop()};
   q('.shelf').onwheel=e=>{e.preventDefault();q('.shelf').scrollTop+=e.deltaY};
   on('.tempo',()=>{
     if(menu==='tempo'){closePop();return}
     pause();q('.bpm-input').value=bpmText();
     q('.tempo-note').textContent=(tempoSource==='auto'?'主轨自动测速':tempoSource==='manual'?'手动设置':'默认速度')+'，仅用于编排';
     showPop('tempo')
   });
   q('.tempo-form').onsubmit=e=>{
     e.preventDefault();const n=Number(q('.bpm-input').value);if(!validBPM(n))return;
     const trim=wouldTrim(duration,n);
     if(trim&&!window.confirm('新速度下，超过四个八拍的技会从末尾缩短。继续调整？'))return;
     tempo=n;tempoSource='manual';
     if(trim)sanitizeTimeline(duration);
     // A changed maximum must also apply when restoring an older edit.
     for(const stack of [undo,redo])for(let i=0;i<stack.length;i++){
       const snapshot=JSON.parse(stack[i]);
       for(const a of snapshot.actors)for(const e of a.events)if(e.kind==='skill')e.end=Math.min(e.end,e.start+1920/n);
       stack[i]=JSON.stringify(snapshot);
     }
     closePop();stopEditing();buildRows();save()
   };
   const form=q('.new-action');
   const equivalent=()=>{
     const unit=form.querySelector('select').value,v=Number(q('.length').value);
     q('.equiv').textContent=Number.isFinite(v)&&v>0?(unit==='bars'?fmt(v*beat8())+' 秒':fmt(v/beat8())+' 个八拍'):'';
   };
   on('.create',()=>{form.reset();showPop('custom');equivalent();q('.action-name').focus({preventScroll:true})});
   form.oninput=equivalent;
   on('.cancel-custom',()=>showPop('list'));
   form.onsubmit=e=>{
     e.preventDefault();
     const name=q('.action-name').value.trim(),unit=form.querySelector('select').value,value=Number(q('.length').value);
     const item={kind:'custom',name,unit,value};
     if(!name||!Number.isFinite(fullLength(item))||fullLength(item)<minClip){
       q('.equiv').textContent=name?'时长至少 0.05 秒':'请输入名称';return
     }
     library.unshift(item);persistLibrary();document.activeElement.blur();catalog('self')
   };
   on('.erase',eraseEvent);on('.finish',stopEditing);
   on('.mark-start',()=>markPoint('start'));on('.mark-end',()=>markPoint('end'));
   q('.fly').addEventListener('click',e=>{
     if(e.detail!==0)return;
     const option=e.target.closest('.choice,.step-btn');if(option)insertHere(sourceItem(option))
   });
 }

 function paintEvents(a,row){
   const lane=row.querySelector('.sub-lane'),on=a.events.length>0;
   row.classList.toggle('has-events',on);
   if(!on){lane.replaceChildren();return}
   const scale=tw*zoom/duration;
   for(let i=0;i<a.events.length;i++){
     const event=a.events[i],editing=event.id===chosen&&a.id===active;
     let clip=lane.children[i];
     if(!clip||+clip.dataset.eid!==event.id){
       const old=clip;
       clip=document.createElement('button');clip.type='button';clip.className='evt '+event.kind;
       clip.dataset.eid=event.id;
       clip.innerHTML='<i class="edge left" data-edge="start"></i><span></span><i class="edge right" data-edge="end"></i>';
       clip.querySelector('span').textContent=event.name;
       if(old)old.replaceWith(clip);else lane.append(clip)
     }
     const x=px(event.start),w=spanOf(event)*scale;
     clip.style.left=x+'px';clip.style.width=Math.max(w,1)+'px';
     clip.classList.toggle('editing',editing);
     clip.classList.toggle('narrow',w<61);
     clip.setAttribute('aria-pressed',String(editing));
     clip.setAttribute('aria-label',event.name+' '+clock(event.start)+' – '+clock(event.end));
     // Guides belong to absolute track times. The module is only a clipping mask.
     if(event.kind!=='step'){
       const unit=(event.kind==='skill'?beat8():event.grid)*scale;
       clip.style.setProperty('--unit',unit+'px');
       clip.style.setProperty('--guide',((px(event.origin)-x)%unit)+'px');
     }
   }
   while(lane.children.length>a.events.length)lane.lastElementChild.remove();
 }
 function paintPath(g){
   const a=current(),e=selectedEvent();
   if(e?.kind!=='step'||playing)return;
   const [x,y]=stagePoint(stepStart(a,e)),[xx,yy]=stagePoint(e.to);
   g.save();g.setLineDash([5,4]);line(g,x,y,xx,yy,'#83deff',1.65);g.setLineDash([]);
   if(Math.hypot(xx-x,yy-y)>30){
     g.save();g.translate((x+xx)/2,(y+yy)/2);g.rotate(Math.atan2(yy-y,xx-x));
     polygon(g,[[6,0],[-4,-4],[-2,0],[-4,4]],'#ceefff');g.restore()
   }
   for(const [u,v,key,c] of [[x,y,'start','#ffa232'],[xx,yy,'end','#50ccff']]){
     oval(g,u,v,endpoint===key?14:10,endpoint===key?7:5,c,true,2);
     if(Math.hypot(xx-x,yy-y)>42||endpoint===key){
       g.font='12px var(--wb-type)';g.textAlign='center';g.fillStyle=c;
       g.fillText(key==='start'?'起':'终',u+(key==='start'?-22:22),v+4);
     }
   }
   g.restore();
 }
 // Derive the cue from the playhead, even after seeking or editing a clip.
 // Half-open intervals switch immediately when two events meet.
 function cueAt(events,t,bpm){
   let lo=0,hi=events.length;
   while(lo<hi){
     const m=(lo+hi)>>>1;
     if(events[m].start<=t)lo=m+1;else hi=m
   }
   const e=events[lo-1];
   if(!e||t>=e.end)return null;
   if(e.kind!=='skill')return {e,total:0,done:0};
   const rate=bpm/60;
   // Count a clipped final fraction once. Ignore numerical noise at an
   // integral beat and keep that last point on until the clip actually ends.
   const total=clamp(Math.ceil(spanOf(e)*rate-1e-6),1,32);
   const done=clamp(Math.floor((t-e.start)*rate+1e-8),0,total-1);
   return {e,total,done}
 }
 function overlap(a,b,margin=2){
   const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)+margin;
   if(w<=0)return 0;
   return w*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)+margin)
 }
 // Prefer directly above the head. Search adjacent positions only when
 // needed, retaining a leader to the performer in crowded formations.
 function cueBox(item,w,h,occupied){
   const cx=item.p.x,top=item.p.y-item.size,tx=cx-w/2,ty=top-h-4;
   let best=Infinity,box;
   function tryAt(x,y){
     const b={x:clamp(x,3,sw-w-3),y:clamp(y,2,sh-h-3),w,h};
     let cost=Math.abs(b.x-tx)+Math.abs(b.y-ty)*1.45+Math.max(0,Math.abs(b.x-tx)-w)*.8;
     if(cost>Math.max(100,w*1.6))cost*=2;
     if(cost>=best)return;
     for(const other of occupied){
       cost+=overlap(b,other,other.pad??2)*(other.weight||1)*4;
       if(cost>=best)return
     }
     best=cost;box=b
   }
   tryAt(tx,ty);
   if(best>.01){
     const x0=tx-w-3,x1=tx+w+3;
     // A short portrait stage has a full-width event inspector. Allow a cue
     // next to the performer just below that inspector, even on the back row.
     if(portrait){
       for(const o of occupied)if(o.w>sw*.8&&o.weight===3){
         const row=o.y+o.h+3;
         tryAt(tx,row);tryAt(x0,row);tryAt(x1,row)
       }
     }
     for(const b of occupied){
       if(b.y+b.h<ty-3||b.y>ty+h+3||Math.abs(b.x+b.w/2-cx)>w*1.9+b.w)continue;
       const gap=b.pad===0?1:3;
       tryAt(b.x-w-gap,ty);tryAt(b.x+b.w+gap,ty);
       if(ty>h*.65){
         // In a second row the spaces just below another label or between
         // two dancers can be a better fit than a remote free corner.
         if(b.weight===4){
           tryAt(tx,b.y+b.h+2);
           tryAt(b.x-w-2,b.y+b.h+2);
           tryAt(b.x+b.w+2,b.y+b.h+2)
         }else{
           tryAt(b.x-w-gap,ty+h*.25);
           tryAt(b.x+b.w+gap,ty+h*.25);
         }
       }
       tryAt(tx,b.y-h-3);
       if(ty>h+3){
         tryAt(b.x-w-2,2);
         tryAt(b.x+b.w+2,2)
       }
     }
     for(const offset of [0,-h-3,h*.45]){
       tryAt(x0,ty+offset);tryAt(x1,ty+offset);
       tryAt(tx,ty+offset)
     }
   }
   return box
 }
 function paintCues(g){
   const cues=[];
   for(const item of list){
     const cue=cueAt(item.a.events,position,tempo);
     if(cue)cues.push({item,...cue})
   }
   const logo=q('.brand');
   if(!cues.length){if(logo.hidden)logo.hidden=false;return}
   const compact=sh<148||sw<650;
   const normal=portrait ? (sh<200 ? .88 : 1) : (compact ? .9 : clamp(sw/860,1,1.30));
   const dense=cues.length>(portrait?3:5);
   const scale=dense?Math.min(normal,clamp(sw/(cues.length*103),.68,1.1)):normal;
   const occupied=list.map(({p,size})=>({x:p.x-size*.424,y:p.y-size,w:size*.848,h:size+15,weight:1.6,pad:0}));
   const info=q('.event-info');
   if(!portrait||info.hidden)occupied.push({x:4,y:portrait?10:sh*.05,w:108,h:24});
   if(!info.hidden)occupied.push({x:info.offsetLeft,y:info.offsetTop,w:info.offsetWidth,h:info.offsetHeight,weight:3});
   const brand=portrait?{x:sw*.5-63,y:10,w:126,h:31}:{x:sw*.5-sh*.32,y:sh*.045,w:sh*.64,h:sh*.15};
   let overlapsLogo=false;
   g.save();
   g.font='600 '+Math.max(10,Math.round(12.5*scale))+'px "Smiley Sans","WB Kana Support",sans-serif';
   g.textAlign='center';g.textBaseline='middle';
   for(const cue of cues){
     const {item,e,total}=cue,lines=Math.ceil(total/8);
     const titleH=18*scale,space=item.p.y-item.size-6-titleH;
     const dy=lines?clamp(space/lines,3.8*scale,6.1*scale):0;
     const w=Math.min(sw-6,Math.max(total?68*scale:42*scale,Math.min((dense?76:165)*scale,g.measureText(e.name).width+16*scale)));
     const h=titleH+lines*dy+(lines?2*scale:0);
     const box=cueBox(item,w,h,occupied);
     cue.box=box;cue.dy=dy;cue.titleH=titleH;
     occupied.push({...box,weight:4});
     if(overlap(box,brand)>0)overlapsLogo=true;
     const {x,y}=item.p,top=y-item.size;
     const anchor=clamp(x,box.x+5,box.x+box.w-5);
     cue.offset=Math.abs(x-box.x-box.w/2)>box.w*.33;
     if(cue.offset||Math.abs(top-box.y-h)>6){
       const ay=clamp(top,box.y+2,box.y+h);
       line(g,x,top,anchor,ay,'#031023',3);
       line(g,x,top,anchor,ay,hue(item.a.id),1.2)
     }
   }
   if(logo.hidden!==overlapsLogo)logo.hidden=overlapsLogo;
   for(const cue of cues)paintCue(g,cue,scale);
   g.restore()
 }
 function paintCue(g,{box,item,e,total,done,titleH,dy,offset},scale){
   const {x,y,w,h}=box,r=x+w,b=y+h,c=x+w/2;
   const color=e.kind==='step'?'#6cdeff':e.kind==='skill'?'#ffac49':'#ffce87';
   const contour=[[x+5,y],[r,y],[r,b-5],[r-5,b],[x,b],[x,y+5]];
   polygon(g,contour,'#061222f5');
   g.lineWidth=1;g.strokeStyle=color+'89';g.stroke();
   polygon(g,[[x,y+5],[x+5,y],[x+9,y],[x,y+9]],hue(item.a.id));
   const idWidth=offset?16*scale:0;
   if(offset){
     g.fillStyle=hue(item.a.id);
     g.fillText(pad(item.a.id),x+13*scale,y+titleH*.53,11*scale)
   }
   g.fillStyle=total?'#fff1d9':color;
   g.fillText(e.name,c+idWidth/2,y+titleH*.53,w-12*scale-idWidth);
   if(!total)return;
   // Eight quarter notes per row, read left-to-right, then top-to-bottom.
   // Keep the grid fixed as beats go dark, with a white current beat.
   const dx=7.25*scale,cols=Math.min(8,total);
   const x0=c-((cols-1)*dx+(cols>4?2*scale:0))/2;
   const radius=Math.min(2.15*scale,dy*.38);
   for(let i=0;i<total;i++){
     const col=i%8,cx=x0+col*dx+(col>=4?2*scale:0);
     const cy=y+titleH+(Math.floor(i/8)+.5)*dy;
     g.fillStyle=i<done?'#2d4155':i===done?'#fffdf4':color;
     g.beginPath();g.arc(cx,cy,radius*(i===done?1.13:1),0,Math.PI*2);g.fill()
   }
 }
 function eventBar(){
   if(!shown)return;
   const e=selectedEvent();
   q('.event-info').hidden=!e;root.classList.toggle('event-open',!!e);
   q('.remove').disabled=busy||!current()||!!e;
   if(!e)return;
   const step=e.kind==='step';
   q('.event-summary').textContent=e.name+'   '+fmt(spanOf(e))+'s';
   for(const key of ['start','end']){
     const b=q('.mark-'+key);b.hidden=!step;b.classList.toggle('on',key===endpoint)
   }
 }
 function stopEditing(){
   chosen=0;endpoint=null;
   if(!shown)return;
   eventBar();drawActors();for(const el of rows.querySelectorAll('.editing')){el.classList.remove('editing');el.setAttribute('aria-pressed','false')}
 }
 function focusEvent(a,id,zoomIn=true){
   pause();preview=null;endpoint=null;active=a.id;chosen=id;
   const e=selectedEvent();if(!e){stopEditing();return}
   position=e.start;
   if(zoomIn&&tw*zoom*spanOf(e)/duration<80){
     zoom=clamp(2**Math.ceil(Math.log2(126*duration/tw/spanOf(e))),1,zoomMax);
     scroll=clamp(position/duration*zoom-.26,0,zoom-1);
   }
   redrawTracks();eventBar();reveal();timeView();tools();save()
 }
 function markPoint(side){
   const event=selectedEvent();if(event?.kind!=='step')return;
   pause();endpoint=side;preview=null;position=event[side];
   if(px(position)<0||px(position)>tw){scroll=clamp(position/duration*zoom-.5,0,zoom-1);redrawTracks()}
   eventBar();timeView();save()
 }
 function eraseEvent(){
   const a=current(),e=selectedEvent();if(!e)return;
   pause();const before=snapshot();
   a.events.splice(a.events.indexOf(e),1);stopEditing();buildRows();remember(before)
 }

 const sourceItem=option=>option.classList.contains('step-btn')?{kind:'step',name:'步伐'}:choices[+option.dataset.index];
 function addEvent(a,range,item){
   const {start,end,len}=range,before=snapshot();
   const event={id:++eid,kind:item.kind,name:item.name,start,end,origin:start,grid:len/4};
   if(item.kind==='step'){event.to=asPoint(restPoint(a,start));a.fixed=true}
   if(item.kind==='custom')event.limit=len;
   if(item.kind==='skill')event.skillId=item.skillId;
   a.events.push(event);a.events.sort((l,r)=>l.start-r.start);
   closePop();buildRows();focusEvent(a,event.id,false);remember(before);
   if(end-start<len-.00001)tell('空位不足，已裁至 '+fmt(end-start)+' 秒');
   else if(item.kind==='step')tell('点起点或终点，再拖动舞台站位')
 }
 function insertHere(item){
   closePop();const a=current();
   if(!a){tell('请先新增打师',true);return}
   if(position<a.start||position>=a.end||a.events.some(e=>position>=e.start&&position<e.end)){
     tell('请将时间线移到打师在场的空位',true);return
   }
   const range=placement(a,position,item,true);
   if(range)addEvent(a,range,item);else tell('当前位置没有可用空位',true)
 }
 function capture(e,m){
   e.preventDefault();move=m;root.setPointerCapture(m.id);
 }
 function hold(m,callback){
   clearTimeout(holdTimer);
   holdTimer=setTimeout(()=>{if(move===m&&!m.moved)callback()},290)
 }
 function handlePress(e,m){
   const hit=e.target,option=hit.closest('.choice,.step-btn');
   if(option){
     m.kind='source';m.item=sourceItem(option);m.shelf=q('.shelf').scrollTop;
     m.originOption=option;option.classList.add('pressed');capture(e,m);
     hold(m,()=>{
       if(!actors.length){m.kind='cancel';closePop();tell('请先新增打师',true);return}
       m.kind='drop';m.here=true;closePop();pause();stopEditing();
       if(rows.clientHeight<rowH)reveal();
       q('.ghost').hidden=false;showGhost(m,m.x,m.y);
     });
     return true
   }
   if(menu)return true;
   if(busy)return false;
   let clip=hit.closest('.evt');
   // A four-beat clip may occupy only a few pixels in the full-song view.
   // Keep its drawn length exact. Give empty space near it to the closest clip.
   const track=hit.closest('.actor .lane');
   if(!clip&&track&&!hit.closest('.trim')){
     const layer=track.querySelector('.sub-lane'),at=point(e,layer);
     if(at.y>=-1&&at.y<=layer.clientHeight+3){
       let best=12;
       for(const el of layer.children){
         const x=el.offsetLeft,w=el.offsetWidth;
         if(x+w<0||x>tw)continue;
         const distance=Math.max(0,x-at.x,at.x-x-w);
         if(distance<best){best=distance;clip=el}
       }
     }
   }
   if(clip){
     const a=actors.find(a=>a.id===+clip.closest('.actor').dataset.id),eId=+clip.dataset.eid;
     const evt=a.events.find(c=>c.id===eId);if(!evt)return true;
     const editing=chosen===evt.id&&active===a.id;
     m.a=a;m.el=clip.closest('.actor');m.evt=evt;m.before=snapshot();
     m.start=evt.start;m.end=evt.end;m.side=editing?hit.dataset.edge:null;
     if(evt.kind==='step'){
       const x=point(e,clip).x,w=clip.offsetWidth,hitSize=Math.min(21,w*.28);
       if(x>=0&&x<=w)m.tapSide=x<hitSize?'start':x>w-hitSize?'end':null;
     }
     m.kind=m.side?'crop':'clip';
     capture(e,m);
     if(!m.side)hold(m,()=>{
       pause();preview=null;endpoint=null;active=a.id;chosen=evt.id;
       m.kind='slide';redrawTracks();eventBar();root.classList.add('sliding');
       tell(evt.name+'　'+clock(evt.start)+' — '+clock(evt.end))
     });
     return true
   }
   if(hit===humans&&endpoint&&selectedEvent()?.kind==='step'){
     const event=selectedEvent(),a=current(),pt=point(e,humans);
     m.kind='waypoint';m.before=snapshot();m.a=a;
     m.node=endpoint==='start'?stepStart(a,event):event.to;
     const [x,y]=stagePoint(m.node),near=Math.abs(pt.x-x)<32&&pt.y>y-65&&pt.y<y+20;
     m.dx=near?x-pt.x:0;m.dy=near?y-pt.y:0;
     capture(e,m);return true
   }
   return false
 }
 function showGhost(m,x,y){
   const ghost=q('.ghost');
   ghost.textContent=m.item.name+'   '+fmt(fullLength(m.item))+'s';
   ghost.style.left=clamp(x-ghost.offsetWidth/2,4,root.clientWidth-ghost.offsetWidth-5)+'px';
   ghost.style.top=Math.max(2,y-42)+'px';
   ghost.classList.toggle('step',m.item.kind==='step')
 }
 // Alignment is evaluated in screen pixels, independent of the song length.
 // Snapshot the targets once per drag. The current cursor follows the edit
 // and must never become a new target on every pointermove.
 const capturePx=9,releasePx=14;
 const denseTime=()=>tw*zoom/duration>=220;
 const preciseClock=t=>{
   const ms=Math.round(1000*t);
   return pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0')
 };
 const editTime=t=>denseTime()?preciseClock(t):clock(t);
 let lastTick=-Infinity;
 function tickSnap(){
   if(!shown||typeof window==='undefined')return;
   const now=performance.now();
   if(now-lastTick<65)return;
   lastTick=now;
   const cap=window.Capacitor;
   const web=()=>{try{navigator.vibrate?.(12)}catch{}};
   try{
     if(cap?.isNativePlatform?.()&&typeof cap.nativePromise==='function'){
       cap.nativePromise('WotaSnap','tick',{}).catch(web)
     }else web()
   }catch{web()}
 }
 function marksFor(m){
   const times=new Set([0,duration]);
   for(const a of actors){
     if(a!==m.a||m.kind!=='trim') {times.add(a.start);times.add(a.end)}
     for(const e of a.events)if(e!==m.evt){times.add(e.start);times.add(e.end)}
   }
   if(Number.isFinite(m.was)&&!(m.kind!=='drop'&&(m.was===m.start||m.was===m.end)))times.add(m.was);
   return [...times].sort((a,b)=>a-b)
 }
 function showMatch(m,hit){
   const prev=m.lock;
   m.lock=hit;
   if(!shown)return;
   const line=q('.snap-guide');
   if(!hit){
     if(prev)line.hidden=true;
     return
   }
   const x=clamp(px(hit.time),1,tw-2);
   line.style.transform='translate3d('+x+'px,0,0)';
   line.classList.toggle('flip',x>tw-115);
   line.hidden=false;
   if(!prev||Math.abs(prev.time-hit.time)>1e-8){
     line.firstElementChild.textContent='对齐　'+editTime(hit.time);
     tickSnap()
   }
 }
 function align(m,raw,lo,hi,len=0){
   const free=clamp(raw,lo,hi),scale=tw*zoom/duration;
   if(!m.marks)m.marks=marksFor(m);
   let best=null,dist=capturePx+1e-7;
   const check=(time,tail,limit)=>{
     const x=px(time),start=time-(tail?len:0);
     if(x<-.001||x>tw+.001||start<lo-1e-9||start>hi+1e-9)return;
     const d=Math.abs(start-free)*scale;
     if(d<limit){
       dist=d;best={time,tail,start:clamp(start,lo,hi)}
     }
   };
   if(m.lock)check(m.lock.time,m.lock.tail,releasePx+.000001);
   if(!best){
     for(const tail of len>0?[false,true]:[false]){
       const t=free+(tail?len:0),marks=m.marks;
       // Only the two neighbors can be the closest legal mark.
       let l=0,r=marks.length;
       while(l<r){const i=(l+r)>>>1;if(marks[i]<t)l=i+1;else r=i}
       if(l<marks.length)check(marks[l],tail,dist);
       if(l>0)check(marks[l-1],tail,dist);
     }
   }
   showMatch(m,best);
   return best?best.start:free
 }
 function moveSpan(m,x,lo,hi,len){
   const start=align(m,x,lo,Math.max(lo,hi-len),len);
   const target=m.lock?.tail?m.lock.time:start+len;
   return {start,end:Math.min(hi,target)}
 }
 function adjustActor(m,dx){
   const a=m.a,delta=(dx/tw+scroll-m.shift)*duration/zoom;
   const gap=Math.min(.1,duration),enter=m.side==='enter';
   const raw=(enter?m.start:m.end)+delta;
   const time=denseTime()?Math.round(raw*1000)/1000:raw;
   if(enter){
     a.start=align(m,time,0,Math.min(a.events[0]?.start??a.end,Math.max(0,a.end-gap)));
     position=a.start
   }else{
     a.end=align(m,time,Math.max(a.events.at(-1)?.end??a.start,Math.min(duration,a.start+gap)),duration);
     position=a.end
   }
   paintRow(a,m.el);timeView();
   tell(title(a.id)+(enter?'　Enter　':'　Quit　')+editTime(position))
 }
 function dropTarget(m,e){
   const pt=point(e,rows),x=point(e,q('.ruler .lane')).x;
   m.target=null;
   const box=q('.ghost');
   if(m.guide)m.guide.remove();
   if(x<0||x>tw||pt.y<0||pt.y>rows.clientHeight){showMatch(m,null);box.classList.remove('blocked');return}
   const i=Math.floor((pt.y+rows.scrollTop)/rowH),a=actors[i];
   if(!a){showMatch(m,null);return}
   if(m.dropRow!==a.id){showMatch(m,null);m.dropRow=a.id}
   const range=placement(a,seconds(x),m.item,false,capturePx*duration/zoom/tw);
   box.classList.toggle('blocked',!range);
   if(!range){showMatch(m,null);box.textContent='此处不可放置';return}
   const free=freeRange(a,range.start);
   if(free)Object.assign(range,moveSpan(m,range.start,free.lo,free.hi,spanOf(range)));
   m.target={a,range};box.textContent=title(a.id)+'   '+editTime(range.start)+' — '+editTime(range.end);
   const guide=m.guide=document.createElement('div');guide.className='drop-guide';
   guide.style.left=px(range.start)+'px';guide.style.width=(px(range.end)-px(range.start))+'px';
   guide.textContent=m.item.name;rows.children[i].querySelector('.lane').append(guide)
 }
 function autoPan(m,e){
   m.pointer={clientX:e.clientX,clientY:e.clientY};
   if(autoFrame)return;
   const scrollEdge=()=>{
     autoFrame=0;
     if(m!==move||!m.moved)return;
     const pt=point(m.pointer,q('.ruler .lane')),y=point(m.pointer,rows).y;
     let changed=false;
     if(m.kind==='drop'&&(y< -9||y>rows.clientHeight+9))return;
     if(m.kind==='drop'&&rows.scrollHeight>rows.clientHeight){
       const before=rows.scrollTop;
       rows.scrollTop+=y<9?-3:y>rows.clientHeight-9?3:0;
       if(rows.scrollTop!==before){changed=true;updateScroll()}
     }
     if(zoom>1&&(pt.x<15||pt.x>tw-15)){
       const before=scroll;scroll=clamp(scroll+(pt.x<15?-4:4)/tw,0,zoom-1);
       if(scroll!==before){redrawTracks();changed=true}
     }
     if(changed){
       if(m.kind==='drop')dropTarget(m,m.pointer);
       else if(m.kind==='trim')adjustActor(m,point(m.pointer,root).x-m.x);
       else adjustClip(m,point(m.pointer,root).x-m.x);
       autoFrame=requestAnimationFrame(scrollEdge)
     }
   };
   autoFrame=requestAnimationFrame(scrollEdge);
 }
 function adjustClip(m,dx){
   const {a,evt:e,start,end}=m;
   const len=end-start,delta=(dx/tw+scroll-m.shift)*duration/zoom;
   const max=maxLength(e),minimum=Math.min(minClip,len);
   if(m.kind==='crop'){
     const i=a.events.indexOf(e),left=a.events[i-1]?.end??a.start,right=a.events[i+1]?.start??a.end;
     if(m.side==='start')e.start=align(m,start+delta,Math.max(left,end-max),end-minimum);
     else e.end=align(m,end+delta,start+minimum,Math.min(right,start+max));
     position=e[m.side];
   }else{
     // Select the nearest gap large enough for the entire, unmodified clip.
     let lo=a.start,best=Infinity,gap=null,wanted=start+delta;
     for(const next of [...a.events,null]){
       if(next===e)continue;
       const hi=next?next.start:a.end;
       if(hi-lo+1e-8>=len){
         const x=clamp(wanted,lo,Math.max(lo,hi-len)),distance=Math.abs(wanted-x);
         if(distance<best){best=distance;gap={lo,hi,x}}
       }
       if(next)lo=next.end
     }
     if(gap)Object.assign(e,moveSpan(m,gap.x,gap.lo,gap.hi,len));
     else showMatch(m,null);
     a.events.sort((l,r)=>l.start-r.start);
     position=e.start
   }
   paintRow(a,m.el);eventBar();timeView();
   tell(editTime(e.start)+' — '+editTime(e.end)+'   '+fmt(spanOf(e))+'s')
 }
 function eventMotion(e,m,dx,dy){
   if(!['source','drop','clip','crop','slide','scrollShelf','waypoint','cancel'].includes(m.kind))return false;
   if(!m.moved&&Math.hypot(dx,dy)<5)return true;
   m.moved=true;clearTimeout(holdTimer);
   if(m.kind==='source'){m.kind='scrollShelf';m.originOption.classList.remove('pressed')}
   if(m.kind==='scrollShelf')q('.shelf').scrollTop=m.shelf-dy;
   if(m.kind==='clip'||m.kind==='crop'&&Math.abs(dy)>Math.abs(dx)*1.5&&!m.adjusting){
     m.kind='pan';m.vertical=zoom===1||Math.abs(dy)>Math.abs(dx);return false
   }
   if(m.kind==='drop'){
     m.here=false;showGhost(m,m.x+dx,m.y+dy);dropTarget(m,e);autoPan(m,e)
   }
   if(m.kind==='slide'||m.kind==='crop'){
     if(!m.adjusting){pause();preview=null;endpoint=null;m.adjusting=true}
     adjustClip(m,dx);autoPan(m,e);
   }
   if(m.kind==='waypoint'){
     const p=point(e,humans);m.a.fixed=true;
     placeOnStage(m.node,p.x+m.dx,p.y+m.dy)
   }
   return true
 }
 function eventRelease(e,m,cancel){
   clearTimeout(holdTimer);cancelAnimationFrame(autoFrame);autoFrame=0;
   m.originOption?.classList.remove('pressed');
   if(!['source','drop','clip','crop','slide','scrollShelf','waypoint','cancel'].includes(m.kind))return false;
   root.classList.remove('sliding');q('.ghost').hidden=true;m.guide?.remove();
   if(cancel === true){
     if(m.before){
       ({actors,active,seq,eid,chosen}=JSON.parse(m.before));position=m.was;
       endpoint=null;buildRows();timeView();save()
     }
     return true
   }
   if(m.kind==='source'||m.kind==='drop'&&m.here)insertHere(m.item);
   if(m.kind==='drop'&&!m.here){
     if(m.target)addEvent(m.target.a,m.target.range,m.item);
     else tell('请放入打师在场区间内的空位',true)
   }
   if(m.kind==='clip'){
     focusEvent(m.a,m.evt.id);
     if(m.tapSide)markPoint(m.tapSide)
   }
   if(m.kind==='waypoint'&&m.moved)remember(m.before);
   if(m.kind==='slide'||m.kind==='crop'){
     if(m.moved){
       m.a.events.sort((l,r)=>l.start-r.start);buildRows();remember(m.before);
     }else{
       focusEvent(m.a,m.evt.id);
       if(m.evt.kind==='step'&&m.side)markPoint(m.side)
     }
   }
   save();return true
 }

 // Keep the music under the midpoint of both fingers in either orientation.
 function zoomLabel(){
   const z=zoom<10?+zoom.toFixed(2):zoom<100?+zoom.toFixed(1):Math.round(zoom);
   q('.scale').textContent=z+'×';
   q('.minus').disabled=zoom<=1;q('.plus').disabled=zoom>=zoomMax;
 }
 function pinchDistance(a,b){return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))}
 function pairTouch(e,m){
   if(!m.laneTouch||e.pointerType!=='touch'||e.pointerId===m.id||busy||menu||!modal.hidden||
      !e.target.closest('.strip')||!tw)return;
   if(!['wave','pan','ruler','seek','rest','height','clip','trim','crop'].includes(m.kind))return;
   if(m.moved&&['trim','crop'].includes(m.kind))return;
   e.preventDefault();clearTimeout(holdTimer);
   if(m.kind==='height')setHeight(m.height);
   if(m.kind==='seek'||m.kind==='ruler'){
     if(!playing){position=m.was;m.resume=m.playing}
     endpoint=m.pointSide;eventBar();timeView()
   }
   m.kind='pinch';m.second=e.pointerId;
   root.setPointerCapture(m.second);
   m.b=point(e,q('.ruler .lane'));
   m.scale=zoom;m.base=scroll;
   m.distance=pinchDistance(m.a1,m.b);
   m.fixed=(scroll+(m.a1.x+m.b.x)/(2*tw))/zoom;
 }
 function drawPinch(m){
   m.frame=0;
   if(m!==move||m.kind!=='pinch')return;
   zoom=clamp(m.scale*pinchDistance(m.a1,m.b)/m.distance,1,zoomMax);
   if(zoom<1.002)zoom=1;
   scroll=clamp(m.fixed*zoom-(m.a1.x+m.b.x)/(2*tw),0,zoom-1);
   zoomLabel();redrawTracks()
 }
 function pinchMotion(e,m){
   if(e.pointerId===m.id)m.a1=point(e,q('.ruler .lane'));
   else if(e.pointerId===m.second)m.b=point(e,q('.ruler .lane'));
   else return true;
   if(m.kind==='rest')return true;
   if(m.kind!=='pinch')return false;
   if(!m.frame)m.frame=requestAnimationFrame(()=>drawPinch(m));
   return true
 }
 function finishPinch(e,m,cancel){
   if(e.pointerId!==m.id&&e.pointerId!==m.second)return;
   if(m.frame)cancelAnimationFrame(m.frame);
   if(m.kind==='pinch'){
     if(!cancel)drawPinch(m);
     else{zoom=m.scale;scroll=m.base;zoomLabel();redrawTracks()}
   }
   if(cancel||m.kind==='rest'){
     move=null;
     for(const id of [m.id,m.second])if(id!=null&&root.hasPointerCapture(id))root.releasePointerCapture(id);
     if(!cancel&&m.playing&&!playing&&m.resume)play();
     save();return
   }
   // Ignore the last finger until it lifts, but allow a second pinch straight
   // away. A pinch must never end in a seek, trim, insertion or drawer resize.
   if(e.pointerId===m.id){m.id=m.second;m.a1=m.b}
   m.kind='rest';m.second=null;
   if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId);
 }
 function dragStart(e){
   if(move){pairTouch(e,move);return}
   if(move||e.button!==0||!modal.hidden||!e.isPrimary)return;
   const hit=e.target, row=hit.closest('.actor'),edge=hit.closest('.trim');
   const p=point(e,root);
   const m={id:e.pointerId,x:p.x,y:p.y,height:dockH,top:rows.scrollTop,shift:scroll,screen:point(e,q('.ruler .lane')),moved:false,playing,was:position};
   if(e.pointerType==='touch'&&hit.closest('.strip .lane')&&!menu){
     m.laneTouch=true;m.a1=m.screen;m.pointSide=endpoint
   }
   if(handlePress(e,m))return;
   if(hit.closest('.grab'))m.kind='height';
   else if(busy)return;
   else if(zoom>1&&hit.closest('.ruler .lane')){m.kind='ruler';pause()}
   else if(hit.closest('.wave-box:not(.empty)'))m.kind='wave';
   else if(hit.closest('.ruler .lane')){m.kind='seek';pause();seek(seconds(m.screen.x))}
   else if(row){
     const a=actors.find(a=>a.id===+row.dataset.id);if(!a)return;
     m.a=a;m.el=row;m.kind=edge?'trim':'pan';m.side=edge?.classList.contains('enter')?'enter':'quit';
     m.start=a.start;m.end=a.end;m.before=snapshot();m.name=!!hit.closest('.names');
   }else if(hit===humans){
     const pt=point(e,humans);
     let nearest=null,dist=Infinity;
     for(const item of list){
       const {p,size}=item,dx=pt.x-p.x,dy=pt.y-p.y;
       if(Math.abs(dx)>Math.max(22,size*.47)||dy< -Math.max(32,size+5)||dy>18)continue;
       const d=dx*dx+(dy+.38*size)**2;
       if(d<=dist){nearest=item;dist=d}
     }
     if(!nearest)return;
     const a=nearest.a;
     m.kind='place';m.a=a;m.before=snapshot();m.node=restPoint(a,position);m.origin=stagePoint(m.node);
     pause();preview=null;select(a.id);
   }else return;
   e.preventDefault();move=m;
   root.setPointerCapture(m.id);
 }
 function dragMove(e){
   const m=move;if(!m)return;
   if(m.laneTouch&&pinchMotion(e,m))return;
   if(m.id!==e.pointerId)return;
   const p=point(e,root),dx=p.x-m.x,dy=p.y-m.y;
   if(eventMotion(e,m,dx,dy))return;
   if(!m.moved){
    if(Math.hypot(dx,dy)<6)return;
    m.moved=true;
    if(m.kind==='wave'){
      // Vertical swipes lift the drawer. Only horizontal scrubbing stops audio.
      if(Math.abs(dy)>Math.abs(dx))m.kind='height';
      else{m.kind='seek';pause()}
    }
    if(m.kind==='trim'&&Math.abs(dy)>Math.abs(dx)*1.25)m.kind='pan';
    if(m.kind==='pan')m.vertical=zoom===1||Math.abs(dy)>Math.abs(dx);
    if(m.kind==='trim'){pause();preview=null;select(m.a.id)}
   }
   if(m.kind==='ruler'){scroll=clamp(m.shift-dx/tw,0,zoom-1);redrawTracks()}
   if(m.kind==='height')setHeight(m.height-dy);
   if(m.kind==='seek')seek(seconds(m.screen.x+dx));
   if(m.kind==='pan'){
     if(m.vertical){rows.scrollTop=m.top-dy;updateScroll()}
     else{scroll=clamp(m.shift-dx/tw,0,zoom-1);redrawTracks()}
   }
   if(m.kind==='trim'){adjustActor(m,dx);autoPan(m,e)}
   if(m.kind==='place'){
     const a=m.node;m.a.fixed=true;
     placeOnStage(a,m.origin[0]+dx,m.origin[1]+dy)
   }
 }
 function dragEnd(e,cancel=false){
   const m=move;if(!m)return;
   if(m.kind==='pinch'||m.kind==='rest'){finishPinch(e,m,cancel);return}
   if(m.id!==e.pointerId)return;
   if(!cancel)dragMove(e);
   if(m.lock)showMatch(m,null);
   move=null;if(root.hasPointerCapture(m.id))root.releasePointerCapture(m.id);
   if(eventRelease(e,m,cancel))return;
   if(cancel){
     if(m.moved&&(m.kind==='trim'||m.kind==='place')){
      ({actors,active,seq,eid,chosen}=JSON.parse(m.before));position=m.was;buildRows();timeView()
     }
     if(m.kind==='height')setHeight(m.height);
     if(m.kind==='seek'||m.kind==='ruler'){scroll=m.shift;redrawTracks();seek(m.was);if(m.playing)play()}
     return
   }
   if(m.kind==='wave'&&!m.moved){m.kind='seek';pause();seek(seconds(m.screen.x))}
   if(m.kind==='height'&&!m.moved)setHeight(ratio>=.5?minH:maxH);
   if(m.kind==='ruler'&&!m.moved)seek(seconds(m.screen.x));
   if((m.kind==='seek'||(m.kind==='ruler'&&!m.moved))&&m.playing)play();
   if(m.kind==='pan'&&!m.moved){
     select(m.a.id);
     if(!m.name){pause();seek(seconds(m.screen.x))}
   }
   if(m.kind==='trim'){
     if(!m.moved){directions(m.a,m.side);return}
     clearTimeout(toastTimer);q('.float').hidden=true;
     remember(m.before);
     preview={id:m.a.id,side:m.side,at:performance.now()};requestDraw()
   }
   if(m.kind==='place'){
     if(m.moved)remember(m.before);
     const el=rows.querySelector('[data-id="'+m.a.id+'"]');
     if(el&&rows.clientHeight>=rowH)reveal()
   }
   save()
 }
 function toggle(){playing||pending?pause():play()}
 function onKey(e){
   if(!shown)return;
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();if(!backLayer())modal.hidden?exit():closePicker();return}
   if(e.target.closest?.('input,select,textarea')||!q('.pop').hidden)return;
   if(move)return;
   if((e.key==='Delete'||e.key==='Backspace')&&chosen){e.preventDefault();eraseEvent();return}
   if(e.key==='Tab'){
    const buttons=[...(modal.hidden?root:modal).querySelectorAll('button:not(:disabled)')].filter(el=>el.offsetWidth);
    const i=buttons.indexOf(document.activeElement);
    e.preventDefault();buttons[(i+buttons.length+(e.shiftKey?-1:1))%buttons.length]?.focus({preventScroll:true});return
   }
   if(!modal.hidden)return;
   if(e.target.closest?.('.grab')&&['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
    e.preventDefault();setHeight(e.key==='Home'?minH:e.key==='End'?maxH:dockH+(e.key==='ArrowUp'?rowH:-rowH));save();return
   }
   if(e.key===' '&&!e.target.closest?.('button')){e.preventDefault();toggle();return}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
     e.preventDefault();if(!busy)e.shiftKey?historyStep(redo,undo):historyStep(undo,redo);return
   }
   if(['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();pause();seek(position+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?1:.1));save()
   }
 }
 function bind(){
   const on=(sel,fn)=>q(sel).onclick=fn;
   bindEvents(on);
   on('.first-actor',addActor);on('.add',addActor);on('.remove',removeActor);on('.undo',()=>historyStep(undo,redo));on('.redo',()=>historyStep(redo,undo));
   on('.play',toggle);
   on('.home',()=>{pause();scroll=0;seek(0);redrawTracks();save()});
   on('.minus',()=>magnify(zoom/2));on('.plus',()=>magnify(zoom*2));
   on('.scale',()=>magnify(1));on('.fit',()=>magnify(1));
   on('.close',exit);
   const input=q('input[type=file]');
   for(const s of ['.load','.import','.master .names'])on(s,()=>{if(!busy)input.click()});
   input.onchange=()=>{const f=input.files[0];input.value='';if(f)load(f)};
   // Some WebViews retarget the synthetic click from a released trim handle
   // onto the newly displayed picker. Require a fresh press inside that picker.
   let pressed=null;
   modal.addEventListener('pointerdown',e=>{pressed=e.target.closest('button')||e.target},true);
   modal.addEventListener('pointercancel',()=>{pressed=null});
   modal.addEventListener('click',e=>{
    const same=pressed===(e.target.closest('button')||e.target);pressed=null;
    if(!same&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
   },true);
   on('.dismiss',closePicker);modal.onclick=e=>{if(e.target===modal)closePicker()};
   on('.grab',e=>{if(e.detail===0){setHeight(ratio>=.5?minH:maxH);save()}});
   rows.onclick=e=>{
    if(e.detail!==0)return;
    const row=e.target.closest('.actor');if(!row)return;
    const a=actors.find(x=>x.id===+row.dataset.id);if(!a)return;
    const clip=e.target.closest('.evt');
    if(clip){focusEvent(a,+clip.dataset.eid);return}
    if(e.target.closest('.trim'))directions(a,e.target.closest('.enter')?'enter':'quit');
    else select(a.id)
   };
   // Native touch targeting otherwise prefers the drawer button immediately
   // above the ruler. Keep both time surfaces independently hittable.
   for(const el of [q('.ruler .lane'),q('.wave-box')])el.addEventListener('click',()=>{});
   q('.wave-box').setAttribute('aria-label','主轨，单指定位，双指缩放');
   root.addEventListener('pointerdown',dragStart);
   root.addEventListener('pointermove',dragMove);
   root.addEventListener('pointerup',e=>dragEnd(e));
   root.addEventListener('pointercancel',e=>dragEnd(e,true));
   root.addEventListener('lostpointercapture',e=>dragEnd(e,true));
   root.addEventListener('contextmenu',e=>e.preventDefault());
   rack.addEventListener('wheel',e=>{
    e.preventDefault();
    if(move)return;
    if(e.ctrlKey||e.metaKey){magnify(zoom*(e.deltaY>0?.5:2));return}
    if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){scroll=clamp(scroll+(e.deltaX||e.deltaY)/tw,0,zoom-1);redrawTracks()}
    else{rows.scrollTop+=e.deltaY;updateScroll()}
   },{passive:false});
   window.addEventListener('resize',()=>{if(shown){cancelAnimationFrame(rotationFrame);rotationFrame=requestAnimationFrame(()=>{if(shown)layout()})}});
   window.visualViewport?.addEventListener('resize',sizePopup);
   window.visualViewport?.addEventListener('scroll',sizePopup);
   window.addEventListener('popstate',()=>{
    if(!shown)return;
    if(backLayer()){push();return}
    if(!modal.hidden){closePicker();push();return}
    returnByBack=false;leave()
   });
   document.addEventListener('visibilitychange',()=>{if(shown&&document.hidden)pause()});
   window.addEventListener('pagehide',()=>{if(shown)pause()});
 }
 function push(){try{history.pushState({wbDirector:true},'',location.href);returnByBack=true}catch{returnByBack=false}}
 function leave(){
   if(!shown)return;
   if(move)dragEnd({pointerId:move.id},true);
   closePop();stopEditing();pause();preview=null;save();cancelAnimationFrame(anim);anim=0;
   shown=false;root.hidden=true;modal.hidden=true;q('.float').hidden=true;
   document.documentElement.classList.remove('wbd-in');
   document.getElementById('app').removeAttribute('inert');
   window.removeEventListener('keydown',onKey,true);
   trigger?.focus({preventScroll:true})
 }
 function exit(){
   leave();
   if(returnByBack&&history.state?.wbDirector)history.back();
   returnByBack=false
 }
 return function openDirector(button,services){
   api=services;
   if(shown)return;
   if(!root){
     root=document.createElement('main');root.id='wbd';root.hidden=true;root.tabIndex=-1;
     root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','编排');
     root.innerHTML=shell;document.body.appendChild(root);
     scene=q('.scenery');humans=q('.people');rack=q('.dock');rows=q('.rows');modal=q('.shade');
     bind();restore();readLibrary()
   }
   trigger=button;shown=true;root.hidden=false;
   document.documentElement.classList.add('wbd-in');
   document.getElementById('app').setAttribute('inert','');
   window.addEventListener('keydown',onKey,true);root.focus({preventScroll:true});
   push();layout();revealOnOpen();
   if(!busy&&!audio&&currentKey)load(null,true)
 }
 function revealOnOpen(){
   const i=actors.findIndex(a=>a.id===active);
   if(i>=0&&rows.clientHeight>0)rows.scrollTop=clamp(i*rowH,0,rows.scrollHeight-rows.clientHeight);
   updateScroll()
 }
})();
export {openDirector};

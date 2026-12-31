import {wbPulse} from '../wb-pulse/pulse.js';
import {wbMotion} from './motion.js';
import {wbDrum} from './kick.js';
/* WotaBox FX 24. Navigation and live home controls share the mounted player,
   metronome, catalog and editors. Nothing is reloaded when switching tabs. */
export function startWotaShell(api,links){
 const {watch,metro:m,player:p,editor,scan}=api;
 const $=s=>document.querySelector(s);
 const read=(k,alt)=>{try{return JSON.parse(localStorage.getItem(k))??alt}catch{return alt}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const ids={
  home:['首页','home'],metronome:['节拍器','practice','速度 节奏 节拍器 预备拍 重音'],
  player:['音乐播放','practice','音乐播放器 导入音频 变速 AB 循环 切片'],
  bpm:['BPM 测试','practice','测速 自动测试 手动测试 手机内音 后台音乐 听歌 跟拍 测拍'],
  video:['视频对比','practice','视频对比器 链接解析 合集 选集 下载结果 镜像 教学'],
  waza:['技图鉴','library','动作 图鉴 资料 招式'],favorites:['收藏夹','library','收藏 已习得'],
  pool:['个人技池','library','掌握 已上手'],director:['编排','arrange','高级编排 舞台 时间轴 草稿 步伐 打师 事件 站位'],
  backup:['数据备份','more','导入 导出 恢复'],
  options:['偏好设置','more','设置 首页 常用 律动'],upcoming:['开发计划','more','光棒 地图']
 };
 const navs={home:'首页',practice:'练习',library:'技库',arrange:'编排',more:'更多'};
 const groups={practice:['metronome','player','bpm','video'],library:['waza','favorites','pool'],
  more:['options','backup','upcoming']};
 const paths={
  home:'M3 10.1 12 3l9 7.1v9a2 2 0 0 1-2 2h-4.5v-6a1 1 0 0 0-1-1h-3a1 1 0 0 0-1 1v6H5a2 2 0 0 1-2-2Z',
  practice:'M2.5 10v4M7.2 6v12M12 2.7v18.6M16.8 7v10M21.5 9.5v5',
  library:'M3 4h4v16H3zM10 4h3v16h-3zM15.5 5.2l3.2-.7L22 19l-3.2.7z',
  arrange:'M3 5.5h8v4H3zM13 14h8v4h-8zM15 7.5h6M3 16h6M11 3v18',
  more:'M3 5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM14 5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2ZM3 16a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM14 16a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2Z',
  player:'M10 17V5l10-2v12M10 8l10-2M10 17c0 3.8-7 5.3-7 1.5 0-3.2 7-5 7-1.5Zm10-2c0 3.8-7 5.3-7 1.5 0-3.2 7-5 7-1.5Z',
  video:'M3 6h13v13H3zM16 10l5-3v11l-5-3M9 6v13',
  waza:'M12 6C9 4.1 5 4 2.5 5v14c3-1 6-1 9.5 1 3.5-2 6.5-2 9.5-1V5C19 4 15 4.1 12 6Zm0 0v14M6 9h2.5M6 12.5h2.5',
  favorites:'M12 2.8 15 9l6.8.8-4.9 4.8 1.2 6.7L12 18l-6.1 3.3 1.2-6.7-4.9-4.8L9 9Z',
  pool:'M12 2.5 22 8l-10 5.5L2 8ZM2 12.2l10 5.5 10-5.5M2 16.4l10 5.5 10-5.5',
  director:'M4 3h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 16H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 3ZM10 7l4.8 2.5L10 12zM12 16v5m-5 0h10',
  backup:'M3 6c0-4 18-4 18 0s-18 4-18 0v12c0 4 18 4 18 0V6M3 12c0 4 18 4 18 0',
  metronome:'M9 3h6l5 18H4zM8 17h8m-4 0 8-13m-4 4 2 1',
  bpm:'M2 12h5l3-9 4 18 3-9h5',upcoming:'M6 21V4q4-3 8-1t7 0v10q-3 2-7 0t-8 1',
  history:'M3 5v5h5m-5 0a9 9 0 1 1 1.9 8M12 7v5l3 2',
  options:'M3 6h6m4 0h8M3 17h10m4 0h4M9 6a2.3 2.3 0 1 1 4.6 0A2.3 2.3 0 1 1 9 6Zm3.5 11a2.3 2.3 0 1 1 4.6 0 2.3 2.3 0 1 1-4.6 0Z',
  search:'M18 10.7a7.3 7.3 0 1 1-14.6 0 7.3 7.3 0 0 1 14.6 0Zm-2.1 5.2 5 5',
  next:'m9 6 6 6-6 6',back:'m14 5-7 7 7 7',close:'M6 6l12 12M6 18 18 6',
  up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  jump:'M6 18 18 6M6 6h12v12',play:'M7 4.6a1 1 0 0 1 1.5-.85l12 7.4a1 1 0 0 1 0 1.7l-12 7.4A1 1 0 0 1 7 19.4Z',
  stop:'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  pause:'M6 5h4v14H6zM14 5h4v14h-4z',
  edit:'M4 20l5.2-1 11-11a1.5 1.5 0 0 0 0-2l-2.3-2.3a1.5 1.5 0 0 0-2 0l-11 11ZM14 6l4 4',
  sound:'M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18 5a9.5 9.5 0 0 1 0 14'
 };
 const icon=(name,size=22)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','stop','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
 const esc=x=>String(x??'').replace(/[&<>"']/g,s=>'&#'+s.charCodeAt(0)+';');
 const ib=(action,k,label)=>`<button data-do="${action}" class="wb-ib" aria-label="${label}">${icon(k,20)}</button>`;
 const ticks=Array.from({length:29},(_,i)=>`<path d="M66 4v${i%4?3:6}" transform="rotate(${(i-14)*3.9} 66 90)" />`).join('');
 const metArt=`<svg class="wb-art" viewBox="0 0 130 112" aria-hidden="true">
 <defs><linearGradient id="wa1" x2=".85" y2="1"><stop stop-color="#ffce80"/><stop offset=".37" stop-color="#ff8b27"/><stop offset="1" stop-color="#ac390b"/></linearGradient><linearGradient id="wa2" x2="0" y2="1"><stop stop-color="#552d1c"/><stop offset="1" stop-color="#211815"/></linearGradient></defs>
 <g fill="none" stroke="#fd8e46" stroke-opacity=".66" stroke-width="1.3">${ticks}<path d="M4 41Q63-27 125 41" opacity=".32"/></g>
 <path fill="#632508" d="M59 23h21l26 83-19 6-22-11z"/><path fill="url(#wa1)" d="M55 23h20l17 82H31z"/>
 <path fill="url(#wa2)" d="M57 30h14l13 61H40z"/><path fill="#ffb057" d="M54 23h22l1 5H53z"/>
 <path stroke="#e99646" stroke-width="1.6" d="M62 36h5m-6 6h7m-8 6h7m-8 6h9m-10 6h10m-11 6h11m-12 6h14"/>
 <path d="M30 101h63v9H27z" fill="#ff922a"/><path d="M93 101l12-3 3 10-15 2" fill="#a93809"/>
 <g transform="rotate(31 62 87)"><path d="M62 12V87" stroke="#fff4cc" stroke-width="3"/><rect x="56" y="35" width="12" height="13" rx="1" fill="#ffcc72"/><path d="M56 46h12" stroke="#eb7526" stroke-width="3"/></g>
 <circle cx="62" cy="87" r="6" fill="#211915" stroke="#ffbf59" stroke-width="2"/></svg>`;
 const waveArt=`<svg viewBox="0 0 138 110" class="wb-art" aria-hidden="true">
 <defs><linearGradient id="wbwave" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="#0067da"/><stop offset=".36" stop-color="#29baff"/><stop offset=".57" stop-color="#99f7ff"/><stop offset=".72" stop-color="#1bbcff"/><stop offset="1" stop-color="#0271e0"/></linearGradient></defs>
 <g stroke="#199afa" fill="none" opacity=".35"><circle cx="79" cy="61" r="52" stroke-dasharray="1 3.5" stroke-width="4"/><circle cx="79" cy="61" r="44"/><circle cx="79" cy="61" r="32" opacity=".43"/><path d="M79 0v110M8 61h130" stroke-dasharray="2 4"/></g>
 <path stroke="url(#wbwave)" stroke-width="3.3" stroke-linecap="round" d="${[2,5,9,5,3,7,16,24,14,9,13,27,40,30,17,10,7,13,20,29,21,8,4,8,12,5,2].map((h,i)=>'M'+(7+i*5)+' '+(61-h)+'v'+(2*h)).join('')}"/>
 </svg>`;
 const home=`<section class="wb-home">
 <div class="wb-console">
  <div class="wb-hint"><i></i><span id="wb-tempo-label">练习速度</span></div>
  <div class="wb-face">
   <label class="wb-digits"><input id="wb-number" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="首页 BPM" spellcheck="false"><span>BPM${icon('edit',14)}</span></label>
   <button class="wb-go" data-do="tick" aria-label="启动节拍器">${icon('play',31)}</button>
  </div>
  <div id="wb-meter" aria-hidden="true">${Array.from({length:4},()=>'<div>'+'<i></i>'.repeat(8)+'</div>').join('')}</div>
  <div class="wb-meter-text"><span id="wb-count"></span><span id="wb-cycle"></span></div>
  <p id="wb-risk" role="status" hidden></p>
 </div>
 <div class="wb-pair">
  <button data-go="metronome"><strong>节拍器</strong>${icon('jump',18)}<small id="wb-metro-meta"></small>${metArt}</button>
  <button data-go="bpm"><strong>BPM 测试</strong>${icon('jump',18)}<small id="wb-scan-meta">自动 / 手动</small>${waveArt}</button>
 </div>
 <div class="wb-lookup"><button data-do="search">${icon('search',21)}搜索功能或技名</button><button data-do="all" aria-label="全部功能">${icon('more',18)}全部</button></div>
 <div class="wb-sub"><h2>常用</h2><button data-do="manage">管理${icon('next',15)}</button></div>
 <div class="wb-favs"></div>
 </section>`;
 const host=$('#app .page'),head=document.createElement('div'),foot=document.createElement('div');
 head.className='wbx wb-ui';foot.className='wbx wb-foot';
 head.innerHTML=`<header class="wb-bar">
 <button class="wb-brand" data-go="home" aria-label="WotaBox 首页"></button>
 <div class="wb-page-title" hidden>${ib('home','back','返回首页')}<h1></h1></div>
 <div class="wb-commands"><button id="wb-pulse-stop" data-do="tick" aria-label="停止节拍器" hidden>${icon('stop',13)}<span></span></button>
 ${ib('history','history','最近使用')}${ib('search','search','搜索')}${ib('options','options','偏好设置')}</div></header>${home}
 <div class="wb-tabs" hidden></div>

 <section class="wb-pref" hidden></section>`;
 foot.innerHTML=`<div class="wb-now" hidden><button data-go="player">${icon('player',20)}<span></span><small></small></button>${ib('music','play','播放音乐')}${ib('hideMusic','close','收起播放条')}<i></i></div>
 <nav aria-label="主导航">${Object.entries(navs).map(([k,n])=>`<button data-nav="${k}"><span>${icon(k,22)}</span>${n}</button>`).join('')}</nav>`;
 host.prepend(head);host.append(foot);
 const panels=new Map([...host.children].filter(el=>el.dataset.wb).map(el=>[el.dataset.wb,el]));
 const panel=id=>panels.get(id==='pool'?'favorites':id);
 const tabs=head.querySelector('.wb-tabs'), prefs=head.querySelector('.wb-pref');
 const nav=[...foot.querySelectorAll('nav button')];
 const now=foot.querySelector('.wb-now'), song=now.querySelector('span'), transport=now.querySelector('.wb-ib');
 const clock=now.querySelector('small'), progress=now.querySelector('i');
 const setText=(el,value)=>{if(el.textContent!==String(value))el.textContent=value};
 let activePanel, initialized=false;
 const sheet=document.createElement('dialog');sheet.className='wbx wb-sheet';$('#app').append(sheet);
 const motion=wbMotion(host,foot,sheet);
 const volume=document.createElement('label');
 volume.className='wb-level';
 volume.innerHTML=`<span>底鼓音量</span><input type="range" min="0" max="100" step="1" aria-label="底鼓音量"><output></output>`;
 const knob=volume.querySelector('input'),pct=volume.querySelector('output');
 function updateVolume(v){
   wbDrum.set(v);
   knob.value=String(wbDrum.volume);
   pct.value=wbDrum.volume+'%';
   knob.setAttribute('aria-valuetext',pct.value);
   knob.style.setProperty('--wb-vol',pct.value)
 }
 updateVolume(read('wota:kick:volume',90));
 knob.addEventListener('input',()=>updateVolume(knob.value));
 knob.addEventListener('change',()=>write('wota:kick:volume',wbDrum.volume));
 panel('metronome').querySelector('.options').append(volume);
 const basePins=['player','waza','pool','director'],valid=k=>Object.hasOwn(ids,k)&&k!=='home';
 const normalizeShortcuts=values=>[...new Set(values.map(k=>k==='choreo'?'director':k).filter(valid))].slice(0,8);
 let saved=read('wota:ui13:pins',basePins);
 let pins=Array.isArray(saved)?normalizeShortcuts(saved):basePins;
 if(!pins.length)pins=[...basePins];
 let recent=read('wota:ui13:recent',[]);recent=Array.isArray(recent)?normalizeShortcuts(recent):[];
 let lights=read('wota:ui13:lights',true)!==false;
 let route='home',area='home',mode='',pending=[],dismissMusic=false,returnFocus, sheetType='';
 const remembered={practice:'metronome',library:'waza',more:'options'};
 const labels=new Map([...head.querySelectorAll('[id^=wb-]')].map(el=>[el.id.slice(3),el]));
 const v=id=>labels.get(id);
 const buttons=(keys,cls='')=>keys.map(k=>`<button class="${cls}" data-go="${k}"><span>${icon(k,25)}</span>${ids[k][0]}</button>`).join('');
 function showPins(){$('.wb-favs').innerHTML=buttons(pins)}
 function record(k){if(!valid(k)||recent[0]===k)return;recent=[k,...recent.filter(id=>id!==k)].slice(0,8);write('wota:ui13:recent',recent)}
 const number=v('number'),segments=[...document.querySelectorAll('#wb-meter i')];
 for(const [name,fn] of Object.entries({focus:editor.focus,input:editor.input,compositionend:editor.input,blur:editor.finish,keydown:editor.key}))number.addEventListener(name,fn);
 function digits(){
   const value=editor.draft.value;
   if(number.value!==value)number.value=value;
   const width=Math.max(2,value.replace('.','').length)+(+value.includes('.')*.48);
   number.parentElement.style.setProperty('--chars',width);
   number.classList.toggle('hot',m.bpm.value>200);
   const msg=editor.warning.value||(m.bpm.value>200?api.warning:'');
   v('risk').hidden=!msg;v('risk').textContent=msg
 }
 function live(){
   const run=m.running.value;
   const stop=v('pulse-stop');
   const show=run&&area!=='home'&&route!=='metronome';
   if(stop.hidden===show)stop.hidden=!show;
   if(show)setText(stop.querySelector('span'),m.bpm.value);
   if(area!=='home')return;
   const i=m.beat.value,beat=run&&i>=0?i%32:-1;
   setText(v('tempo-label'),run?i<0?'预备 '+(-i)+' 拍':'节拍器运行中':'练习速度');
   setText(v('count'),beat<0?(m.count.value?'预备 '+m.count.value+' 拍':'无预备拍'):'第 '+(1+Math.floor(beat/8))+' 个八拍');
   setText(v('cycle'),beat<0?'4 × 8 拍':(beat%8+1)+' / 8 拍');
   const meter=v('meter');
   meter.classList.toggle('running',run);
   for(let j=0;j<segments.length;j++){
    const state=j===beat?'current':j<beat?'past':'';
    if(segments[j].className!==state)segments[j].className=state
   }
   const go=$('.wb-go');
   if(go.dataset.on!==String(run)){
    go.dataset.on=run;go.setAttribute('aria-label',run?'停止节拍器':'启动节拍器');go.innerHTML=icon(run?'stop':'play',31);
   }
   setText(v('metro-meta'),m.accent.value?'重拍开启':'重拍关闭');
 }
 function result(){
   const x=scan.result.value;
   v('scan-meta').textContent=x?Number(x).toFixed(2)+' BPM':['analyzing','decoding'].includes(scan.status.value)?'分析中…':'自动 / 手动';
   v('scan-meta').classList.toggle('hot',+x>200)
 }
 function player(){
   const show=route!=='player'&&p.hasAudio.value&&!dismissMusic;
   if(now.hidden===show){
     now.hidden=!show;
     host.classList.toggle('wb-mini',show);
   }
   if(!show)return;
   setText(song,p.fileName.value);
   const playing=p.isPlaying.value;
   if(transport.dataset.playing!==String(playing)){
     transport.dataset.playing=playing;
     transport.setAttribute('aria-label',playing?'暂停音乐':'播放音乐');
     transport.innerHTML=icon(playing?'pause':'play',18);
   }
   time()
 }
 function time(){
   if(now.hidden)return;
   setText(clock,p.fmtTime(Math.floor(p.position.value)));
   progress.style.transform='scaleX('+(p.position.value/(p.duration.value||1))+')'
 }
 function pref(){
   prefs.innerHTML=`<h2>外观与操作</h2><div class="wb-box">
    <button data-do="lights" role="switch" aria-checked="${lights}">${icon('practice')}音乐背景律动<i class="wb-switch"></i></button>
    <button data-do="manage">${icon('more')}常用功能管理${icon('next',18)}</button>
    <button data-do="history">${icon('history')}最近使用${icon('next',18)}</button>
   </div><h2>工具</h2><div class="wb-box">
   <button data-go="backup">${icon('backup')}数据备份${icon('next',18)}</button>
   <button data-go="upcoming">${icon('upcoming')}开发计划${icon('next',18)}</button></div>
   <div class="wb-ver">WOTABOX FX 24</div>`
 }
 function go(k,historyMode='push'){
   if(!ids[k])return;
   if(k==='director'){visit(k);return}
   if(initialized&&k===route){
     if(k==='backup')api.refreshBackup();
     if(historyMode!=='none')window.scrollTo(0,0);
     return
   }
   const from=area,oldRoute=route;
   if(route==='bpm'&&k!=='bpm')scan.cancelListening();
   if(route==='video'&&k!=='video')panel('video').dispatchEvent(new Event('wb-leave-video'));
   route=k;area=ids[k][1];if(area!=='home')remembered[area]=k;
   if(!initialized||from!==area){
     host.dataset.area=area;
     const atHome=area==='home';
     $('.wb-home').hidden=!atHome;$('.wb-page-title').hidden=atHome;$('.wb-brand').hidden=!atHome;
     $('.wb-bar [data-do=history]').hidden=!atHome;
     $('.wb-bar [data-do=options]').hidden=area==='more';
     $('.wb-bar [data-do=search]').hidden=atHome;
     $('.wb-page-title h1').textContent=navs[area];
     for(const el of nav){
       if(!initialized||el.dataset.nav===from||el.dataset.nav===area)
         el.setAttribute('aria-current',el.dataset.nav===area?'page':'false')
     }
     tabs.hidden=atHome;
     tabs.innerHTML=atHome?'':groups[area].map(id=>`<button data-go="${id}" aria-pressed="${k===id}">${({player:'播放器',video:'视频对比',options:'偏好设置'})[id]||ids[id][0]}</button>`).join('');
     initialized=true
   }else{
     for(const tab of tabs.children){
       if(tab.dataset.go===oldRoute||tab.dataset.go===k)
         tab.setAttribute('aria-pressed',String(tab.dataset.go===k))
     }
   }
   if(k==='options'||oldRoute==='options')prefs.hidden=k!=='options';
   if(k==='options'&&!prefs.firstChild)pref();
   if(k==='backup')api.refreshBackup();
   if(k==='favorites'||k==='pool')api.collection.value=k==='pool'?'pool':'collections';
   const next=panel(k);
   if(next!==activePanel){
     activePanel?.classList.remove('wb-admit');
     next?.classList.add('wb-admit');
     activePanel=next
   }
   if(k==='player')dismissMusic=false;
   record(k);live();player();
   motion.change(oldRoute,k,from,area,groups[area]);
   if(historyMode!=='none'){
     try{
       const state={wbPage:k};
       if(k==='home'&&historyMode==='push'&&history.state?.wbPage&&history.state.wbPage!=='home')history.back();
       else if(historyMode==='replace'||k==='home'||history.state?.wbPage!=='home')history.replaceState(state,'');
       else history.pushState(state,'')
     }catch{}
   }
   window.scrollTo(0,0);
   if(k==='player')requestAnimationFrame(()=>{if(k===route)window.dispatchEvent(new Event('resize'))})
 }
 function visit(k,btn){
   if(k==='director'){
     if(route==='video')panel('video').dispatchEvent(new Event('wb-leave-video'));
     if(route==='bpm')scan.cancelListening();
     record(k);
     api.openStage(btn?.isConnected&&!btn.closest('dialog')?btn:$('.wb-foot [data-nav=arrange]'));return
   }
   go(k)
 }
 function row(k,extra=''){return `<button data-go="${k}" class="wb-result">${icon(k,20)}${ids[k][0]}${extra||icon('next',16)}</button>`}
 const skillIndex=api.skills.map((s,i)=>({s,i,txt:s.searchText}));
 function search(){
   const str=$('.wb-query').value.trim().normalize('NFKC').toLowerCase();
   const keys=Object.keys(ids).filter(k=>valid(k)&&ids[k].join(' ').toLowerCase().includes(str));
   const matched=str?skillIndex.filter(e=>e.txt.includes(str)):[];
   const out=sheet.querySelector('.wb-results');
   out.onscroll=null;
   out.innerHTML=(!str?'<h3>全部功能</h3>':keys.length?'<h3>功能</h3>':'')+keys.map(k=>row(k)).join('')+
    (matched.length?`<h3>技图鉴　${matched.length}</h3>`:'')+
    (!keys.length&&!matched.length?'<p class="wb-empty">没有匹配的功能或技</p>':'');
   out.scrollTop=0;
   let shown=0;
   function append(){
     const rows=matched.slice(shown,shown+60);
     out.insertAdjacentHTML('beforeend',rows.map(({s,i})=>`<button class="wb-result" data-skill="${i}">${icon('waza',19)}<span>${esc(s.nameZh||s.nameJa)}<small>${esc([s.nameJa!==s.nameZh&&s.nameZh?s.nameJa:'',s.series].filter(Boolean).join('　'))}</small></span>${icon('next',16)}</button>`).join(''));
     shown+=rows.length;
     if(shown>=matched.length)out.onscroll=null
   }
   if(matched.length){
     out.onscroll=()=>{if(out.scrollHeight-out.scrollTop-out.clientHeight<480)append()};
     append()
   }
 }
 function arrange(){
  const others=Object.keys(ids).filter(k=>valid(k)&&!pending.includes(k)&&k!=='options');
  $('.wb-results').innerHTML=`<h3>已选　${pending.length} / 8</h3>`+pending.map((k,i)=>`<div class="wb-sort">${icon(k,19)}<span>${ids[k][0]}</span>
    <button data-up="${i}" aria-label="上移${ids[k][0]}" ${i?'':'disabled'}>${icon('up',17)}</button>
    <button data-down="${i}" aria-label="下移${ids[k][0]}" ${i===pending.length-1?'disabled':''}>${icon('down',17)}</button>
    <button data-remove="${k}" aria-label="移除${ids[k][0]}" ${pending.length===1?'disabled':''}>${icon('minus',19)}</button></div>`).join('')+
    '<h3>可添加</h3>'+others.map(k=>`<button class="wb-result" data-add="${k}" ${pending.length===8?'disabled':''}>${icon(k,19)}${ids[k][0]}${icon('plus',18)}</button>`).join('')
 }
 function closeSheet(animate=false){
   if(animate&&sheet.open){motion.dismiss(()=>closeSheet());return}
   motion.cancelExit();
   if(sheet.open)sheet.close();
   sheet.replaceChildren();
   document.documentElement.classList.remove('wb-sheet-open');
   sheetType='';returnFocus?.focus?.({preventScroll:true})
 }
 function popup(type,btn){
   if(sheet.open)closeSheet();
   returnFocus=btn;sheetType=type;
   const look=type==='search'||type==='all';
   sheet.innerHTML=`<div class="wb-dialog-top"><h2>${look?'搜索':type==='manage'?'管理常用':'最近使用'}</h2>${ib('close','close','关闭')}</div>
    ${look?`<label class="wb-query-box">${icon('search',20)}<input type="search" class="wb-query" placeholder="功能、技名、系列或罗马音" aria-label="搜索关键词" autocomplete="off"></label>`:''}
    <div class="wb-results"></div>${type==='manage'?'<div class="wb-commit"><button data-do="defaults">恢复默认</button><button data-do="save">保存</button></div>':''}`;
   if(look){$('.wb-query').oninput=search;search()}
   if(type==='manage'){pending=[...pins];arrange()}
   if(type==='history')$('.wb-results').innerHTML=recent.length?recent.map(k=>row(k)).join('')+'<button data-do="clear" class="wb-clear">清空记录</button>':'<p class="wb-empty">使用过的工具会显示在这里</p>';
   sheet.setAttribute('aria-label',$('.wb-dialog-top h2').textContent);
   document.documentElement.classList.add('wb-sheet-open');
   sheet.showModal();motion.popup();if(type==='search')$('.wb-query').focus()
 }
 sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet(true)});
 sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom)closeSheet(true)}});
 function handle(ev){
   const b=ev.target.closest('button');
   if(!b||b.disabled)return;
   const d=b.dataset;
   if(d.nav==='arrange'){visit('director',b);return}
   if(d.nav){go(d.nav==='home'?'home':remembered[d.nav]);return}
   if(d.go){if(sheet.open)closeSheet();if(b.closest('.wb-tabs'))go(d.go);else visit(d.go,b);return}
   if(d.skill!=null){
    const skill=api.skills[+d.skill];closeSheet();api.readSkill(skill);go('waza');
    requestAnimationFrame(()=>{const row=panel('waza').querySelector('.item.open');if(row)row.scrollIntoView({block:'nearest'})});return
   }
   if(d.add||d.remove||d.up!=null||d.down!=null){
     if(d.add&&pending.length<8)pending.push(d.add);
     if(d.remove&&pending.length>1)pending=pending.filter(k=>k!==d.remove);
     if(d.up!=null||d.down!=null){const i=Number(d.up??d.down),j=d.up!=null?i-1:i+1;[pending[i],pending[j]]=[pending[j],pending[i]]}
     arrange();return
   }
   const op=d.do;
   if(['search','all','manage','history'].includes(op)){popup(op,b);return}
   if(op==='tick'){if(!m.running.value)record('metronome');m.toggle()}
   if(op==='music')p.toggle();
   if(op==='hideMusic'){dismissMusic=true;player()}
   if(op==='options'||op==='home')go(op);

   if(op==='lights'){lights=!lights;write('wota:ui13:lights',lights);document.body.classList.toggle('wb-still',!lights);wbPulse.setEnabled(lights);b.setAttribute('aria-checked',String(lights))}
   if(op==='close')closeSheet(true);
   if(op==='defaults'){pending=[...basePins];arrange()}
   if(op==='save'){pins=[...pending];write('wota:ui13:pins',pins);showPins();closeSheet(true)}
   if(op==='clear'){recent=[];write('wota:ui13:recent',recent);closeSheet(true)}
 }
 for(const root of [head,foot,sheet])root.addEventListener('click',handle);
 // Dispatch in the new navigation without the old accordion's delayed auto-scroll.
 window.addEventListener('wota:open-panel',e=>{if(valid(e.detail))go(e.detail)},true);
 window.addEventListener('popstate',e=>{
   if($('#wbd:not([hidden])'))return;
   if(sheet.open){closeSheet();if(route!=='home')try{history.pushState({wbPage:route},'')}catch{};return}
   if(e.state?.wbPage)go(e.state.wbPage,'none')
 });
 const obs=new MutationObserver(()=>{

   const el=$('#wbd');if(el&&!el.dataset.shellAware){
     el.dataset.shellAware='1';
     new MutationObserver(()=>{if(el.hidden)motion.restore()}).observe(el,{attributes:true,attributeFilter:['hidden']});
   }
 });
 obs.observe(document.body,{childList:true});
 links.tapVisible=()=>route==='bpm'&&!sheet.open&&!$('#wbd:not([hidden])');
 watch([editor.warning,editor.draft,m.bpm],digits);
 watch([m.beat,m.running,m.count,m.accent,m.bpm],live);
 watch([p.fileName,p.hasAudio,p.isPlaying],()=>{if(p.isPlaying.value)dismissMusic=false;player()});
 watch(p.position,time);watch([scan.result,scan.status],result);
 document.body.classList.toggle('wb-still',!lights);wbPulse.setEnabled(lights);
 host.classList.add('wb-page');showPins();digits();result();go('home','replace')
}

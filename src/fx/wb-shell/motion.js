/* Transitions are purely visual. Navigation and audio never await them. */
function wbMotion(host,foot,sheet){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const ease='cubic-bezier(.16,1,.3,1)';
 const tracks=new WeakMap();
 function run(el,frames,duration,easing=ease){
   if(!el||!el.animate||reduce.matches)return null;
   tracks.get(el)?.cancel();
   const a=el.animate(frames,{duration,easing,fill:'none'});
   tracks.set(el,a);
   return a
 }
 const nav=[...foot.querySelectorAll('nav button')];
 const bar=foot.querySelector('nav');
 const tabs=host.querySelector('.wb-tabs');
 const page=()=>host.querySelector('.wb-admit,.wb-home:not([hidden]),.wb-arr:not([hidden]),.wb-pref:not([hidden])');
 const navIndex=k=>nav.findIndex(b=>b.dataset.nav===k);
 function enter(el,dx=0,dy=0,duration=255){
   run(el,[{opacity:.30,transform:`translate3d(${dx}px,${dy}px,0)`},
     {opacity:1,transform:'translate3d(0,0,0)'}],duration);
 }
 function change(oldRoute,key,from,to,group){
   const i=navIndex(to);
   bar.style.setProperty('--wb-index',String(i));
   if(group){
     tabs.style.setProperty('--wb-cols',String(group.length));
     tabs.style.setProperty('--wb-index',String(group.indexOf(key)));
   }
   if(oldRoute===key)return;
   if(from!==to){
     const dir=Math.sign(i-navIndex(from));
     enter(page(),dir*21,6,280);
     enter(host.querySelector('.wb-page-title:not([hidden]),.wb-brand:not([hidden])'),dir*11,0,220);
     if(group)enter(tabs,0,7,225);
   }else if(group){
     enter(page(),Math.sign(group.indexOf(key)-group.indexOf(oldRoute))*18,0,230);
   }
 }
 function restore(){
   enter(page(),0,10,245);
 }
 function popup(){
   run(sheet,[{opacity:.22,transform:'translateY(38px)'},{opacity:1,transform:'translateY(0)'}],260)
 }
 let leaving=null;
 function cancelExit(){
   if(leaving){leaving.onfinish=null;leaving.cancel();leaving=null}
 }
 function dismiss(done){
   if(leaving)return;
   leaving=run(sheet,[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(22px)'}],132,'cubic-bezier(.22,.7,.25,1)');
   if(leaving)leaving.onfinish=()=>{leaving=null;done()};
   else done()
 }
 // Press only the glyph. The hit target and all scrub / trim geometry stay fixed.
 const button=e=>e.target.closest?.('button:not(:disabled),.picker,.row[role=button],label.switch,.wb-digits');
 function glyph(b){
   if(!b||b.matches('.grab,.trim,.lane,.evt,.choice,.actor .names'))return null;
   if(b.matches('.wb-launch'))return b.querySelector('span svg');
   return b.querySelector('.picker-icon,.tap-icon,svg:not(.wb-art),.arrow,.ico,.track .thumb,.wb-icon')||
    (b.matches('.wb-brand')?b:null)
 }
 const presses=new Map();
 function release(e){
   const a=presses.get(e.pointerId);
   if(a){a.cancel();presses.delete(e.pointerId)}
 }
 document.addEventListener('pointerdown',e=>{
   if(reduce.matches||!e.isPrimary||e.button!==0)return;
   const b=button(e),g=glyph(b);
   if(!g||!g.animate)return;
   release(e);
   const a=g.animate([{scale:'1'},{scale:'.78'}],{duration:88,easing:ease,fill:'forwards'});
   presses.set(e.pointerId,a);
 },{capture:true,passive:true});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,release,true);
 window.addEventListener('blur',()=>{for(const a of presses.values())a.cancel();presses.clear()});
 // If a shortcut disappears as the route changes, finish its brief release
 // at the tap location, without copying controls or blocking the next tap.
 function echo(g,r,tint){
   if(!r||!r.width||r.width>55||!g.matches('svg')||sheet.open)return;
   const mark=g.cloneNode(true);
   mark.setAttribute('aria-hidden','true');
   mark.removeAttribute('id');
   Object.assign(mark.style,{position:'fixed',margin:'0',left:r.left+'px',top:r.top+'px',color:tint,
      width:r.width+'px',height:r.height+'px',zIndex:'94',pointerEvents:'none',transformOrigin:'center'});
   document.body.append(mark);
   const a=run(mark,[{opacity:.9,transform:'scale(.72)'},{opacity:0,transform:'translateY(-7px) scale(1.34)'}],205);
   if(!a)mark.remove();else a.onfinish=a.oncancel=()=>mark.remove()
 }
 document.addEventListener('click',e=>{
   if(reduce.matches)return;
   const b=button(e);
   if(!b)return;
   const section=b.closest('[data-wb]'),g=glyph(b);
   const short=g&&b.closest('.wb-favs,.wb-pair,.wb-lookup,.wb-page-title,.wb-pref,.wb-arr,.wb-now,.wb-commands');
   const r=short?g.getBoundingClientRect():null,tint=short?getComputedStyle(g).color:'';
   requestAnimationFrame(()=>{
     if(b.matches('#wbd .action-btn:not(.on)'))enter(b.closest('.ev-choices'),0,-5,190);
     if(b.matches('#wbd .poolnav [data-tab]'))enter(document.querySelector('#wbd .shelf'),0,7,185);
     if(section&&b.matches('.tab,.coll-chip,.panel-toggle,.chip,.group-head')){
       const body=section.querySelector('.tap-wrap,.items,.pool-list,.list,.clips-body,.picker,.empty');
       if(body)enter(body,0,7,200);
     }
     if(!g&&b.isConnected&&b.matches('.mini,.btn,.edit,.toggle,.nudge,.wb-fine,.step,.seg-btn,.play,.primary,.panel-toggle,.save-btn,.copy,.x,.plus,.minus,.del,.ghost,.wz-btn,.tiny,.alt-btn,.tab,.coll-chip,.chip')&&!b.closest('.lane')){
       run(b,[{scale:'.95'},{scale:'1'}],195)
     }
     if(!g)return;
     // Vue and the player can swap the play/pause SVG during this click.
     const icon=glyph(b);
     if(!b.isConnected||!icon||b.closest('[hidden],dialog:not([open]),[data-wb]:not(.wb-admit)')){
       if(short)echo(g,r,tint);return
     }
     const kind=b.dataset.nav||b.dataset.do||b.classList[0];
     const [angle,lift,size]=({
       home:[-8,-4,1.14],practice:[0,-3,1.23],library:[-15,-2,1.12],arrange:[8,-2,1.12],
       more:[-90,0,1.08],history:[-44,0,1.09],options:[-10,-1,1.13],
       search:[-18,-2,1.13],undo:[-25,0,1.12],redo:[25,0,1.12],
       tick:[-12,-1,1.1],music:[-10,-1,1.15],add:[-45,0,1.16]
     })[kind]||[0,-2,1.13];
     run(icon,[
       {offset:0,scale:'.78',translate:'0 1px',rotate:angle+'deg',easing:'cubic-bezier(.21,.79,.25,1)'},
       {offset:.44,scale:String(size),translate:'0 '+lift+'px',rotate:'0deg',easing:ease},
       {offset:1,scale:'1',translate:'0 0',rotate:'0deg'}
     ],285,'linear')
   })
 },true);
 return {change,restore,popup,dismiss,cancelExit}
}
export {wbMotion};

/** In-memory timeline regression tests for the shipped director.js. No media or external packages. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = process.argv[2] || fileURLToPath(new URL('../../src/fx/',import.meta.url));
const src = await readFile(resolve(root,'wb-director/director.js'),'utf8');
const entry = ' return function openDirector(button,services){';
assert.equal(src.split(entry).length,2);
// Run the actual private timeline functions. Only replace their DOM output.
const testSource = src.slice(0,src.indexOf(entry))+`
 paintRow=eventBar=timeView=tell=redrawTracks=zoomLabel=()=>{};
 sw=800;sh=220;tw=800;duration=90;zoomMax=128;
 return {
   cueAt, fullLength, maxLength, placement, locationAt, stepStart, stagePoint, restoreEvents,
   setTempo(v){tempo=v},
   change(a,e,kind,side,delta){
     adjustClip({a,evt:e,kind,side,start:e.start,end:e.end,shift:scroll},delta*tw*zoom/duration)
   },
   pinch(left,right,nextLeft,nextRight){
     const x1=seconds((left+right)*tw/2);
     move={kind:'pinch',scale:zoom,distance:(right-left)*tw,
        fixed:x1/duration,a1:{x:nextLeft*tw,y:0},b:{x:nextRight*tw,y:0}};
     drawPinch(move);
     return {zoom,scroll,x1,x2:seconds((nextLeft+nextRight)*tw/2)}
   }
 };
})();
export {openDirector};`;
const {openDirector:t}=await import('data:text/javascript;base64,'+Buffer.from(testSource).toString('base64'));
function near(a,b){assert(Math.abs(a-b)<1e-7,[a,b].join(' vs '))}
const skill={kind:'skill',name:'A'},step={kind:'step',name:'B'};
for(const bpm of [30,90,120,135.5,175.125,211,400]){
  t.setTempo(bpm);
  near(t.fullLength(skill),1920/bpm);near(t.fullLength(step),240/bpm);
  near(t.fullLength({kind:'custom',unit:'sec',value:4.125}),4.125);
  near(t.fullLength({kind:'custom',unit:'bars',value:2.5}),1200/bpm);
}
t.setTempo(120);
const a={x:.12,y:.55,start:2,end:84,events:[]};
const s={...skill,id:1,start:6,end:22,origin:6,grid:4};
const p={...step,id:2,start:22,end:24,to:{x:.83,y:.17}};
const q={...step,id:3,start:60,end:62,to:{x:.33,y:.75}};
a.events.push(s,p,q);
for(const source of [skill,step]){
  for(const time of [0,11,23,61,87])assert.equal(t.placement(a,time,source),null);
  near(t.placement(a,24,source).start,24)
}
assert.equal(t.stepStart(a,q),p.to);
for(const u of [0,.25,.5,.75,1]){
  const l=t.stagePoint(a),r=t.stagePoint(p.to),pos=t.locationAt(a,22+2*u);
  for(const axis of [0,1])near(pos[axis],l[axis]+(r[axis]-l[axis])*u)
}
t.change(a,s,'crop','start',3);near(s.start,9);near(s.origin,6);
t.change(a,s,'crop','start',-40);near(s.start,6);
t.change(a,p,'crop','end',55);near(p.end,60);
t.change(a,q,'slide',null,80);near(q.end,a.end);
t.change(a,q,'slide',null,-140);near(q.start,a.start);
let seed=23;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let n=0;n<4000;n++){
  const e=a.events[Math.floor(rnd()*3)];
  const kind=rnd()<.42?'slide':'crop',len=e.end-e.start;
  t.change(a,e,kind,rnd()<.5?'start':'end',rnd()*180-90);
  if(kind==='slide')near(e.end-e.start,len);
  let min=a.start;
  for(const evt of a.events){
    assert(evt.start>=min-1e-9&&evt.end<=a.end+1e-9&&evt.start<evt.end);
    assert(evt.end-evt.start<=t.maxLength(evt)+1e-8);
    min=evt.end;
  }
  near(s.origin,6);near(s.grid,4);
}
const oldActor={start:0,end:23};
t.restoreEvents(oldActor);assert.deepEqual(oldActor.events,[]);
let r=t.pinch(.3,.55,.2,.8);near(r.zoom,2.4);near(r.x1,r.x2);
r=t.pinch(.3,.55,.4,.65);near(r.zoom,2.4);near(r.x1,r.x2);
r=t.pinch(.2,.8,.42,.58);near(r.zoom,1);near(r.scroll,0);
console.log('PASS duration, placement, linear path, crop, 4000 edits, migration, anchored zoom');
// Test half-open boundaries, fractional BPM, trims, and unsorted seeks.
for(const bpm of [30,120,135.5,192.345,235,400]){
  const start=17.209,d=60/bpm;
  for(const beats of [32,28,21,12,8,7.25,4,1,.1]){
    const end=start+d*beats;
    const events=[{kind:'skill',name:'A',start,end,origin:0},
                  {kind:'step',name:'B',start:end,end:end+1},
                  {kind:'custom',name:'C',start:end+2,end:end+4}];
    assert.equal(t.cueAt(events,start-.001,bpm),null);
    for(let i=Math.ceil(beats)-1;i>=0;i--){
      for(const dt of [0,Math.min(.999,beats-i-.001)]){
        const c=t.cueAt(events,start+d*(i+dt),bpm);
        assert.equal(c.e.name,'A');assert.equal(c.total,Math.ceil(beats));
        assert.equal(c.done,i);
      }
    }
    const next=t.cueAt(events,end,bpm);
    assert.equal(next.e.name,'B');assert.equal(next.total,0);
    assert.equal(t.cueAt(events,end+1,bpm),null);
    assert.equal(t.cueAt(events,end+2,bpm).total,0);
    assert.equal(t.cueAt(events,end+4,bpm),null);
  }
}
console.log('PASS cue boundaries, backward seeks, 6 tempos, 9 skill lengths, step and custom labels');

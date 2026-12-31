/* WOTABOX | Time-based choreography. The same poses feed the mesh, brush trails
   and the vector renderer. Coordinates use +Y up, angles clockwise from +Y. */
(function(WB) {
  'use strict';
  const T=WB.timing=Object.freeze({
    start:2/60, brake:3/60, stop:33/60, swing:40/60, hit:52/60,
    voice:56/60, hold:111/60, fade:171/60, end:188/60
  });
  const {sin,cos,exp,abs,max,min,pow,PI}=Math, rad=PI/180, tau=2*PI;
  const sat=x=>max(0,min(1,x));
  function smooth(a,b,t){let u=sat((t-a)/(b-a));return u*u*(3-2*u);}
  function ease(a,b,t){return 1-pow(1-sat((t-a)/(b-a)),3);}
  function flight(t){
    const u=sat((t-T.start)/(T.stop-T.start)),b=T.brake/(T.stop-T.start),c=1-b;
    const s0=c*(1.30-.30*c),v=1.30-.60*c,z=(u-c)/b;
    if(u>=1)return 1;
    const d=u<c ? u*(1.30-.30*u) : s0+v*b*(z-z*z*z+.5*z*z*z*z);
    return sat(d/(s0+.5*v*b));
  }
  function pose(t,s,ww,p,rotation){
    const f=flight(t),r=1-f,arc=pow(max(0,sin(PI*f)),1.6);
    let x=236-max(935,ww*.5+456)*r,y=s*87*arc,z=s*(34+135*arc);
    let a=38-766*r,scale=.911-.060*arc,roll=13-178*r+18*arc,pitch=s*14*sin(tau*f)*arc;
    if(t>=T.stop){
      const u=sat((t-T.swing)/(T.hit-T.swing)),k=u*u*(1.60-.60*u);
      a=38-86*k;z=s*(34-4*k);pitch=0;
      const grip=236-135*sin(38*rad);
      x=grip+(177.8-grip)*k+135*sin(a*rad);
      y=-135*cos(38*rad)+(135*cos(38*rad)-160.1)*k+135*cos(a*rad);
      roll=13-24*k;
    }
    if(t>=T.hit){
      const d=t-T.hit,q=smooth(.050,.393,d),kick=sin(d*33)*exp(-d*13);
      a=-48+9*kick-3*q;
      scale=.911-.255*q+.028*smooth(.42,.947,d);
      const along=(105+19*kick-7*q)*scale,shake=14*exp(-14*d);
      x=-along*sin(a*rad)+s*shake*sin(155*d);
      y=-along*cos(a*rad)+194*q+shake*sin(118*d);
      z=s*(30-9*q);roll=-11+26*q+11*kick;
    }
    a*=rad*s; pitch*=rad;roll*=rad*s;
    const ca=cos(a),sa=sin(a),cb=cos(pitch),sb=sin(pitch);
    p.x=x*s;p.y=y;p.z=z;p.scale=scale;p.s=s;p.roll=roll;
    p.dx=sa*cb*scale;p.dy=ca*cb*scale;p.dz=sb*scale;
    if(rotation){
      const cc=cos(roll),sc=sin(roll),m=p.rot;
      m[0]=ca*cc+sa*sb*sc; m[1]=-sa*cc+ca*sb*sc; m[2]=-cb*sc;
      m[3]=sa*cb; m[4]=ca*cb; m[5]=sb;
      m[6]=ca*sc-sa*sb*cc; m[7]=-sa*sc-ca*sb*cc; m[8]=cb*cc;
    }
    return p;
  }
  function project(p,l,out){
    const k=1/(1-(p.z+l*p.dz)/2900);
    out.x=(p.x+l*p.dx)*k;out.y=(p.y+l*p.dy)*k;return out;
  }
  const fire=['#ff5206','#087aff'],hot=['#ffd27a','#86eeff'];
  function brush(rgb) {
    // Generated once from a radial falloff. This is a soft brush, never a scene frame.
    const c=document.createElement('canvas');c.width=c.height=160;
    const ctx=c.getContext('2d'),g=ctx.createRadialGradient(80,80,0,80,80,80);
    for(const [r,a] of [[0,1],[.12,.91],[.28,.65],[.55,.22],[.8,.044],[1,0]])
      g.addColorStop(r,'rgba('+rgb+','+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,160,160);
    return c;
  }
  function palette(){
    return ['255,67,0','0,96,255','255,206,93','91,211,255','255,249,230','49,55,115'].map(brush);
  }
  function glow(ctx,b,x,y,w,h,alpha) {
    if(alpha<.005)return;
    ctx.globalAlpha=sat(alpha);
    ctx.drawImage(b,x-w,y-h,w*2,h*2);
  }
  function gradient(ctx,x,y,u,v,stops){
    const g=ctx.createLinearGradient(x,y,u,v);
    for(const [at,color] of stops)g.addColorStop(at,color);
    return g;
  }
  function line(ctx,x,y,u,v){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();}
  function makePath(points,dx=0){
    const path=new Path2D();
    for(const ring of points){
      for(let i=0;i<ring.length;i+=2){
        if(i===0)path.moveTo(dx+ring[i],ring[i+1]);
        else path.lineTo(dx+ring[i],ring[i+1]);
      }
      path.closePath();
    }
    return path;
  }
  // Letter silhouettes in the same design space as the original logotype.
  const O=[[0,23,24,0,92,0,107,15,107,76,83,100,15,100,0,85],
           [32,34,41,25,72,25,76,29,76,65,66,75,36,75,32,71]];
  const glyphs=[
    makePath([[-18,0,26,0,32,64,55,18,75,18,85,64,104,0,134,0,99,100,69,100,60,62,41,100,10,100,0,17,-17,5,12,5]]),
    makePath(O,127),
    makePath([[0,0,107,0,95,26,65,26,65,100,33,100,33,26,0,26]],243),
    makePath([[-6,100,42,0,80,0,105,100,72,100,69,84,34,84,26,100],[44,62,58,29,65,62]],326),
    makePath([[0,0,90,0,105,13,105,38,91,49,105,58,105,81,86,100,0,100],
      [31,22,70,22,74,26,74,34,68,40,31,40],[31,60,70,60,74,64,74,72,68,78,31,78]],439),
    makePath(O,552),
    makePath([[-4,0,31,0,52,28,78,0,123,0,70,51,106,96,121,100,73,100,49,70,21,100,-16,100,32,49]],666)
  ];
  function glint(ctx,G,x,y,k,j) {
    if(k<.04)return;
    ctx.save();ctx.translate(x,y);
    ctx.globalCompositeOperation='lighter';
    glow(ctx,G[j+2],0,0,53*k,53*k,.87*k);
    glow(ctx,G[4],0,0,98*k,3.8*k,.95*k);
    ctx.rotate(.22);ctx.scale(k,k);ctx.globalAlpha=sat(k*2);
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.moveTo(0,31);ctx.lineTo(2.4,2);ctx.lineTo(43,0);
    ctx.lineTo(2.4,-2);ctx.lineTo(0,-31);ctx.lineTo(-2.4,-2);
    ctx.lineTo(-43,0);ctx.lineTo(-2.4,2);ctx.closePath();ctx.fill();ctx.restore();
  }
  function wordmark(ctx,G,d) {
    if(d<.073)return;
    const k=sat((d-.073)/.245),u=ease(.10,.305,d);
    const size=1+.42*(1-u)-.042*sin(PI*sat((d-.245)/.205))+.028*smooth(.38,.947,d);
    const y=-93+42*(1-u);
    if(k<1){
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let j=0;j<2;j++){
        const s=j?1:-1,x=(k-.5)*1290*s,ty=y+.057*x+16*s;
        glow(ctx,G[j],x,ty,301,59,sin(PI*k));
        ctx.globalAlpha=sin(PI*k);ctx.lineWidth=7;ctx.strokeStyle=hot[j];
        line(ctx,x,ty,x-s*432,ty-s*25);
      }
      ctx.restore();
    }
    if(d<=.1)return;
    ctx.save();ctx.translate(0,y);ctx.scale(size,-size);
    const width=ease(.1,.32,d)*572;
    ctx.beginPath();
    ctx.moveTo(-width+64,-168);ctx.lineTo(width+64,-168);
    ctx.lineTo(width-64,168);ctx.lineTo(-width-64,168);ctx.closePath();ctx.clip();
    ctx.translate(-374,-34);ctx.transform(1,-.057,-.216,1,0,0);
    ctx.lineJoin='miter';ctx.miterLimit=2.2;
    const shadow='#060a18';
    const layers=[[14,-6,10,'#fb8414','#138be5'],[11,-6,10,shadow,shadow],[9,-4,7,'#a43308','#0a4595'],
      [8,-2,4,'#ff760c','#008edb'],[8,0,0,shadow,shadow],[1.2,0,0,'#ffefb8','#d6fcff']];
    for(const [r,x,dy,warm,cool] of layers){
      ctx.save();ctx.translate(x,dy);ctx.lineWidth=r*2;
      glyphs.forEach((g,i)=>{ctx.strokeStyle=i<4?warm:cool;ctx.stroke(g);});
      ctx.restore();
    }
    const colors=[
      ['#fff','#fffde8','#ffdb64','#ffbd27','#ff9109','#ff7707','#ff5400','#ffa619','#ffe59d'],
      ['#fff','#e2ffff','#62e0ff','#20c1ff','#0195ff','#007bff','#0751f4','#09adff','#a2e3ff']
    ].map(c=>gradient(ctx,0,0,0,100,[0,.10,.36,.49,.5,.59,.8,.96,1].map((x,i)=>[x,c[i]])));
    const flash=sat(.97*exp(-19*max(0,d-.146)));
    const sweep=-280+1390*sat((d-.45)/.48);
    const sheen=gradient(ctx,sweep-95,0,sweep+95,72,[[0,'rgba(255,255,255,0)'],[.47,'rgba(255,255,251,.72)'],[1,'rgba(255,255,255,0)']]);
    glyphs.forEach((g,i)=>{
      ctx.fillStyle=colors[i<4?0:1];ctx.fill(g,'evenodd');
      ctx.save();ctx.clip(g,'evenodd');ctx.lineWidth=5.8;
      ctx.strokeStyle='rgba(255,255,240,.72)';ctx.translate(1.6,2.1);ctx.stroke(g);
      ctx.translate(-3.2,-4.2);ctx.strokeStyle='rgba(9,8,33,.36)';ctx.stroke(g);
      ctx.restore();
      if(d>.45&&d<.93){ctx.fillStyle=sheen;ctx.fill(g,'evenodd');}
      if(flash>.003){ctx.globalAlpha=flash;ctx.fillStyle='#fffff2';ctx.fill(g,'evenodd');ctx.globalAlpha=1;}
    });
    ctx.restore();
    for(const [x,dy,tm,j] of [[-373,60,.338,0],[355,88,.43,1],[-182,-58,.65,0],[94,76,.73,1],[342,-43,.90,1]]){
      const v=exp(-pow((d-tm)/.066,2));
      glint(ctx,G,x*size,y+dy*size,v*(tm>.5?.95:1.31),j);
    }
  }
  function halo(ctx,p,G,j){
    const a=project(p,0,{}),b=project(p,298,{});
    const v=Math.hypot(b.x-a.x,b.y-a.y)/2;
    ctx.save();ctx.translate((a.x+b.x)/2,(a.y+b.y)/2);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    ctx.globalCompositeOperation='lighter';
    const w=30*p.scale;
    glow(ctx,G[j],0,0,v*2.7,w*11,.29);
    for(let i=0;i<5;i++){
      const l=v*(i-2)*.49;
      glow(ctx,G[j],l,0,w*5,w*4.8,.29);
      glow(ctx,G[j],l,0,w*3.6,w*2.3,.57);
    }
    ctx.restore();
  }
  const trailPos=Array.from({length:28},()=>({})),scratch={};
  function trail(ctx,G,t,s,j,ww) {
    const end=min(t,T.hit),strength=smooth(.036,.122,t)*
      (.94*(1-smooth(T.stop-.025,T.stop+.045,t))+.99*smooth(T.swing,T.swing+.105,t))*
      pow(1-sat((t-end)/.165),2);
    if(strength<.004)return;
    const span=t<T.swing?.096:.16;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let i=0;i<28;i++){
      const v=trailPos[i];
      pose(end-span*(1-i/27),s,ww,scratch,false);
      project(scratch,0,v);
      const w=project(scratch,298,{});
      v.dx=w.x-v.x;v.dy=w.y-v.y;
    }
    for(let i=1;i<28;i++){
      const p=trailPos[i],q=trailPos[i-1],w=i/27,alpha=strength*w*w;
      ctx.fillStyle=fire[j];ctx.globalAlpha=.31*alpha;
      ctx.beginPath();
      ctx.moveTo(q.x+.1*q.dx,q.y+.1*q.dy);ctx.lineTo(p.x+.1*p.dx,p.y+.1*p.dy);
      ctx.lineTo(p.x+p.dx,p.y+p.dy);ctx.lineTo(q.x+q.dx,q.y+q.dy);
      ctx.closePath();ctx.fill();
      if(i%2===0)glow(ctx,G[j],p.x+.92*p.dx,p.y+.92*p.dy,65,65,.36*alpha);
    }
    for(const [frac,w,strengthScale,start] of [[.22,1.2,.36,9],[.63,1.1,.42,7],[.78,1.7,.48,5],[.91,3,.83,0],[1.023,1.4,.74,2],[1.09,.88,.62,11]]){
      const a=trailPos[start],b=trailPos[27];
      const grad=ctx.createLinearGradient(a.x+frac*a.dx,a.y+frac*a.dy,b.x+frac*b.dx,b.y+frac*b.dy);
      grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(.68,fire[j]);grad.addColorStop(1,hot[j]);
      ctx.strokeStyle=grad;ctx.lineWidth=w;ctx.globalAlpha=strength*strengthScale;
      ctx.beginPath();
      for(let i=start;i<=27;i++){const p=trailPos[i];ctx.lineTo(p.x+p.dx*frac,p.y+p.dy*frac);}
      ctx.stroke();
    }
    ctx.restore();
  }
  function seedSparks(){
    let seed=1271;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    return Array.from({length:286},(_,i)=>{
      const theta=random()*tau, speed=(540+pow(random(),1.42)*2450)*(i<52?1.18:1);
      return {j:i&1,delay:pow(random(),3)*.042,life:.17+random()*.48+pow(random(),3)*.43,
        vx:cos(theta)*speed,vy:sin(theta)*speed*(.86+.33*random())+104,
        drag:2.22+random()*2.9,g:250+random()*1120,phase:random()*tau,
        thickness:.65+pow(random(),3)*2.4,tail:.012+random()*.033,energy:.63+random()*.45};
    });
  }
  function burst(ctx,G,sparks,d,ww,wh,lite) {
    if(d<0||d>1.18)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    const fade=exp(-d*15);
    if(d<.32){
      const u=ease(0,.35,d);
      ctx.lineWidth=max(.95,3*(1-u));
      for(let i=0;i<17;i++){
        ctx.strokeStyle=hot[i%2];ctx.globalAlpha=(1-u)*.74;
        const a=i*tau/17,r=(41+466*u)*(1+.047*cos(i*67));
        ctx.beginPath();ctx.ellipse(0,0,r,.89*r,.24,a,a+.26+.1*cos(i));ctx.stroke();
      }
    }
    const count=lite?146:sparks.length;
    for(let i=0;i<count;i++){
      const p=sparks[i],t=d-p.delay;
      if(t<=0||t>=p.life)continue;
      const drag=exp(-p.drag*t),ds=(1-drag)/p.drag;
      const x=p.vx*ds+11*sin(p.phase), y=p.vy*ds-.5*p.g*t*t+10*cos(p.phase);
      if(abs(x)>ww*.5+65||abs(y)>wh*.5+65)continue;
      const vx=p.vx*drag,vy=p.vy*drag-p.g*t,speed=Math.hypot(vx,vy)+.01;
      const k=smooth(1,.38,t/p.life)*p.energy*(.55+.45*pow(sin(44*t+p.phase),2));
      if(k<.022)continue;
      const w=p.thickness,l=(3+p.tail*speed)*min(1,t*150),j=p.j;
      const ux=vx/speed,uy=vy/speed;
      if(w>1.32||i<30)glow(ctx,G[j],x,y,w*11,w*11,.93*k);
      ctx.globalAlpha=sat(k);ctx.fillStyle=fire[j];
      ctx.beginPath();
      ctx.moveTo(x+w*ux,y+w*uy);ctx.lineTo(x-w*uy-.14*l*ux,y+w*ux-.14*l*uy);
      ctx.lineTo(x-l*ux,y-l*uy);ctx.lineTo(x+w*uy-.14*l*ux,y-w*ux-.14*l*uy);
      ctx.closePath();ctx.fill();
      ctx.lineWidth=w*.79+.54;ctx.strokeStyle=hot[j];
      line(ctx,x,y,x-.41*l*ux,y-.41*l*uy);
    }
    if(d<.29){
      glow(ctx,G[4],0,0,350,312,fade*.9);
      glow(ctx,G[4],0,0,93+112*fade,93+112*fade,fade*2.7);
      glow(ctx,G[4],0,0,ww*.75,6+15*fade,fade*1.6);
      glow(ctx,G[4],0,0,10,384,fade*1.6);
    }
    ctx.restore();
  }
  function back(ctx,G,t,ww,wh){
    const d=t-T.hit;
    ctx.save();ctx.globalCompositeOperation='lighter';
    glow(ctx,G[5],0,0,620,510,.133*smooth(.06,.32,t));
    if(d>=0){
      const k=exp(-d*2.67);
      for(let i=0;i<2;i++){
        glow(ctx,G[i],(i?1:-1)*260,-67,475,281,(.21+.28*k)*smooth(.02,.31,d));
      }
      const n=54;
      for(let i=0;i<n;i++){
        const a=i*tau/n+.12*sin(2.85*i)+.012*d,x=cos(a),y=sin(a);
        const length=405+283*pow(sin(i*2.07),2);
        ctx.strokeStyle=fire[(i*13)%2];ctx.globalAlpha=k*(.115+.073*sin(i*1.6));
        ctx.lineWidth=i%4===0?2.2:1.04;
        line(ctx,x*76,y*76,x*length,y*length);
      }
    }
    ctx.restore();
  }
  // Retain full choreography and dynamic lighting if WebGL is disabled or lost.
  function vectorStick(ctx,p,j,flash) {
    const a=project(p,-300,{}),b=project(p,300,{});
    const scale=Math.hypot(a.x-b.x,a.y-b.y)/600;
    ctx.save();ctx.translate((a.x+b.x)/2,(a.y+b.y)/2);
    ctx.rotate(Math.atan2(a.x-b.x,b.y-a.y));ctx.scale(scale,scale);
    const twist=cos(p.roll);
    ctx.save();ctx.scale((twist<0?-1:1)*(.35+.65*abs(twist)),1);
    ctx.fillStyle=gradient(ctx,-30,0,30,0,[[0,'#67738b'],[.27,'#ebf3ff'],[.89,'#a8b2c7'],[1,hot[j]]]);
    ctx.beginPath();ctx.moveTo(-29,-215);ctx.lineTo(29,-215);ctx.lineTo(29,-271);
    ctx.arc(0,-271,29,0,-PI,true);ctx.lineTo(-29,-246);ctx.lineTo(-12.7,-260);
    ctx.arc(0,-260,12.7,PI,tau+.34);ctx.lineTo(-8,-229);ctx.lineTo(-14,-228);
    ctx.lineTo(-19,-238);ctx.lineTo(-29,-232);ctx.closePath();
    ctx.moveTo(5.2,-284);ctx.arc(0,-284,5.2,0,tau);ctx.fill('evenodd');ctx.restore();
    const metal=gradient(ctx,-33,0,33,0,[[0,fire[j]],[.05,'#93a0b7'],[.24,'#edf5ff'],[.48,'#d3d9e8'],[.82,'#8791a5'],[1,hot[j]]]);
    ctx.fillStyle=metal;ctx.beginPath();ctx.moveTo(-33,-218);ctx.quadraticCurveTo(-33,-144,-28,0);
    ctx.lineTo(28,0);ctx.quadraticCurveTo(33,-144,33,-218);ctx.closePath();ctx.fill();
    const offset=33*sin(p.roll);
    if(abs(twist)>.42){
      ctx.beginPath();ctx.ellipse(twist>0?offset:-offset,-197,11.7*abs(twist),twist>0?8.6:4,0,0,tau);
      ctx.fillStyle=twist>0?'#dce4ef':'#0a1422';ctx.fill();ctx.strokeStyle='#586078';ctx.lineWidth=1.6;ctx.stroke();
    }
    ctx.fillStyle=gradient(ctx,-32,0,32,0,[[0,fire[j]],[.15,hot[j]],[.47,j?'#e7fcff':'#fffad4'],[.75,hot[j]],[1,fire[j]]]);
    ctx.beginPath();ctx.moveTo(-28,0);ctx.lineTo(-33,293);ctx.quadraticCurveTo(-33,300,-25,300);
    ctx.lineTo(25,300);ctx.quadraticCurveTo(33,300,33,293);ctx.lineTo(28,0);ctx.closePath();ctx.fill();
    ctx.fillStyle=fire[j];ctx.fillRect(-28,-2,56,3);
    ctx.globalAlpha=.7;ctx.fillStyle=gradient(ctx,0,0,0,-95,[[0,fire[j]],[1,'rgba(0,0,0,0)']]);ctx.fillRect(-28,-95,56,95);
    ctx.restore();
  }
  WB.makeScene=function(host){
    const cs=host.querySelectorAll('canvas'),floor=cs[0],mesh=cs[1],top=cs[2];
    const bg=floor.getContext('2d',{alpha:false}),fx=top.getContext('2d');
    const lights=[{rot:new Float32Array(9)},{rot:new Float32Array(9)}],G=palette(),sparks=seedSparks();
    let gpu=null,ww=1000,wh=1240,px=1,cw=0,ch=0,dirty=true,previous=-1,lite=false;
    function fallback(){
      mesh.style.display='none';
      host.dataset.renderer='canvas2d';
      dirty=true;
    }
    try{if(WB.createLights)gpu=WB.createLights(mesh);}catch(e){console.warn('WOTABOX lighting',e);}
    if(gpu)host.dataset.renderer='webgl';else fallback();
    function lost(){gpu=null;fallback();}
    mesh.addEventListener('webglcontextlost',lost);
    function resize(){
      const w=max(1,host.clientWidth),h=max(1,host.clientHeight);
      const unit=min(w/1000,h/805);
      ww=w/unit;wh=min(1560,h/unit);
      const ratio=min(window.devicePixelRatio||1,2.85,Math.sqrt((lite?820000:1750000)/(ww*wh))/unit);
      cw=Math.round(w*ratio);ch=Math.round(wh*unit*ratio);
      px=cw/ww;
      for(const canvas of cs) {
        canvas.style.width=w+'px';canvas.style.height=(wh*unit)+'px';
        if(canvas.width!==cw)canvas.width=cw;
        if(canvas.height!==ch)canvas.height=ch;
      }
      dirty=true;
    }
    function draw(time){
      const t=min(T.hold,max(0,time));
      if(!dirty&&previous===t)return;
      dirty=false;previous=t;
      const d=t-T.hit,flash=d>=0?.78*exp(-d*19):0;
      bg.setTransform(1,0,0,1,0,0);bg.fillStyle='#000';bg.fillRect(0,0,cw,ch);
      fx.setTransform(1,0,0,1,0,0);fx.clearRect(0,0,cw,ch);
      bg.setTransform(px,0,0,-px,cw/2,ch/2);fx.setTransform(px,0,0,-px,cw/2,ch/2);
      back(bg,G,t,ww,wh);
      for(let j=0;j<2;j++){
        const s=j?-1:1;
        pose(t,s,ww,lights[j],true);trail(bg,G,t,s,j,ww);halo(bg,lights[j],G,j);
      }
      if(gpu&&!gpu.draw(lights,flash,ww,wh))lost();
      if(!gpu){vectorStick(bg,lights[1],1,flash);vectorStick(bg,lights[0],0,flash);}
      if(d>=0){burst(fx,G,sparks,d,ww,wh,lite);wordmark(fx,G,d);}
    }
    function dispose(){
      mesh.removeEventListener('webglcontextlost',lost);
      if(gpu)gpu.dispose();
      for(const c of [floor,top]){c.width=1;c.height=1;}
      G.forEach(c=>{c.width=1;c.height=1;});
    }
    resize();draw(0);
    return {draw,resize,dispose,reduce(){if(!lite){lite=true;if(cw*ch>950000)resize();}}};
  };
})(window.WotaOpening=window.WotaOpening||{});

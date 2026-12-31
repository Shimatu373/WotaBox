/* WOTABOX | penlight geometry, surface shaders and depth-buffered drawing.
   Local +Y points to the diffuser. Both lights share one indexed triangle mesh. */
(function (WB) {
  'use strict';
  function buildMesh() {
    const data=[], indices=[], tau=2*Math.PI;
    function put(x,y,z,nx,ny,nz,id) {
      const l=Math.hypot(nx,ny,nz)||1;
      data.push(x,y,z,nx/l,ny/l,nz/l,id);
      return data.length/7-1;
    }
    function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
    // Revolve a longitudinal radius profile. Axial end caps use separate normals.
    function lathe(profile,id,n=48,button=null) {
      const base=data.length/7;
      for(let j=0;j<profile.length;j++){
        const [y,r]=profile[j],a=profile[Math.max(0,j-1)],b=profile[Math.min(j+1,profile.length-1)];
        const dy=b[0]-a[0],dr=b[1]-a[1];
        for(let i=0;i<n;i++){
          const x=Math.cos(i*tau/n),z=Math.sin(i*tau/n);
          if(button) put(r*x*1.22,-197+r*z*.89,y+button,dy*x/1.22,dy*z/.89,-dr,id);
          else put(r*x,y,r*z,dy*x,-dr,dy*z,id);
          if(j>0){
            const k=base+j*n,p=k+i,q=k+(i+1)%n;
            quad(p-n,q-n,q,p);
          }
        }
      }
    }
    lathe([[-218,0],[-218,29],[-217.5,31],[-216,32.6],[-214,33],[-192,32.9],[-147,31.9],[-96,30],[-44,28.8],[-12,28.65],[-4,28.7],[-1.6,28.3],[-1,27.5],[-1,0]],0);
    lathe([[-2.2,28.3],[-.8,28.55],[.8,28.6],[1.6,28.15]],3);
    lathe([[0,0],[0,28],[1,28.7],[4,28.8],[60,29.3],[157,30.1],[274,32.65],[294.5,32.95],[297.8,32.65],[299.3,31.5],[300,29.4],[300,0]],1);
    lathe([[291,32.67],[294,33.02],[296,33.02],[297,32.9]],4);
    lathe([[-216,32.7],[-215.5,32.9],[-214.9,33.05],[-214.1,33.09],[-213.7,33.03]],5);
    function arc(x,y,rx,ry,start,end,n) {
      return Array.from({length:n+1},(_,i)=>{
        const a=(start+(end-start)*i/n)*tau/360;
        return [x+rx*Math.cos(a),y+ry*Math.sin(a)];
      });
    }
    // Slice each planar polygon at vertex heights. Even/odd intervals preserve
    // real cutouts through the hook and its eye, also when the grip rolls over.
    function shell(rings,front,back,id) {
      const edges=[],levels=[];
      for(const path of rings) {
        let area=0;
        for(let i=0;i<path.length;i++){
          const p=path[i],q=path[(i+1)%path.length];
          area+=p[0]*q[1]-p[1]*q[0];
        }
        const sign=(area<0?-1:1)*(path===rings[0]?1:-1);
        for(let i=0;i<path.length;i++) {
          const [x,y]=path[i],[u,v]=path[(i+1)%path.length];
          levels.push(y);
          if(Math.abs(y-v)>.00001) edges.push({x,y,v,s:(u-x)/(v-y)});
          const nx=(v-y)*sign,ny=(x-u)*sign;
          quad(put(x,y,front,nx,ny,0,id),put(u,v,front,nx,ny,0,id),
               put(u,v,back,nx,ny,0,id),put(x,y,back,nx,ny,0,id));
        }
      }
      levels.sort((a,b)=>a-b);
      const at=(e,y)=>e.x+e.s*(y-e.y);
      for(let i=1;i<levels.length;i++){
        const y=levels[i-1],v=levels[i],mid=(y+v)/2;
        if(v-y<.00001)continue;
        const hits=edges.filter(e=>(e.y<mid)!==(e.v<mid)).sort((a,b)=>at(a,mid)-at(b,mid));
        for(let k=0;k+1<hits.length;k+=2){
          const l=hits[k],r=hits[k+1];
          for (const z of [front,back]){
            const norm=z===front?1:-1;
            const face=(e,y)=>put(at(e,y),y,z,0,0,norm,id);
            quad(face(l,y),face(r,y),face(r,v),face(l,v));
          }
        }
      }
    }
    function pill(x,y,w,h,top,bottom,id) {
      const r=h/2,a=(w-h)/2;
      shell([[...arc(x+a,y,r,r,-90,90,10),...arc(x-a,y,r,r,90,270,10)]],top,bottom,id);
    }
    const hook=[[-29,-215],[29,-215],...arc(0,-271,29,29,0,-180,28),
      [-29,-247],[-26.8,-246],[-12.6,-259],...arc(0,-260,12.7,12.7,-180,21,24),
      [-6.6,-230.3],[-8,-228.7],[-12,-228.2],[-16,-230.5],[-20.2,-236.8],[-29,-232]];
    shell([hook,arc(0,-284,5.25,5.25,0,342,19)],9.6,-9.6,2);
    shell([[[-21,-216],[-15.7,-216],[-15.7,-235],[-17,-237.6],[-20,-237.6],[-21,-235]]],5,-5,2);
    lathe([[-2,9.8],[-1,10.4],[.4,10.4],[1.25,9.74],[1.31,0]],3,32,32.05);
    lathe([[0,9.5],[.7,9.7],[1.5,9.4],[2.6,8.35],[2.9,6.6],[3.1,0]],6,32,32.25);
    pill(0,-196.7,27,10.7,-30,-33.7,3);
    pill(0,-196.7,25,9.6,-33.5,-34,5);
    pill(0,-196.7,23.5,8,-34,-34.25,7);
    pill(0,-196.7,16.8,1.4,-34.2,-34.55,5);
    return {vertices:new Float32Array(data),indices:new Uint16Array(indices)};
  }
  const vertexSource=`
precision highp float;
attribute vec3 pos; attribute vec3 nrm; attribute float part;
uniform mat3 R; uniform float scale; uniform vec3 center; uniform vec2 size;
varying vec3 normal; varying vec3 local; varying vec3 world; varying float material;
void main(){
    normal=R*nrm;
    world=R*pos*scale+center;
    local=pos;material=part;
    float w=1.0-world.z/2900.0;
    gl_Position=vec4(2.0*world.xy/size,-world.z/1050.0,w);
}
`;
  const fragmentSource=`
precision highp float;
varying vec3 normal; varying vec3 local; varying vec3 world; varying float material;
uniform vec3 tint; uniform vec3 whiteheat; uniform float burst; uniform float ignition;

float sq(float v){return v*v;}
void main(){
    int mat=int(floor(material+.5));
    vec3 n=normalize(normal),v=normalize(vec3(0,0,2900)-world);
    float f=clamp(dot(n,v),0.,1.);
    vec3 h=normalize(vec3(-.57,.31,1.0));
    vec3 ref=reflect(-v,n);
    float key=clamp(dot(n,normalize(vec3(-.45,.64,.65))),0.,1.);
    float edge=pow(1.-f,2.);
    float stripe=exp(-sq((ref.x+.724)*11.))*smoothstep(-.4,.45,ref.z);
    float strip2=exp(-sq((ref.x-.92)*18.))*smoothstep(-.4,.45,ref.z);
    float gloss=.20*pow(max(0.,dot(n,h)),24.)+.26*stripe+.12*strip2;
    vec3 c=vec3(.29,.335,.418)+key*vec3(.42,.434,.47)+.10*f+gloss;
    float y=local.y;
    if(mat==2) {
        c*=.93-.54*exp(-abs(y+216.)*.085);
        c+=.16*edge;
    }
    if(mat==0){
        c*=1.-.19*exp(-sq((length((local.xy-vec2(0,-196.))/vec2(1.24,.92))-10.)/3.))*max(0.,local.z/33.);
        c*=.86+.14*f;
    }
    if(mat==3) c=vec3(.08,.10,.17)+.25*key+.5*gloss;
    if(mat==5) c=vec3(.1,.12,.17)+.6*pow(f,4.)+gloss;
    if(mat==6) c=vec3(.36,.43,.52)+key*.41+.60*gloss;
    if(mat==7) c=vec3(.016,.017,.024);
    float lit=exp(min(0.,y*.023));
    c+=tint*((.58+edge)*lit+.48*edge+.09)*ignition;
    c+=vec3(.28,.35,.47)*pow(1.-f,5.);
    if(mat==1 || mat==4) {
        float core=smoothstep(.15,.92,f);
        float heat=.20+.58*core+.25*exp(-y*.019)+.06*stripe;
        c=mix(tint,whiteheat,clamp(heat,0.,1.))+.16*gloss+.07*pow(f,6.);
        if(mat==4)c=mix(c,tint,.22);
        c+=.06*exp(-abs(y-298.)*.32);
        c=mix(vec3(.48,.53,.67)+.22*key,c,ignition);
    }
    c+=burst*(.25+.75*exp(-length(world.xy)/130.));
    gl_FragColor=vec4(c,1.);
}
`;
  WB.createLights=function(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,
      preserveDrawingBuffer:false,premultipliedAlpha:true,powerPreference:'low-power'});
    if(!gl)return null;
    const program=gl.createProgram();
    function attach(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertexSource);
    attach(gl.FRAGMENT_SHADER,fragmentSource);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const mesh=buildMesh(),count=mesh.indices.length;
    const vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    for(const [name,n,offset] of [['pos',3,0],['nrm',3,12],['part',1,24]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,n,gl.FLOAT,false,28,offset);
    }
    gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);
    const u={};
    for (const n of ['R','scale','center','size','tint','whiteheat','burst','ignition'])
      u[n]=gl.getUniformLocation(program,n);
    gl.uniform1f(u.ignition,1);
    return {
      draw(lights,flash,w,h) {
        if(gl.isContextLost())return false;
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(u.size,w,h);gl.uniform1f(u.burst,flash);
        for (const p of lights){
          gl.uniform3f(u.center,p.x,p.y,p.z);
          gl.uniformMatrix3fv(u.R,false,p.rot);
          gl.uniform1f(u.scale,p.scale);
          if(p.s>0) {
            gl.uniform3f(u.tint,1,.247,.018);gl.uniform3f(u.whiteheat,1,1,.804);
          } else {
            gl.uniform3f(u.tint,.006,.32,1);gl.uniform3f(u.whiteheat,.73,1,1);
          }
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
        }
        return true;
      },
      dispose() {
        // Release our resources, then let the detached canvas retire normally.
        // Forcing context loss here can wait synchronously for the driver.
        gl.useProgram(null);
        gl.deleteBuffer(vbo);gl.deleteBuffer(ibo);gl.deleteProgram(program);
      }
    };
  };
})(window.WotaOpening=window.WotaOpening||{});

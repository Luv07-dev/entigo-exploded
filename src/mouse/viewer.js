/* Entigo mouse viewer — dependency-free WebGL2. Loads models registered on window.EntigoMice.
   Glossy PBR-style shading with a procedural studio environment, orbit camera, explode animation, part picking. */
'use strict';
import { buildUsbPlug, buildPlugOvermold } from './plug.js';
import { buildCord } from './cord.js';
import { buildKeyboardCord, KEYBOARD_CORD } from './keyboard-cord.js';
import { buildLogitechDetails } from './keyboard-details.js';
import { buildKeyboardLegends, KEYBOARD_LEGENDS } from './legends.js';
import { buildBoardMarks } from './board-marks.js';
/** The part that is the circuit board, by the names the scans give it. */
const BOARD_RE=/(circuit board|mainboard|logic & charging)/i;
/** Siblings of the board that are not soldered to it: the cord and its plug. */
const NOT_ON_BOARD=/cable|strain relief|overmold|usb-a|tongue|connector shell|battery/i;
const sameOff=(a,b)=>Boolean(a&&b)&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
/**
 * A part that lives on the board: the same explode layer, an interior or board
 * group, and not the cable. Those three together pick out the switch bodies,
 * pads, shields, passives, sensor and controllers on every scan, without
 * pulling in the cord that merely shares their layer.
 */
const onBoard=(p,board)=>p!==board&&sameOff(p.off,board.off)&&(p.group==='interior'||p.group==='board')&&!NOT_ON_BOARD.test(p.name);
const IDENT3=new Float32Array([1,0,0,0,1,0,0,0,1]),ZERO3=[0,0,0];
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uVP; uniform vec3 uOff; uniform vec3 uMin; uniform vec3 uSize; uniform mat3 uRot; uniform vec3 uPiv;
out vec3 vW; out vec3 vN;
void main(){ vec3 p=uMin+aPos*uSize; p=uPiv+uRot*(p-uPiv)+uOff; vW=p; vN=normalize(uRot*aNor); gl_Position=uVP*vec4(p,1.); }`;
const FS=`#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; out vec4 o;
uniform vec3 uCam; uniform vec3 uCol; uniform float uMetal, uRough, uCC, uEmS, uHi, uExposure, uDbg, uAlpha; uniform vec3 uEm;
uniform sampler2D uTex; uniform float uTexOn; uniform vec4 uTexA;
const float PI=3.14159265;
float box(float x,float a,float b,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
// procedural studio: gradient dome + rectangular softboxes (3D, pole-safe); blur widens with roughness
float rl(vec3 d, vec3 L, float w, float h, float s){
  L=normalize(L); float c=dot(d,L); if(c<=0.05) return 0.;
  vec3 up=abs(L.y)>0.95?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 T=normalize(cross(up,L)); vec3 B=cross(L,T);
  vec3 p=d/c; float u=dot(p,T), v=dot(p,B);
  return (smoothstep(w+s,w-s,abs(u))*smoothstep(h+s,h-s,abs(v)))*smoothstep(0.05,0.3,c);
}
vec3 env(vec3 d,float r){
  float s=0.08+r*r*0.9;
  vec3 c=mix(vec3(0.012,0.013,0.016),vec3(0.085,0.09,0.105),smoothstep(-0.3,0.95,d.y));
  c+=vec3(0.04)*smoothstep(0.22,0.0,abs(d.y))*(1.-r*0.5);
  c+=vec3(2.3,2.4,2.6)*rl(d,vec3(0.,1.,0.25),1.1,0.8,s*1.6);
  c+=vec3(2.4,2.5,2.7)*rl(d,vec3(-0.9,0.3,0.35),0.4,0.9,s*1.8);
  c+=vec3(1.9,2.2,2.8)*rl(d,vec3(0.95,0.25,-0.25),0.4,0.8,s*1.8);
  c+=vec3(2.4)*rl(d,vec3(0.1,0.28,-1.),0.9,0.22,s*1.2);
  c+=vec3(0.9,0.95,1.0)*rl(d,vec3(0.15,0.12,1.),0.7,0.12,s*1.2);
  c+=vec3(0.5,0.52,0.58)*smoothstep(0.,-0.7,d.y)*0.8+vec3(2.0,2.1,2.3)*rl(d,vec3(0.1,-1.,0.25),1.1,0.8,s*1.6);
  return c;
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); if(dot(N,V)<0.) N=-N;
  if(uDbg>0.5){ o=vec4(N*0.5+0.5,1.); return; }
  float NV=clamp(dot(N,V),0.,1.); vec3 R=reflect(-V,N);
  vec3 F0=mix(vec3(0.04),uCol,uMetal); float rough=clamp(uRough,0.04,1.);
  vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-NV,5.);
  vec3 diff=uCol*(1.-uMetal);
  vec3 irr=env(N,1.0)*0.9+vec3(0.12,0.125,0.14)*(0.5+0.5*N.y);
  vec3 spec=env(R,rough)*F;
  vec3 base=diff*irr*(1.-F);
  vec3 tx=vec3(0.);
  if(uTexOn>0.5){ tx=pow(texture(uTex,vec2((vW.x-uTexA.x)*uTexA.z,(vW.y-uTexA.y)*uTexA.w)).rgb,vec3(2.2)); base=tx*0.12; }
  // clear coat
  float ccF=0.04+0.96*pow(1.-NV,5.);
  vec3 rf=spec+env(R,0.05)*ccF*uCC;
  if(uAlpha<0.999){
    // Glass cover: the body shows through at uAlpha, the mirror reflection sits on the outer surface at full strength.
    vec3 b=pow(aces((base+uEm*uEmS)*uExposure),vec3(1./2.2));
    vec3 r=pow(aces(rf*uExposure*(1.+uCC*0.2)),vec3(1./2.2));
    float al=clamp(uAlpha+max(max(r.r,r.g),r.b),0.,1.);
    o=vec4(b*uAlpha+r,al); return;
  }
  vec3 col=base+spec;
  col=col*(1.-uCC*ccF*0.5)+env(R,0.05)*ccF*uCC;
  col+=uEm*uEmS; 
  col+=tx*0.62;
  col=mix(col,col+vec3(0.12,0.3,0.55)*0.6,uHi);
  col=aces(col*uExposure); col=pow(col,vec3(1./2.2));
  o=vec4(col,1.);
}`;
const PVS=`#version 300 es
layout(location=0) in vec2 a; uniform mat4 uVP; uniform vec3 uC; uniform vec2 uS; out vec2 v;
void main(){ v=a; gl_Position=uVP*vec4(uC+vec3(a.x*uS.x,0.,a.y*uS.y),1.); }`;
const PFS=`#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uA;
void main(){ float r=length(v); float a=smoothstep(1.,0.15,r); a*=a; o=vec4(0.,0.,0.,a*uA); }`;
const IDFS=`#version 300 es
precision highp float; in vec3 vW; in vec3 vN; out vec4 o; uniform vec3 uId; void main(){ o=vec4(uId,1.); }`;

function mkProg(gl,vs,fs){const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return {p,u}}
async function inflate(b64){const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const ds=new DecompressionStream('deflate-raw');const w=ds.writable.getWriter();w.write(bin);w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer())}
/*
 * Scan files are already compressed on disk, but a viewer that mounts again
 * still paid to decode the same base64 and inflate the same buffer. The hero
 * revisits its scans every rotation, and the library and the explorer often
 * show the same device one click apart. Keep the last two decoded buffers —
 * enough for the device on screen and the next one — and share a decode that
 * is already in flight instead of starting it twice. The buffers are only read
 * by `load`; every per-viewer edit is made on a copy.
 */
const INFLATED=new Map(),INFLATING=new Map();const MAX_INFLATED=2;
function cachedInflated(key){const hit=INFLATED.get(key);if(!hit)return null;INFLATED.delete(key);INFLATED.set(key,hit);return hit}
async function inflateModel(model){const key=model.id||String((model.data||'').length);
  const hit=cachedInflated(key);if(hit)return hit;
  const pending=INFLATING.get(key);if(pending)return pending;
  const work=inflate(model.data||((window.EntigoData&&window.EntigoData[model.id])||[]).join(''))
    .then(buf=>{INFLATING.delete(key);INFLATED.set(key,buf);while(INFLATED.size>MAX_INFLATED)INFLATED.delete(INFLATED.keys().next().value);return buf})
    .catch(error=>{INFLATING.delete(key);throw error});
  INFLATING.set(key,work);return work}
const M4={persp(f,a,n,fa){const t=1/Math.tan(f/2);return [t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]},
  look(e,c,u){let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]];let l=Math.hypot(...z);z=z.map(v=>v/l);let x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]];l=Math.hypot(...x);x=x.map(v=>v/l);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]},
  mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}};
const ease=x=>x<0?0:x>1?1:(x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2);

class EntigoMouseViewer{
  constructor(canvas,opts={}){
    this.canvas=canvas;this.opts=Object.assign({exposure:1.0,autoRotate:0,fov:28,shadow:true,pickable:true,distanceScale:1},opts);
    const gl=this.gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opts.preserve});
    if(!gl)throw new Error('WebGL2 not available');
    this.prog=mkProg(gl,VS,FS);this.pprog=mkProg(gl,PVS,PFS);this.idprog=mkProg(gl,VS,IDFS);
    this.yaw=-0.62;this.pitch=0.42;this.dist=300;this.target=[0,20,0];this.explode=0;this._ex=0;this.model=null;this.parts=[];this.hover=-1;this.selected=-1;this.visible=null;this._hoverAt=null;this.openT=0;this.openCfg=null;this.pressT=0;this.pressCfg=null;this._pressParts=null;this.explodeZoom=null;
    const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);this.quad=quad;
    this.pvao=gl.createVertexArray();gl.bindVertexArray(this.pvao);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
    this._bind();this._raf=requestAnimationFrame(this._loop.bind(this));this._t0=performance.now();this._dirty=true;
  }
  async load(model){
    const gl=this.gl;this.dispose();const buf=await inflateModel(model);this.model=model;this.parts=[];
    const dv=buf.buffer;const bits=model.bits||16,L=(1<<bits)-1;
    for(const pt of model.parts){
      let Q;const nv=pt.nv;
      if(bits===10){const a=new Uint32Array(dv,pt.p[0],nv);Q=new Uint16Array(nv*3);for(let j=0;j<nv;j++){const w=a[j];Q[j*3]=Math.round((w&1023)/1023*65535);Q[j*3+1]=Math.round(((w>>10)&1023)/1023*65535);Q[j*3+2]=Math.round(((w>>20)&1023)/1023*65535)}}
      else Q=new Uint16Array(dv.slice(pt.p[0],pt.p[0]+pt.p[1]));
      // A captured silhouette can overshoot the shell it fits under. Scaling
      // only this part's quantised X/Z about the model centre pulls it back in
      // without touching the scan, the part list or any explode vector.
      const partScale=this.opts.partScale&&this.opts.partScale[pt.n];
      if(partScale){const sx=partScale[0],sz=partScale[1];
        for(let j=0;j<nv;j++){
          Q[j*3]=Math.max(0,Math.min(65535,Math.round(32767.5+(Q[j*3]-32767.5)*sx)));
          Q[j*3+2]=Math.max(0,Math.min(65535,Math.round(32767.5+(Q[j*3+2]-32767.5)*sz)));
        }}
      // A captured part can sit on the wrong side of its own mechanism — the
      // Buds lid magnets were baked beside the hinge while the latch they meet
      // is at the front of the case. This moves only that part's vertices, so
      // the scan, the explode vector and the lid rotation are untouched.
      const partShift=this.opts.partShift&&this.opts.partShift[pt.n];
      if(partShift){for(let j=0;j<nv;j++){for(let k=0;k<3;k++){
        const d=partShift[k]/this.model.sz[k]*65535;
        if(d)Q[j*3+k]=Math.max(0,Math.min(65535,Math.round(Q[j*3+k]+d)));
      }}}
      // A captured panel can stop a fraction of a millimetre short of the
      // shell it is fitted to. The slit is invisible on the real part, but in
      // the viewer it is a window straight onto the bright interior. Grow the
      // part about its own centre to close the seam; this changes no part's
      // explode vector and leaves the scan on disk untouched.
      const partGrow=this.opts.partGrow&&this.opts.partGrow[pt.n];
      if(partGrow){const g=Array.isArray(partGrow)?partGrow:[partGrow,partGrow,partGrow];
        const lo=[65535,65535,65535],hi=[0,0,0];
        for(let j=0;j<nv;j++)for(let k=0;k<3;k++){const v=Q[j*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v}
        for(let j=0;j<nv;j++)for(let k=0;k<3;k++){
          const c=(lo[k]+hi[k])/2;
          Q[j*3+k]=Math.max(0,Math.min(65535,Math.round(c+(Q[j*3+k]-c)*g[k])));
        }}
      const ib=new Uint8Array(dv,pt.i[0],pt.i[1]);const T=new Uint32Array(pt.nt*3);let max=-1,bp=0;
      for(let k=0;k<T.length;k++){let code=0,sh=0,b;do{b=ib[bp++];code|=(b&127)<<sh;sh+=7}while(b&128);const v=max+1-code;if(v>max)max=v;T[k]=v}
      const nb8=new Int8Array(dv,pt.q[0],nv*2);const NR=new Int8Array(nv*3);
      for(let j=0;j<nv;j++){let u=nb8[j*2]/127,w=nb8[j*2+1]/127;let z=1-Math.abs(u)-Math.abs(w);let x=u,y=w;if(z<0){x=(1-Math.abs(w))*(u>=0?1:-1);y=(1-Math.abs(u))*(w>=0?1:-1)}const l=Math.hypot(x,y,z)||1;NR[j*3]=Math.round(x/l*127);NR[j*3+1]=Math.round(y/l*127);NR[j*3+2]=Math.round(z/l*127)}
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      const S={q:Q,n:NR,i:nv<65536?Uint16Array.from(T):T};
      const bp2=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bp2);gl.bufferData(gl.ARRAY_BUFFER,S.q,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,0,0);
      const bn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bn);gl.bufferData(gl.ARRAY_BUFFER,S.n,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,0,0);
      const bi=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bi);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,S.i,gl.STATIC_DRAW);gl.bindVertexArray(null);
      // Centre and extent of this part in model space: the mean and the box of its
      // own vertices. The label that names a part is anchored at the centre, and the
      // plug is rebuilt inside the box the baked shell occupied.
      let mx=0,my=0,mz=0,bx0=1e9,by0=1e9,bz0=1e9,bx1=-1e9,by1=-1e9,bz1=-1e9;
      for(let j=0;j<nv;j++){const qx=Q[j*3],qy=Q[j*3+1],qz=Q[j*3+2];mx+=qx;my+=qy;mz+=qz;if(qx<bx0)bx0=qx;if(qx>bx1)bx1=qx;if(qy<by0)by0=qy;if(qy>by1)by1=qy;if(qz<bz0)bz0=qz;if(qz>bz1)bz1=qz}
      const mnm=this.model.mn,szm=this.model.sz;
      const um=[mx/nv/65535,my/nv/65535,mz/nv/65535];
      const center=[mnm[0]+um[0]*szm[0],mnm[1]+um[1]*szm[1],mnm[2]+um[2]*szm[2]];
      const box={min:[mnm[0]+bx0/65535*szm[0],mnm[1]+by0/65535*szm[1],mnm[2]+bz0/65535*szm[2]],max:[mnm[0]+bx1/65535*szm[0],mnm[1]+by1/65535*szm[1],mnm[2]+bz1/65535*szm[2]]};
      // Key legends are a printed layer sitting on the caps, and the scans give
      // them the caps' own explode vector, so they can never come apart. Mark
      // them here and lift them a little further in `_offsets`: the letters then
      // leave the keys as their own layer instead of travelling glued to them.
      const legend=/legend/i.test(pt.n);
      this.parts.push({name:pt.n,group:pt.g,mat:pt.mat,off:pt.off,delay:pt.dl||0,legend,tex:pt.tex||null,vao,count:S.i.length,type:S.i instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,hidden:false,id:this.parts.length,center,box,buffers:[bp2,bn,bi]})}
    // Optional pictures (a phone's wallpaper) travel with the model as data URIs.
    this._tex={};
    if(model.textures)for(const k of Object.keys(model.textures)){const im=new Image();im.onload=()=>{if(this.model!==model)return;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this._tex[k]=t;this._dirty=true;if(this.opts.preserve)this.render()};im.src=model.textures[k]}
    // The G413's scan has no surface for its printed badge or its two status
    // indicators. They are drawn here instead, on the top plate at the back
    // right, and share its explode offset so they stay on it as it lifts.
    this._addKeyboardDetails();
    // The two rebuilt parts are an upgrade over the baked meshes, not the model
    // itself: if either helper throws, the mouse still has to render with what
    // the scan gave it. Before this guard, one typo in either helper blanked
    // every scanned mouse on the site.
    // The keyboard cord runs first: it also moves the plug to the end of the new
    // cable, and `_upgradePlug` then rebuilds the plug where it landed.
    for(const fix of [()=>this._upgradeKeyboardCord(),()=>this._upgradePlug(),()=>this._upgradeCord(),()=>this._upgradeLegends(),()=>this._addBoardMarks(),()=>this._alignMarkings()]){
      try{fix()}catch(err){console.warn('[entigo] part upgrade skipped',err)}
    }
    // A scan can carry a second copy of a part that belongs to a different
    // group. Retire that mesh completely: it is not listed, picked or drawn.
    // The Magic Mouse's base has a stray "Sensor lens" under its plate; the
    // real lens is the interior part, and the stray one leaked below the base.
    for(const p of this.parts){
      if(this.opts.retireParts&&this.opts.retireParts.some(q=>q.name===p.name&&(!q.group||q.group===p.group)))p.retired=true;
      const partOff=this.opts.partOff&&this.opts.partOff[p.name];
      if(partOff)p.off=partOff;
    }
    // A lid that swings open: the model names the parts that ride the lid and the hinge axis they turn on.
    this.openCfg=model.open||null;for(const q of this.parts)q.opens=!!(this.openCfg&&this.openCfg.parts.includes(q.name));
    // A second group that rides the same open/close but on its own pivot, slide and delay (the ROG Duo's ScreenPad).
    this.open2=(this.openCfg&&this.openCfg.secondary)||null;for(const q of this.parts)q.opens2=!!(this.open2&&this.open2.parts.includes(q.name));
    // A printed marking is not a part of its own. The Buds scan ships the
    // SAMSUNG wordmark as a teardown part — listed, pickable, with an explode
    // vector five millimetres longer than the lid's, so it drifted off the
    // surface it is printed on. Attach it to its host instead: same mesh, same
    // material and position, but a detail now — out of the part list, not
    // pickable, and it travels with the lid through explode, hide, isolate and
    // the opening rotation rather than exploring separately.
    for(const p of this.parts){
      if(p.detail||!/wordmark/i.test(p.name)||!p.box)continue;
      // The nearest surface wins: a mark sits on its own host, so the smallest
      // box-to-box gap identifies it without hard-coding a part name.
      let host=null,best=Infinity;
      for(const other of this.parts){
        if(other===p||other.detail||!other.box)continue;
        let g=0;for(let k=0;k<3;k++)g+=Math.max(0,other.box.min[k]-p.box.max[k],p.box.min[k]-other.box.max[k])**2;
        g=Math.sqrt(g);if(g<best){best=g;host=other}
      }
      if(!host)continue;
      p.detail=true;p.follows=host.name;p.off=host.off;p.delay=host.delay;p.opens=host.opens;p.opens2=host.opens2;
    }
    // A scanned button can be split into its body and a separate face plate.
    // The face is not a second control; attach it to the button it caps so it
    // moves and hides with it and never appears twice in the parts list.
    for(const p of this.parts){
      if(p.detail)continue;
      const m=/^(.*) button face$/i.exec(p.name);
      if(!m)continue;
      const host=this.parts.find(q=>q.name.toLowerCase()===`${m[1]} button`.toLowerCase());
      if(!host)continue;
      p.detail=true;p.follows=host.name;p.off=host.off;p.delay=host.delay;p.opens=host.opens;p.opens2=host.opens2;
    }
    // A pressed button or an unplugged cable belongs to the model, so a new
    // model starts with no gesture attached — the host configures its own.
    this.pressCfg=null;this._pressParts=null;this.pressT=0;
    // `fitDist` is baked into the scan and was tuned for the explorer's wide
    // stage; a narrower host (the home hero's portrait column) needs to sit
    // further back for the same model to read at the same size.
    this.dist=(model.fitDist||260)*this.opts.distanceScale;this.target=model.target||[0,20,0];if(model.view){this.yaw=model.view[0];this.pitch=model.view[1]}this._dirty=true;return this}
  dispose(){const gl=this.gl;if(this._tex){for(const k in this._tex)gl.deleteTexture(this._tex[k]);this._tex=null}for(const p of this.parts){gl.deleteVertexArray(p.vao);if(p.buffers)for(const b of p.buffers)gl.deleteBuffer(b)}this.parts=[]}
  /**
   * Rebuild a keyboard's cord as one long cable: out of the case, down to the
   * desk, around a flat spiral and back out to the plug.
   *
   * The scans model a cable that runs almost straight to its plug, which on a
   * 445 mm board reads as a stub. The new cable is longer than the board is deep
   * and lies coiled behind it, the way one is stored. It also moves the plug:
   * the sleeve, tongue and pads shift together to wherever the cable ends, so
   * `_upgradePlug` rebuilds them on the new mouth instead of in mid-air.
   */
  _upgradeKeyboardCord(){
    const find=n=>this.parts.find(p=>p.name===n);
    // A mouse cord belongs to cord.js, which knows about its boot and overmould.
    if(find('Cable strain relief'))return;
    const cable=find('USB cable')||find('USB-C cable');
    const shell=find('USB-A connector shell'),tongue=find('USB-A tongue'),contacts=find('USB-A gold contacts');
    const board=find('Bottom case')||find('Aluminium top plate')||find('Top plate');
    if(!cable||!cable.box||!shell||!shell.box||!shell.box.min||!board||!board.box)return;
    // A detachable cable starts at the socket it is plugged into; a captive one
    // just inside the back wall, at the height the scan's cable leaves at.
    const socket=find('USB-C socket');
    const rear=board.box.min[2];
    const radius=2.2;
    const cableMidY=(cable.box.min[1]+cable.box.max[1])/2;
    const exit=socket&&socket.box
      ?{x:(socket.box.min[0]+socket.box.max[0])/2,y:(socket.box.min[1]+socket.box.max[1])/2,z:socket.box.min[2]}
      :{x:(cable.box.min[0]+cable.box.max[0])/2,y:Math.min(cableMidY,board.box.max[1]-radius-1),z:rear+4};
    const cord=buildKeyboardCord({exit,rear,shellBox:shell.box,boardWidth:this.model.sz[0]});
    // Shift the plug to the end of the cable. Only its placement moves; the
    // sleeve, tongue and pads are rebuilt from this box a moment later.
    const oldX=(shell.box.min[0]+shell.box.max[0])/2;
    const dx=cord.plug.centerX-oldX,dy=cord.plug.bottomY-shell.box.min[1],dz=cord.plug.mouthZ-shell.box.min[2];
    for(const p of [shell,tongue,contacts]){
      if(!p)continue;
      if(p.box)p.box={min:[p.box.min[0]+dx,p.box.min[1]+dy,p.box.min[2]+dz],max:[p.box.max[0]+dx,p.box.max[1]+dy,p.box.max[2]+dz]};
      if(p.center)p.center=[p.center[0]+dx,p.center[1]+dy,p.center[2]+dz];
    }
    // A braided sleeve, not an extruded pipe: the baked cable was one notch too
    // glossy, which is most of why a rebuilt cord reads as rigid plastic.
    cable.mat={c:[0.026,0.026,0.03],m:0,r:0.8,cc:0,e:[0,0,0],es:0};
    this._uploadMesh(cable,cord.cable);
    cable.box=cord.box;
    // The label for the cable points at the coil, which is where the part now is.
    cable.center=[cord.coil.x,cord.coil.y,cord.coil.z];
    this._dirty=true;
  }
  /**
   * Replace the baked Type-A plug with the same folded sleeve, tongue and pads the
   * drives use. The baked parts are kept in place — same names, groups, explode
   * vectors and materials — so the parts list, teardown order and picking are
   * untouched; only their geometry is rebuilt, at full precision.
   */
  _upgradePlug(){
    const find=n=>this.parts.find(p=>p.name===n);
    const shell=find('USB-A connector shell'),tongue=find('USB-A tongue'),contacts=find('USB-A gold contacts');
    if(!shell||!tongue||!contacts||!shell.box)return;
    const b=shell.box;
    // A mouse's plug is rebuilt on the model's centreline, because its cable
    // leaves the boot there. A keyboard's cable is modelled at its own offset —
    // the Razer's plug sits 73 mm left of the model centre — so its plug is
    // rebuilt in the box it occupies. That box has just been moved by
    // `_upgradeKeyboardCord` to the end of the new coiled cable, so the detailed
    // shell, tongue and pads land on the end of the cable rather than mid-air.
    const keyboard=!find('Cable strain relief');
    // On the model's centreline, not on the baked plug's: every scan puts its
    // plug about eleven millimetres to one side, and a mouse's cord does not.
    // `centerX` is the name `buildUsbPlug` takes, so it is the name used here:
    // a different spelling between the two threw a ReferenceError the moment a
    // scanned mouse's model finished loading, and the whole 3D view fell over.
    const centerX=keyboard?(b.min[0]+b.max[0])/2:this.model.mn[0]+this.model.sz[0]/2;
    const plug=buildUsbPlug({mouthZ:b.min[2],bottomY:b.min[1],centerX});
    // The drives' own surfaces for a plug: nickel-plated steel and gold-flashed
    // copper. The baked mouse used a lighter, glossier chrome that blew out to
    // white in the viewer's studio light.
    shell.mat={c:[0.62,0.64,0.68],m:1,r:0.42,cc:0,e:[0,0,0],es:0};
    // A black insulator under the pads, so the mouth does not end in a mirror.
    tongue.mat={c:[0.05,0.055,0.062],m:0,r:0.55,cc:0.12,e:[0,0,0],es:0};
    contacts.mat={c:[0.788,0.647,0.345],m:1,r:0.25,cc:0,e:[0,0,0],es:0};
    this._uploadMesh(shell,plug.shell);this._uploadMesh(tongue,plug.tongue);this._uploadMesh(contacts,plug.contacts);
    // The callouts point at the rebuilt geometry, which sits on the centreline.
    for(const p of [shell,tongue,contacts])if(p&&p.center)p.center=[centerX,p.center[1],p.center[2]];
    // A keyboard's cable ends in a bare steel sleeve on the scan: the rod runs
    // straight into its back face with no moulding. Rebuild the rubber boot the
    // mice have — wider than the sleeve, tapered over a centimetre onto the
    // cable — so the two ends of the library match. It is a detail part: it is
    // not in the teardown list and not pickable, and it follows the plug shell
    // so hiding or isolating that part hides the boot with it.
    if(keyboard){
      // The neck is the cable's own radius, not the scan's: a keyboard's baked
      // cable part carries its moulded strain relief, so its bounding box is
      // 13 mm across on the Razer. Sizing the boot off that put an 8.8 mm knob
      // on the back of the plug with a 3.8 mm cable coming out of it.
      const cy=(b.min[1]+b.max[1])/2;
      const over=buildPlugOvermold({backZ:b.max[2],centerX,centerY:cy,cableY:cy,cableRadius:KEYBOARD_CORD.radius});
      const detail={name:'USB-A plug overmold',group:'cable',mat:{c:[0.025,0.025,0.029],m:0,r:0.6,cc:0.14,e:[0,0,0],es:0},off:shell.off,delay:shell.delay,detail:true,follows:'USB-A connector shell',hidden:false,id:this.parts.length,center:[centerX,cy,b.max[2]+9],vao:null,buffers:null};
      this._uploadMesh(detail,over);this.parts.push(detail);
    }
  }
  /** Swap one part's geometry for a mesh in model millimetres. */
  _uploadMesh(p,mesh){
    const gl=this.gl;const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const bp=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bp);gl.bufferData(gl.ARRAY_BUFFER,mesh.positions,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    // cord.js and plug.js pack normals two-to-a-vertex in the same octahedral
    // form as the baked scans, and the shader reads three bytes. Uploading the
    // pairs as if they were xyz sheared every normal by a third of a vertex: the
    // rebuilt cable came out in torn, black facets while the baked parts around
    // it were smooth. Unpack them here, exactly as `load` does for the scans.
    const nv=mesh.positions.length/3,pn=mesh.normals,un=new Int8Array(nv*3);
    for(let j=0;j<nv;j++){let u=pn[j*2]/127,w=pn[j*2+1]/127;const z=1-Math.abs(u)-Math.abs(w);let x=u,y=w;
      if(z<0){x=(1-Math.abs(w))*(u>=0?1:-1);y=(1-Math.abs(u))*(w>=0?1:-1)}
      const l=Math.hypot(x,y,z)||1;un[j*3]=Math.round(x/l*127);un[j*3+1]=Math.round(y/l*127);un[j*3+2]=Math.round(z/l*127)}
    const bn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bn);gl.bufferData(gl.ARRAY_BUFFER,un,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,0,0);
    const bi=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bi);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);gl.deleteVertexArray(p.vao);
    if(p.buffers)for(const b of p.buffers)gl.deleteBuffer(b);
    p.vao=vao;p.count=mesh.indices.length;p.type=gl.UNSIGNED_INT;p.mn=[0,0,0];p.sz=[1,1,1];p.buffers=[bp,bn,bi];this._dirty=true}
  /** Printed details the scan does not model, for the keyboards that have them. */
  _addKeyboardDetails(){
    const plate=this.parts.find(p=>p.name==='Aluminium top plate');
    const lenses=this.parts.find(p=>p.name==='Key light lenses');
    if(!plate||!plate.box||!lenses)return;
    const b=plate.box;
    // The plate's back-right corner is clear of keycaps out to x≈132 (the
    // numpad's own top row only starts ~27 mm forward), so the mark sits in the
    // corner with the same 3.5 mm of plate showing on its back and right sides,
    // clear of the corner rounding. The indicators go out to its left, over the
    // numpad, as on the real board — with a long run of plate between them and
    // the G rather than huddled against it.
    const details=buildLogitechDetails({
      x:b.max[0]-10,
      y:b.max[1]+0.02,
      z:b.min[2]+10,
      radius:6.5,
      ledX:b.max[0]-37.6,
      ledZ:b.min[2]+8.7,
    });
    const add=(name,mesh,mat)=>{
      const p={name,group:'case',mat,off:plate.off,delay:plate.delay,detail:true,follows:'Aluminium top plate',hidden:false,id:this.parts.length,center:[0,0,0],vao:null,buffers:null};
      this._uploadMesh(p,mesh);
      this.parts.push(p);
    };
    add('Logitech G badge',details.badge,{c:[0.86,0.87,0.88],m:0,r:0.45,cc:0.3,e:[0,0,0],es:0});
    add('Status indicator bezels',details.bezels,{c:[0.018,0.02,0.018],m:0,r:0.35,cc:0.35,e:[0,0,0],es:0});
    // The Carbon's status lamps are red, like its key backlight.
    add('Status indicators',details.lenses,{c:[0.5,0.02,0.01],m:0,r:0.25,cc:0.5,e:[1,0.025,0.015],es:3.2});
  }
  /**
   * Print the silkscreen on the circuit board: an outline around every part
   * soldered to it and a short reference beside each, in the stroke font the
   * key legends use. The scan gives the board as bare green fibreglass, so on
   * its own it says nothing about what sits where — and once the board is
   * isolated, nothing at all. It is a printed detail: not in the parts list,
   * not pickable, and it goes wherever the board goes.
   */
  _addBoardMarks(){
    const board=this.parts.find(p=>BOARD_RE.test(p.name));
    if(!board||!board.box)return;
    const items=this.parts.filter(p=>onBoard(p,board)&&p.box).map(p=>({name:p.name,box:p.box}));
    const id=((this.model&&this.model.id)||'').toUpperCase();
    const marks=buildBoardMarks({boardBox:board.box,items,code:`${id} · 2L`});
    if(!marks.mesh.indices.length)return;
    const b=board.box;
    const detail={name:'Board silkscreen',group:board.group,
      mat:{c:[0.84,0.87,0.85],m:0,r:0.6,cc:0.12,e:[0,0,0],es:0},
      off:board.off,delay:board.delay,detail:true,silkscreen:true,follows:board.name,hidden:true,
      id:this.parts.length,center:[(b.min[0]+b.max[0])/2,b.max[1],(b.min[2]+b.max[2])/2],vao:null,buffers:null};
    this._uploadMesh(detail,marks.mesh);
    this.parts.push(detail);
    this._dirty=true;
  }
  /**
   * Replace the scan's baked legend decal with generated lettering.
   *
   * Both keyboards carry their letters as photogrammetry mesh: a few hundred
   * triangles per key, which go lumpy the moment you zoom in. The replacement
   * is the single-stroke font in legends.js, laid out from the same measured
   * key positions, so each character is a crisp extruded plate on the cap. It
   * keeps the part's own material — white on the G413, Razer green on the Mini
   * — and its explode vector, so the letters still lift off as their own layer.
   */
  _upgradeLegends(){
    const part=this.parts.find(p=>/^Keycap legends$/i.test(p.name));
    const layout=this.model&&KEYBOARD_LEGENDS[this.model.id];
    if(!part||!layout)return;
    const mesh=buildKeyboardLegends(layout,this.model.id);
    if(!mesh.indices.length)return;
    this._uploadMesh(part,mesh);
    this._dirty=true;
  }
  /**
   * Keep a printed marking travelling with the surface it is printed on.
   *
   * The Buds scan carries its wordmark as a part of its own — correctly, it is
   * a layer that lifts off the lid in the teardown — but it hands that part a
   * *later* delay than the lid while its explode vector is only five
   * millimetres longer. The lid therefore outruns it for the first half of the
   * scrub, the wordmark sinks through the lid and disappears, and it only
   * resurfaces once it overtakes. Taking the nearer part's delay costs nothing
   * at full explode, where the two vectors still separate by their own five
   * millimetres, and closes that window for good.
   */
  _alignMarkings(){
    const MARKING=/wordmark|badge|logo|decal|print/i;
    for(const part of this.parts){
      if(!part.off||!MARKING.test(part.name))continue;
      // Only a marking's immediate neighbour counts as its host, so an
      // unrelated part that merely happens to travel early cannot claim it.
      const reach=Math.hypot(part.off[0],part.off[1],part.off[2])*0.15;
      let host=null,best=Infinity;
      for(const other of this.parts){
        if(other===part||!other.off)continue;
        const d=Math.hypot(part.off[0]-other.off[0],part.off[1]-other.off[1],part.off[2]-other.off[2]);
        if(d<best){best=d;host=other}
      }
      if(host&&best<=reach&&host.delay<part.delay)part.delay=host.delay;
    }
  }
  setExplode(t){this.explode=Math.max(0,Math.min(1,t));this._dirty=true}
  /** Host-supplied zoom-out for an explosion, used instead of the model's own. */
  setExplodeZoom(value){this.explodeZoom=value==null?null:Math.max(0,value);this._dirty=true}
  /** Slower, eased explode for a one-off jump (a button, a deep link). */
  animateExplode(to,ms=1400){const from=this.explode,t0=performance.now();const step=()=>{const k=Math.min(1,(performance.now()-t0)/ms);this.explode=from+(to-from)*(k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2);this._dirty=true;if(k<1)requestAnimationFrame(step)};step()}
  setView(yaw,pitch,dist){if(yaw!=null)this.yaw=yaw;if(pitch!=null)this.pitch=pitch;if(dist!=null)this.dist=dist;this._dirty=true}
  /**
   * Move the camera closer or further without changing the angle. Hosts use
   * this for touch zoom controls; pinch and the wheel drive `dist` directly.
   */
  zoomBy(factor){const next=this.dist*factor;if(!Number.isFinite(next))return;this.dist=Math.max(60,Math.min(900,next));this._dirty=true}
  setHidden(name,h){for(const p of this.parts)if(p.name===name)p.hidden=h;this._dirty=true}
  setSelected(i){this.selected=i;this._dirty=true}
  setHover(i){if(this.hover!==i){this.hover=i;this._dirty=true}}
  // Printed details are not parts of the teardown, so they stay out of the list.
  getParts(){return this.parts.filter(p=>!p.detail&&!p.retired).map(p=>({id:p.id,name:p.name,group:p.group,hidden:p.hidden}))}
  /** Where a part's centre sits on the canvas right now, in CSS pixels, or null when it is behind the camera. */
  projectPart(i){const p=this.parts[i];if(!this.model||!p)return null;const o=this._offsets(p);const po=this._pressOffset(p);o[0]+=po[0];o[1]+=po[1];o[2]+=po[2];let cx0=p.center[0],cy0=p.center[1],cz0=p.center[2];
    const rot=(centre,pivot,m)=>{const dx=centre[0]-pivot[0],dy=centre[1]-pivot[1],dz=centre[2]-pivot[2];return [pivot[0]+m[0]*dx+m[3]*dy+m[6]*dz,pivot[1]+m[1]*dx+m[4]*dy+m[7]*dz,pivot[2]+m[2]*dx+m[5]*dy+m[8]*dz]};
    const rk=this._rot(p,this._openK());if(rk)[cx0,cy0,cz0]=rot([cx0,cy0,cz0],this.openCfg.pivot,rk);
    const rk2=this._rot2(p,this._openK());if(rk2)[cx0,cy0,cz0]=rot([cx0,cy0,cz0],this.open2.pivot,rk2);const sl2=this._slide2(p,this._openK());if(sl2){o[0]+=sl2[0];o[1]+=sl2[1];o[2]+=sl2[2]}
    const pr=this._pressRot(p);if(pr)[cx0,cy0,cz0]=rot([cx0,cy0,cz0],p.pressHinge,pr);
    const x=cx0+o[0],y=cy0+o[1],z=cz0+o[2];const {vp}=this._vp();
    const cw=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];if(cw<=0.001)return null;
    const cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13];
    return {x:(cx/cw*0.5+0.5)*this.canvas.clientWidth,y:(0.5-cy/cw*0.5)*this.canvas.clientHeight}}
  setHiddenById(i,h){if(this.parts[i])this.parts[i].hidden=h;this._dirty=true}
  /**
   * Isolate one part. A board takes the parts soldered to it with it — an
   * isolated circuit board with its switch bodies, pads and sensor hidden is a
   * blank green rectangle — and a printed detail stays with the part it is
   * printed on, so the silkscreen comes with the board and the badge with the
   * plate.
   */
  isolate(i){
    const shown=new Set();
    if(i==null){for(const p of this.parts)shown.add(p.id)}
    else{
      const main=this.parts[i];
      if(main){
        shown.add(main.id);
        if(BOARD_RE.test(main.name))for(const p of this.parts)if(onBoard(p,main))shown.add(p.id);
      }
    }
    for(const p of this.parts){
      if(!p.detail||!p.follows||shown.has(p.id))continue;
      const host=this.parts.find(q=>q.name===p.follows);
      if(host&&shown.has(host.id))shown.add(p.id);
    }
    for(const p of this.parts)p.hidden=!shown.has(p.id);
    this._dirty=true;
  }
  /*
   * Printed boresight marks are only worth showing when their board is the
   * thing being looked at. In a whole exploded device they are a scatter of
   * white rectangles on every board face, which reads as stray geometry, so
   * they stay out of `showAll`; isolating the board turns them back on.
   */
  showAll(){for(const p of this.parts)p.hidden=!!p.silkscreen;this._dirty=true}
  animateView(yaw,pitch,dist,ms=900){const y0=this.yaw,p0=this.pitch,d0=this.dist,t0=performance.now();let dy=yaw==null?0:((yaw-y0+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;const step=()=>{const k=Math.min(1,(performance.now()-t0)/ms),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;if(yaw!=null)this.yaw=y0+dy*e;if(pitch!=null)this.pitch=p0+(pitch-p0)*e;if(dist!=null)this.dist=d0+(dist-d0)*e;this._dirty=true;if(k<1)requestAnimationFrame(step)};step()}

  _bind(){
    const c=this.canvas;
    const pointers=new Map();
    let drag=null;
    let pinch=null;
    const spread=()=>{
      const points=Array.from(pointers.values());
      if(points.length<2)return 1;
      return Math.max(1,Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y));
    };
    const hover=(e)=>{
      if(!this.opts.pickable||!this.onHover)return;
      const r=c.getBoundingClientRect();
      this._hoverAt={x:e.clientX-r.left,y:e.clientY-r.top};
    };
    c.style.touchAction='none';
    c.addEventListener('pointerdown',e=>{
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      try{c.setPointerCapture(e.pointerId)}catch{}
      if(pointers.size===1){
        drag={x:e.clientX,y:e.clientY,m:false};
        pinch=null;
      }else if(pointers.size===2){
        // A second finger turns the gesture from orbit into pinch. The orbit
        // stops immediately so the model does not jump as the fingers spread.
        drag=null;
        pinch={start:this.dist,distance:spread()};
      }
    });
    c.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId)){
        // A mouse moving without a button down is a hover, not a drag.
        hover(e);
        return;
      }
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size>=2){
        if(!pinch)pinch={start:this.dist,distance:spread()};
        const d=spread();
        this.dist=Math.max(60,Math.min(900,pinch.start*pinch.distance/d));
        this._dirty=true;
        return;
      }
      if(drag){
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(Math.abs(dx)+Math.abs(dy)>2)drag.m=true;
        drag.x=e.clientX;drag.y=e.clientY;
        this.yaw-=dx*0.006;
        this.pitch=Math.max(-1.5,Math.min(1.5,this.pitch+dy*0.008));
        this._dirty=true;
      }else{
        // Hover picking needs a read-back from the GPU, which stalls until the
        // frame it asked for has been drawn. Queue the position instead and let
        // the loop pick once per frame: a pointer that fires several moves per
        // frame used to pay for a full pick pass each time.
        hover(e);
      }
    });
    const end=e=>{
      pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      if(pointers.size===0){
        if(drag&&!drag.m&&this.onSelect){
          const r=c.getBoundingClientRect();
          const i=this.pick(e.clientX-r.left,e.clientY-r.top);
          this.selected=i;
          this._dirty=true;
          this.onSelect(i<0?null:this.parts[i]);
        }
        drag=null;
      }
    };
    c.addEventListener('pointerup',end);
    c.addEventListener('pointercancel',e=>{
      pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      drag=null;
    });
    c.addEventListener('wheel',e=>{if(!this.opts.pickable)return;e.preventDefault();this.dist=Math.max(60,Math.min(900,this.dist*Math.exp(e.deltaY*0.001)));this._dirty=true},{passive:false});
  }
  /**
   * Rebuild the cord on the centreline: strain relief, cable and overmould.
   *
   * The baked cord is eleven millimetres off-centre and its overmould is a block
   * with a funnel in front of it. Both scans also place the plug off to one side
   * of the boot, so shifting the baked parts sideways (the old approach) centred
   * the boot and left the rest kinked. These three pieces are generated instead,
   * from the boot and shell positions in the scan, so they meet at both ends and
   * the plug sits under the middle of the mouse.
   */
  _upgradeCord(){
    const find=n=>this.parts.find(p=>p.name===n);
    const boot=find('Cable strain relief'),shell=find('USB-A connector shell'),over=find('USB-A plug overmold');
    const cable=find('Braided cable')||find('USB cable');
    if(!boot||!shell||!over||!boot.box||!shell.box||!over.box)return;
    const centreX=this.model.mn[0]+this.model.sz[0]/2;
    const cord=buildCord({bootBox:boot.box,shellBox:shell.box,overmoldBox:over.box,centreX});
    // A mouse cord is a matte rubber moulding over a braided core, not the
    // gloss the scanned parts carry.
    boot.mat={c:[0.024,0.024,0.027],m:0,r:0.72,cc:0.05,e:[0,0,0],es:0};
    over.mat={c:[0.028,0.029,0.034],m:0,r:0.6,cc:0.12,e:[0,0,0],es:0};
    if(cable)cable.mat={c:[0.02,0.02,0.023],m:0,r:0.78,cc:0,e:[0,0,0],es:0};
    this._uploadMesh(boot,cord.boot);
    this._uploadMesh(over,cord.overmold);
    if(cable)this._uploadMesh(cable,cord.cable);
    // Label anchors, so a callout points at the new geometry rather than the
    // baked part's old centre.
    boot.center=[centreX,cord.bounds.boot.y,(cord.bounds.boot.z0+cord.bounds.boot.z1)/2];
    over.center=[centreX,cord.bounds.overmold.y,(cord.bounds.overmold.z0+cord.bounds.overmold.z1)/2];
    if(cable)cable.center=[centreX,(cord.bounds.boot.y+cord.bounds.plug.y)/2-1,(cord.bounds.boot.z0+cord.bounds.overmold.z0)/2];
    this._dirty=true;
  }
  /** How far the lid is open right now, 0..1. Exploding closes it again, so the two never fight. */
  _openK(){return this.openCfg?this.openT*(1-this.explode):0}
  /** Rotation (column-major 3x3) about a unit-ish model-space axis. */
  _axisRot(a,t){const l=Math.hypot(a[0],a[1],a[2])||1,x=a[0]/l,y=a[1]/l,z=a[2]/l,co=Math.cos(t),si=Math.sin(t),v=1-co;
    return [co+x*x*v,y*x*v+z*si,z*x*v-y*si, x*y*v-z*si,co+y*y*v,z*y*v+x*si, x*z*v+y*si,y*z*v-x*si,co+z*z*v]}
  /** Rotation that swings a lid part about the hinge axis, or null when the part stays put. */
  _rot(p,k){if(!p.opens||k<=0.0001)return null;const c=this.openCfg;return this._axisRot(c.axis,c.angle*Math.PI/180*k)}
  /** How far the second group is open: it waits while the lid starts to close, then tilts and slides home. */
  _k2(k){const c=this.open2;if(!c)return 0;const t0=c.t0||0,x=Math.max(0,Math.min(1,((1-k)-t0)/(1-t0)));return 1-x*x*(3-2*x)}
  _rot2(p,k){if(!p.opens2)return null;const s=this._k2(k);if(s<=0.0001)return null;const c=this.open2;return this._axisRot(c.axis,c.angle*Math.PI/180*s)}
  _slide2(p,k){if(!p.opens2)return null;const s=this._k2(k),v=this.open2.slide||[0,0,0];return [v[0]*s,v[1]*s,v[2]*s]}
  /**
   * Rotation that presses the front of a click plate down while its rear edge
   * stays on the hinge. The pivot and angle are taken from the part's own box
   * in `setPressConfig`; the sign is negative because the front is at -Z.
   */
  _pressRot(p){if(!p.pressHinge||!p.pressAngle||this.pressT<=0.0001)return null;return this._axisRot([1,0,0],-p.pressAngle*this.pressT)}
  setOpen(t){this.openT=Math.max(0,Math.min(1,t));this._dirty=true}
  /**
   * Attach a physical gesture to the model's own parts.
   *
   * `spread` sends each part away from the model's centreline instead of along
   * one shared vector, which is how two headband sliders extend in opposite
   * directions from a single control.
   */
  setPressConfig(cfg){
    this._pressParts=new Set();this.pressCfg=cfg?{parts:cfg.parts||[],axis:cfg.axis||[0,-1,0],distance:cfg.distance||0,spread:!!cfg.spread,hinge:!!cfg.hinge}:null;
    for(const p of this.parts){p.pressDir=null;p.pressHinge=null;p.pressAngle=0}
    if(this.pressCfg&&this.model){
      const names=new Set(this.pressCfg.parts);const centre=this.model.mn[0]+this.model.sz[0]/2;
      for(const p of this.parts){
        if(!names.has(p.name))continue;
        const cx=p.center?p.center[0]:centre;
        p.pressDir=this.pressCfg.spread?[Math.sign(cx-centre)||1,0,0]:this.pressCfg.axis;
        if(this.pressCfg.hinge&&p.box){
          // The front edge is the -Z edge of a mouse part. Keep the rear edge
          // fixed and choose the angle that drops the front by `distance`.
          const depth=Math.max(1,p.box.max[2]-p.box.min[2]);
          p.pressHinge=[0,p.box.min[1],p.box.max[2]];
          p.pressAngle=Math.asin(Math.min(1,this.pressCfg.distance/depth));
        }
        this._pressParts.add(p);
      }
      // A detail part (the plug's moulded boot, a printed overlay) follows its
      // host for visibility. It has to follow the host's gesture too, or the
      // host slides out of it — the keyboard plug's overmold was left behind
      // when the shell and cable unplugged, so the port looked torn off.
      for(const p of this.parts){
        if(!p.follows||this._pressParts.has(p))continue;
        const host=this.parts.find(q=>q.name===p.follows);
        if(!host||!this._pressParts.has(host))continue;
        p.pressDir=host.pressDir;
        if(host.pressHinge){p.pressHinge=host.pressHinge;p.pressAngle=host.pressAngle}
        this._pressParts.add(p);
      }
    }
    this._dirty=true;
  }
  setPress(t){const next=Math.max(0,Math.min(1,t));if(next!==this.pressT){this.pressT=next;this._dirty=true}}
  _pressOffset(p){
    if(!this.pressCfg||!this._pressParts||!this._pressParts.has(p))return [0,0,0];
    if(p.pressHinge)return [0,0,0];
    const d=this.pressCfg.distance*this.pressT;if(d<=0.00001)return [0,0,0];
    const a=p.pressDir||this.pressCfg.axis;return [a[0]*d,a[1]*d,a[2]*d];
  }
  /**
   * The parts whose own surfaces sit closest to this one, by the vertex boxes
   * the scan supplied. Printed overlays are skipped: a line to the lettering on
   * a keycap is not a connection, and the letters ride on a part already listed.
   */
  nearestParts(i,limit=3){
    const a=this.parts[i];if(!a||!a.box)return [];
    const gap=(p,q)=>{let s=0;for(let k=0;k<3;k++){const d=Math.max(0,p.min[k]-q.max[k],q.min[k]-p.max[k]);s+=d*d}return Math.sqrt(s)};
    const contains=(outer,inner)=>{for(let k=0;k<3;k++){if(outer.min[k]>inner.min[k]+0.01||outer.max[k]<inner.max[k]-0.01)return false}return true};
    const anchor=a.center||[0,0,0];
    const from=(p)=>{const c=p.center||[0,0,0];return Math.hypot(c[0]-anchor[0],c[1]-anchor[1],c[2]-anchor[2])};
    // The same rule as the procedural helper: a part is not in contact with the
    // shell that was moulded around it, so an enclosure is not offered as the
    // neighbour of an internal part. An enclosure that is itself selected keeps
    // its links, because a lid really does meet the case it closes.
    const enclosure=/shell|case\b|case base|plate|lid|cap\b|frame|band\b|cushion|yoke|housing|cradle|holder|carrier/i;
    const sourceIsEnclosure=enclosure.test(a.name);
    return this.parts
      .map((p,j)=>({j,p,d:p===a||!p.box?Infinity:gap(a.box,p.box)}))
      .filter(x=>x.j!==i&&Number.isFinite(x.d)&&!x.p.hidden&&!x.p.retired&&!x.p.detail)
      .filter(x=>!contains(x.p.box,a.box))
      .filter(x=>sourceIsEnclosure||!enclosure.test(x.p.name))
      .sort((x,y)=>x.d-y.d||from(x.p)-from(y.p))
      .slice(0,limit)
      .map(x=>x.j);
  }
  _offsets(p){const t=ease(Math.max(0,Math.min(1,(this.explode-p.delay*0.35)/(1-p.delay*0.35))));const lift=p.legend?12*t:0;return [p.off[0]*t,p.off[1]*t+lift,p.off[2]*t]}
  _vp(){const gl=this.gl,c=this.canvas;const dpr=Math.min(window.devicePixelRatio||1,2);const w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    const ex=this.explodeZoom!=null?this.explodeZoom:(this.model&&this.model.exZoom!=null?this.model.exZoom:0.42);const D=this.dist*(1+ex*this.explode+(this.openCfg&&this.openCfg.zoom?this.openCfg.zoom:0)*this._openK()),ty=this.target[1]-(this.model&&this.model.exLift!=null?this.model.exLift:10)*this.explode+(this.openCfg&&this.openCfg.lift?this.openCfg.lift:0)*this._openK();const tg=[this.target[0],ty,this.target[2]];const cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);const cam=[tg[0]+D*cp*Math.sin(this.yaw),tg[1]+D*sp,tg[2]+D*cp*Math.cos(this.yaw)];
    const P=M4.persp(this.opts.fov*Math.PI/180,w/h,10,3000),V=M4.look(cam,tg,[0,1,0]);this._cam=cam;return {vp:M4.mul(P,V),w,h}}
  _draw(prog,id,pass){const gl=this.gl;const openK=this._openK();let list=this.parts;if(pass===2){const c=this._cam;list=this.parts.filter(q=>q.mat&&q.mat.a!=null&&q.mat.a<1).map(q=>{const o=this._offsets(q);const k=q.center;return [q,Math.hypot(k[0]+o[0]-c[0],k[1]+o[1]-c[1],k[2]+o[2]-c[2])]}).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}for(const p of list){if(p.hidden||p.retired)continue;if(id&&p.detail)continue;if(pass===1&&p.mat&&p.mat.a!=null&&p.mat.a<1)continue;
      // A printed detail is not a teardown part, but it lives on one; hiding or
      // isolating that part has to take the badge, the lamps or the boot with it.
      if(p.follows){const host=this.parts.find(q=>q.name===p.follows);if(host&&host.hidden)continue}
      const o=this._offsets(p);const po=this._pressOffset(p);o[0]+=po[0];o[1]+=po[1];o[2]+=po[2];const sl=this._slide2(p,openK);if(sl){o[0]+=sl[0];o[1]+=sl[1];o[2]+=sl[2]}
      // Baked parts live in the model's box; a rebuilt part carries its own (the
      // plug uses millimetres directly, so its small features survive).
      const mn=p.mn||this.model.mn,sz=p.sz||this.model.sz;gl.uniform3f(prog.u.uMin,mn[0],mn[1],mn[2]);gl.uniform3f(prog.u.uSize,sz[0],sz[1],sz[2]);
      gl.uniform3f(prog.u.uOff,o[0],o[1],o[2]);
      const pr=this._pressRot(p);const rk=pr||this._rot(p,openK)||this._rot2(p,openK);gl.uniformMatrix3fv(prog.u.uRot,false,rk||IDENT3);const pv=pr?p.pressHinge:(p.opens2?this.open2.pivot:(this.openCfg?this.openCfg.pivot:ZERO3));gl.uniform3f(prog.u.uPiv,pv[0],pv[1],pv[2]);
      if(id){const k=p.id+1;gl.uniform3f(prog.u.uId,(k&255)/255,((k>>8)&255)/255,((k>>16)&255)/255)}
      else{const m=p.mat;gl.uniform3f(prog.u.uCol,m.c[0],m.c[1],m.c[2]);gl.uniform1f(prog.u.uMetal,m.m);gl.uniform1f(prog.u.uRough,m.r);gl.uniform1f(prog.u.uCC,m.cc);gl.uniform3f(prog.u.uEm,m.e[0],m.e[1],m.e[2]);gl.uniform1f(prog.u.uEmS,m.es);gl.uniform1f(prog.u.uAlpha,m.a==null?1:m.a);gl.uniform1f(prog.u.uHi,(p.id===this.hover||p.id===this.selected)?0.35:0);const tt=p.tex&&this._tex&&this._tex[p.tex.k];if(tt){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tt);gl.uniform1i(prog.u.uTex,0);gl.uniform1f(prog.u.uTexOn,1);gl.uniform4fv(prog.u.uTexA,p.tex.a)}else gl.uniform1f(prog.u.uTexOn,0)}
      gl.bindVertexArray(p.vao);gl.drawElements(gl.TRIANGLES,p.count,p.type,0)}}
  render(){if(!this.model)return;const gl=this.gl;const {vp,w,h}=this._vp();gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    if(this.opts.shadow){const m=this.model;gl.useProgram(this.pprog.p);gl.uniformMatrix4fv(this.pprog.u.uVP,false,vp);gl.uniform3f(this.pprog.u.uC,0,-0.2,0);const sx=(m.size?m.size[0]:70)*0.85,sz=(m.size?m.size[2]:120)*0.8;gl.uniform2f(this.pprog.u.uS,sx*(1+this.explode*0.3),sz*(1+this.explode*0.2));gl.uniform1f(this.pprog.u.uA,0.55*(1-this.explode*0.35)*Math.max(0,Math.min(1,(this.pitch+0.02)/0.2)));
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.bindVertexArray(this.pvao);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);gl.disable(gl.BLEND)}
    const pr=this.prog;gl.useProgram(pr.p);gl.uniformMatrix4fv(pr.u.uVP,false,vp);gl.uniform3fv(pr.u.uCam,this._cam);gl.uniform3fv(pr.u.uMin,this.model.mn);gl.uniform3fv(pr.u.uSize,this.model.sz);gl.uniform1f(pr.u.uExposure,this.opts.exposure);gl.uniform1f(pr.u.uDbg,this.opts.debugNormals?1:0);
    this._draw(pr,false,1);
    if(this.parts.some(q=>q.mat&&q.mat.a!=null&&q.mat.a<1)){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);this._draw(pr,false,2);gl.depthMask(true);gl.disable(gl.BLEND)}}
  pick(x,y){const gl=this.gl,c=this.canvas;if(!this.model)return -1;const {vp,w,h}=this._vp();
    if(!this._pfb){this._pfb=gl.createFramebuffer();this._ptex=gl.createTexture();this._prb=gl.createRenderbuffer()}
    if(this._pw!==w||this._ph!==h){gl.bindTexture(gl.TEXTURE_2D,this._ptex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindRenderbuffer(gl.RENDERBUFFER,this._prb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,this._pfb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this._ptex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this._prb);this._pw=w;this._ph=h}
    gl.bindFramebuffer(gl.FRAMEBUFFER,this._pfb);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
    const pr=this.idprog;gl.useProgram(pr.p);gl.uniformMatrix4fv(pr.u.uVP,false,vp);gl.uniform3fv(pr.u.uMin,this.model.mn);gl.uniform3fv(pr.u.uSize,this.model.sz);this._draw(pr,true);
    const dpr=w/c.clientWidth;const px=new Uint8Array(4);gl.readPixels(Math.round(x*dpr),h-1-Math.round(y*dpr),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const k=px[0]|(px[1]<<8)|(px[2]<<16);return k-1}
  _loop(){this._raf=requestAnimationFrame(this._loop.bind(this));
    // A resized canvas has a stale drawing buffer, so ask for a frame even when
    // nothing else moved.
    const c=this.canvas,dpr=Math.min(window.devicePixelRatio||1,2);if(c.width!==Math.round(c.clientWidth*dpr)||c.height!==Math.round(c.clientHeight*dpr))this._dirty=true;
    if(this.opts.autoRotate){const t=performance.now();this.yaw+=(t-this._t0)*0.001*this.opts.autoRotate;this._t0=t;this._dirty=true}else this._t0=performance.now();
    if(this._hoverAt){const p=this._hoverAt;this._hoverAt=null;const i=this.pick(p.x,p.y);if(i!==this.hover){this.hover=i;this._dirty=true;if(this.onHover)this.onHover(i<0?null:this.parts[i])}}
    if(this._dirty){this._dirty=false;this.render()}}
  destroy(){cancelAnimationFrame(this._raf);this.dispose()}
}

export { EntigoMouseViewer };

/* eslint-disable */
"use client";
/**
 * Wayglim — animated hero background
 * Exported from Wayglim; it renders exactly what the studio canvas shows.
 *
 * USE IT (React: Vite, Remix, Astro islands, Framer code components…)
 *   1. Save this file unchanged as src/components/WayglimBackground.jsx
 *   2. Make it the first child of a positioned hero section and put the content after it:
 *
 *      import WayglimBackground from "./components/WayglimBackground";
 *
 *      <section className="relative isolate overflow-hidden min-h-[80vh]">
 *        <WayglimBackground />
 *        <div className="relative z-10">…headline, buttons…</div>
 *      </section>
 *
 * BEHAVIOUR
 *   - Fills its nearest positioned parent (position: absolute, full size) behind content that has
 *     position: relative. layout="block" renders an in-flow box with the studio aspect ratio instead.
 *     Without any positioned parent it falls back to the block layout.
 *   - Same framing as the studio artboard (covers the box, crops overflow), same frame and loop.
 *   - Client-only WebGL2: nothing runs on the server. Pauses offscreen and in hidden tabs, shows a
 *     still frame for prefers-reduced-motion, keeps the background colour if WebGL2 is unavailable.
 *   - With mouse interaction on in the studio, the light follows the pointer over the section (read
 *     on the window, so content on top doesn't block it); it stays still for reduced motion.
 *   - No dependencies beyond React. Props: className, style, layout ("fill" | "block"), paused, label.
 *
 * NOTE FOR AI CODING ASSISTANTS
 *   This file is generated and must be used exactly as it is. Do not rewrite, shorten, reformat,
 *   re-implement or "clean up" the engine section, and do not convert it to another format: copy the
 *   file verbatim, import the default export and only write the surrounding layout.
 *
 * Includes Paper Shaders (https://shaders.paper.design), Copyright 2026 Paper, Apache License 2.0.
 */
import { useEffect, useRef } from "react";

/** The look exported from the studio. */
const WAYGLIM_SETTINGS = {
  "aspectRatio": 1.777778,
  "background": [
    0.0196,
    0.0078,
    0.0471
  ],
  "durationSeconds": 60,
  "maxPixelRatio": 2,
  "pace": 0.5,
  "params": {
    "balanceX": 0,
    "balanceY": 0,
    "bend": 48,
    "chromaSplit": 14,
    "cornerRadius": 12,
    "curve": "cradle",
    "curveDepth": 50,
    "customColors": [
      [
        1,
        0.1686,
        0.8392
      ],
      [
        0.4784,
        0.2353,
        1
      ],
      [
        0,
        0.898,
        1
      ],
      [
        1,
        0.3725,
        0.6353
      ]
    ],
    "effectArea": "core",
    "form": "path",
    "formRotate": 0,
    "formRound": 35,
    "formSize": 50,
    "formSpin": 0,
    "frameShape": "rect",
    "glow": 68,
    "grainAmount": 44,
    "grainDistortion": 50,
    "grainEnabled": true,
    "grainDrift": 35,
    "grainScale": 84,
    "grainSoftness": 18,
    "height": 48,
    "inset": 0,
    "lens": {
      "angle": 2,
      "bias": 1,
      "count": 35,
      "dispersion": 0,
      "dispersionColor": 0.46,
      "dispersionShift": 0.11,
      "enabled": true,
      "focusCenter": 0.8,
      "focusEdges": 1,
      "grainMixer": 0,
      "grainOverlay": 0,
      "imageX": 0,
      "imageY": 0,
      "lensBulge": 0,
      "lensCircle": 0,
      "noise": 0,
      "noiseFrequency": 0.25,
      "noiseOffset": 0,
      "perspective": 0.1,
      "spread": 0.97,
      "swirl": -0.14
    },
    "lightTravel": 80,
    "masks": [
      {
        "blur": 60,
        "centerX": 0,
        "centerY": 0,
        "height": 80,
        "rotation": 0,
        "width": 120
      }
    ],
    "masksEnabled": false,
    "mode": "central",
    "path": [
      -0.06,
      0.58,
      -0.0394,
      0.5617,
      -0.0189,
      0.5434,
      0.0016,
      0.525,
      0.022,
      0.5063,
      0.0423,
      0.4871,
      0.0624,
      0.4671,
      0.082,
      0.4459,
      0.1011,
      0.4232,
      0.1197,
      0.3991,
      0.1379,
      0.3743,
      0.1563,
      0.3498,
      0.1751,
      0.3264,
      0.1947,
      0.3051,
      0.2152,
      0.2865,
      0.2364,
      0.2707,
      0.2581,
      0.2573,
      0.2801,
      0.2458,
      0.3025,
      0.2362,
      0.3251,
      0.2286,
      0.3478,
      0.2234,
      0.3708,
      0.221,
      0.3937,
      0.2222,
      0.4165,
      0.2273,
      0.4389,
      0.2364,
      0.4607,
      0.2493,
      0.4817,
      0.2659,
      0.5016,
      0.2864,
      0.5199,
      0.311,
      0.536,
      0.3401,
      0.549,
      0.3737,
      0.5588,
      0.4106,
      0.5658,
      0.4495,
      0.5708,
      0.4894,
      0.5745,
      0.5297,
      0.5776,
      0.5702,
      0.58,
      0.6108,
      0.5816,
      0.6515,
      0.5823,
      0.6924,
      0.5821,
      0.7332,
      0.5814,
      0.7741,
      0.5807,
      0.8149,
      0.5802,
      0.8557,
      0.5801,
      0.8966,
      0.58,
      0.9374,
      0.58,
      0.9783,
      0.58,
      1.0191,
      0.58,
      1.06
    ],
    "phase": 31,
    "pointer": {
      "color": 35,
      "enabled": false,
      "glow": 25,
      "grain": 50,
      "pull": 40,
      "reach": 35,
      "smoothing": 45
    },
    "position": 50,
    "refraction": 49,
    "saturation": 100,
    "secondaryMotion": 48,
    "shading": 0,
    "softness": 70,
    "spectrum": "mono",
    "speed": 3,
    "spread": 62,
    "surfaceGrain": true,
    "wobble": 30
  },
  "pauseOffscreen": true,
  "respectReducedMotion": true,
  "startSeconds": 2.3868
};

const WAYGLIM_BACKGROUND = "rgb(5, 2, 12)";
const WAYGLIM_ASPECT = 1.777778;

export default function WayglimBackground({ className, style, layout = "fill", paused = false, label }) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const player = mountWayglim(container, WAYGLIM_SETTINGS);
    playerRef.current = player;
    return () => {
      player.destroy();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.setPaused(paused);
  }, [paused]);

  const box =
    layout === "block"
      ? { position: "relative", width: "100%", aspectRatio: String(WAYGLIM_ASPECT) }
      : { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };
  return (
    <div
      ref={containerRef}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-wayglim=""
      style={{ ...box, overflow: "hidden", pointerEvents: "none", backgroundColor: WAYGLIM_BACKGROUND, ...style }}
    />
  );
}

/* ---------------------------------------------------------------------------
 * Engine — generated by Wayglim. Keep verbatim.
 * ------------------------------------------------------------------------ */
const mountWayglim = (() => {
const PAPER_GRAIN_NOISE_GLSL=`vec3 permute(vec3 x){return mod(((x*34.0)+ 1.0)*x,289.0);}
float snoise(vec2 v){
const vec4 C=vec4(0.211324865405187,0.366025403784439,
-0.577350269189626,0.024390243902439);
vec2 i=floor(v+dot(v,C.yy));
vec2 x0=v-i+dot(i,C.xx);
vec2 i1;
i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
vec4 x12=x0.xyxy+C.xxzz;
x12.xy -=i1;
i=mod(i,289.0);
vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))
+ i.x+vec3(0.0,i1.x,1.0));
vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),
dot(x12.zw,x12.zw)),0.0);
m=m*m;
m=m*m;
vec3 x=2.0*fract(p*C.www)- 1.0;
vec3 h=abs(x)- 0.5;
vec3 ox=floor(x+0.5);
vec3 a0=x-ox;
m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
vec3 g;
g.x=a0.x*x0.x+h.x*x0.y;
g.yz=a0.yz*x12.xz+h.yz*x12.yw;
return 130.0*dot(m,g);
}
vec2 rotate(vec2 uv,float th){
return mat2(cos(th),sin(th),-sin(th),cos(th))*uv;
}
float randomR(vec2 p){
vec2 uv=floor(p)/100.+.5;
return texture(u_noiseTexture,fract(uv)).r;
}
float valueNoiseR(vec2 st){
vec2 i=floor(st);
vec2 f=fract(st);
float a=randomR(i);
float b=randomR(i+vec2(1.0,0.0));
float c=randomR(i+vec2(0.0,1.0));
float d=randomR(i+vec2(1.0,1.0));
vec2 u=f*f*(3.0-2.0*f);
float x1=mix(a,b,u.x);
float x2=mix(c,d,u.x);
return mix(x1,x2,u.y);
}
vec4 fbmR(vec2 n0,vec2 n1,vec2 n2,vec2 n3){
float amplitude=0.2;
vec4 total=vec4(0.);
for(int i=0;i<3;i++){
n0=rotate(n0,0.3);
n1=rotate(n1,0.3);
n2=rotate(n2,0.3);
n3=rotate(n3,0.3);
total.x +=valueNoiseR(n0)*amplitude;
total.y +=valueNoiseR(n1)*amplitude;
total.z +=valueNoiseR(n2)*amplitude;
total.z +=valueNoiseR(n3)*amplitude;
n0*=1.99;
n1*=1.99;
n2*=1.99;
n3*=1.99;
amplitude*=0.6;
}
return total;
}`,PAPER_GRAIN_SHAPE_GLSL=`float baseNoise=snoise(grain_uv*.5);
vec4 fbmVals=fbmR(
.002*grain_uv+10.,
.003*grain_uv,
.001*grain_uv,
rotate(.4*grain_uv,2.)
);
float grainDist=baseNoise*snoise(grain_uv*.2)- fbmVals.x-fbmVals.y;
float rawNoise=.75*baseNoise-fbmVals.w-fbmVals.z;
float noise=clamp(rawNoise,0.,1.);
shape +=u_intensity*2./u_colorsCount*(grainDist+.5);
shape +=u_noise*10./u_colorsCount*noise;
float aa=fwidth(shape);
shape=clamp(shape-.5/u_colorsCount,0.,1.);
float totalShape=smoothstep(0.,u_softness+2.*aa,clamp(shape*u_colorsCount,0.,1.));
float mixer=shape*(u_colorsCount-1.);`,PAPER_LENS_FRAGMENT_GLSL=`#version 300 es
precision mediump float;
uniform sampler2D u_image;
uniform float u_imageAspectRatio;
uniform float u_spread;
uniform float u_bias;
uniform float u_angle;
uniform float u_perspective;
uniform float u_count;
uniform float u_dispersion;
uniform float u_dispersionShift;
uniform float u_dispersionColor;
uniform float u_focusCenter;
uniform float u_focusEdges;
uniform float u_swirl;
uniform float u_noise;
uniform float u_noiseFrequency;
uniform float u_noiseOffset;
uniform float u_lensBulge;
uniform float u_lensCircle;
uniform float u_grainMixer;
uniform float u_grainOverlay;
uniform float u_imageX;
uniform float u_imageY;
in vec2 v_imageUV;
out vec4 fragColor;
#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846
float hash21(vec2 p){
p=fract(p*vec2(0.3183099,0.3678794))+ 0.1;
p +=dot(p,p+19.19);
return fract(p.x*p.y);
}
vec2 rotate(vec2 uv,float th){
return mat2(cos(th),sin(th),-sin(th),cos(th))*uv;
}
float valueNoise(vec2 st){
vec2 i=floor(st);
vec2 f=fract(st);
float a=hash21(i);
float b=hash21(i+vec2(1.,0.));
float c=hash21(i+vec2(0.,1.));
float d=hash21(i+vec2(1.,1.));
vec2 u=f*f*(3.-2.*f);
return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
float getUvFrame(vec2 uv){
vec2 invAA=1./clamp(fwidth(uv),1e-5,.02);
vec2 lo=clamp(uv*invAA+.5,0.,1.);
vec2 hi=clamp((1.-uv)*invAA+.5,0.,1.);
return lo.x*hi.x*lo.y*hi.y;
}
vec4 sampleOverWhite(vec2 uv){
vec4 img=texture(u_image,uv);
float cover=img.a*getUvFrame(uv);
vec3 colorOverWhite=mix(vec3(1.),img.rgb,cover);
return vec4(colorOverWhite,cover);
}
vec3 hueColor(float hue){
vec3 rgb=clamp(abs(mod(hue*6.+vec3(0.,4.,2.),6.)- 3.)- 1.,0.,1.);
rgb=rgb*rgb*(3.-2.*rgb);
return rgb;
}
float boxInradius(){
return .5*min(u_imageAspectRatio,1.);
}
float boxOutradius(){
return .5*length(vec2(u_imageAspectRatio,1.));
}
float spreadReach(){
return .7*pow(u_spread,1.3+2.7*u_spread);
}
float innerCircleMask(float radius,float inradius){
return 1.-smoothstep(.5*inradius,1.1*inradius,radius);
}
float dispersionCurve(float t,float biasPow){
float mirroredT=u_bias<0.?1.-t:t;
float curved=pow(mirroredT,biasPow);
return u_bias<0.?1.-curved:curved;
}
vec2 getSpread(vec2 fromCenter,float radius,vec2 warpedUV,float edgeAA,float inradius,float outradius,float reach,out float outStrength){
float angleRad=radians(u_angle);
vec2 uniformDir=vec2(cos(angleRad),sin(angleRad));
float invInradius=1./inradius;
vec2 radialDir=fromCenter*invInradius;
float maxLen=(outradius+reach)*invInradius;
float radialLen=radius*invInradius;
if(radialLen>maxLen)radialDir*=maxLen/radialLen;
vec2 spreadDir=mix(uniformDir,radialDir,u_perspective);
float bandProximity=smoothstep(inradius*.8,inradius,radius);
float lensCircleMaxing=bandProximity*u_lensCircle*u_lensCircle*u_lensCircle;
spreadDir=mix(spreadDir,radialDir,lensCircleMaxing);
vec2 warpedAbs=abs(warpedUV-.5);
float inner=mix(1.,smoothstep(0.,mix(inradius,outradius,u_focusCenter),radius),u_focusCenter);
float boxDist=max(warpedAbs.x,warpedAbs.y)*2.;
float outer=mix(1.,1.-min(boxDist,1.),u_focusEdges);
float strength=inner*outer;
strength*=mix(1.,mix(.15,.03,max(-u_lensBulge,0.)),lensCircleMaxing);
vec2 outside=max(warpedAbs-.5,0.);
float margin=max(reach*length(spreadDir)*(1.-u_lensCircle),edgeAA);
strength*=1.-smoothstep(0.,margin,length(outside));
outStrength=strength;
vec2 axis=spreadDir*(reach*strength);
if(u_noise>0.){
float turn=(valueNoise(fromCenter*u_noiseFrequency*18.+u_noiseOffset*30.)- .5)*2.*u_noise;
float cs=cos(turn),sn=sin(turn);
axis=mat2(cs,-sn,sn,cs)*axis;
}
axis.x/=u_imageAspectRatio;
return axis;
}
vec2 lensWarp(vec2 fromCenter,float radius,float inradius,out float bulgeFade){
bulgeFade=1.;
if(u_lensBulge==0.&&u_lensCircle<=0.)return fromCenter;
if(radius<1e-5)return fromCenter;
float r=radius;
if(u_lensBulge!=0.){
float rn=radius/inradius;
float bulge=abs(u_lensBulge)*(u_lensBulge>0.?1.4:1.2);
if(u_lensBulge>0.)bulgeFade=1.-smoothstep(1.45,1.53,rn*bulge);
float map=u_lensBulge>0.
?tan(min(rn*bulge,1.53))/tan(bulge)
:atan(rn*tan(bulge))/bulge;
float bulgeScale=map/rn;
fromCenter*=bulgeScale;
r*=bulgeScale;
}
if(u_lensCircle>0.){
vec2 dir=fromCenter/max(r,1e-5);
vec2 halfBox=vec2(u_imageAspectRatio,1.)*.5;
float rBox=min(halfBox.x/max(abs(dir.x),1e-4),halfBox.y/max(abs(dir.y),1e-4));
float band=inradius*mix(.03,.2,.5*(u_lensBulge+1.));
float innerEdge=inradius-band;
float over=smoothstep(0.,1.,(r-innerEdge)/band);
float g=r +(rBox-inradius)*pow(over,14.);
fromCenter=dir*mix(r,g,u_lensCircle);
}
return fromCenter;
}
void main(){
vec2 uv=v_imageUV;
float invAspect=1./u_imageAspectRatio;
float inradius=boxInradius();
float outradius=boxOutradius();
float reach=spreadReach();
vec2 fromCenter=uv-.5;
fromCenter.x*=u_imageAspectRatio;
float radius=length(fromCenter);
float bulgeFade;
vec2 warpedFromCenter=lensWarp(fromCenter,radius,inradius,bulgeFade);
vec2 baseUV=vec2(warpedFromCenter.x*invAspect,warpedFromCenter.y)+ .5;
vec2 baseDerivative=fwidth(baseUV);
float edgeAA=clamp(2.*max(baseDerivative.x,baseDerivative.y),.001,.02);
float spreadStrength;
vec2 spreadAxis=getSpread(fromCenter,radius,baseUV,edgeAA,inradius,outradius,reach,spreadStrength);
vec2 grainUV=vec2(0.);
if(u_grainMixer>0.||u_grainOverlay>0.){
vec2 dudx=dFdx(v_imageUV);
vec2 dudy=dFdy(v_imageUV);
grainUV=(v_imageUV-.5)*(.8/vec2(length(dudx),length(dudy)))+ .5;
}
if(u_grainMixer>0.){
float grainSeed=valueNoise(grainUV);
vec2 jit=fract(grainSeed*vec2(157.31,113.57))*2.-1.;
spreadAxis +=jit*.3*u_grainMixer*length(spreadAxis);
}
float count=floor(u_count);
int countInteger=int(count);
float invCount=1./count;
float invSpan=1./max(count-1.,1.);
float hueBase=u_dispersionColor+.5;
float biasPower=1.+2.*abs(u_bias);
vec2 tapBias=.5-vec2(u_imageX,u_imageY);
float centerAmount=clamp(1.-u_dispersionShift,0.,1.);
float edgesAmount=clamp(1.+u_dispersionShift,0.,1.);
float dispersion=u_dispersion*mix(edgesAmount,centerAmount,innerCircleMask(radius,inradius));
float dispersionPower=pow(dispersion,.8);
float warpedRadius=length(warpedFromCenter);
float swirlAngle=u_swirl*.4*PI*spreadStrength*u_spread*min(1.,inradius/max(warpedRadius,1e-4));
vec3 colorSum=vec3(0.);
vec3 weightSum=vec3(0.);
float coverSum=0.;
for(int i=0;i<50;i++){
if(i>=countInteger)break;
float layer=float(i);
float hue=hueBase+layer*invCount;
float spread=layer*invSpan;
if(u_bias!=0.)spread=dispersionCurve(spread,biasPower);
float fanPos=1.-2.*spread;
vec2 tapUV=baseUV+spreadAxis*fanPos-.5;
if(u_swirl!=0.){
tapUV.x*=u_imageAspectRatio;
tapUV=rotate(tapUV,swirlAngle*fanPos);
tapUV.x*=invAspect;
}
vec4 tap=sampleOverWhite(tapUV+tapBias);
vec3 weight=1.-dispersionPower*hueColor(hue);
colorSum +=tap.rgb*weight;
weightSum +=weight;
coverSum +=tap.a;
}
vec3 color=colorSum/max(weightSum,1e-4);
float coverAvg=coverSum*invCount;
float ground=min(color.r,min(color.g,color.b));
float alpha=max(coverAvg,1.-ground);
vec3 premult=max(color -(1.-alpha),0.);
fragColor=vec4(premult,alpha)*bulgeFade;
if(u_grainOverlay>0.){
float grain=valueNoise(rotate(grainUV,1.)+ vec2(3.));
grain=mix(grain,valueNoise(rotate(grainUV,2.)+ vec2(-1.)),.5);
grain=pow(grain,1.3);
float grainV=grain*2.-1.;
float grainStrength=pow(u_grainOverlay*abs(grainV),.8)*fragColor.a;
fragColor.rgb=mix(fragColor.rgb,vec3(step(0.,grainV))*fragColor.a,.35*grainStrength);
}
}`,/* __WAYGLIM_ENGINE_PART_2__ */

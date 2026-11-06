"use client";

/* eslint-disable */
/*
 * Vendored Wayglim Prism Flow engine, recovered from the last build.
 * Kept self-contained so the shader and its settings stay in sync.
 */
import { useEffect, useRef } from "react";

const WAYGLIM_SETTINGS = {aspectRatio:1.777778,background:[.0196,.0078,.0471],durationSeconds:60,maxPixelRatio:2,pace:.5,params:{balanceX:0,balanceY:0,bend:48,chromaSplit:14,cornerRadius:12,curve:"cradle",curveDepth:50,customColors:[[1,.1686,.8392],[.4784,.2353,1],[0,.898,1],[1,.3725,.6353]],effectArea:"core",form:"path",formRotate:0,formRound:35,formSize:50,formSpin:0,frameShape:"rect",glow:68,grainAmount:44,grainDistortion:50,grainEnabled:!0,grainDrift:35,grainScale:84,grainSoftness:18,height:48,inset:0,lens:{angle:2,bias:1,count:35,dispersion:0,dispersionColor:.46,dispersionShift:.11,enabled:!0,focusCenter:.8,focusEdges:1,grainMixer:0,grainOverlay:0,imageX:0,imageY:0,lensBulge:0,lensCircle:0,noise:0,noiseFrequency:.25,noiseOffset:0,perspective:.1,spread:.97,swirl:-.14},lightTravel:80,masks:[{blur:60,centerX:0,centerY:0,height:80,rotation:0,width:120}],masksEnabled:!1,mode:"central",path:[-.06,.58,-.0394,.5617,-.0189,.5434,.0016,.525,.022,.5063,.0423,.4871,.0624,.4671,.082,.4459,.1011,.4232,.1197,.3991,.1379,.3743,.1563,.3498,.1751,.3264,.1947,.3051,.2152,.2865,.2364,.2707,.2581,.2573,.2801,.2458,.3025,.2362,.3251,.2286,.3478,.2234,.3708,.221,.3937,.2222,.4165,.2273,.4389,.2364,.4607,.2493,.4817,.2659,.5016,.2864,.5199,.311,.536,.3401,.549,.3737,.5588,.4106,.5658,.4495,.5708,.4894,.5745,.5297,.5776,.5702,.58,.6108,.5816,.6515,.5823,.6924,.5821,.7332,.5814,.7741,.5807,.8149,.5802,.8557,.5801,.8966,.58,.9374,.58,.9783,.58,1.0191,.58,1.06],phase:31,pointer:{color:35,enabled:!1,glow:25,grain:50,pull:40,reach:35,smoothing:45},position:50,refraction:49,saturation:100,secondaryMotion:48,shading:0,softness:70,spectrum:"mono",speed:3,spread:62,surfaceGrain:!0,wobble:30},pauseOffscreen:!0,respectReducedMotion:!0,startSeconds:2.3868};
const WAYGLIM_BACKGROUND = "rgb(5, 2, 12)";
const WAYGLIM_ASPECT = 1.777778;

const mountWayglim = (()=>{const t=`vec3 permute(vec3 x){return mod(((x*34.0)+ 1.0)*x,289.0);}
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
}`,e=`float baseNoise=snoise(grain_uv*.5);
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
float mixer=shape*(u_colorsCount-1.);`,a=`#version 300 es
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
}`,n=`#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vUv;
void main(){
vUv=aPosition*0.5+0.5;
gl_Position=vec4(aPosition,0.0,1.0);
}`,i=`uniform int uFrameShape;
uniform float uFrameRadius;
uniform vec2 uFrameOffset;
uniform vec2 uFrameSize;
float cfFrameCoverage(vec2 fragCoord){
if(uFrameShape==0)return 1.0;
vec2 halfSize=uFrameSize*0.5;
vec2 p=fragCoord+uFrameOffset-halfSize;
float shortEdge=min(uFrameSize.x,uFrameSize.y);
if(uFrameShape==2)return clamp(shortEdge*0.5-length(p)+ 0.5,0.0,1.0);
float r=min(shortEdge*0.5,shortEdge*uFrameRadius);
vec2 q=abs(p)- halfSize+r;
float d=length(max(q,0.0))+ min(max(q.x,q.y),0.0)- r;
return clamp(0.5-d,0.0,1.0);
}`,o=`vec4 dispersionRemoveBackdrop(vec4 composite,vec3 background){
vec3 color=clamp(composite.rgb+background*(1.0-composite.a),0.0,1.0);
vec3 delta=color-background;
vec3 coverage=max(
delta/max(vec3(1.0)- background,vec3(1e-5)),
-delta/max(background,vec3(1e-5))
);
float alpha=clamp(max(coverage.r,max(coverage.g,coverage.b)),0.0,1.0);
return vec4(clamp(color-background*(1.0-alpha),0.0,alpha),alpha);
}`,l=`vec3 paperGrainShape(
vec2 grain_uv,
float u_intensity,
float u_noise,
float u_softness
){
float u_colorsCount=4.0;
float shape=0.0;
${e}
return vec3(totalShape,mixer,aa);
}
vec3 paperSpectrumStop(float angle){
vec3 color=0.5*(
uPaletteBase +
uPaletteAmp*cos(angle+uPalettePhase)+
uPalette2Amp*cos(2.0*angle)
);
color=clamp(color,0.0,1.0);
float luminance=dot(color,vec3(0.2125,0.7154,0.0721));
return mix(vec3(luminance),color,uChroma);
}
float paperGradientTransition(float mixer,float stopIndex,float softness,float aa){
float localT=clamp(mixer-stopIndex,0.0,1.0);
return smoothstep(0.5-0.5*softness-aa,0.5+0.5*softness+aa,localT);
}
vec3 paperSpectrumGradient(float mixer,float softness,float aa){
const float quarterTurn=1.5707963267948966;
float baseAngle=uPaletteShift+uPointerColor*cfPointerFalloff+2.0*quarterTurn;
vec3 gradient=paperSpectrumStop(baseAngle);
gradient=mix(gradient,paperSpectrumStop(baseAngle+quarterTurn),paperGradientTransition(mixer,0.0,softness,aa));
gradient=mix(gradient,paperSpectrumStop(baseAngle+2.0*quarterTurn),paperGradientTransition(mixer,1.0,softness,aa));
gradient=mix(gradient,paperSpectrumStop(baseAngle+3.0*quarterTurn),paperGradientTransition(mixer,2.0,softness,aa));
return gradient;
}
vec4 paperGrainSample(vec2 grainUv,float intensity,float amount,float softness){
vec3 paperShape=paperGrainShape(grainUv,intensity,amount,softness);
vec3 grainColor=paperSpectrumGradient(paperShape.y,softness,paperShape.z);
return vec4(grainColor,paperShape.x);
}`,u=`const int DISPERSION_MAX_MASKS=12;
uniform int uMaskCount;
uniform vec2 uMaskCenter[12];
uniform vec4 uMaskAxes[12];
uniform float uMaskBlur[12];
uniform float uMaskEnabled;
uniform float uMaskPreview;
float dispersionMaskCoverage(vec2 fragCoord){
if(uMaskCount<=0)return 1.0;
vec2 screenPoint=fragCoord/max(iResolution.xy,vec2(1.0));
float shortEdge=max(min(iResolution.x,iResolution.y),1.0);
vec2 shortEdgeScale=iResolution.xy/shortEdge;
float remaining=1.0;
for(int index=0;index<DISPERSION_MAX_MASKS;index++){
if(index>=uMaskCount)break;
vec2 delta=(screenPoint-uMaskCenter[index])*shortEdgeScale;
vec4 axes=uMaskAxes[index];
vec2 localPoint=vec2(
delta.x*axes.x+delta.y*axes.y,
-delta.x*axes.y+delta.y*axes.x
);
float distanceToCenter=length(localPoint*axes.zw);
float feather=clamp(uMaskBlur[index],0.0,1.0);
float coverage=feather<=0.00001
?1.0-step(1.000001,distanceToCenter)
:1.0-smoothstep(1.0-feather,1.0+feather,distanceToCenter);
remaining*=1.0-coverage;
}
return 1.0-remaining;
}`,h=`uniform float uForm;
uniform float uFormSize;
uniform float uFormRound;
uniform float uFormAngle;
uniform vec4 uPath[${48/2}];
uniform float uPathCount;
vec2 cfPathPoint(int i){
vec4 q=uPath[i/2];
return((i % 2==0?q.xy:q.zw)*2.0-1.0)*vec2(1.0,-1.0)*iResolution.xy/min(iResolution.x,iResolution.y);
}
vec2 cfPathUv(vec2 p){
vec2 a=cfPathPoint(0);
float m=1e9,run=0.0,wsum=0.0,asum=0.0,xsum=0.0;
for(int i=1;i<48;i++){
if(float(i)>=uPathCount)break;
vec2 b=cfPathPoint(i),ba=b-a,pa=p-a;
float len=max(length(ba),1e-5);
float h=clamp(dot(pa,ba)/(len*len),0.0,1.0);
float d=length(pa-ba*h);
if(d<m){float k=exp((d-m)*8.0);wsum*=k;asum*=k;xsum*=k;m=d;}
float w=exp((m-d)*8.0);
wsum +=w;
asum +=w*(run+h*len);
xsum +=w*(ba.x*pa.y-ba.y*pa.x)/len;
run +=len;
a=b;
}
float along=asum/wsum-0.5*run;
return vec2(sqrt(along*along+0.36),xsum/wsum);
}
float cfTriangle(vec2 p,float r){
const float k=1.7320508;
p.x=abs(p.x)- r;
p.y=p.y+r/k;
if(p.x+k*p.y>0.0)p=vec2(p.x-k*p.y,-k*p.x-p.y)/2.0;
p.x -=clamp(p.x,-2.0*r,0.0);
return -length(p)*sign(p.y);
}
float cfBox(vec2 p,vec2 b){
vec2 q=abs(p)- b;
return length(max(q,0.0))+ min(max(q.x,q.y),0.0);
}
float cfFormDistance(vec2 p,float R,float rr){
if(uForm<1.5)return length(p)- R;
if(uForm<2.5){float inr=0.606*R;float k=max(1.0-rr/inr,0.05);return cfTriangle(p/k,1.05*R)*k-rr;}
float inr=0.86*R;
float k=max(1.0-rr/inr,0.05);
return cfBox(p/k,vec2(inr))*k-rr;
}
vec2 cfFormUv(vec2 p){
if(uForm>3.5)return cfPathUv(p);
float c=cos(uFormAngle);
float s=sin(uFormAngle);
p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
float R=uFormSize;
float rr=uFormRound*R*0.45;
if(uForm>1.5&&uForm<2.5)p.y +=0.3*R;
float a=atan(abs(p.x),-p.y);
float along=0.6*R*(a-1.5707963-0.5*sin(2.0*a));
return vec2(along,cfFormDistance(p,R,rr));
}`,f=`float dispersionCurveProfile(float u){
if(uCurveForm<0.5)return 0.0;
if(uCurveForm<1.5)return u*u;
if(uCurveForm<2.5)return -(u*u);
if(uCurveForm<3.5)return u*(u*u-1.1);
if(uCurveForm<4.5)return sin(u*1.7);
float c=exp(1.15*u);
return 0.5*(c+1.0/c)- 1.0;
}
float dispersionCurveSlope(float u){
if(uCurveForm<0.5)return 0.0;
if(uCurveForm<1.5)return 2.0*u;
if(uCurveForm<2.5)return -2.0*u;
if(uCurveForm<3.5)return 3.0*u*u-1.1;
if(uCurveForm<4.5)return 1.7*cos(u*1.7);
float c=exp(1.15*u);
return 0.575*(c-1.0/c);
}
struct DispersionSheetResult{
vec3 color;
float sheetW;
vec3 sheetAcc;
};
DispersionSheetResult marchDispersionSheet(vec2 viewUv,float timeElapsed){
vec3 rayDir=normalize(vec3(viewUv,1.0));
float paletteShift=uPaletteShift+uPointerColor*cfPointerFalloff;
vec3 accumulatedColor=vec3(0.0);
float totalDistance=0.0;
float sheetW=0.0;
vec3 sheetAcc=vec3(0.0);
for(int marchIndex=0;marchIndex<38;marchIndex++){
vec3 currentPos=rayDir*totalDistance;
currentPos.z -=2.0;
float wTime=timeElapsed*uWaveSpeed;
float waveHeight=(
sin(currentPos.x*uWave1Freq+wTime)*uWave1Amp +
sin(currentPos.z*uWave2Freq-wTime*0.6)*uWave2Amp +
sin(currentPos.x*uWave3FreqX-currentPos.z*uWave3FreqZ+wTime*1.6)*uWave3Amp
)*uWaveHeight;
waveHeight +=uCurveAmp*7.0*dispersionCurveProfile(currentPos.x/7.0);
float distToWave=abs(currentPos.y-waveHeight);
float distToWaveR=abs(currentPos.y -(waveHeight-uChannelSplit));
float distToWaveB=abs(currentPos.y -(waveHeight+uChannelSplit));
if(totalDistance>0.7){
float sheetBlend=0.15/(distToWave*distToWave+0.01);
float causticW=sheetBlend*sheetBlend;
sheetW +=causticW;
sheetAcc +=vec3(currentPos.x,currentPos.z,waveHeight)*causticW;
}
currentPos/=uFoldingOffset;
float stepSize=min(distToWave-0.080,0.0)+ uStepBase;
totalDistance +=stepSize;
if(totalDistance>=36.5)break;
float patternX=sin(currentPos.x+cos(currentPos.y)*cos(currentPos.z));
float patternY=sin(currentPos.z+sin(currentPos.y)*cos(currentPos.x+timeElapsed));
float basePattern=smoothstep(0.5-0.34*uPatternSoft,0.7+0.22*uPatternSoft,patternX*patternY);
basePattern=mix(basePattern,0.78,uPatternSoft*0.7);
float blendFactor=0.15/(distToWave*distToWave+0.01);
float mixedPattern=mix(basePattern,1.0,blendFactor);
vec3 channelMix=vec3(
mix(basePattern,1.0,0.15/(distToWaveR*distToWaveR+0.01)),
mixedPattern,
mix(basePattern,1.0,0.15/(distToWaveB*distToWaveB+0.01))
);
float glowIntensity=uGlowIntensity/(uGlowSpread+stepSize);
float distanceFade=smoothstep(36.5,7.3,totalDistance);
vec3 paletteColor=uPaletteBase+uPaletteAmp*cos(totalDistance*uPaletteFreq+uPalettePhase+paletteShift);
paletteColor +=uPalette2Amp*cos(2.0*(totalDistance*uPaletteFreq+paletteShift));
paletteColor=max(paletteColor,vec3(0.0));
paletteColor=mix(vec3(dot(paletteColor,vec3(1.0/3.0))),paletteColor,uChroma);
float shadeMix=uShading*clamp(blendFactor,0.0,1.0);
if(shadeMix>0.0){
vec3 wavePos=currentPos*uFoldingOffset;
float dWdx=(
cos(wavePos.x*uWave1Freq+wTime)*uWave1Freq*uWave1Amp +
cos(wavePos.x*uWave3FreqX-wavePos.z*uWave3FreqZ+wTime*1.6)*uWave3FreqX*uWave3Amp
)*uWaveHeight+uCurveAmp*dispersionCurveSlope(wavePos.x/7.0);
float dWdz=(
cos(wavePos.z*uWave2Freq-wTime*0.6)*uWave2Freq*uWave2Amp -
cos(wavePos.x*uWave3FreqX-wavePos.z*uWave3FreqZ+wTime*1.6)*uWave3FreqZ*uWave3Amp
)*uWaveHeight;
vec3 sheetNormal=normalize(vec3(-dWdx,1.0,-dWdz));
float lit=0.5+0.5*dot(sheetNormal,normalize(vec3(-0.4,0.85,-0.3)));
float shade=mix(1.0,0.28+1.25*lit,shadeMix);
paletteColor*=shade;
}
accumulatedColor +=glowIntensity*channelMix*distanceFade*paletteColor;
}
DispersionSheetResult result;
result.color=accumulatedColor;
result.sheetW=sheetW;
result.sheetAcc=sheetAcc;
return result;
}`,m=`float generateFineNoise(vec2 p){
vec3 p3=fract(vec3(p.xyx)*8.6231);
p3 +=dot(p3,p3.yzx+67.92);
return fract((p3.x+p3.y)*p3.z);
}
float dispersionEffectRegionMask(float area,vec3 lightColor){
float peak=max(lightColor.r,max(lightColor.g,lightColor.b));
float trough=min(lightColor.r,min(lightColor.g,lightColor.b));
float chroma=max(peak-trough,0.0);
float wholeWave=smoothstep(0.015,0.12,peak);
float core=smoothstep(0.14,0.65,peak);
float glow=smoothstep(0.045,0.20,peak)*(1.0-smoothstep(0.50,0.90,peak));
float bands=wholeWave*smoothstep(0.035,0.24,chroma);
float veil=smoothstep(0.008,0.075,peak)*(1.0-smoothstep(0.18,0.48,peak));
if(area<0.5)return wholeWave;
if(area<1.5)return core;
if(area<2.5)return glow;
if(area<3.5)return bands;
return veil;
}
vec4 composeDispersionSheet(
DispersionSheetResult sheet,
vec2 fragCoord,
float effectTime,
float grainDistribution,
float edgeFade
){
vec3 light=sheet.color*(1.0+uPointerGlow*cfPointerFalloff);
float areaMask=dispersionEffectRegionMask(uEffectArea,light);
float grainAmount=min(1.0,uGrainAmount+uPointerGrain*cfPointerFalloff);
if(grainAmount>0.0&&areaMask>0.0){
float driftPhase=effectTime*0.1;
vec2 drift=vec2(cos(driftPhase),sin(driftPhase))*(96.0*uGrainDrift);
float grainReferenceScale=720.0/max(min(iResolution.x,iResolution.y),1.0);
vec2 normalizedGrainCoord=fragCoord*grainReferenceScale;
vec2 grain_uv=normalizedGrainCoord*uGrainScale+drift;
float projectedSurfaceHit=1.0-exp(-0.035*max(sheet.sheetW,0.0));
float surfaceDistribution=pow(clamp(projectedSurfaceHit,0.0,1.0),0.75);
float distributionMask=mix(1.0,surfaceDistribution,grainDistribution);
float mappedGrainAmount=grainAmount;
float amountGate=smoothstep(0.0,0.05,mappedGrainAmount);
vec4 primaryGrain=paperGrainSample(grain_uv,uGrainDistortion*amountGate,mappedGrainAmount,uGrainSoftness);
vec4 secondaryGrain=paperGrainSample(grain_uv+vec2(173.17,-91.73),uGrainDistortion*amountGate,mappedGrainAmount,uGrainSoftness);
vec4 tertiaryGrain=paperGrainSample(grain_uv+vec2(-247.61,149.29),uGrainDistortion*amountGate,mappedGrainAmount,uGrainSoftness);
float secondaryDensity=smoothstep(0.48,0.82,mappedGrainAmount);
float tertiaryDensity=smoothstep(0.72,1.0,mappedGrainAmount);
float grainMask=areaMask*distributionMask;
float primaryOpacity=clamp(primaryGrain.a*grainMask*1.55,0.0,1.0);
float secondaryOpacity=clamp(secondaryGrain.a*grainMask*secondaryDensity*1.35,0.0,1.0);
float tertiaryOpacity=clamp(tertiaryGrain.a*grainMask*tertiaryDensity*1.20,0.0,1.0);
float grainOpacity=1.0 -(1.0-primaryOpacity)*(1.0-secondaryOpacity)*(1.0-tertiaryOpacity);
float grainWeight=primaryOpacity+secondaryOpacity+tertiaryOpacity;
vec3 grainColor=(
primaryGrain.rgb*primaryOpacity +
secondaryGrain.rgb*secondaryOpacity +
tertiaryGrain.rgb*tertiaryOpacity
)/max(grainWeight,1e-5);
vec3 paperOver=mix(light,grainColor,grainOpacity);
vec3 grainEmission=grainColor*grainOpacity;
vec3 luminousSurface=light +(vec3(1.0)- clamp(light,0.0,1.0))*grainEmission;
light=mix(paperOver,luminousSurface,grainDistribution);
}
float maskCoverage=dispersionMaskCoverage(fragCoord);
float appliedMaskCoverage=mix(1.0,maskCoverage,uMaskEnabled);
if(uMaskPreview<0.5){
light*=appliedMaskCoverage;
}
float luminance=dot(light,vec3(0.2125,0.7154,0.0721));
light=mix(vec3(luminance),light,uSaturationX);
vec3 balanceStops=vec3(
0.45*uColorBalance.x+0.25*uColorBalance.y,
-0.25*uColorBalance.x+0.25*uColorBalance.y,
-0.25*uColorBalance.x-0.45*uColorBalance.y
);
light*=exp2(balanceStops);
if(edgeFade>0.0){
vec2 screen=fragCoord/max(iResolution.xy,vec2(1.0));
vec2 edge=min(screen,1.0-screen);
float fade=smoothstep(0.0,edgeFade,edge.x)*smoothstep(0.0,edgeFade,edge.y);
light*=fade;
}
float dither=(generateFineNoise(fragCoord+vec2(12.34,56.78))- 0.5)/128.0;
light +=vec3(dither*(uMaskPreview<0.5?appliedMaskCoverage:1.0));
float lum=clamp(max(light.r,max(light.g,light.b)),0.0,1.0);
float keyed=mix(lum,lum*lum*(3.0-2.0*lum),0.5);
float alpha=mix(keyed,1.0,uOpaque);
float bgLum=dot(uBg,vec3(0.2125,0.7154,0.0721));
float sourceGain=mix(keyed,1.0,bgLum*uOpaque);
vec3 rgb=light*sourceGain+uBg*(1.0-keyed)*uOpaque;
if(uMaskPreview>=0.5&&uMaskCount>0){
float maskOverlayAlpha=0.35*maskCoverage;
rgb=mix(rgb,vec3(0.92,0.12,0.12),maskOverlayAlpha);
alpha=max(alpha,maskOverlayAlpha);
}
vec4 composite=vec4(rgb,alpha);
return uRemoveBackdrop>0.5?dispersionRemoveBackdrop(composite,uBg):composite;
}`,p=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 iResolution;
uniform vec2 uViewOffset;
uniform float uZoom;
uniform float iTime;
uniform float uTimeScale;
uniform float uWaveSpeed;
uniform float uWaveHeight;
uniform float uWave1Freq;
uniform float uWave1Amp;
uniform float uWave2Freq;
uniform float uWave2Amp;
uniform float uWave3FreqX;
uniform float uWave3FreqZ;
uniform float uWave3Amp;
uniform float uFoldingOffset;
uniform float uStepBase;
uniform float uGlowIntensity;
uniform float uGlowSpread;
uniform float uOpaque;
uniform float uRemoveBackdrop;
uniform vec3 uBg;
uniform float uYShift;
uniform float uTiltX;
uniform float uCurveForm;
uniform float uCurveAmp;
uniform float uShading;
uniform vec3 uPalettePhase;
uniform vec3 uPaletteBase;
uniform vec3 uPaletteAmp;
uniform vec3 uPalette2Amp;
uniform float uPaletteFreq;
uniform float uPaletteShift;
uniform float uChroma;
uniform float uSaturationX;
uniform vec2 uColorBalance;
uniform float uEdgeFade;
uniform float uPatternSoft;
uniform float uChannelSplit;
uniform float uEffectArea;
uniform float uGrainAmount;
uniform float uGrainDistribution;
uniform float uGrainScale;
uniform float uGrainSoftness;
uniform float uGrainDistortion;
uniform float uGrainDrift;
uniform sampler2D u_noiseTexture;
uniform float uPremultiply;
uniform vec3 uPointer;
uniform float uPointerReach;
uniform float uPointerPull;
uniform float uPointerColor;
uniform float uPointerGrain;
uniform float uPointerGlow;
float cfPointerFalloff=0.0;
out vec4 cfFragColor;
${o}
${u}
${i}
${t}
${l}
${h}
${f}
${m}
void main(){
vec2 fragCoord=gl_FragCoord.xy+uViewOffset;
vec2 sheetCoord=fragCoord;
if(uPointer.z>0.001){
vec2 toPointer=(fragCoord-uPointer.xy)/min(iResolution.x,iResolution.y);
cfPointerFalloff=uPointer.z*exp(-dot(toPointer,toPointer)/(uPointerReach*uPointerReach));
sheetCoord=uPointer.xy +(fragCoord-uPointer.xy)*(1.0+uPointerPull*cfPointerFalloff);
}
vec2 uv;
if(uForm>0.5){
uv=cfFormUv((2.0*sheetCoord-iResolution.xy)/min(iResolution.x,iResolution.y))*uZoom;
}else{
uv=(2.0*sheetCoord-iResolution.xy)/iResolution.y*uZoom;
uv.y +=uYShift;
uv.y +=uTiltX*uv.x;
}
DispersionSheetResult sheet=marchDispersionSheet(uv,iTime*uTimeScale);
vec4 color=composeDispersionSheet(sheet,fragCoord,iTime,uGrainDistribution,uEdgeFade);
color=clamp(color,0.0,1.0);
if(uPremultiply>0.5)color.rgb*=color.a;
cfFragColor=color*cfFrameCoverage(gl_FragCoord.xy);
}`;function y(){return`#version 300 es
${a.replace(/^#version 300 es\s*/u,"").replace("uniform sampler2D u_image;",`uniform sampler2D u_image;
uniform highp vec4 uViewWindow;`).replace("texture(u_image,uv)","texture(u_image,(uv-uViewWindow.xy)/uViewWindow.zw)").replace("img.a*getUvFrame(uv)","img.a").replace("float rn=radius/inradius;","float rn=radius/(u_lensBulge>0.?boxOutradius():inradius);").replace("fromCenter=dir*mix(r,g,u_lensCircle);","fromCenter=dir*mix(r,g,u_lensCircle*(1.-smoothstep(inradius,inradius*1.015,r)));").replace("void main(){","void paperLensMain(){")}
precision highp float;
uniform float uRemoveBackdrop;
uniform vec3 uBg;
${o}
${i}
void main(){
paperLensMain();
if(uRemoveBackdrop>0.5){
fragColor=dispersionRemoveBackdrop(fragColor,uBg);
}
fragColor*=cfFrameCoverage(gl_FragCoord.xy);
}`}const b=y(),v=`#version 300 es
precision highp float;
in vec2 aPosition;
uniform highp vec4 uViewWindow;
out vec2 v_imageUV;
void main(){
vec2 uv=aPosition*0.5+0.5;
v_imageUV=uv*uViewWindow.zw+uViewWindow.xy;
gl_Position=vec4(aPosition,0.0,1.0);
}`,k=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTexture;
out vec4 cfFragColor;
${i}
void main(){
cfFragColor=texture(uTexture,vUv)*cfFrameCoverage(gl_FragCoord.xy);
}`;function x(L,ce){if(L===null)throw new Error(`Wayglim Motion could not create ${ce}.`);return L}function S(L,ce,G){const ue=x(L.createShader(ce),"a shader");if(L.shaderSource(ue,G),L.compileShader(ue),!L.getShaderParameter(ue,L.COMPILE_STATUS)&&!L.isContextLost()){const se=L.getShaderInfoLog(ue)??"unknown error";throw L.deleteShader(ue),new Error(`Wayglim Motion shader failed to compile: ${se}`)}return ue}function C(L,ce,G){const ue=S(L,L.VERTEX_SHADER,ce),se=S(L,L.FRAGMENT_SHADER,G),pe=x(L.createProgram(),"a shader program");if(L.attachShader(pe,ue),L.attachShader(pe,se),L.bindAttribLocation(pe,0,"aPosition"),L.linkProgram(pe),L.deleteShader(ue),L.deleteShader(se),!L.getProgramParameter(pe,L.LINK_STATUS)&&!L.isContextLost()){const Te=L.getProgramInfoLog(pe)??"unknown error";throw L.deleteProgram(pe),new Error(`Wayglim Motion program failed to link: ${Te}`)}return{program:pe,uniforms:new Map}}function _(L,ce,G){return ce.uniforms.has(G)||ce.uniforms.set(G,L.getUniformLocation(ce.program,G)),ce.uniforms.get(G)??null}function M(L){const ce=x(L.createBuffer(),"a quad buffer");return L.bindBuffer(L.ARRAY_BUFFER,ce),L.bufferData(L.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),L.STATIC_DRAW),ce}function E(L,ce){L.bindBuffer(L.ARRAY_BUFFER,ce),L.enableVertexAttribArray(0),L.vertexAttribPointer(0,2,L.FLOAT,!1,0,0),L.drawArrays(L.TRIANGLES,0,3)}function B(L){const ce=L.getParameter(L.MAX_VIEWPORT_DIMS),G=Number(L.getParameter(L.MAX_RENDERBUFFER_SIZE))||4096,ue=ce?Math.min(ce[0]??G,ce[1]??G):G;return Math.max(1,Math.min(G,ue))}function A(L,ce,G){const ue=x(L.createTexture(),"a render texture");L.bindTexture(L.TEXTURE_2D,ue),L.texStorage2D(L.TEXTURE_2D,1,L.RGBA8,ce,G),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_MIN_FILTER,L.LINEAR),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_MAG_FILTER,L.LINEAR),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_WRAP_S,L.MIRRORED_REPEAT),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_WRAP_T,L.MIRRORED_REPEAT);const se=x(L.createFramebuffer(),"a framebuffer");return L.bindFramebuffer(L.FRAMEBUFFER,se),L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,ue,0),L.bindFramebuffer(L.FRAMEBUFFER,null),{framebuffer:se,height:G,texture:ue,width:ce}}function D(L,ce){L.deleteFramebuffer(ce.framebuffer),L.deleteTexture(ce.texture)}const N=128;function j(L){const ce=N,G=new Uint8Array(ce*ce);if(!L){let se=2166136261;for(let pe=0;pe<G.length;pe+=1)se^=se<<13,se^=se>>>17,se^=se<<5,G[pe]=se&255;return G}const ue=atob(L);if(ue.length<ce*ce)return console.warn("Wayglim Prism Flow: the grain noise texture is incomplete."),G.fill(128),G;for(let se=0;se<ce;se+=1)for(let pe=0;pe<ce;pe+=1)G[se*ce+pe]=ue.charCodeAt((ce-1-se)*ce+pe);return G}function K(L,ce){const G=j(ce),ue=x(L.createTexture(),"the noise texture");L.bindTexture(L.TEXTURE_2D,ue);const se=x(L.createBuffer(),"the noise upload buffer");return L.bindBuffer(L.PIXEL_UNPACK_BUFFER,se),L.bufferData(L.PIXEL_UNPACK_BUFFER,G,L.STATIC_DRAW),L.texStorage2D(L.TEXTURE_2D,1,L.R8,N,N),L.pixelStorei(L.UNPACK_ALIGNMENT,1),L.texSubImage2D(L.TEXTURE_2D,0,0,0,N,N,L.RED,L.UNSIGNED_BYTE,0),L.pixelStorei(L.UNPACK_ALIGNMENT,4),L.bindBuffer(L.PIXEL_UNPACK_BUFFER,null),L.deleteBuffer(se),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_MIN_FILTER,L.NEAREST),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_MAG_FILTER,L.NEAREST),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_WRAP_S,L.REPEAT),L.texParameteri(L.TEXTURE_2D,L.TEXTURE_WRAP_T,L.REPEAT),ue}const Q=20*Math.PI,q=60,re={central:{glowSpreadScale:1,tilt:0,wave1AmpScale:1,wave1FreqScale:1,waveHeightScale:1,yShift:0,zoom:1},diagonal:{glowSpreadScale:1,tilt:.34,wave1AmpScale:1,wave1FreqScale:1,waveHeightScale:1,yShift:0,zoom:1},edge:{glowSpreadScale:.9,tilt:0,wave1AmpScale:1,wave1FreqScale:1,waveHeightScale:.5,yShift:.62,zoom:.92},halo:{glowSpreadScale:.85,tilt:0,wave1AmpScale:1.2,wave1FreqScale:1.3,waveHeightScale:1.7,yShift:0,zoom:1.55},ripple:{glowSpreadScale:1,tilt:0,wave1AmpScale:1.6,wave1FreqScale:2.2,waveHeightScale:.85,yShift:0,zoom:1}},ne={arch:2,cradle:5,drape:4,line:0,scurve:3,valley:1},P={all:0,bands:3,core:1,glow:2,veil:4},F={circle:2,rect:0,rounded:1},I={flow:0,path:4,ring:1,square:3,triangle:2},ee={aurora:{amp:[.78,1.02,1.08],amp2:[0,0,0],base:[.78,1.02,1.08],chroma:1,phase:[2.1,1.05,0]},dusk:{amp:[.58,.34,.44],amp2:[0,0,0],base:[.72,.56,.56],chroma:.95,phase:[0,1,2.7]},ice:{amp:[.35,.55,.75],amp2:[0,0,0],base:[.78,.95,1.1],chroma:.9,phase:[2.4,2,1.5]},mono:{amp:[1,1,1],amp2:[0,0,0],base:[1,1,1],chroma:0,phase:[0,1,2]},porcelain:{amp:[.31,.24,.05],amp2:[0,0,0],base:[.93,.98,1.05],chroma:1,phase:[Math.PI/2,Math.PI/2,Math.PI*1.5]},prism:{amp:[1,1,1],amp2:[0,0,0],base:[1,1,1],chroma:1,phase:[0,1,2]},sunset:{amp:[1.08,.96,.82],amp2:[0,0,0],base:[1.08,.96,.82],chroma:1,phase:[0,1.05,2.35]}},z=["angle","bias","dispersion","dispersionColor","dispersionShift","focusCenter","focusEdges","grainMixer","grainOverlay","imageX","imageY","lensBulge","lensCircle","noise","noiseFrequency","noiseOffset","perspective","spread","swirl"];function me(L){return Math.min(1,Math.max(0,L))}function ve(L){const ce=[0,0,0],G=[0,0,0],ue=[0,0,0],se=[0,0,0];for(let pe=0;pe<3;pe+=1){const[Te,Pe,Re,_e]=L.map(Rt=>(Rt[pe]??0)*2),Oe=((Te??0)-(Re??0))/2,qe=((Pe??0)-(_e??0))/2;ce[pe]=Math.hypot(Oe,qe),G[pe]=((Te??0)-(Pe??0)+(Re??0)-(_e??0))/4,ue[pe]=((Te??0)+(Pe??0)+(Re??0)+(_e??0))/4,se[pe]=Math.atan2(-qe,Oe)}return{amp:ce,amp2:G,base:ue,chroma:1,phase:se}}const H=15;function ae(L,ce){const G=Math.min(900,Math.max(40,250*2**((60-Math.min(100,Math.max(0,L)))/25))),ue=Number.isFinite(ce)&&ce>0?ce:q;return Math.min(200,Math.max(1,Math.round(ue*H/G)))}function X(L,ce){const G=(ce.loopProgress%1+1)%1,ue=ae(L.speed,ce.durationSeconds);return(G+me(L.phase/100))*ue%1*Q}function ie(L,ce,G,ue){const se=_e=>_(L,ce,_e),pe=re[G.mode]??re.central,Te=G.spectrum==="custom"?ve(G.customColors):ee[G.spectrum]??ee.prism,Pe=me(G.softness/100);L.uniform1f(se("iTime"),ue),L.uniform1f(se("uTimeScale"),1),L.uniform1f(se("uWaveSpeed"),.5);const Re=G.form&&G.form!=="flow"&&G.form!=="path"?.55:1;L.uniform1f(se("uWaveHeight"),G.wobble/21*pe.waveHeightScale*Re),L.uniform1f(se("uWave1Freq"),3*pe.wave1FreqScale),L.uniform1f(se("uWave1Amp"),G.secondaryMotion/100*.10526*pe.wave1AmpScale),L.uniform1f(se("uWave2Freq"),.4),L.uniform1f(se("uWave2Amp"),-(G.refraction/80)*.26667),L.uniform1f(se("uWave3FreqX"),-.7),L.uniform1f(se("uWave3FreqZ"),-.7),L.uniform1f(se("uWave3Amp"),G.refraction/80*.26667),L.uniform1f(se("uChannelSplit"),G.chromaSplit/100*.12),L.uniform1f(se("uFoldingOffset"),20),L.uniform1f(se("uStepBase"),.104+Pe*.014),L.uniform1f(se("uPatternSoft"),Pe),L.uniform1f(se("uGlowIntensity"),G.glow/72*.011*(1+.3*(Pe-.44))),L.uniform1f(se("uGlowSpread"),4*2**((36-G.height)/24)*pe.glowSpreadScale),L.uniform1f(se("uZoom"),pe.zoom),L.uniform1f(se("uYShift"),(50-G.position)/100*1.6+pe.yShift),L.uniform1f(se("uTiltX"),(G.bend-50)/50*.45+pe.tilt),L.uniform1f(se("uCurveForm"),ne[G.curve]??0),L.uniform1f(se("uCurveAmp"),G.form==="path"?0:me(G.curveDepth/100)**1.2*2.4),L.uniform1f(se("uShading"),me(G.shading/100)),L.uniform1f(se("uPaletteFreq"),G.spread/58*3),L.uniform3f(se("uPalettePhase"),Te.phase[0],Te.phase[1],Te.phase[2]),L.uniform3f(se("uPaletteBase"),Te.base[0],Te.base[1],Te.base[2]),L.uniform3f(se("uPaletteAmp"),Te.amp[0],Te.amp[1],Te.amp[2]),L.uniform3f(se("uPalette2Amp"),Te.amp2[0],Te.amp2[1],Te.amp2[2]),L.uniform1f(se("uChroma"),Te.chroma),L.uniform1f(se("uPaletteShift"),(G.lightTravel-52)/100*Math.PI*2),L.uniform1f(se("uSaturationX"),.55+me(G.saturation/88)*.45),L.uniform2f(se("uColorBalance"),G.balanceX,G.balanceY),L.uniform1f(se("uEdgeFade"),(G.inset/40)**1.6*.25)}function ke(L,ce,G,ue,se){const pe=_e=>_(L,ce,_e),Te=G.pointer,Pe=Te&&Te.enabled&&ue&&ue.presence>.001?ue:null;if(L.uniform3f(pe("uPointer"),Pe?Pe.x*se[0]:0,Pe?(1-Pe.y)*se[1]:0,Pe?me(Pe.presence):0),!Pe)return;const Re=Math.max(-100,Math.min(100,Te.pull))/100;L.uniform1f(pe("uPointerReach"),.04+me(Te.reach/100)*.56),L.uniform1f(pe("uPointerPull"),Re*(Re>0?1.2:.75)),L.uniform1f(pe("uPointerColor"),me(Te.color/100)*Math.PI),L.uniform1f(pe("uPointerGrain"),G.grainEnabled===!1?0:me(Te.grain/100)*.6),L.uniform1f(pe("uPointerGlow"),me(Te.glow/100)*1.4)}function le(L,ce,G,ue){const se=Math.max(0,Math.min(.25,G)),pe=1-Math.exp(-se/(.02+me(ue/100)**1.5*.5)),Te=1-Math.exp(-se/.18);L.presence<.01&&ce.presence>0&&(L.x=ce.x,L.y=ce.y);const Pe=ce.x-L.x,Re=ce.y-L.y,_e=ce.presence-L.presence;return L.x+=Pe*pe,L.y+=Re*pe,L.presence+=_e*Te,Math.abs(_e)<.002&&(L.presence=ce.presence),Math.abs(Pe)+Math.abs(Re)>5e-4||Math.abs(_e)>.002}function Ae(L,ce,G,ue){const se=Oe=>_(L,ce,Oe),pe=(ue%1+1)%1,Te=Math.round(G.formSpin)*pe;L.uniform1f(se("uForm"),I[G.form]??0),L.uniform1f(se("uFormSize"),.2+me(G.formSize/100)*.9),L.uniform1f(se("uFormRound"),me(G.formRound/100)),L.uniform1f(se("uFormAngle"),G.form==="path"?0:G.formRotate/180*Math.PI+Te*Math.PI*2);const Pe=G.form==="path"&&G.path?G.path:[],Re=Math.min(48,Math.floor(Pe.length/2)),_e=new Float32Array(96);for(let Oe=0;Oe<Re*2;Oe+=1)_e[Oe]=Number(Pe[Oe])||0;L.uniform4fv(se("uPath"),_e),L.uniform1f(se("uPathCount"),Re)}function Ee(L,ce,G){const ue=se=>_(L,ce,se);L.uniform1f(ue("uEffectArea"),P[G.effectArea]??0),L.uniform1f(ue("uGrainAmount"),G.grainEnabled===!1?0:G.grainAmount/100),L.uniform1f(ue("uGrainDistribution"),G.surfaceGrain?1:0),L.uniform1f(ue("uGrainScale"),1.6*(.5+G.grainScale/100)),L.uniform1f(ue("uGrainSoftness"),G.grainSoftness/100),L.uniform1f(ue("uGrainDistortion"),G.grainDistortion/100),L.uniform1f(ue("uGrainDrift"),G.grainDrift/100)}function Be(L,ce,G,ue){const se=_e=>_(L,ce,_e),pe=Math.min(12,G.masks.length),Te=new Float32Array(24),Pe=new Float32Array(48),Re=new Float32Array(12);for(let _e=0;_e<12;_e+=1){const Oe=G.masks[_e];if(!Oe){Te.set([.5,.5],_e*2),Pe.set([1,0,1,1],_e*4);continue}const qe=Oe.rotation*Math.PI/180;Te.set([(Oe.centerX+1)/2,(1-Oe.centerY)/2],_e*2),Pe.set([Math.cos(qe),Math.sin(qe),200/Oe.width,200/Oe.height],_e*4),Re[_e]=Oe.blur/100}L.uniform1i(se("uMaskCount"),pe),L.uniform2fv(se("uMaskCenter[0]"),Te),L.uniform4fv(se("uMaskAxes[0]"),Pe),L.uniform1fv(se("uMaskBlur[0]"),Re),L.uniform1f(se("uMaskEnabled"),G.masksEnabled?1:0),L.uniform1f(se("uMaskPreview"),ue?1:0)}function he(L,ce,G,ue){L.uniform1i(_(L,ce,"uFrameShape"),ue?F[G.frameShape]??0:0),L.uniform1f(_(L,ce,"uFrameRadius"),me(G.cornerRadius/100)),L.uniform2f(_(L,ce,"uFrameOffset"),ue?.offsetX??0,ue?.offsetY??0),L.uniform2f(_(L,ce,"uFrameSize"),ue?.width??1,ue?.height??1)}function be(L,ce,G,ue){L.bindFramebuffer(L.FRAMEBUFFER,ce),L.viewport(0,0,G.width,G.height),L.disable(L.BLEND),L.clearColor(0,0,0,0),L.clear(L.COLOR_BUFFER_BIT),L.useProgram(ue.program)}function ye(L,ce,G,ue,se,pe,Te){const Pe=ce.field,{scale:Re,view:_e}=Te,Oe=pe.composite==="over-backdrop",qe=pe.background;be(L,G,ue,Pe),L.uniform3f(_(L,Pe,"iResolution"),_e?_e.width*Re:ue.width,_e?_e.height*Re:ue.height,1),L.uniform2f(_(L,Pe,"uViewOffset"),_e?_e.offsetX*Re:0,_e?_e.offsetY*Re:0),ie(L,Pe,se,X(se,pe)),Ae(L,Pe,se,pe.loopProgress),ke(L,Pe,se,pe.pointer,[_e?_e.width*Re:ue.width,_e?_e.height*Re:ue.height]),Ee(L,Pe,se),Be(L,Pe,se,pe.maskPreview===!0),he(L,Pe,se,Te.box),L.uniform1f(_(L,Pe,"uOpaque"),pe.composite==="transparent"?0:1),L.uniform1f(_(L,Pe,"uRemoveBackdrop"),Oe&&!se.lens.enabled?1:0),L.uniform1f(_(L,Pe,"uPremultiply"),Oe?0:1),L.uniform3f(_(L,Pe,"uBg"),qe[0],qe[1],qe[2]),L.activeTexture(L.TEXTURE0),L.bindTexture(L.TEXTURE_2D,ce.noise),L.uniform1i(_(L,Pe,"u_noiseTexture"),0),E(L,ce.quad)}function xe(L,ce,G,ue,se,pe,Te,Pe){const Re=ce.lens,_e=Te.background;be(L,G,ue,Re),L.activeTexture(L.TEXTURE0),L.bindTexture(L.TEXTURE_2D,se),L.uniform1i(_(L,Re,"u_image"),0),L.uniform4f(_(L,Re,"uViewWindow"),0,0,1,1),L.uniform1f(_(L,Re,"uRemoveBackdrop"),Te.composite==="over-backdrop"?1:0),L.uniform3f(_(L,Re,"uBg"),_e[0],_e[1],_e[2]),L.uniform1f(_(L,Re,"u_imageAspectRatio"),ue.width/ue.height);for(const Oe of z)L.uniform1f(_(L,Re,`u_${Oe}`),pe.lens[Oe]);L.uniform1f(_(L,Re,"u_count"),Math.min(50,Math.round(pe.lens.count))),he(L,Re,pe,Pe),E(L,ce.quad)}function Me(L,ce,G,ue,se,pe){const Te=ce.copy;be(L,null,G,Te),L.activeTexture(L.TEXTURE0),L.bindTexture(L.TEXTURE_2D,ue),L.uniform1i(_(L,Te,"uTexture"),0),he(L,Te,se,pe),E(L,ce.quad)}function W(L,ce={}){const G=L.getContext("webgl2",{alpha:!0,antialias:!1,depth:!1,powerPreference:"high-performance",premultipliedAlpha:!0,preserveDrawingBuffer:ce.preserveDrawingBuffer===!0,stencil:!1});if(!G)return null;let ue=null,se=null,pe=null;const Te=B(G),Pe=()=>(ue??(ue={copy:C(G,n,k),field:C(G,n,p),lens:C(G,v,b),noise:K(G,ce.noiseTexture),quad:M(G)}),ue),Re=(_e,Oe,qe)=>_e&&_e.width===Oe&&_e.height===qe?_e:(_e&&D(G,_e),A(G,Oe,qe));return{dispose:()=>{G.isContextLost()||(ue&&(G.deleteProgram(ue.copy.program),G.deleteProgram(ue.field.program),G.deleteProgram(ue.lens.program),G.deleteTexture(ue.noise),G.deleteBuffer(ue.quad)),se&&D(G,se),pe&&D(G,pe)),ue=null,se=null,pe=null},isLost:()=>G.isContextLost(),maxSize:()=>Te,render:(_e,Oe)=>{if(G.isContextLost())return;const qe=Math.max(1,Math.round(Oe.width)),Rt=Math.max(1,Math.round(Oe.height));L.width!==qe&&(L.width=qe),L.height!==Rt&&(L.height=Rt);const Je=Pe(),Pt=Math.min(1,Math.max(.1,Oe.internalScale??1)),at={height:Math.max(1,Math.round(Rt*Pt)),width:Math.max(1,Math.round(qe*Pt))},Mt=_e.lens.enabled,wt=at.width===qe&&at.height===Rt,ua=!Mt&&wt,pa=!Mt&&Oe.view?Oe.view:null,Ve=pa??{height:Rt,offsetX:0,offsetY:0,width:qe};if(ua||(se=Re(se,at.width,at.height)),ye(G,Je,ua?null:se?.framebuffer??null,at,_e,Oe,{box:ua?Ve:null,scale:Pt,view:pa}),ua||!se)return;let va=se.texture;if(Mt){if(wt||(pe=Re(pe,at.width,at.height)),xe(G,Je,wt?null:pe?.framebuffer??null,at,va,_e,Oe,wt?Ve:null),wt||!pe)return;va=pe.texture}Me(G,Je,{height:Rt,width:qe},va,_e,Ve)},reset:()=>{ue=null,se=null,pe=null},surface:L}}function Ke(L,ce){const G=document.createElement("canvas");G.setAttribute("aria-hidden","true"),G.style.cssText="display:block;position:absolute;max-width:none;pointer-events:none;",L.appendChild(G);const ue=W(G,{noiseTexture:ce.noise});if(!ue)return G.remove(),{destroy:()=>{},setPaused:()=>{}};let se=!1,pe=!1,Te=!1,Pe=!0,Re=typeof document>"u"||document.visibilityState!=="hidden",_e=0;const Oe=Math.max(.5,ce.durationSeconds);let qe=((ce.startSeconds||0)%Oe+Oe)%Oe;const Rt=typeof ce.pace=="number"&&ce.pace>0?Math.min(4,ce.pace):1;let Je=null,Pt=1,at=1,Mt=1,wt=1,ua=1,pa=1,Ve=0;const va=ce.background?"opaque":"transparent",ha=ce.background??[0,0,0],ia=ce.params.lens.enabled,Ht=ce.respectReducedMotion&&typeof window.matchMedia=="function"?window.matchMedia("(prefers-reduced-motion: reduce)"):null,He=!!(ce.params.pointer&&ce.params.pointer.enabled),pt={presence:0,x:.5,y:.5},St={presence:0,x:.5,y:.5};let qt=!1;const Ge=ze=>{const lt=L.getBoundingClientRect(),ta=ce.aspectRatio>0?ce.aspectRatio:lt.width/Math.max(1,lt.height),Tt=Math.max(lt.width,lt.height*ta),Lt=Tt/ta,Bt=ze.clientX>=lt.left&&ze.clientX<=lt.right&&ze.clientY>=lt.top&&ze.clientY<=lt.bottom;pt.x=Math.min(1,Math.max(0,(ze.clientX-lt.left-(lt.width-Tt)/2)/Tt)),pt.y=Math.min(1,Math.max(0,(ze.clientY-lt.top-(lt.height-Lt)/2)/Lt)),pt.presence=Bt?1:0,qt=!0,ht()},Le=()=>{pt.presence=0,qt=!0,ht()},et=ze=>{ze.pointerType!=="mouse"&&Le()},Ce=ze=>2*Math.round(ze/4),Ie=()=>{if(se||pe)return;const ze=pa/Math.max(1,ua),lt=Math.max(1,Math.round(Pt*ze)),ta=Math.max(1,Math.round(at*ze)),Tt=Math.max(lt,Math.round(Mt*ua*ze)),Lt=Math.max(ta,Math.round(wt*ua*ze));ue.render(ce.params,{background:[ha[0],ha[1],ha[2]],composite:va,durationSeconds:Oe,height:at,internalScale:ze,loopProgress:qe/Oe,pointer:He&&St.presence>.001?{presence:St.presence,x:St.x,y:St.y}:void 0,view:ia?void 0:{height:Lt/ze,offsetX:Ce(Tt-lt)/ze,offsetY:Ce(Lt-ta)/ze,width:Tt/ze},width:Pt})},Fe=()=>!se&&!pe&&!Te&&Re&&Pe&&!(Ht&&Ht.matches),Xe=ze=>{if(_e=0,!Fe()){Je=null;return}if(Je!==null){const lt=ze-Je;qe=(qe+Math.min(lt,250)/1e3*Rt)%Oe,Ve=lt>34?Ve+1:Math.max(0,Ve-1),Ve>24&&pa>.5&&(pa=Math.max(.5,pa-.125),Ve=0)}if(He&&(qt||St.presence>.001)){const lt=Je===null?.016666666666666666:(ze-Je)/1e3;qt=le(St,pt,lt,ce.params.pointer.smoothing)}Je=ze,Ie(),_e=window.requestAnimationFrame(Xe)},ht=()=>{_e||!Fe()||(_e=window.requestAnimationFrame(Xe))},it=()=>{const ze=Math.min(window.devicePixelRatio||1,Math.max(.5,ce.maxPixelRatio)),lt=L.getBoundingClientRect(),ta=Math.max(1,lt.width),Tt=Math.max(1,lt.height),Lt=ce.aspectRatio>0?ce.aspectRatio:ta/Tt,Bt=Math.max(ta,Tt*Lt),Fa=Bt/Lt,pn=ia?Bt:ta,Wt=ia?Fa:Tt;G.style.width=`${pn}px`,G.style.height=`${Wt}px`,G.style.left=`${(ta-pn)/2}px`,G.style.top=`${(Tt-Wt)/2}px`;const ut=ue.maxSize(),za=Math.min(1,ut/Math.max(Bt*ze,Fa*ze));Pt=Math.max(1,Math.round(pn*ze*za)),at=Math.max(1,Math.round(Wt*ze*za)),Mt=Bt*za,wt=Fa*za,ua=ze,Ie()},Gt=typeof ResizeObserver=="function"?new ResizeObserver(it):null;Gt?.observe(L);const Ut=ce.pauseOffscreen&&typeof IntersectionObserver=="function"?new IntersectionObserver(ze=>{Pe=ze.some(lt=>lt.isIntersecting),ht()}):null;Ut?.observe(L);const nt=()=>{Re=document.visibilityState!=="hidden",ht()};document.addEventListener("visibilitychange",nt),He&&(window.addEventListener("pointermove",Ge,{passive:!0}),window.addEventListener("pointerdown",Ge,{passive:!0}),window.addEventListener("pointerup",et,{passive:!0}),window.addEventListener("pointercancel",Le,{passive:!0}),document.documentElement.addEventListener("pointerleave",Le));const st=()=>{Ie(),ht()};Ht?.addEventListener?.("change",st);const gt=ze=>{ze.preventDefault(),pe=!0},Oa=()=>{pe=!1,ue.reset(),Ie(),ht()};if(G.addEventListener("webglcontextlost",gt),G.addEventListener("webglcontextrestored",Oa),getComputedStyle(L).position==="absolute"){const ze=L.offsetParent;(!ze||ze===document.documentElement||ze===document.body)&&getComputedStyle(document.body).position==="static"&&(console.warn("Wayglim Prism Flow: no positioned parent found (add position: relative to the hero section), so it renders as a block with the studio aspect ratio."),L.style.position="relative",L.style.top="",L.style.left="",L.style.width="100%",L.style.height="auto",L.style.aspectRatio=String(ce.aspectRatio>0?ce.aspectRatio:16/9))}return L.getBoundingClientRect().height<1&&typeof console<"u"&&console.warn("Wayglim Prism Flow: the container has no height. Give it a height, or place it inside a positioned (position: relative) section with a height."),it(),ht(),{destroy:()=>{se=!0,_e&&window.cancelAnimationFrame(_e),Gt?.disconnect(),Ut?.disconnect(),document.removeEventListener("visibilitychange",nt),window.removeEventListener("pointermove",Ge),window.removeEventListener("pointerdown",Ge),window.removeEventListener("pointerup",et),window.removeEventListener("pointercancel",Le),document.documentElement.removeEventListener("pointerleave",Le),Ht?.removeEventListener?.("change",st),G.removeEventListener("webglcontextlost",gt),G.removeEventListener("webglcontextrestored",Oa),ue.dispose(),G.remove()},setPaused:ze=>{Te=ze,ze||ht()}}}return Ke})();

/**
 * A backgrounds-only WebGL ribbon. It fills its positioned parent and never
 * captures pointer events, so it can sit behind a page or a product stage.
 */
export default function WayglimBackground({
  className,
  style,
  layout = "fill",
  paused = false,
  label,
}) {
  const rootRef = useRef(null);
  const playerRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const player = mountWayglim(root, WAYGLIM_SETTINGS);
    playerRef.current = player;
    return () => {
      player.destroy();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.setPaused(paused);
  }, [paused]);

  const layoutStyle =
    layout === "block"
      ? {
          position: "relative",
          width: "100%",
          aspectRatio: String(WAYGLIM_ASPECT),
        }
      : {
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
        };

  return (
    <div
      ref={rootRef}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-wayglim=""
      style={{
        ...layoutStyle,
        overflow: "hidden",
        pointerEvents: "none",
        backgroundColor: WAYGLIM_BACKGROUND,
        ...style,
      }}
    />
  );
}

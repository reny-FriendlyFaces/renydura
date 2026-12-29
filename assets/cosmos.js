/* Adaptive 3D gas and starlight. The Home horizon and destination
   details share one high-resolution canvas. The Websites gallery has
   a separate rotating globe. */
(() => {
'use strict';
const quad=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*uv-1.,0.,1.);
}`;
const common=`#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 uv;
out vec4 color;
uniform float time, mobile, aspect;
uniform int scene;
uniform vec2 focal;
uniform vec2 eye;
const vec3 gold=vec3(1.,.725,.398), jade=vec3(.23,.77,.69);
float sat(float x){return clamp(x,0.,1.);}
float fall(float x){return 1./(1.+x*x);}
vec2 space(){
  // Frame the light behind the emblem in both portrait and landscape.
  return (uv-vec2(mix(.722,.5,mobile),mix(.51,.728,mobile)))*vec2(aspect,1.)*mix(1.,1.68,mobile);
}
`;
const field=common+`
uniform sampler3D volume;
float noise3(vec3 p){return texture(volume,p*(1./64.)).r;}
float clouds(vec3 p){
  float f=0.,w=.54;
  for(int j=0;j<6;j++){
    f+=noise3(p)*w;
    p=vec3(p.z-p.y,p.z+p.y,1.41421*p.x)*1.495+3.48;
    w*=.488;
  }
  return f;
}
vec3 mist(vec2 q){
  // A sheared disk of dust, with distinct velocities at each depth.
  vec2 dir=vec2(.82,.572);
  float x=dot(q,dir), y=dot(q,vec2(-dir.y,dir.x));
  vec3 p=vec3(2.3*x+time*.032,4.4*y,.19-time*.068);
  p+=.23*vec3(eye,0.);
  float swim=clouds(p*.93)-.48;
  float gas=clouds(p*vec3(1.27,1.72,1.)+vec3(0.,swim*2.5,.062*time));
  float lane=y-.105*sin(3.7*x-.16*time)+swim*.46;
  float halo=fall(3.4*lane);
  float ridge=fall(8.6*(lane+.044)+1.);
  vec3 shade=vec3(.006,.037,.04)+vec3(.006,.03,.029)*halo;
  float gauze=max(0.,gas-.265);
  vec3 stream=mix(jade,vec3(.46,.72,.62),smoothstep(-.2,.8,x));
  shade+=stream*halo*(.13+gauze*.68+swim*.16);
  float light=max(0.,gas+swim*.58-.415);
  shade+=mix(vec3(.39,.76,.70),gold,smoothstep(.33,.73,gas-swim*.18))*ridge*(light*light*9.8+.04);
  // Thin backlit edges running through the nebula.
  float lace=clouds(p*4.7+vec3(0.,gas*6.,time*.045));
  shade+=gold*max(0.,lace+gas*.43-.694)*1.8*fall(15.*lane+1.);
  return shade*(.12+.88*smoothstep(-1.,-.16,q.x));
}
// The seven destinations share the Home volume and sample different paths
// through it. uv is measured from the lower left, in viewport heights.
vec3 destination(vec2 q){
  float t=time;
  float x=q.x,y=q.y;
  vec3 p=vec3(q*2.5+.15*eye,t*.037);
  float swirl=clouds(p+vec3(t*.020,0.,.72))-.495;
  float gas=clouds(p*1.8+vec3(swirl*2.5,-swirl,.04*t))-.438;
  float strands=clouds(p*5.8+vec3(.16*t,gas*4.,swirl*2.5))-.47;
  vec3 aqua=vec3(.153,.76,.74),amber=vec3(1.,.578,.232);
  vec3 sky=vec3(.006,.038,.05);
  float detail=max(.0,.28+gas*2.+strands+swirl*1.2);
  if(scene==1){
    // A shallow ring plane and backlit dust around the gallery worlds.
    float v=y-.32*x+.21*x*x-.16*swirl;
    float ring=v-.036*sin(t*.16+6.*x);
    sky+=mix(aqua,gold,smoothstep(-.28,.24,x+swirl))*(.27*fall(v*7.)+.42*fall(ring*29.))*detail;
    sky+=vec3(.16,.31,.38)*max(.0,gas+.17)*fall(v*3.);
  }else if(scene==2){
    // Two hot winds collide in a band of ionized gas.
    float v=y+.053*sin(x*9.-.23*t)-x*.28+swirl*.51;
    vec3 gaslight=mix(vec3(1.,.42,.17),vec3(.20,.62,1.),smoothstep(-.19,.14,x+.21*gas));
    sky+=gaslight*detail*(.27*fall(v*16.)+.15*fall(v*5.));
    sky+=mix(aqua,amber,smoothstep(-.12,.15,strands))*max(0.,strands+gas)*fall(v*7.)*.52;
  }else if(scene==3){
    // The inclined spiral sits behind a diagonal sweep of icy debris.
    float lane=y-.336*x+.058*sin(3.*x+.11*t)+swirl*.27;
    sky+=vec3(.25,.37,.72)*(.07+detail)*fall(lane*9.)*.43;
    sky+=mix(aqua,vec3(.53,.43,.77),.59)*max(.0,.07+strands+.68*gas)*fall((lane-.07)*21.)*.86;
    sky+=vec3(.11,.31,.58)*max(0.,.12+swirl+strands*.61)*fall((lane+.23)*8.);
  }else if(scene==4){
    // Folded aurora. Direction and intensity vary separately with altitude.
    for(int n=0;n<3;n++){
      float k=float(n);
      float u=x+.03*k+.053*y+t*.046;
      float wave=.075*sin(5.3*u-.23*t+k)+.065*sin(11.*u+t*.26)+.019*sin(27.*u+k);
      float d=y-wave+.09*k+.098-.21*x;
      float curtain=noise3(vec3(69.*u,3.7*y+t*.23,k*8.1+.155*t));
      float shaft=(.28+.94*curtain*curtain)*exp(-abs(d)*(d>0.?9.:64.));
      vec3 ink=mix(vec3(.17,.88,.63),vec3(.21,.53,.94),k*.42);
      sky+=ink*shaft*(.52+.19*cos(u*32.))+.16*gold*fall(d*160.);
    }
    sky*=.30+.70*fall(x*1.87);
  }else if(scene==5){
    // Champagne filaments around a stellar nursery.
    float a=atan(y*.99,x+.00001);
    float r=length(vec2(x,y*1.66));
    float plume=abs(y-.24*x-.064*sin(6.9*x-.12*t)+.47*swirl);
    float folds=sin(3.*a-6.*log(r+.045)+.16*t+swirl*7.);
    sky+=mix(amber,vec3(.98,.83,.51),.46+gas)*(.35+.83*detail)*fall(16.*plume)*(.67+folds*.31);
    sky+=aqua*max(.0,gas+strands+.2)*fall(5.*r)*.59;
    sky+=gold*.26*fall(12.*r);
  }else if(scene==6){
    float v=y-.19*x+.07*cos(x*7.+.16*t)+swirl*.5;
    sky+=mix(vec3(.19,.38,.92),aqua,.33+swirl)*fall(v*6.)*(.11+.47*detail);
    sky+=vec3(.47,.59,.95)*max(0.,strands+gas*.75)*fall(v*8.);
  }else{
    // Bent accretion disk, seen a little above its orbital plane.
    float v=y-.22*x+.27*swirl;
    float r=length(q);
    sky+=mix(gold,aqua,smoothstep(-.19,.18,x+gas))*detail*(.56*fall(18.*v)+.31*fall(5.*r));
    sky+=amber*max(0.,strands+gas)*fall(23.*(r-.115));
  }
  return sky*(.21+.79*smoothstep(-.89,-.17,x));
}

void main(){
  if(scene!=0){
    vec2 st=(uv-focal)*vec2(aspect,1.)*mix(1.,1.87,mobile);
    color=vec4(destination(st),1.);return;
  }
  color=vec4(mist(space()),1.);
}`;
const finish=common+`
uniform sampler2D sky;
uniform vec2 pixel;
void main(){
  vec2 q=space();
  float t=time;
  vec3 rgb=texture(sky,uv).rgb;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  rgb*=1.+grain*.052;
  if(scene!=0){color=vec4(rgb+grain/255.,1.);return;}
  // Narrow caustics at the rim of a rolling wave sheet.
  float x=q.x;
  float height=.19*sin(2.62*x-.32*t)+.062*sin(4.7*x+.218*t)+.39*x+.09+eye.y*.032;
  float spread=.084+.064*sin(t*.23+3.75*x);
  float d=q.y-height;
  float light=fall(1.95*x)*smoothstep(-.91,-.18,x)*smoothstep(-.31,-.07,q.y);
  float a=d+spread*sin(2.91*x+t*.273);
  float b=d-spread*cos(3.7*x-.21*t);
  float width=.0011+pixel.y*.53;
  float motif=fall(a*65.)*.17+fall(a/width)*.51+fall(b/(1.6*width))*.31+fall(b*41.)*.09;
  rgb+=light*motif*mix(jade,gold,.55+.45*cos(x*6.+time*.63));
  rgb+=jade*light*fall(d*12.)*.073;
  rgb+=grain/255.;
  color=vec4(rgb,1.);
}`;
const seeds=`#version 300 es
precision highp float;
uniform float time, ratio, aspect, mobile;
uniform vec2 eye;
out vec3 light;
out float ray;
float hash(uint n){
 n^=n>>16; n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;
 return float(n)/4294967295.;
}
void main(){
 uint id=uint(gl_VertexID)*5u;
 vec3 m=vec3(hash(id),hash(id+1u),hash(id+2u));
 float strength=hash(id+3u),phase=hash(id+4u)*6.283;
 float z=fract(m.z-time*(.008+.012*strength));
 float age=smoothstep(0.,.17,z)*(1.-smoothstep(.83,1.,z));
 float distance=.32+z*1.5;
 vec2 v=(m.xy-.5)*3.;
 v+=.03*vec2(sin(time*.21+phase),cos(phase-.18*time))+.056*eye;
 vec2 screen=v/distance;
 screen.x/=aspect;
 vec2 anchor=vec2(mix(.722,.5,mobile),mix(.51,.728,mobile));
 vec2 projected=anchor+screen;
 gl_Position=vec4(projected*2.-1.,0.,1.);
 float lum=age*(.58+.31*sin(phase+time*(.64+strength)));
 lum*=mix(.22,1.,smoothstep(.09,.61,projected.x+mobile*.41));
 float size=pow(strength,9.);
 ray=step(.978,strength);
 gl_PointSize=ratio*(1.4+size*(4.5+ray*6.))/distance;
 light=mix(vec3(.63,.89,.94),vec3(1.,.806,.56),m.x)*lum*(.72+size);
}`;
const sparkle=`#version 300 es
precision highp float;
in vec3 light;in float ray;
out vec4 color;
void main(){
 vec2 p=gl_PointCoord-.5;
 float r=length(p);
 float s=exp(-dot(p,p)*mix(22.,134.,ray));
 s+=ray*.44*exp(-57.*min(abs(p.x),abs(p.y)))*max(0.,1.-2.*r);
 color=vec4(light*s,1.);
}`;
function compile(gl,v,f){
 function shader(type,source){
  const s=gl.createShader(type); gl.shaderSource(s,source);gl.compileShader(s);return s;
 }
 const p=gl.createProgram();
 const vs=shader(gl.VERTEX_SHADER,v),fs=shader(gl.FRAGMENT_SHADER,f);
 gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getShaderInfoLog(fs)||gl.getProgramInfoLog(p));
 gl.deleteShader(vs);gl.deleteShader(fs);
 const u={};
 for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name}=gl.getActiveUniform(p,i);u[name]=gl.getUniformLocation(p,name);
 }
 return {p,u};
}
function sky(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)throw Error('WebGL unavailable');
 const program=(v,f)=>compile(gl,v,f);
 const fog=program(quad,field),details=program(quad,finish),points=program(seeds,sparkle);
 const source=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_3D,source);
 let seed=77;
 const values=Uint8Array.from({length:64**3},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24});
 gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,values);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const layer=gl.createTexture(),fbo=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,layer);
 for(const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 let fence=null,blocked=0;
 let w=0,h=0,fw,fh,ratio=1,mobile=0,targetX=0,targetY=0,x=0,y=0,clock=0,previous=0;
 let frames=0,speed=0,quality=.55,lastField=-1,cap=1,first=true,stable=0;
 function resize(opts){
   const {width,height,dpr}=opts;
   mobile=+(width<=850 && height>width*.9);
   const scale=Math.min(dpr,3840/width,2160/height,width<851?1.65:2)*quality;
   w=canvas.width=Math.round(width*scale);h=canvas.height=Math.round(height*scale);
   ratio=w/width;
   const detail=Math.min(.88,Math.sqrt((mobile?246000:1170000)*quality**2/(w*h)));
   fw=Math.max(1,Math.floor(w*detail));fh=Math.max(1,Math.floor(h*detail));
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,fw,fh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,layer,0);
   lastField=-1;
 }
 let scene=-1,focus=[0,0];
 function pass({p,u}){
   gl.useProgram(p);
   if(u.scene)gl.uniform1i(u.scene,scene);
   if(u.focal)gl.uniform2f(u.focal,focus[0],1-focus[1]);
   gl.uniform1f(u.time,clock);gl.uniform1f(u.aspect,w/h);
   gl.uniform1f(u.mobile,mobile);gl.uniform2f(u.eye,x,y);
 }
 function draw(opts){
   // One frame in flight. A slow GPU never builds up a queue of stale views.
   if(fence){
     if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){blocked++;return}
     gl.deleteSync(fence);fence=null;
   }
   if(!w && opts.width*opts.dpr>=3800)quality=1;
   const delta=previous?opts.now-previous:0;
   previous=opts.now;
   // Start small while compiling the scene. Promote fast GPUs to native
   // resolution. Reserve time for the separate jewellery renderer.
   if(delta>0 && delta<4000){
     speed+=delta;frames++;
     stable=delta<50?stable+1:0;
     if(stable>=65 && cap<1){cap=Math.min(1,cap*1.28);stable=0}
     if(blocked>=3 || (delta>160 && !first)){
       const next=Math.max(.35,quality*.74);opts.resize=opts.resize||next!==quality;cap=quality=next;frames=speed=0;
     }else if(frames>=6){
       const cost=speed/frames;
       const next=cost<48?Math.min(cap,quality*1.43):cost>70?Math.max(.35,quality*.84):quality;
       if(next!==quality){quality=next;opts.resize=true}
       frames=speed=0;
     }
   }
   if(delta)first=false;
   blocked=0;
   if(opts.resize || !w || Math.abs(w-opts.width*ratio)>2 || Math.abs(h-opts.height*ratio)>2)resize(opts);
   clock+=Math.min(95,delta)*.001;
   if(scene!==opts.scene){scene=opts.scene;lastField=-1}
   focus=opts.focus;
   targetX=opts.x;targetY=opts.y;
   x+=(targetX-x)*.073;y+=(targetY-y)*.073;
   gl.disable(gl.BLEND);
   if(clock-lastField>(quality<.45?.15:.043)){
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
     gl.viewport(0,0,fw,fh);pass(fog);gl.drawArrays(gl.TRIANGLES,0,3);
     lastField=clock;
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
   pass(details);gl.uniform2f(details.u.pixel,1/w,1/h);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
   pass(points);gl.uniform1f(points.u.ratio,ratio);
   gl.drawArrays(gl.POINTS,0,mobile?3800:8700);
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
 }
 return draw;
}
if(typeof document==='undefined'){
 let draw;
 self.onmessage=({data})=>{
   try{
     if(data.canvas){
       draw=sky(data.canvas);
       data.canvas.addEventListener('webglcontextlost',()=>postMessage(false));
     }
     draw(data);postMessage(true);
   }catch{postMessage(false)}
 };
 return;
}

const skySource=document.currentScript.src;
const html=document.documentElement,canvas=document.querySelector('#sky');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let worker,busy=false,request=0,last=0,ready=false,draw,resize=true,x=0,y=0;
function fallback(){
 worker?.terminate();worker=null;busy=false;
 html.classList.remove('live-sky');
 const c=document.createElement('canvas');canvas.replaceWith(c);c.id='sky';
 const g=c.getContext('2d');
 if(!g)return;
 const stars=Array.from({length:980},()=>[Math.random()-.5,Math.random()-.5,Math.random(),Math.random()*6.28]);
 let t=0,old=0;
 draw=opts=>{
   if(opts.resize||!old){
     const d=Math.min(devicePixelRatio,1.5,3840/innerWidth,2160/innerHeight);
     c.width=innerWidth*d;c.height=innerHeight*d;g.setTransform(d,0,0,d,0,0);
   }
   t+=Math.min(85,opts.now-old)*.001;old=opts.now;
   g.clearRect(0,0,innerWidth,innerHeight);
   const w=innerWidth,h=innerHeight;
   for(const [u,v,a,b] of stars){
     const z=(a+1-t*.019%1)%1;
     const sx=w*((u+opts.x*.015)/(.42+z*1.13)+.64),sy=h*((v+opts.y*.018)/(.42+z*1.13)+.45);
     g.globalAlpha=Math.sin(z*Math.PI)*(.35+.23*Math.sin(t+b));
     g.fillStyle=a<.5?'#9dcec6':'#f8dbaf';
     const s=1.9-z;g.fillRect(sx,sy,s,s);
   }
 };
 resize=true;wake();
}
function start(){
 ready=true;
 if(canvas.transferControlToOffscreen && window.Worker && location.protocol!=='file:'){
   try{
     worker=new Worker(skySource);worker.onerror=fallback;
     worker.onmessage=e=>{
       if(!e.data){fallback();return}
       busy=false;html.classList.add('live-sky');
     };
     const c=canvas.transferControlToOffscreen();
     worker.postMessage({...state(performance.now()),canvas:c},[c]);busy=true;resize=false;return;
   }catch{}
 }
 try{draw=sky(canvas);canvas.addEventListener('webglcontextlost',fallback,{once:true});html.classList.add('live-sky')}
 catch{fallback()}
}
// A small, independently sized sphere keeps its fine surface detail even
// when the much larger sky switches to a cheaper rendering resolution.
const globeFragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D maps;
uniform vec2 tile;
uniform float angle,tilt;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec2 atlas(vec2 p){return tile+vec2(.25)+p*.219;}
float value(vec3 c){return dot(c,vec3(.299,.587,.114));}
// Remove baked illumination before rotating the surface. Keep the artwork's
// original atmosphere, key light and shadow on the camera-facing limb.
vec3 rock(vec2 p){
  vec2 st=atlas(p);
  vec3 texel=texture(maps,st).rgb;
  vec3 local=textureLod(maps,st,4.6).rgb;
  return (texel+.03)/(.044+value(local));
}
void main(){
  vec2 xy=(uv-.5)*vec2(1.,-1.)/.438;
  float r=dot(xy,xy);
  vec2 st=atlas(xy);
  vec3 limb=texture(maps,st).rgb;
  if(r>=.998){ color=vec4(limb,1.); return; }
  vec3 n=vec3(xy,sqrt(1.-r));
  n.xy=turn(tilt)*n.xy;
  n.xz=turn(angle)*n.xz;
  // Two orthogonal projections overlap near the meridians. Blend by
  // surface orientation to keep features moving continuously around the back.
  vec2 front=vec2(n.z<0.?-n.x:n.x,n.y);
  vec2 side=vec2(n.x<0.?n.z:-n.z,n.y);
  float weight=smoothstep(.24,.76,n.x*n.x/max(.0001,1.-n.y*n.y));
  vec3 surface=mix(rock(turn(-tilt)*front*.94),rock(turn(-tilt+.31)*side*.89),weight);
  vec3 light=textureLod(maps,st,5.5).rgb;
  vec3 lit=surface*(value(light)+.025)*mix(vec3(1.),(light+.03)/(value(light)+.03),.36);
  color=vec4(mix(lit,limb,smoothstep(.88,.998,r)),1.);
}`;
function planetRenderer(surface,image){
 const gl=surface.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
 if(!gl)throw Error('Use CSS planet');
 const {p,u}=compile(gl,quad,globeFragment);
 gl.useProgram(p);
 const atlas=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,atlas);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 return (i,seconds,size)=>{
   if(surface.width!==size||surface.height!==size){
     surface.width=surface.height=size;
     gl.viewport(0,0,size,size);
   }
   gl.uniform2f(u.tile,(i%2)*.5,i>1?.5:0);
   gl.uniform1f(u.angle,seconds*[.094,-.076,.117,.103][i]);
   gl.uniform1f(u.tilt,[.38,-.22,.18,-.33][i]);
   gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
const globe=document.querySelector('.world');
const variants={atlas:1,tako:2,tours:3};
let initPlanet=false,paintPlanet,planetTime=0,planetLast=0,planetSize=0;
function preparePlanet(){
 initPlanet=true;
 const image=new Image();
 image.onload=()=>{
   const c=document.createElement('canvas');
   try{
     paintPlanet=planetRenderer(c,image);
     c.addEventListener('webglcontextlost',()=>{
       paintPlanet=null;globe.classList.remove('spinning');c.remove();
     },{once:true});
     globe.append(c);
   }catch{ /* The local CSS atlas remains available on low-power devices. */ }
 };
 image.src='assets/space/worlds.webp';
}
function planetFrame(now){
 if(html.dataset.page!=='websites'){
   planetLast=0;return;
 }
 if(!initPlanet)preparePlanet();
 if(!paintPlanet || (!resize && now-planetLast<30))return;
 if(!planetLast||resize)planetSize=Math.min(640,Math.round(globe.clientWidth*Math.min(2,devicePixelRatio)));
 if(!planetSize)return;
 if(planetLast)planetTime+=Math.min(100,now-planetLast)*.001;
 planetLast=now;
 paintPlanet(variants[html.dataset.world]||0,planetTime,planetSize);
 if(!globe.classList.contains('spinning'))globe.classList.add('spinning');
}

// The primary light sits in the open space beside each page title.
const settings={
  websites:[1,.687,.259,.801,191],
  newsletters:[2],
  'work-samples':[3],
  services:[4,.712,.228,.81,175],
  about:[5,.598,.20,.612,148],
  certificates:[6,.637,.208,.763,194],
  contact:[7,.344,.252,.824,125]
};
// Measure at page changes, resize and font load only. At narrow widths
// the CTA wraps to the second line and opens a different space beside it.
let frame;
function galleryFrame(scene){
 const header=document.querySelector('#'+html.dataset.page+' .page-head');
 const title=header.querySelector('.heading').getBoundingClientRect();
 const button=header.querySelector('.btn').getBoundingClientRect();
 const stacked=button.top>=title.bottom-1;
 const start=stacked?button.right:title.right,end=stacked?title.right:button.left;
 const span=Math.max(1,end-start);
 const unit=Math.max(.28,Math.min(stacked ? .55 : 1.42,innerWidth/(stacked?865:1440),span/(scene===2?364:253)));
 return {scene,unit,focus:[(start+span*.50)/innerWidth,(button.top+scrollY+button.height/2)/innerHeight]};
}
function camera(){
  const [id,x,y,px,py]=settings[html.dataset.page]||[0,.5,.5,.5,140];
  if(id===2||id===3){
    if(!frame||frame.scene!==id)frame=galleryFrame(id);
    return frame;
  }
  frame=null;
  const phone=innerWidth<=850&&innerHeight>innerWidth*.9;
  return {scene:id,focus:phone?[px,py/innerHeight]:[x,Math.max(y,125/innerHeight)]};
}
// High-resolution foreground details remain sharp when the volume changes
// resolution. Reuse one small, transparent canvas for the active destination.
const lights=document.createElement('canvas');
lights.className='celestial';
document.querySelector('.cosmos').append(lights);
const pen=lights.getContext('2d',{alpha:true});
let sceneClock=0,stamped=0,sceneId=-1,viewW=0,viewH=0;
const tau=Math.PI*2;
const warm='255,214,153',ice='142,217,255',tide='130,241,212';
let randomSeed=4289;
function random(){randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;return randomSeed/4294967296}
const motes=Array.from({length:500},()=>[random(),random(),random(),random()]);
const ink=(tone,a)=>'rgba('+tone+','+Math.min(1,Math.max(0,a))+')';
function halo(x,y,r,tone,energy=1){
 const bloom=pen.createRadialGradient(x,y,0,x,y,r);
 for(const [s,alpha] of [[0,1],[.077,.81],[.23,.29],[.56,.056],[1,0]])bloom.addColorStop(s,ink(tone,alpha*energy));
 pen.fillStyle=bloom;pen.fillRect(x-r,y-r,r*2,r*2);
}
function star(x,y,size,tone,strength){
 pen.save();pen.translate(x,y);pen.scale(size,size);
 halo(0,0,32,tone,.85*strength);
 for(let i=0;i<2;i++){
  pen.save();pen.scale(i?13:36,i?1.3:1);
  halo(0,0,1,tone,.97*strength);pen.restore();pen.rotate(Math.PI/2);
 }
 pen.fillStyle=ink('255,251,227',strength);
 pen.beginPath();pen.arc(0,0,1.76,0,tau);pen.fill();pen.restore();
}
function trace(x,y,a,b,tilt,tone,opacity,weight=1,from=0,to=tau){
 pen.beginPath();pen.ellipse(x,y,a,b,tilt,from,to);
 pen.lineWidth=weight;pen.strokeStyle=ink(tone,opacity);pen.stroke();
}
function moon(x,y,r,light){
 const surface=pen.createRadialGradient(x-.32*r,y+.24*r,r*.38,x,y,r);
 surface.addColorStop(0,'#041013');surface.addColorStop(.73,'#0b1d23');
 surface.addColorStop(.94,ink(light,.67));surface.addColorStop(1,'#ffda9f');
 pen.beginPath();pen.arc(x,y,r,0,tau);pen.fillStyle=surface;pen.fill();
}
function worlds(t){
 pen.rotate(-.31);
 for(let i=0;i<3;i++){
   const a=242+i*59,b=53+i*26;
   trace(0,0,a,b,0,i===0?warm:ice,.36-i*.066,1);
   const phase=t*(.17-i*.032)+[.3,3.55,1.09][i];
   const x=a*Math.cos(phase),y=b*Math.sin(phase);
   halo(x,y,48,warm,.35);moon(x,y,[18,11,6][i],i?ice:warm);
 }
}
// Home uses the opening's orthographic map. Keep its edge at display
// resolution even when a slower device reduces the resolution of the gas.
const maps=new Map();
function radiance(scene,src){
 if(!maps.has(scene)){
   const img=new Image();
   img.decoding='async';
   img.onload=()=>{
     if(!document.hidden && camera().scene===scene)paintLight(performance.now(),true);
   };
   maps.set(scene,img);img.src=src;
 }
 const img=maps.get(scene);
 return img.complete&&img.naturalWidth?img:null;
}
function sunrise(t,w,h,phone){
 const map=radiance(0,'assets/space/horizon.webp');
 const d=Math.min(w,h),size=Math.max(w*(phone?1.21:1.48),h*.59),r=.88*size;
 const cx=w*(phone?.50:.68);
 const rise=Math.sin(t*.115);
 const edge=h*(phone?.435:.754)+d*.009*rise;
 const tilt=(phone?.078:.046)*Math.sin(.092*t-.43);
 const dx=w*((phone?-.056:.159)+(phone?.025:.021)*Math.sin(t*.067));
 const sy=edge+r-Math.sqrt(r*r-dx*dx)-d*(.006+.005*Math.sin(t*.22));
 const sx=cx+dx;
 pen.save();pen.translate(cx,edge+r);
 pen.beginPath();pen.arc(0,0,r,0,tau);
 pen.save();pen.clip();
 pen.fillStyle='#02090b';pen.fillRect(-cx,-r,w,h);
 pen.rotate(tilt);
 if(map)pen.drawImage(map,-size*.5,-r,size,size*.375);
 pen.restore();
 // The atmosphere straddles the limb, with a narrow line of sunlight
 // travelling along the same curve as the visible night side.
 const scale=d*.11,air=pen.createRadialGradient(0,0,r-scale,0,0,r+scale);
 for(const [at,c] of [[0,'#12373e00'],[.44,'#34798044'],[.49,'#99dacc9c'],[.5,'#bcf6eaed'],[.53,'#66b4b685'],[.67,'#397d822a'],[1,'#25465900']])air.addColorStop(at,c);
 pen.globalCompositeOperation='lighter';
 pen.fillStyle=air;
 pen.fillRect(-cx,-r-scale,w,h-edge+scale);
 pen.lineWidth=Math.max(.75,d*.0015);pen.strokeStyle='#b0efed';pen.stroke();
 const light=pen.createLinearGradient(dx-.38*d,0,dx+.38*d,0);
 for(const [at,c] of [[0,'#f3a35b00'],[.32,'#ffbd7199'],[.5,'#fffedf'],[.68,'#ffbd7199'],[1,'#f3a35b00']])light.addColorStop(at,c);
 pen.strokeStyle=light;
 for(const [line,a] of [[.029,.095],[.011,.21],[.004,.56],[.0016,.97]]){
   pen.globalAlpha=a;pen.lineWidth=Math.max(.8,d*line);pen.stroke();
 }
 pen.restore();
 // Atmospheric scatter and a slim anamorphic streak follow the moving key.
 pen.save();pen.translate(sx,sy);pen.globalCompositeOperation='lighter';
 const glow=(rw,rh,tone,power)=>{
   pen.save();pen.scale(1,rh/rw);halo(0,0,d*rw,tone,power);pen.restore();
 };
 glow(.37,.249,'255,155,61',.69);
 glow(.15,.123,'255,188,73',.91+.08*Math.sin(t*.73));
 glow(.46,.014,warm,.87);
 glow(.51,.0026,'255,231,179',.91);
 glow(.061,.045,'255,221,144',1);
 glow(.023,.020,'255,252,228',1);
 pen.restore();
}
// The luminous stars revolve about their common centre. Rotate the
// photospheres separately from the outer atmosphere and heated gas.
function sun(atlas,x,y,r,t,blue){
 const tone=blue?ice:'255,158,60';
 pen.save();pen.translate(x,y);
 halo(0,0,r*5.1,tone,.19);
 if(atlas){
   const n=atlas.naturalHeight;
   pen.save();pen.rotate(.084*t);pen.globalAlpha=.91;
   pen.drawImage(atlas,blue?n:0,0,n,n,-4*r,-4*r,8*r,8*r);
   pen.restore();
   pen.save();pen.rotate(-.13*t);
   pen.globalAlpha=.48+.14*Math.sin(t*.76);
   pen.beginPath();pen.arc(0,0,r*.99,0,tau,true);pen.arc(0,0,r*4,0,tau);pen.clip('evenodd');
   pen.drawImage(atlas,blue?n:0,0,n,n,-4*r,-4*r,8*r,8*r);
   pen.restore();
 }else halo(0,0,r*1.4,tone,.97);
 pen.scale(1,.016);halo(0,0,6*r,tone,.64);pen.restore();
}
function binary(t){
 const atlas=radiance(2,'assets/space/binary.webp');
 const phase=.116*t+.16,dx=112*Math.cos(phase),dy=57*Math.sin(phase);
 pen.rotate(-.21+.036*Math.sin(.072*t));
 pen.globalCompositeOperation='lighter';
 // Two streams of fine dust shear around the binary rather than following
 // a wireframe orbit. Keep the interior clear for the stellar surfaces.
 for(const [a,b,c,d] of motes){
   const r=158+118*b+25*Math.sin(a*19+t*.3);
   const theta=a*tau+t*.18*(158/r)**1.5;
   const x=Math.cos(theta)*r,y=Math.sin(theta)*r*.31+21*(c+d-1);
   const s=.44+1.28*d*d;
   pen.fillStyle=ink(x<0?warm:ice,.13+.49*d*d);
   pen.fillRect(x,y,s,s);
 }
 pen.save();
 pen.rotate(Math.atan2(dy,dx));
 const distance=Math.hypot(dx,dy);
 pen.scale(distance/112,1);
 for(let i=0;i<34;i++){
   const sway=16+7*Math.sin(i*.72+t*.49)+6*Math.cos(i*1.8);
   const flow=pen.createLinearGradient(-82,0,134,0);
   flow.addColorStop(0,ink(warm,.043));flow.addColorStop(.47,ink('242,173,124',.013));
   flow.addColorStop(1,ink(ice,.031));
   pen.strokeStyle=flow;pen.lineWidth=.7+i%5;
   pen.beginPath();pen.moveTo(-85,-i*.82);pen.bezierCurveTo(-12,-sway*2.2,30,sway*2,134,i*.54);pen.stroke();
 }
 pen.restore();
 sun(atlas,-dx*.77,-dy*.77,38+1.1*Math.sin(phase),t,false);
 sun(atlas,dx*1.23,dy*1.23,23-1.1*Math.sin(phase),-t,true);
}
function spiral(t){
 const disk=radiance(3,'assets/space/spiral.webp');
 pen.save();
 pen.globalCompositeOperation='lighter';
 pen.rotate(-.325+.032*Math.sin(t*.11));
 const pitch=.31+.034*Math.sin(t*.118);
 const angle=.027*t+.66;
 const radius=415;
 pen.save();pen.scale(1,pitch);pen.rotate(angle);
 if(disk)pen.drawImage(disk,-radius,-radius,radius*2,radius*2);
 pen.restore();
 halo(0,0,89,warm,.55);
 // Young clusters have differential rotation and a small height above
 // the equatorial plane. Edge-on projection keeps the dust lanes distinct.
 for(const [a,b,c,d] of motes){
   const r=.066+b*.82;
   const az=angle+2.85*Math.log(.055+r)+(a>.5?Math.PI:0)+(c-.5)*.83+t*.014*(.45/r-1);
   const x=radius*r*Math.cos(az),y=radius*r*Math.sin(az)*pitch+(a+d-1)*13;
   const s=.4+1.9*d*d;
   pen.fillStyle=ink(d>.54?ice:warm,(1-r)*(.25+.62*d));pen.fillRect(x,y,s,s);
 }
 pen.restore();
}
// Irregular silhouettes tumble through a fixed key light. Shade each
// triangular facet against the light instead of rotating a flat highlight.
const rocks=Array.from({length:9},()=>Array.from({length:9},(_,i)=>{
 const a=tau*(i+.35*random())/9;
 return [Math.cos(a)*(.73+.48*random()),Math.sin(a)*(.52+.42*random()),random()];
}));
function asteroid(x,y,r,angle,shape,alpha){
 pen.save();pen.translate(x,y);pen.rotate(angle);pen.scale(r,r);
 pen.beginPath();pen.moveTo(shape[0][0],shape[0][1]);
 for(const [a,b] of shape)pen.lineTo(a,b);
 pen.closePath();pen.fillStyle='#09131e';pen.fill();
 for(let i=0;i<shape.length;i++){
   const [a,b,v]=shape[i],[c,d]=shape[(i+1)%shape.length];
   const light=Math.max(0,Math.cos(Math.atan2(b+d,a+c)+angle+2.08));
   pen.fillStyle=ink(v<.42?ice:warm,alpha*(.05+(.42+v*.55)*light*light));
   pen.beginPath();pen.moveTo(-.18,.09);pen.lineTo(a,b);pen.lineTo(c,d);pen.fill();
 }
 pen.restore();
}
function meteors(t){
 spiral(t);
 pen.translate(0,29);pen.rotate(.322);
 for(const [a,b,c,d] of motes){
   const phase=(a+t*(.014+.03*b))%1;
   const x=(phase-.5)*1120,y=(c+d-1)*(66+b*90)+x*x*.00023;
   const r=.74+Math.pow(b,11)*9.8;
   const alpha=.45+.52*d;
   if(r<2.4){
     pen.fillStyle=ink(c>.43?warm:ice,alpha*.83);
     pen.fillRect(x,y,r,r);continue;
   }
   asteroid(x,y,r,c*10+t*(b-.5)*.84,rocks[Math.floor(c*rocks.length)],alpha);
 }
 for(let i=0;i<3;i++){
   const x=((.44+i*.27+t*(.103+.032*i))%1-.5)*1460,y=i*69-84;
   pen.save();pen.translate(x,y);pen.rotate(-.024*i);
   const tail=pen.createLinearGradient(-238,0,0,0);
   tail.addColorStop(0,ink(ice,0));tail.addColorStop(.78,ink(ice,.33));tail.addColorStop(1,'#ffebbc');
   pen.fillStyle=tail;pen.beginPath();pen.moveTo(-238,-3);pen.lineTo(0,-.6);pen.lineTo(0,.9);pen.lineTo(-238,3);pen.fill();
   star(0,0,1.2,ice,.95);pen.restore();
 }
}
const curtains=new Map();
function curtain(tone){
  if(curtains.has(tone))return curtains.get(tone);
  const strip=document.createElement('canvas');strip.width=4;strip.height=150;
  const ctx=strip.getContext('2d'),wash=ctx.createLinearGradient(0,0,0,150);
  wash.addColorStop(0,ink(tone,0));wash.addColorStop(.88,ink(tone,.88));wash.addColorStop(1,ink(tone,1));
  ctx.fillStyle=wash;ctx.fillRect(0,0,4,150);curtains.set(tone,strip);return strip;
}
function aurora(t){
 pen.rotate(-.157);
 for(let j=0;j<3;j++){
  for(let i=0;i<310;i++){
    const x=(i-155)*4.2,phase=x*.0103-t*.34+j*.91;
    const y=39*Math.sin(phase)+20*Math.sin(x*.019+t*.63)-j*27;
    const strength=Math.pow(.5+.5*Math.sin(phase*7+x*.1+t*.6),3);
    const h=43+42*Math.cos(phase*1.5)+53*strength;
    const c=j===0?ice:j===1?tide:warm;
    pen.globalAlpha=.08+.18*strength;
    pen.drawImage(curtain(c),x,y-h,4.35,h);
    pen.globalAlpha=1;
    pen.fillStyle=ink(c,.37+strength*.46);pen.fillRect(x,y,4.45,1.05);
  }
 }
}
function nursery(t){
 const light=.75+.22*Math.cos(t*1.26);
 pen.rotate(-.18);
 for(const [a,b,c] of motes){
   const radius=8+a*450,theta=3.1*Math.log(.08+a)+Math.floor(b*3)*tau/3+.74*(c-.5)+t*(.055+.18/(1+5*a));
   const x=radius*Math.cos(theta),y=radius*.29*Math.sin(theta);
   const r=.64+Math.pow(c,4)*2.2;
   pen.fillStyle=ink(b>.27?warm:tide,(1-.68*a)*(.16+.78*c));pen.fillRect(x,y,r,r);
 }
 halo(0,0,169,warm,.77*light);star(0,0,4.5,warm,light);
 pen.rotate(-.5+.14*Math.sin(.52*t));pen.scale(.016,1);
 halo(0,0,156,tide,.96*light);
}
const mapNodes=[[-365,51],[-302,-21],[-204,23],[-141,-15],[-62,45],[2,-53],[93,24],[146,-32],[213,9],[290,-57],[363,-12],[-50,-5],[46,48],[171,55]];
const beams=[[0,1],[1,2],[2,3],[3,4],[3,11],[4,11],[11,5],[11,12],[12,6],[5,6],[6,7],[7,8],[8,9],[8,10],[9,10],[6,13],[13,8]];
function constellation(t){
 const nodes=mapNodes.map(([x,y],i)=>[x+12*Math.cos(i+t*.22),y+8*Math.sin(i*3+t*.34)]);
 beams.forEach(([a,b],i)=>{
   const l=nodes[a],r=nodes[b],k=(i*.32+t*.31)%1;
   const beam=pen.createLinearGradient(...l,...r);
   beam.addColorStop(0,ink(ice,.23));beam.addColorStop(k,ink(i%3?ice:warm,.72));beam.addColorStop(1,ink(ice,.29));
   pen.lineWidth=1.12;pen.strokeStyle=beam;
   pen.beginPath();pen.moveTo(...l);pen.lineTo(...r);pen.stroke();
 });
 nodes.forEach(([x,y],i)=>{
   const pulse=.83+Math.cos(t*1.11+i*8)*.16;
   star(x,y,(i%3===0?2.18:1.24)*pulse,i%3?ice:warm,pulse);
 });
}
function eclipse(t){
 pen.rotate(-.195+.027*Math.cos(.31*t));
 halo(0,0,228,warm,.68);
 for(let i=0;i<42;i++){
   const r=90+i*7;
   const a=t*.17+i*.7;
   trace(0,0,r,r*.127,.021*Math.sin(a),i%5?warm:tide,.11+.083*Math.sin(a*3.3),.9+.66*Math.cos(i));
 }
 pen.beginPath();pen.arc(0,0,76,0,tau);pen.fillStyle='#010709';pen.fill();
 for(let i=0;i<17;i++){
  const a=i*.133+t*.162;
  trace(0,0,76+i*.84,76+i*.85,0,warm,.75*Math.exp(-i*.21),1.6,a,a+Math.PI*1.7);
 }
 trace(0,0,76,76,0,'255,250,224',1,1.7);
 const pulse=t*.29+3.72;
 star(Math.cos(pulse)*77,Math.sin(pulse)*77,2.67,warm,1);
 pen.scale(1,.042);halo(0,0,370,warm,1);
}
const scenes=[null,worlds,binary,meteors,aurora,nursery,constellation,eclipse];
function paintLight(now,force=false){
 const {scene,focus,unit:fit}=camera();
 if(!pen||!html.dataset.page||html.dataset.page==='galaxies')return;
 const sw=innerWidth,sh=innerHeight;
 const first=scene!==sceneId||viewW!==sw||viewH!==sh;
 if(!first&&!force&&now-stamped<39)return;
 if(!first&&stamped&&!force)sceneClock+=Math.min(95,now-stamped)*.001;
 stamped=now;
 const phone=sw<=850&&sh>sw*.9;
 const unit=fit||(phone?Math.min(.68,sw/(scene===7?1030:900)):Math.min(sw/1440,1.53,sh/720));
 const w=scene?Math.min(sw,Math.ceil(1240*unit)):sw;
 const h=scene?Math.ceil(470*unit):Math.ceil(sh*(phone?.72:.54));
 const cx=sw*focus[0],cy=sh*focus[1];
 const left=Math.max(0,Math.min(sw-w,cx-.5*w)),top=scene?cy-.5*h:phone?0:sh-h;
 const ratio=Math.min(devicePixelRatio,2,Math.sqrt((scene?900000:3750000)/(w*h)));
 if(first){
   viewW=sw;viewH=sh;sceneId=scene;
   lights.style.setProperty('--focus-x',(cx-left)+'px');
   lights.width=Math.round(w*ratio);lights.height=Math.round(h*ratio);
   Object.assign(lights.style,{width:w+'px',height:h+'px',left:left+'px',top:top+'px'});
 }
 pen.resetTransform();pen.clearRect(0,0,lights.width,lights.height);
 if(!scene){
   pen.setTransform(ratio,0,0,ratio,0,-top*ratio);
   sunrise(sceneClock,sw,sh,phone);return;
 }
 pen.setTransform(ratio*unit,0,0,ratio*unit,(cx-left)*ratio,(cy-top)*ratio);
 pen.save();scenes[scene](sceneClock);pen.restore();
}

const state=now=>({now,width:innerWidth,height:innerHeight,dpr:devicePixelRatio,resize,x,y,...camera()});
function tick(now){
 request=0;
 if(html.classList.contains('prologue')||html.dataset.page==='galaxies'||document.hidden||reduce.matches||html.classList.contains('paused')||document.querySelector('#viewer[open]')){
   planetLast=0;return;
 }
 paintLight(now);
 planetFrame(now);
 if(!ready)start();
 if(!busy && (resize||now-last>30)){
    last=now;
    if(worker){busy=true;worker.postMessage(state(now))}
    else draw?.(state(now));
    resize=false;
 }
 wake();
}
function wake(){if(!request)request=requestAnimationFrame(tick)}
// A paused gallery must still show the correct, stationary planet on selection.
new MutationObserver(()=>{
  if(reduce.matches||html.classList.contains('paused'))globe.classList.remove('spinning');
  if(!document.hidden&&sceneId!==camera().scene)paintLight(performance.now(),true);
  wake();
}).observe(html,{attributes:true,attributeFilter:['data-world','data-page']});
new MutationObserver(wake).observe(html,{attributes:true,attributeFilter:['class']});
new MutationObserver(wake).observe(document.querySelector('#viewer'),{attributes:true,attributeFilter:['open']});
function reframe(){
  frame=null;viewW=0;
  if(!document.hidden)paintLight(performance.now(),true);
  wake();
}
addEventListener('resize',()=>{resize=true;reframe()});
document.fonts.ready.then(()=>{if(frame)reframe()});
addEventListener('pointermove',e=>{x=e.clientX/innerWidth-.5;y=.5-e.clientY/innerHeight},{passive:true});
document.addEventListener('visibilitychange',()=>{
  globe.classList.toggle('sleeping',document.hidden);
  if(!document.hidden)paintLight(performance.now(),true);
  wake();
});
reduce.addEventListener('change',wake);
const room=document.querySelector('.cosmos');
function shadeText(){room.classList.toggle('reading',scrollY>35)}
addEventListener('scroll',shadeText,{passive:true});
shadeText();
paintLight(performance.now(),true);
wake();
})();

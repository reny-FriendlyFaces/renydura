// Explore the 40 tools by flying from a cluster into a stellar field.
(() => {
'use strict';
// Colour the stellar populations off the main thread. A complete tile
// crosses the thread boundary only once, with its feathered alpha intact.
function develop(page,type,size,open,[core,body,cloud]){
 const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):document.createElement('canvas');
 if(tile.width!==size||tile.height!==size)tile.width=tile.height=size;
 const p=tile.getContext('2d',{willReadFrequently:true}),n=(page.naturalWidth||page.width)/2;
 p.drawImage(page,(type%2)*n,(type>>1&1)*n,n,n,0,0,size,size);
 const layer=p.getImageData(0,0,size,size),pixels=layer.data;
 for(let j=0;j<pixels.length;j+=4){
   const a=pixels[j],b=pixels[j+1],c=pixels[j+2];
   const r=a*core[0]+b*body[0]+c*cloud[0];
   const g=a*core[1]+b*body[1]+c*cloud[1];
   const v=a*core[2]+b*body[2]+c*cloud[2];
   // Transparent even against a light backdrop, including tile corners.
   const max=Math.max(r,g,v);
   if(max<1.5){pixels[j+3]=0;continue}
   const alpha=Math.min(max/255,1);
   pixels[j]=r/alpha;pixels[j+1]=g/alpha;pixels[j+2]=v/alpha;pixels[j+3]=alpha*255;
 }
 p.putImageData(layer,0,0);
 {
   const shade=p.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
   for(const [r,a] of [[0,open?1:.055],[.086,open?1:.09],[.207,1],[.86,1],[.985,0]])shade.addColorStop(r,'rgba(0,0,0,'+a+')');
   p.globalCompositeOperation='destination-in';p.fillStyle=shade;p.fillRect(0,0,size,size);
 }
 return tile;
}
if(typeof document==='undefined'){
 const sheets=[];
 self.onmessage=async({data})=>{
   const {key,type,size,open,palette,blob}=data;
   try{
     // Decode the compressed field here. Creating an ImageBitmap from an
     // HTML image on the UI thread can force a synchronous WebP decode.
     const index=type>>2;
     if(!sheets[index])sheets[index]=createImageBitmap(blob);
     const sheet=await sheets[index];
     const tile=develop(sheet,type,size,open,palette).transferToImageBitmap();
     self.postMessage({key,size,tile},[tile]);
   }catch{self.postMessage({failed:true})}
 };
 return;
}
const sourceURL=document.currentScript.src;
let exposureWorker,software=false;
const sent=new Set(),pending=new Set();
function disableWorker(){
 exposureWorker?.terminate();exposureWorker=null;pending.clear();
 needsDraw=true;wake();
 if(html.dataset.page==='work-samples')window.scenery?.refresh?.();
}
function setupExposure(){
 if(exposureWorker!==undefined)return;
 exposureWorker=null;
 if(!canStream||!window.Worker||!window.OffscreenCanvas||
    !OffscreenCanvas.prototype.transferToImageBitmap||location.protocol==='file:')return;
 try{
   exposureWorker=new Worker(sourceURL);
   exposureWorker.onerror=disableWorker;
   exposureWorker.onmessage=({data:{key,size,tile,failed}})=>{
     if(failed){disableWorker();return}
     pending.delete(key);
     storeTile(size<=96?background:tiles,key,tile);
     needsDraw=true;wake();
     if(html.dataset.page==='work-samples'&&size===768)window.scenery?.refresh?.();
   };
 }catch{disableWorker()}
}
const root=document.querySelector('#galaxies'), canvas=root.querySelector('#cluster-sky');
const stage=root.querySelector('.map-stage'), chart=root.querySelector('.star-chart');
const entries=[...root.querySelectorAll('.encounter')], tabs=[...root.querySelectorAll('.cluster-switch button')];
const prev=root.querySelector('[data-shift="-1"]'), next=root.querySelector('[data-shift="1"]');
const back=root.querySelector('.pull-back'), status=root.querySelector('#voyage-status');
const exit=root.querySelector('.exit-orbit canvas');
const html=document.documentElement, reduce=matchMedia('(prefers-reduced-motion: reduce)');
const quiet=()=>reduce.matches||html.classList.contains('paused');
const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x)), mix=(a,b,x)=>a+(b-a)*x;
let seed=17413;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const plane=`#version 300 es
precision highp float;
out vec2 v;
uniform vec4 rect;
uniform vec2 screen;
void main(){
 vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 v=a*2.-1.;
 gl_Position=vec4((rect.xy+v*rect.zw)/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
const common=`#version 300 es
precision highp float;
uniform sampler2D grid;
uniform vec2 screen;
uniform float tm;
in vec2 v;
out vec4 color;
float noise(vec2 p){return texture(grid,p/256.).r;}
float dust(vec2 p){
  float c=0.,w=.52;
  for(int i=0;i<6;i++){
    c+=noise(p)*w;
    p=mat2(1.74,1.13,-1.13,1.74)*p+14.73;
    w*=.493;
  }
  return c;
}
mat2 roll(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float bell(float x){return exp(-x*x);}
`;
// Perspective across a column of cold dust behind the nearer galaxies.
const nebula=common+`
uniform vec3 travel;
void main(){
 vec2 p=v*vec2(screen.x/screen.y,1.);
 p+=travel.xy*.047;
 p=roll(.38+travel.z*.013)*p;
 p*=1.-.16*travel.z;
 float mist=dust(p*vec2(1.8,3.3)+vec2(37.3+tm*.009,19.));
 float distance=p.y+sin(p.x*2.21)*.24+(mist-.5)*.65;
 float cloud=dust(p*vec2(4.,6.)+mist*3.+tm*.008);
 float glow=bell(distance*1.7)*(.11+.85*mist);
 float lane=bell((distance+.12)*5.)*smoothstep(.32,.79,cloud);
 vec3 light=mix(vec3(.045,.28,.29),vec3(.32,.237,.144),smoothstep(.25,.94,cloud+sin(p.x*3.)*.27));
 vec3 base=vec3(.004,.028,.041)+vec3(.011,.04,.048)*cloud;
 base+=light*glow*(cloud*.67+.12)+lane*light*.32;
 base+=vec3(.091,.12,.18)*bell(4.*(distance-.41))*cloud*mist;
 base*=1.-.44*dot(v,v)*.5;
 color=vec4(base,1.);
}`;
// Each tool has a stable stellar population. Values are the warm nucleus,
// dominant stars and individual regions of new star formation.
const rgb=hex=>[0,2,4].map(n=>parseInt(hex.slice(n,n+2),16)/255);
const spectra=[
 'ffd28d 28d9ec ff889d', 'ffe1b4 fe638d 87ccff', 'ffcf92 8e74ff 7afaff',
 'ffcc8a 21ce87 97cfff', 'ffe4c0 f89a34 ff6877', 'ffe7be 427aff f585fd',
 'f6d3fc dd51c3 56bcff', 'ffd4b4 76cfff ffc267', 'ffd299 fc6441 feb668',
 'fff2c3 ad75ff fc5986', 'fff0b6 d5ad4e 50efc6', 'ffd79c 18b5a3 77cbff'
].map(b=>b.split(' ').map(rgb));
// Axis ratio, camera roll, relative radius and rotation rate. An edge-on
// host only precesses; turning its projected dust lane face-on would flatten it.
const shapes=[
 [.72,-.32,1.06,1], [.74,.23,.85,.63], [.69,-.37,1.11,-.85], [.92,.27,1.03,.61],
 [.97,-.27,1.09,0], [.91,.14,1.04,.36], [.78,.33,1.06,1.13], [.88,-.29,1.06,0],
 [.93,-.17,.99,0], [.85,.21,.98,.07], [.73,-.3,1.02,-.81], [.87,.24,1.08,-.57]
];
// Every row follows the order of its ten tool links. Each type and
// spectrum pairing occurs only once across all four clusters.
const types=[
 0,1,4,8,3,6,7,5,2,9,
 3,4,8,1,9,10,5,2,0,7,
 2,7,6,0,8,9,11,1,4,3,
 10,11,1,3,4,0,5,7,6,8
];
const hues=[
 0,2,3,7,6,4,1,9,5,11,
 5,8,3,0,4,2,1,6,11,7,
 1,3,7,2,11,6,4,5,0,9,
 6,8,4,10,7,1,3,2,5,0
];
const fieldSources=['assets/space/field-0.webp','assets/space/field-1.webp','assets/space/field-2.webp'];
const fields=[],tiles=new Map(),background=new Map();
// One compressed response feeds both the WebGL texture and the worker.
const streams=[];
const canStream=location.protocol!=='file:'&&window.fetch&&window.createImageBitmap;
function stream(index){
 return streams[index]??=fetch(fieldSources[index]).then(response=>response.ok?response.blob():null).catch(()=>null);
}
function prepare(){
 if(canStream)fieldSources.forEach((_,i)=>stream(i));
}
function field(type){
 const index=type>>2;
 if(!fields[index]){
   const entry=fields[index]={};
   const loaded=image=>{
     entry.image=image;
     needsDraw=true;wake();
     if(index===0&&html.dataset.page==='work-samples')window.scenery?.refresh?.();
   };
   const loadImage=()=>{
     const img=new Image();img.decoding='async';img.onload=()=>loaded(img);
     img.src=fieldSources[index];
   };
   if(canStream)stream(index).then(blob=>blob?createImageBitmap(blob).then(loaded):loadImage()).catch(loadImage);
   else loadImage();
 }
 return fields[index].image;
}
// Canvas fallback and Work Samples use the same spectra as the GPU. Cache
// only the active set in full detail. Distant galaxies share small tiles.
function exposed(type,hue,size,open=false){
 const cache=size<=96?background:tiles;
 const key=[type,hue,size,open].join('/');
 if(cache.has(key)){
   const current=cache.get(key);
   if(cache===tiles){cache.delete(key);cache.set(key,current)}
   return current;
 }
 if(exposureWorker){
   if(!pending.has(key)){
     pending.add(key);
     const job={key,type,size,open,palette:spectra[hue]};
     const index=type>>2;
     stream(index).then(blob=>{
       if(!exposureWorker)return;
       if(!blob){disableWorker();return}
       if(!sent.has(index)){job.blob=blob;sent.add(index)}
       exposureWorker.postMessage(job);
     }).catch(disableWorker);
   }
   // Keep the overview visible while the close view is being developed.
   return size>352&&!open?cache.get([type,hue,small?192:352,false].join('/')):null;
 }
 const page=field(type);
 if(!page)return null;
 const tile=develop(page,type,size,open,spectra[hue]);
 storeTile(cache,key,tile);
 return tile;
}
function storeTile(cache,key,tile){
 if(cache.size>=24){
   const first=cache.keys().next().value;
   cache.get(first).close?.();cache.delete(first);
 }
 cache.set(key,tile);
}
// A cluster contains ten foreground discs. Prime these before the
// distant field so the clickable galaxies arrive first.
function warm(group){
 if(!software||!exposureWorker)return;
 for(let i=group*10;i<group*10+10;i++)exposed(types[i],hues[i],small?192:352);
 for(let i=0;i<12;i++)exposed(i,(i*7)%12,64,true);
}
const layouts={operations:[1,0],marketing:[3,1],systems:[2,2]};
function sampleField(group){
 const pair=layouts[group];
 if(pair)setupExposure();
 return pair&&exposed(...pair,768,true);
}
// Project a rotating stellar field onto the camera plane. The foreground
// stellar population is projected separately in the vertex shader.
const galaxy=common+`
uniform vec4 orbit,tint;
uniform vec3 nucleus,clouds;
uniform sampler2D page;
uniform vec2 tile;
uniform float weight;
void main(){
 float inner=length(v);
 if(inner>=.99)discard;
 vec2 p=roll(-orbit.x)*v;
 p.y/=orbit.y;
 p/=1.+p.y*.14*sqrt(max(.0,1.-orbit.y*orbit.y));
 float r=length(p);
 if(r>=.99)discard;
 vec2 q=roll(orbit.z*tm)*p;
 vec3 light=texture(page,tile+q*.25).rgb;
 vec3 glow=nucleus*light.r+tint.rgb*light.g+clouds*light.b;
 float edge=1.-smoothstep(.83,.989,max(inner,r));
 if(orbit.w<.5){
   glow*=.065+.935*smoothstep(.086,.216,inner);
   glow+=tint.rgb*.071*bell(3.8*inner);
 }else{
   glow+=nucleus*.63*bell(inner*7.);
 }
 color=vec4(glow*edge*tint.a*weight,1.);
}`;
// Nearby stars are 3D points. Their projected line of flight lengthens
// into shutters during a camera push, with a fixed vanishing point.
const pointSource=`#version 300 es
precision highp float;
layout(location=0) in vec4 data;
uniform vec4 rect,orbit,tint;
uniform vec2 screen;
uniform float tm,ratio,weight,sky;
uniform sampler2D page;
uniform vec2 tile;
uniform vec3 clouds;
uniform vec3 drift;
out float gleam;
out vec3 light;
mat2 roll(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec2 position;
 float size;
 float scale=.69+.31*sin(data.x*45.+tm*(.46+data.z*.72));
 gleam=0.;
 if(sky>.5){
  float z=fract(data.z+drift.z*.56+tm*.006);
  float perspective=1./(.22+z*1.65);
  vec2 coord=(data.xy-drift.xy*.049);
  position=screen*(.5+coord*perspective);
  float beam=pow(data.w,11.);
  gleam=step(.99,data.w);
  size=(1.2+beam*4.1+gleam*8.)*perspective;
  light=mix(vec3(.48,.87,.96),vec3(1.,.81,.57),data.w)*scale;
  light*=smoothstep(.015,.2,z)*(1.-smoothstep(.8,.99,z))*(.48+beam*.95);
 }else{
  // Sample the population the star was born in. The depth scatter
  // lifts stars above the gas plane without filling the empty rings.
  vec3 pop=textureLod(page,tile+data.xy*.25,1.5).rgb;
  vec2 p=roll(-tm*orbit.z)*data.xy;
  float z=p.y*sqrt(max(.0,1.-orbit.y*orbit.y))+data.z;
  p.y=p.y*orbit.y+data.z;
  p=roll(orbit.x)*p/(1.-.14*z);
  float r=length(p);
  position=rect.xy+p*rect.zw;
  float beam=pow(data.w,8.);
  size=(.84+beam*1.88)*clamp(rect.z/193.,.88,2.55);
  gleam=step(.998,data.w);size+=gleam*5.;
  light=mix(mix(tint.rgb,clouds,pop.b),vec3(1.,.93,.81),data.w)*scale*weight;
  light*=min(1.,dot(pop,vec3(.55,1.9,1.2)))*(.43+.81*beam);
  light*=smoothstep(.103,.19,r)*(1.-smoothstep(.52,.92,r));
 }
 gl_Position=vec4(position/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 gl_PointSize=clamp(size*ratio,1.,29.);
}`;
const starLight=`#version 300 es
precision highp float;
in float gleam;
in vec3 light;
out vec4 color;
void main(){
 vec2 t=gl_PointCoord-.5;
 float energy=exp(-dot(t,t)*mix(13.,105.,gleam));
 energy+=gleam*.61*exp(-55.*min(abs(t.x),abs(t.y)))*max(0.,1.-length(t)*2.);
 color=vec4(energy*light,1.);
}`;
// Pairs of vertices share one depth sample. The luminous end of each
// line changes sides when the lens pulls away from a tool.
const streakSource=`#version 300 es
precision highp float;
uniform vec2 screen;
uniform vec4 focus;
uniform float tm;
out vec3 radiance;
void main(){
 float i=float(gl_VertexID/2),end=float(gl_VertexID%2);
 float k=fract(i*.75487767);
 float a=2.399963*i+.094*focus.z;
 float z=fract(i*.573441+focus.z*(.62+.65*k));
 float distanceScale=(.031+.058*k)/(.996-.957*z);
 float speed=abs(focus.w);
 vec2 dir=vec2(cos(a),sin(a))*(distanceScale*length(screen));
 vec2 pos=focus.xy+dir*(1.+end*(.082+.29*z)*speed);
 gl_Position=vec4(pos/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 radiance=mix(vec3(.44,.89,.91),vec3(1.,.79,.57),k);
 radiance*=speed*mix(.06,.94,focus.w>0.?end:1.-end)*sin(3.14159*z)*(.3+.65*k);
}`;
const streakLight=`#version 300 es
precision highp float;
in vec3 radiance;
out vec4 color;
void main(){color=vec4(radiance,1.);}`;
function makeSky(){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)throw Error('2D');
 function program(v,f){
   const p=gl.createProgram();
   for(const [src,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
     const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
     gl.attachShader(p,shader);gl.deleteShader(shader);
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   const u={};
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k);
   }
   return {p,u};
 }
 const fog=program(plane,nebula),disk=program(plane,galaxy),stars=program(pointSource,starLight);
 const streaks=program(streakSource,streakLight);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,Uint8Array.from({length:65536},()=>random()*256));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 function points(n,generator){
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  const data=new Float32Array(n*4);
  for(let i=0;i<n;i++)data.set(generator(i),i*4);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return b;
 }
 const seeds=points(9800,()=>[random()*2-1,random()*2-1,random(),random()]);
 const swarm=points(15600,()=>{
    const r=.105+.79*random(),a=6.283185*random();
    return [Math.cos(a)*r,Math.sin(a)*r,(random()+random()-1)*.043,random()];
 });
 const pages=[];
 // Noise occupies unit zero. All three emission atlases share unit one.
 for(const {p,u} of [disk,stars]){
   gl.useProgram(p);
   gl.uniform1i(u.page,1);
 }
 gl.activeTexture(gl.TEXTURE1);
 // Valid sampler for the star background before the fields are decoded.
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 let frameFence=null,lastTexture=null;
 // Set the three static atlas bindings once per group of visible objects.
 // Additive blending is independent of their draw order.
 function use(o,w,h,t){
   gl.useProgram(o.p);gl.uniform2f(o.u.screen,w,h);if(o.u.tm)gl.uniform1f(o.u.tm,t);
 }
 function group({u},m){
   gl.uniform4f(u.rect,m.x,m.y,m.r,m.r);
   const id=m.type>>2;
   if(!pages[id]){
     const image=field(m.type);
     if(!image)return false;
     pages[id]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,pages[id]);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     gl.generateMipmap(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   }else if(lastTexture!==pages[id])gl.bindTexture(gl.TEXTURE_2D,pages[id]);
   lastTexture=pages[id];
   gl.uniform2f(u.tile,.25+.5*(m.type%2),.25+.5*(m.type>>1&1));
   gl.uniform4f(u.orbit,m.angle,m.tilt,m.speed,m.id>=entries.length?1:0);
   const [core,main,cloud]=spectra[m.hue];
   if(u.nucleus)gl.uniform3fv(u.nucleus,core);
   gl.uniform4f(u.tint,...main,m.strength);
   gl.uniform3fv(u.clouds,cloud);
   gl.uniform1f(u.weight,m.alpha);return true;
 }
 function drawPoints(b,n){
  gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
  gl.drawArrays(gl.POINTS,0,n);
 }
 return (w,h,t,objects,drift,res,rays)=>{
  if(frameFence){
    if(gl.clientWaitSync(frameFence,0,0)===gl.TIMEOUT_EXPIRED)return false;
    gl.deleteSync(frameFence);frameFence=null;
  }
  const pw=Math.round(w*res),ph=Math.round(h*res);
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;gl.viewport(0,0,pw,ph)}
  gl.disable(gl.BLEND);
  use(fog,w,h,t);
  gl.uniform4f(fog.u.rect,w*.5,h*.5,w*.5,h*.5);
  gl.uniform3f(fog.u.travel,...drift);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  objects.sort((a,b)=>(a.type>>2)-(b.type>>2));
  use(disk,w,h,t);
  gl.enable(gl.SCISSOR_TEST);
  for(const m of objects){
    const l=Math.floor((m.x-m.r)*res),b=Math.floor((h-m.y-m.r)*res);
    gl.scissor(l,b,Math.ceil(m.r*res*2)+1,Math.ceil(m.r*res*2)+1);
    if(group(disk,m))gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.disable(gl.SCISSOR_TEST);
  use(stars,w,h,t);gl.uniform1f(stars.u.ratio,res);gl.uniform3f(stars.u.drift,...drift);
  gl.uniform1f(stars.u.sky,1);drawPoints(seeds,w>800?9800:5100);
  gl.uniform1f(stars.u.sky,0);
  for(const m of objects)if(m.r>52){
    if(group(stars,m))drawPoints(swarm,m.r>240?15600:m.r>89?3000:960);
  }
  gl.disableVertexAttribArray(0);
  if(Math.abs(rays[3])>.015){
    use(streaks,w,h,t);gl.uniform4f(streaks.u.focus,...rays);
    gl.drawArrays(gl.LINES,0,w>800?1120:570);
  }
  frameFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  return true;
 };
}
// Retain the field, the moving luminous knots and perspective on devices
// without WebGL. Full-size tiles are only needed on approaching a tool.
function makeFallback(){
 software=true;setupExposure();
 const c=document.createElement('canvas');canvas.replaceWith(c);
 const g=c.getContext('2d');
 if(!g)return ()=>true;
 const stars=Array.from({length:1500},()=>[random(),random(),random()]);
 const glints=stars.slice(0,110).map(([a,b,k])=>[Math.cos(a*6.283)*b,Math.sin(a*6.283)*b,k]);
 const groups=Array.from({length:6},()=>[]);
 for(const dot of stars)groups[Math.floor(dot[2]*groups.length)].push(dot);
 return (w,h,t,objects,drift,res)=>{
   if(c.width!==Math.round(w*res)||c.height!==Math.round(h*res)){c.width=Math.round(w*res);c.height=Math.round(h*res)}
   g.setTransform(res,0,0,res,0,0);g.clearRect(0,0,w,h);
   g.globalCompositeOperation='lighter';
   g.fillStyle='#d2edde';
   groups.forEach((group,i)=>{
    g.globalAlpha=.17+i*.094;
    for(const [u,v,k] of group)g.fillRect((u+1+drift[0]*.02*k)%1*w,v*h,1+k,1+k);
   });
   g.globalAlpha=1;
   for(const m of objects){
    const far=m.id>=entries.length;
    const size=far?64:m.id===target?(small?448:768):(small?192:352);
    const img=exposed(m.type,far?(m.type*7)%12:m.hue,size,far);
    if(!img)continue;
    g.save();g.translate(m.x,m.y);g.rotate(m.angle);g.scale(1,m.tilt);g.rotate(-m.speed*t);
    g.globalAlpha=clamp(m.alpha*m.strength);g.drawImage(img,-m.r,-m.r,2*m.r,2*m.r);
    if(!far){
      g.fillStyle='#fff0cf';
      const dot=Math.min(1.28,m.r*.004);
      for(const [x,y,k] of glints){
        const r=Math.hypot(x,y);if(r<.15||r>.79)continue;
        g.globalAlpha=m.alpha*(1-r)*(.52+.42*Math.cos(t*1.49+17*k));
        g.beginPath();g.arc(x*m.r,y*m.r,dot*(.3+k),0,6.284);g.fill();
      }
    }
    g.restore();
   }
   return true;
 };
}
// Sky coordinates, relative radius and camera bank.
const wide=[
 [.132,.20,1.12,-.43],[.383,.125,.81,.33],[.644,.19,.98,-.33],[.87,.146,.79,.52],
 [.255,.525,.99,.16],[.516,.451,1.33,-.38],[.775,.514,1.1,.32],
 [.105,.777,.86,.38],[.412,.802,1.01,-.23],[.724,.813,.86,-.51]
];
const phone=[[.18,.109],[.507,.069],[.832,.128],[.32,.34],[.693,.358],[.155,.591],[.493,.566],[.824,.612],[.324,.839],[.696,.837]];
const seeds=Array.from({length:entries.length+99},(_,id)=>{
 const type=types[id]??id%12, hue=hues[id]??(id*7+Math.floor(id/12))%12;
 return {id,type,hue,depth:random(),x:random(),y:random(),speed:(.059+random()*.043)*shapes[type][3],angle:random()*3.1};
});
let active=false,cluster=0,selected=-1,target=-1,zoom=0,transition=null;
let w,h,map,center,bounds,small,drawer,request=0,last=0,time=0,lapse=0,res=1,quality=1,stable=0;
let look=[0,0],eye=[0,0],highlight=-1,hoverZoom=0,needsDraw=true;
const buttons=entries.map((row,i)=>{
 const button=document.createElement('button');
 button.type='button';button.className='destination';button.hidden=true;
 const label=document.createElement('span');label.className='name';label.textContent=row.dataset.name;
 button.append(row.querySelector('svg').cloneNode(true),label);
 button.setAttribute('aria-label','Explore '+row.dataset.name);
 button.addEventListener('pointerenter',()=>{highlight=i;hoverZoom=0});
 button.addEventListener('pointerleave',()=>{highlight=-1});
 button.onclick=()=>go(i);
 chart.append(button);row.hidden=true;
 return button;
});
function measure(){
 const box=root.getBoundingClientRect(),area=stage.getBoundingClientRect();
 w=box.width;h=box.height;small=w<=800;
 bounds=[area.left-box.left,area.top-box.top,area.width,area.height];
 if(selected<0||!map||!small)map=bounds;
 else map=[.02*w,100,.96*w,Math.max(330,h-178)];
 if(small && selected>=0){
  const a=entries[selected].getBoundingClientRect();
  center=[w/2,(area.top+a.top)/2-box.top,Math.min(w*.589,(a.top-area.top)*1.05)];
 }else if(!small)center=[w/2,h*.496,Math.min(w*.33,h*.696)];
 else if(!center)center=[w/2,h*.23,w*.63];
 res=Math.min(devicePixelRatio,2,3840/w,2160/h,Math.sqrt((small?850000:2400000)/(w*h)))*quality;
 needsDraw=true;
}
function station(i){
 const ix=(i%10+Math.floor(i/10)*3)%10;
 const [u,v,s,a]=wide[ix],point=small?phone[ix]:[u,v],k=seeds[i];
 const [tilt,angle,magnify]=shapes[k.type];
 const size=small?Math.min(map[2]*.232,map[3]*.214):Math.min(map[2]*.147,map[3]*.345);
 const r=size*(small?.77+s*.25:.42+s*.58)*magnify;
 const x=map[0]+map[2]*point[0]+(eye[0]*14+Math.cos(.27*time+i*4)*3)*k.depth;
 const y=map[1]+map[3]*point[1]+(eye[1]*11+Math.sin(.31*time+i*5)*4)*k.depth;
 return {...k,x,y,r,angle:angle*.68+a*.5+.071*Math.sin(time*.22+i),tilt,alpha:1,strength:.92};
}
function draw(now){
 const dt=last?Math.min(90,now-last):0;
 if(!quiet()){
  time+=dt*.001;
  eye=eye.map((e,i)=>mix(e,look[i],.057));hoverZoom=Math.min(1,hoverZoom+dt*.004);
 }
 let travel=0,pan=0,arrival=1,warp=0,distance=0;
 if(transition){
  const t=quiet()?1:clamp((now-transition.start)/transition.ms);
  if(transition.kind==='zoom'){
   zoom=mix(transition.from,transition.to,smooth(t));
   travel=Math.sin(Math.PI*t)*(transition.to-transition.from);distance=zoom;
  }else if(transition.kind==='intro'){
   arrival=smooth(t);warp=1-arrival;travel=warp*.87;distance=arrival;
  }else{
   const between=smooth(t);
   const phase=between<.5?between:between-1;
   pan=phase*transition.direction;
   travel=Math.sin(Math.PI*t);distance=t;
   if(between>=.5&&!transition.changed){transition.changed=true;transition.swap()}
   warp=travel*.28;
  }
  if(t>=1){
    transition=null;
    if(selected<0){target=-1;zoom=0}
    root.removeAttribute('data-travel');
  }
 }
 const scope=target<0?null:station(target);
 const pivot=scope?[mix(scope.x,center[0],zoom),mix(scope.y,center[1],zoom)]:[w*.5,h*.5];
 const objects=[];
 // Galaxies further down the light cone. Camera translation separates
 // the very distant systems from those about to pass outside the frame.
 for(let i=entries.length;i<seeds.length;i++){
  const u=seeds[i],mag=.37+u.depth;
  const depth=1+zoom*.72*mag;
  const x=pivot[0]+(u.x*w-pivot[0])*depth+mag*(eye[0]*21-pan*w*.57);
  const y=pivot[1]+(u.y*h-pivot[1])*depth+mag*(eye[1]*16+Math.sin(time*.12+i)*5);
  const r=(4+Math.pow(u.depth,4)*Math.min(w*.043,66))*(1+.84*warp);
  if(r<6&&small)continue;
  if(x+r<0||x-r>w||y+r<0||y-r>h)continue;
  objects.push({...u,x,y,r,angle:u.angle,tilt:(.5+.5*u.y)*shapes[u.type][0],strength:.27+u.depth*.26,alpha:(1-.66*zoom)*(.34+.58*u.x)});
 }
 for(let j=cluster*10;j<cluster*10+10;j++){
  const m=station(j),focus=j===target;
  const d=buttons[j],state=focus?zoom:0;
  const scale=1/(1-zoom*(.77+.19*m.depth));
  if(focus){
    m.x=pivot[0];m.y=pivot[1];m.r*=Math.pow(center[2]/m.r,state);
    m.tilt=mix(m.tilt,Math.min(.985,shapes[m.type][0]+.064),state);
    m.angle=mix(m.angle,shapes[m.type][1]+.12*Math.sin(j+.19*time),state);
  }else if(scope){
    m.x=pivot[0]+(m.x-scope.x)*scale;m.y=pivot[1]+(m.y-scope.y)*scale;
    m.r*=scale;m.alpha=1-smooth(zoom*1.53);
  }
  m.x+=(m.x-w/2)*warp*.6-pan*w*(1.25+m.depth*.37);
  m.y+=(m.y-h/2)*warp*.53;
  m.alpha*=(.13+.87*arrival)*(1-smooth(Math.abs(pan)*2.15));
  m.r*=1+warp*.42;
  if(highlight===j&&!scope&&!quiet()){m.r*=1+hoverZoom*.092;m.strength+=.22*hoverZoom}
  if(m.alpha>.005 && m.x+m.r>=0 && m.x-m.r<=w && m.y+m.r>=0 && m.y-m.r<=h)objects.push(m);
  const opacity=m.alpha.toFixed(3);
  if(d.style.opacity!==String(+opacity))d.style.opacity=opacity;
  if(m.alpha<.001)continue;
  const size=small?Math.min(30,Math.max(22,m.r*.267)):Math.min(48,Math.max(28,m.r*.228));
  d.style.setProperty('--size',mix(size,Math.min(small?90:161,center[2]*.278),state).toFixed(2)+'px');
  d.style.setProperty('--diam',Math.max(55,Math.min(small?.29*w:.172*w,m.r*.88)).toFixed(1)+'px');
  // Keep each interactive label on its moving core without relaying out the chart.
  d.style.transform='translate('+(m.x-bounds[0]).toFixed(2)+'px,'+(m.y-bounds[1]).toFixed(2)+'px) translate(-50%,-50%)';
 }
 const drift=[eye[0]+pan*3+(pivot[0]/w-.5)*zoom,eye[1]+(pivot[1]/h-.5)*zoom,zoom+warp*.85+cluster*.35];
 if(behindPortal(now))return;
 // Only the sky is subsampled during a camera move. Labels, insignia
 // and the sharp settled sky remain independent of that temporary budget.
 const flightScale=transition&&!quiet()?Math.min(res,Math.sqrt((small?490000:1170000)/(w*h))):res;
 const ready=drawer(w,h,time,objects,drift,flightScale,[...pivot,distance,travel]);
 if(!ready){needsDraw=true;return}
 needsDraw=false;
 if(!quiet()&&dt>0){
   lapse=dt>56?lapse+1:Math.max(0,lapse-1);
   stable=!transition&&dt<43?stable+1:0;
   if(lapse>5&&quality>.55){quality=Math.max(.55,quality*.8);lapse=stable=0;measure()}
   else if(stable>100&&quality<1){quality=Math.min(1,quality*1.13);stable=0;measure()}
 }
 last=now;
 if(!transition&&!quiet())window.flight.preview(now,false,exit);
}
function behindPortal(now){
 return html.dataset.effect==='passage'&&transition?.kind==='intro'&&now-transition.start<660;
}
function tick(now){
 request=0;
 if(!active||document.hidden){last=0;return}
 // During entry the cluster is opaque only after the camera clears the
 // throat. Don't render a second full scene behind the wormhole.
 if(behindPortal(now)){
   wake();return;
 }
 if(needsDraw||now-last>(transition?12:30))draw(now);
 if((!quiet()||needsDraw||transition)&&!request)request=requestAnimationFrame(tick);
}
function wake(){if(active&&!request)request=requestAnimationFrame(tick)}
function start(kind,ms,opts={}){
 transition={kind,start:performance.now(),ms,...opts};
 root.dataset.travel=kind;needsDraw=true;wake();
}
function showButtons(){
 buttons.forEach((d,i)=>{
   d.hidden=Math.floor(i/10)!==cluster;
   d.inert=selected!==-1;
 });
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===cluster)));
}
function panel(i,focus){
 entries.forEach((e,k)=>{e.hidden=i!==k});
 root.toggleAttribute('data-inside',i>=0);
 root.querySelector('.cluster-switch').hidden=i>=0;back.hidden=i<0;
 showButtons();
 for(const [dir,el] of [[-1,prev],[1,next]]){
   const label=dir===1?'Next':'Previous';
   const name=i<0?'':entries[(i+dir+entries.length)%entries.length].dataset.name;
   el.querySelector('span').textContent=name;
   el.setAttribute('aria-label',i<0?label+' cluster':label+' tool, '+name);
 }
 const section=tabs[cluster].textContent;
 status.textContent=i<0?section+', 10 tools':entries[i].dataset.name+' in '+section;
 document.title=(i<0?'Tool galaxies':entries[i].dataset.name+' · Tool galaxies')+' — Reny T. Dura Jr.';
 if(i>=0){
   const entry=entries[i];
   if(focus)entry.querySelector('h2').focus({preventScroll:true});
   if(!quiet())for(const [k,el] of [...entry.querySelectorAll('div:not(.measure)')].entries()){
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'none'}],{delay:490+k*85,duration:495,easing:'cubic-bezier(.16,.75,.28,1)',fill:'backwards'});
   }
 }
}
function show(part){
 const id=entries.findIndex(e=>e.dataset.code===part);
 const was=selected, cold=!active;
 active=true;
 if(cold){
   prepare();
   if(!drawer){
     try{drawer=makeSky();canvas.addEventListener('webglcontextlost',()=>{drawer=makeFallback();needsDraw=true;wake()},{once:true})}
     catch{drawer=makeFallback()}
   }
   if(!software)for(const type of [0,4,8])field(type);
   last=lapse=stable=0;quality=1;zoom=0;target=-1;
   window.flight.preview(performance.now(),true,exit);
 }
 // Exiting after a direct flight between clusters returns to the
 // cluster containing the most recently visited tool.
 if(was>=0&&id<0&&!cold)history.replaceState({wormhole:true,cluster:Math.floor(was/10)},'','#galaxies');
 const chosen=id<0?Number(history.state?.cluster)||0:Math.floor(id/10);
 cluster=Math.max(0,Math.min(tabs.length-1,chosen));selected=id;
 if(cold){measure();warm(cluster)}
 if(software&&id>=0&&exposureWorker)exposed(types[id],hues[id],small?448:768);
 if(was>=0&&id>=0&&was!==id&&!cold){
   const oldCluster=Math.floor(was/10);
   const direction=(id-was+entries.length)%entries.length===1?1:-1;
   cluster=oldCluster;target=was;zoom=1;
   entries[was].hidden=true;
   start('cross',1070,{direction,swap(){
     cluster=chosen;target=id;showButtons();measure();
   }});
   cluster=chosen;panel(id,true);cluster=oldCluster;showButtons();
 }else{
   target=id>=0?id:was;
   panel(id,!cold);
   if(id<0&&!cold&&was>=0)buttons[was].focus({preventScroll:true});
   if(cold&&id<0)start('intro',1750);
   else start('zoom',id<0?910:1090,{from:zoom,to:id<0?0:1});
 }
 measure();draw(performance.now());wake();
}
function go(i){
 if(i===selected||!active)return;
 if(i<0&&history.state?.fromMap){history.back();return}
 const hash=i<0?'#galaxies':'#galaxies/'+entries[i].dataset.code;
 const opening=selected<0&&i>=0;
 const save=(opening?'pushState':'replaceState');
 const parentCluster=i<0?cluster:Math.floor(i/10);
 history[save]({wormhole:true,cluster:parentCluster,fromMap:i>=0&&(opening||history.state?.fromMap)},'',hash);
 show(i<0?'':entries[i].dataset.code,false);
 window.scrollTo(0,0);
}
function moveGroup(i,direction){
 if(!active||selected>=0)return;
 if(i===cluster){
   if(transition?.kind==='cross'){
    transition=null;delete root.dataset.travel;needsDraw=true;
    history.replaceState({wormhole:true,cluster},'','#galaxies');
    showButtons();wake();
   }
   return;
 }
 target=-1;zoom=0;
 warm(i);
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
 history.replaceState({wormhole:true,cluster:i},'','#galaxies');
 start('cross',1020,{direction,swap(){
   cluster=i;showButtons();status.textContent=tabs[i].textContent+', 10 tools';
 }});
}
function shift(n){
 if(selected<0)moveGroup(((history.state?.cluster??cluster)+n+tabs.length)%tabs.length,n);
 else go((selected+n+entries.length)%entries.length);
}
tabs.forEach((b,i)=>b.onclick=()=>moveGroup(i,i>cluster?1:-1));
prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);back.onclick=()=>go(-1);
document.addEventListener('keydown',e=>{
 if(!active||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('.bar.expanded'))return;
 if(e.key==='Escape'&&selected>=0){e.preventDefault();go(-1)}
 if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&!e.repeat){
   e.preventDefault();shift(e.key==='ArrowRight'?1:-1);
 }
});
let touch;
stage.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener('touchend',e=>{
 if(!touch||!active)return;
 const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(x)>68&&Math.abs(x)>1.6*Math.abs(y))shift(x>0?-1:1);
 touch=null;
},{passive:true});
root.addEventListener('pointermove',e=>{
 if(active&&!small&&!quiet())look=[e.clientX/innerWidth-.5,.5-e.clientY/innerHeight];
},{passive:true});
function refresh(){if(active){measure();wake()}}
new ResizeObserver(refresh).observe(root);
document.addEventListener('visibilitychange',()=>{last=0;wake()});
new MutationObserver(refresh).observe(html,{attributes:true,attributeFilter:['class']});
reduce.addEventListener('change',refresh);
window.galaxies={show,prepare,sampleField,hide(){
  if(!active)return;
  active=false;cancelAnimationFrame(request);request=0;transition=null;selected=target=-1;
  entries.forEach(e=>e.hidden=true);delete root.dataset.inside;delete root.dataset.travel;highlight=-1;
  root.querySelector('.cluster-switch').hidden=false;back.hidden=true;
}};
})();

// Tool galaxies. Each disc is a tilted stellar system with a rotating dust
// field. A perspective camera moves between that system and the wider field.
(() => {
'use strict';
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
// Tangent-plane ray intersection. Spiral ridges are sheared noise, then
// attenuated by foreground dust lanes. Neither the arms nor core use images.
const spiral=common+`
uniform vec4 orbit;
uniform vec4 tint;
uniform float weight;
void main(){
 float r0=dot(v,v);
 if(r0>1.)discard;
 vec2 p=roll(-orbit.x)*v;
 float tilt=orbit.y;
 float seed=orbit.w;
 float depth=1.+p.y*.23;
 p.y/=tilt;
 p/=depth;
 float r=length(p),a=atan(p.y,p.x),s=sign(orbit.z);
 float edge=1.-smoothstep(.68,1.,sqrt(r0));
 float turn=orbit.z*tm;
 float theta=a+turn;
 float wind=s*log(.14+r)*3.42;
 vec2 q=roll(turn+wind)*p;
 float gas=dust(q*4.8+seed*13.);
 float lanes=dust(q*16.+vec2(seed*17.,gas*.8));
 float knots=dust(roll(turn)*p*32.+vec2(gas,lanes)*3.+seed*3.);
 float armCount=2.+mod(floor(seed*7.),3.);
 float arm=(theta+wind+.52*gas+.07*lanes)*armCount+seed*6.;
 float light=pow(max(0.,.5+.5*cos(arm)),2.7);
 float smaller=pow(max(0.,.5+.5*cos(arm+1.49+gas*3.)),5.);
 float smoke=.52*lanes+.32*knots+.16*gas;
 float body=max(0.,smoke-.31)*(light*2.3+smaller*.64+.23);
 float pockets=smoothstep(.39,.64,gas*.51+knots*.49);
 vec3 warm=vec3(1.,.78,.51);
 vec3 cool=tint.rgb;
 vec3 radiance=mix(warm,cool,smoothstep(.045,.47,r+.17*lanes));
 radiance=mix(radiance,vec3(1.,.97,.92),pockets*.67);
 float veil=1.-smoothstep(.51,.675,lanes)*.74;
 float arms=(body*1.88+gas*.23+pockets*.14)*bell(r*1.88)*veil;
 float specks=smoothstep(.641,.784,knots)*light*bell(2.*r);
 vec3 c=radiance*arms+mix(cool,warm,gas)*specks*.83;
 c+=cool*.22*bell(4.2*p.y)*bell(1.93*p.x);
 c+=mix(warm,cool,.4)*(.085*bell(2.3*length(v))+.24*bell(6.*length(v)));
 // A softly eclipsed core leaves space for the metal insignia.
 float inner=length(v);
 float ring=.127+.018*gas;
 c+=mix(warm,cool,.33)*(.31*bell((r-.19)*10.)+.19*bell((inner-ring)*32.));
 c+=warm*.58*bell(v.y*95.)*bell(v.x*3.8);
 if(orbit.w<63.)c*=smoothstep(.063,.189,inner);
 else c+=vec3(1.,.86,.65)*bell(inner*7.)*1.39;
 c+=mix(cool,warm,.46)*.15*bell((inner-.138)*27.);
 c*=edge*tint.a*weight;
 color=vec4(c,1.);
}`;
// Nearby stars are 3D points. Their projected line of flight lengthens
// into shutters during a camera push, with a fixed vanishing point.
const pointSource=`#version 300 es
precision highp float;
layout(location=0) in vec4 data;
uniform vec4 rect,orbit,tint;
uniform vec2 screen;
uniform float tm,ratio,weight,sky;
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
  vec2 p=roll(-tm*orbit.z)*data.xy;
  float z=p.y*sqrt(max(.0,1.-orbit.y*orbit.y))+data.z;
  p.y=p.y*orbit.y+data.z;
  p=roll(orbit.x)*p/(1.-.22*z);
  float r=length(p);
  position=rect.xy+p*rect.zw;
  float beam=pow(data.w,8.);
  size=(.84+beam*1.88)*clamp(rect.z/193.,.88,2.55);
  gleam=step(.998,data.w);size+=gleam*5.;
  light=mix(tint.rgb,vec3(1.,.927,.789),data.w)*scale*weight*(.21+.65*beam);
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
 const fog=program(plane,nebula),disk=program(plane,spiral),stars=program(pointSource,starLight);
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
 const groups=Array.from({length:6},(_,i)=>points(16500,j=>{
    const r=.075+.82*random()**1.52;
    const arm=(i%3)+2;
    const a=Math.PI*2*(j%arm)/arm+(i<3?-1:1)*3.42*Math.log(r+.14)+(random()+random()+random()-1.5)*.59;
    return [Math.cos(a)*r,Math.sin(a)*r,(random()+random()-1)*.053,random()];
 }));
 let frameFence=null;
 function use(o,w,h,t){
   gl.useProgram(o.p);gl.uniform2f(o.u.screen,w,h);if(o.u.tm)gl.uniform1f(o.u.tm,t);
 }
 function group({u},m){
   gl.uniform4f(u.rect,m.x,m.y,m.r,m.r);
   gl.uniform4f(u.orbit,m.angle,m.tilt,m.speed,m.id*2.113+.32);
   gl.uniform4f(u.tint,...m.color,m.strength);
   gl.uniform1f(u.weight,m.alpha);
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
  use(disk,w,h,t);
  gl.enable(gl.SCISSOR_TEST);
  for(const m of objects){
    const l=Math.floor((m.x-m.r)*res),b=Math.floor((h-m.y-m.r)*res);
    gl.scissor(l,b,Math.ceil(m.r*res*2)+1,Math.ceil(m.r*res*2)+1);
    group(disk,m);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.disable(gl.SCISSOR_TEST);
  use(stars,w,h,t);gl.uniform1f(stars.u.ratio,res);gl.uniform3f(stars.u.drift,...drift);
  gl.uniform1f(stars.u.sky,1);drawPoints(seeds,w>800?9800:5100);
  gl.uniform1f(stars.u.sky,0);
  for(const m of objects)if(m.r>52){
    group(stars,m);
    drawPoints(groups[(Math.floor((m.id*2.113+.32)*7)%3)+(m.speed<0?3:0)],m.r>240?16500:m.r>89?2800:900);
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
// Cached stellar discs for browsers without WebGL. Keep every control and
// route available even on a software-only device.
function makeFallback(){
 const c=document.createElement('canvas');canvas.replaceWith(c);
 const g=c.getContext('2d');
 if(!g)return ()=>true;
 const tiles=new Map(),seeds=Array.from({length:1500},()=>[random(),random(),random()]);
 return (w,h,t,objects,drift,res)=>{
   if(c.width!==Math.round(w*res)||c.height!==Math.round(h*res)){c.width=Math.round(w*res);c.height=Math.round(h*res)}
   g.setTransform(res,0,0,res,0,0);g.clearRect(0,0,w,h);
   g.globalCompositeOperation='lighter';
   for(const [u,v,k] of seeds){
    g.fillStyle='rgba(210,237,222,'+(.14+k*.55)+')';g.fillRect((u+1+drift[0]*.02*k)%1*w,v*h,1+k,1+k);
   }
   for(const m of objects){
    const id=m.id%7;
    if(!tiles.has(id)){
     const img=document.createElement('canvas');img.width=img.height=640;
     const a=img.getContext('2d');a.translate(320,320);
     const tint=m.color.map(n=>Math.floor(n*240)).join(',');
     const body=a.createRadialGradient(0,0,4,0,0,310);
     for(const [r,l] of [[0,0],[.16,.48],[.45,.17],[1,0]])body.addColorStop(r,'rgba('+tint+','+l+')');
     a.fillStyle=body;a.fillRect(-320,-320,640,640);
     for(let i=0;i<17700;i++){
       const r=.1+random()*.82,theta=3.4*Math.log(r+.14)+6.28318*(i%3)/3+(random()+random()-1)*.67;
       const x=Math.cos(theta)*r*319,y=Math.sin(theta)*r*319;
       const lum=(1-r)*random(),s=random()**4*6+1;
       a.fillStyle='rgba('+(random()>.22?tint:'255,225,187')+','+lum*(s>2?.14:.83)+')';
       a.fillRect(x,y,s,s);
     }
     tiles.set(id,img);
    }
    g.save();g.translate(m.x,m.y);g.rotate(m.angle);g.scale(1,m.tilt);g.rotate(-m.speed*t);
    g.globalAlpha=m.alpha;g.drawImage(tiles.get(id),-m.r,-m.r,2*m.r,2*m.r);g.restore();
   }
   return true;
 };
}
const colors=[[.22,.81,.81],[1,.56,.24],[.32,.6,1],[.94,.58,.47],[.35,.86,.68],[1,.69,.39],[.46,.67,.97],[.72,.55,1],[.95,.71,.58],[.2,.76,.91]];
// Sky coordinates, apparent radius, camera bank and inclination.
const wide=[
 [.132,.20,1.12,-.43,.52],[.383,.125,.81,.33,.64],[.644,.19,.98,-.33,.46],[.87,.146,.79,.52,.56],
 [.255,.525,.99,.16,.69],[.516,.451,1.33,-.38,.61],[.775,.514,1.1,.32,.45],
 [.105,.777,.86,.38,.51],[.412,.802,1.01,-.23,.41],[.724,.813,.86,-.51,.67]
];
const phone=[[.18,.109],[.507,.069],[.832,.128],[.32,.34],[.693,.358],[.155,.591],[.493,.566],[.824,.612],[.324,.839],[.696,.837]];
const seeds=Array.from({length:entries.length+99},(_,id)=>({
 id,depth:random(),x:random(),y:random(),speed:(.072+random()*.088)*(id%4===2?-1:1),color:colors[(id*7+Math.floor(id/10))%10],angle:random()*3.1
}));
let active=false,cluster=0,selected=-1,target=-1,zoom=0,transition=null;
let w,h,map,center,bounds,small,drawer,request=0,last=0,time=0,lapse=0,res=1,quality=1;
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
  center=[w/2,(area.top+a.top)/2-box.top,Math.min(w*.66,(a.top-area.top)*1.21)];
 }else if(!small)center=[w/2,h*.496,Math.min(w*.377,h*.8)];
 else if(!center)center=[w/2,h*.23,w*.63];
 res=Math.min(devicePixelRatio,2,3840/w,2160/h,Math.sqrt((small?850000:2400000)/(w*h)))*quality;
 needsDraw=true;
}
function station(i){
 const ix=(i%10+Math.floor(i/10)*3)%10;
 const [u,v,s,a,b]=wide[ix],point=small?phone[ix]:[u,v],k=seeds[i];
 const size=small?Math.min(map[2]*.249,map[3]*.224):Math.min(map[2]*.155,map[3]*.364);
 const r=size*(small?.75+s*.28:s);
 const x=map[0]+map[2]*point[0]+(eye[0]*14+Math.cos(.27*time+i*4)*3)*k.depth;
 const y=map[1]+map[3]*point[1]+(eye[1]*11+Math.sin(.31*time+i*5)*4)*k.depth;
 return {...k,x,y,r,angle:a+.042*Math.sin(time*.22+i),tilt:b,alpha:1,strength:1};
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
  if(x+r<0||x-r>w||y+r<0||y-r>h)continue;
  objects.push({...u,x,y,r,angle:u.angle,tilt:.2+.46*u.y,strength:.3+u.depth*.36,alpha:(1-.66*zoom)*(.34+.58*u.x)});
 }
 for(let j=cluster*10;j<cluster*10+10;j++){
  const m=station(j),focus=j===target;
  const d=buttons[j],state=focus?zoom:0;
  const scale=1/(1-zoom*(.77+.19*m.depth));
  if(focus){
    m.x=pivot[0];m.y=pivot[1];m.r*=Math.pow(center[2]/m.r,state);
    m.tilt=mix(m.tilt,.68,state);m.angle=mix(m.angle,-.32+.18*Math.sin(j),state);
  }else if(scope){
    m.x=pivot[0]+(m.x-scope.x)*scale;m.y=pivot[1]+(m.y-scope.y)*scale;
    m.r*=scale;m.alpha=1-smooth(zoom*1.53);
  }
  m.x+=(m.x-w/2)*warp*.6-pan*w*(1.25+m.depth*.37);
  m.y+=(m.y-h/2)*warp*.53;
  m.alpha*=(.13+.87*arrival)*(1-smooth(Math.abs(pan)*2.15));
  m.r*=1+warp*.42;
  if(highlight===j&&!scope&&!quiet()){m.r*=1+hoverZoom*.092;m.strength+=.22*hoverZoom}
  if(m.alpha>.005)objects.push(m);
  d.style.opacity=m.alpha.toFixed(3);
  if(m.alpha<.001)continue;
  const size=small?Math.min(30,Math.max(21,m.r*.25)):Math.min(48,Math.max(28,m.r*.228));
  d.style.setProperty('--size',mix(size,Math.min(small?90:161,center[2]*.254),state).toFixed(2)+'px');
  d.style.setProperty('--diam',Math.max(55,Math.min(small?.29*w:.172*w,m.r*.88)).toFixed(1)+'px');
  // Keep each interactive label on its moving core without relaying out the chart.
  d.style.transform='translate('+(m.x-bounds[0]).toFixed(2)+'px,'+(m.y-bounds[1]).toFixed(2)+'px) translate(-50%,-50%)';
 }
 const drift=[eye[0]+pan*3+(pivot[0]/w-.5)*zoom,eye[1]+(pivot[1]/h-.5)*zoom,zoom+warp*.85+cluster*.35];
 const ready=drawer(w,h,time,objects,drift,res,[...pivot,distance,travel]);
 if(!ready){needsDraw=true;return}
 needsDraw=false;
 if(!quiet()&&dt>0){
   lapse=dt>56?lapse+1:Math.max(0,lapse-1);
   if(lapse>5&&quality>.55){quality=Math.max(.55,quality*.8);lapse=0;measure()}
 }
 last=now;
 if(!quiet())window.flight.preview(now,false,exit);
}
function tick(now){
 request=0;
 if(!active||document.hidden){last=0;return}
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
   if(!drawer){
     try{drawer=makeSky();canvas.addEventListener('webglcontextlost',()=>{drawer=makeFallback();needsDraw=true;wake()},{once:true})}
     catch{drawer=makeFallback()}
   }
   last=0;quality=1;zoom=0;target=-1;
   window.flight.preview(performance.now(),true,exit);
 }
 // Exiting after a direct flight between clusters returns to the
 // cluster containing the most recently visited tool.
 if(was>=0&&id<0&&!cold)history.replaceState({wormhole:true,cluster:Math.floor(was/10)},'','#galaxies');
 const chosen=id<0?Number(history.state?.cluster)||0:Math.floor(id/10);
 cluster=Math.max(0,Math.min(tabs.length-1,chosen));selected=id;
 if(cold)measure();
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
window.galaxies={show,hide(){
  if(!active)return;
  active=false;cancelAnimationFrame(request);request=0;transition=null;selected=target=-1;
  entries.forEach(e=>e.hidden=true);delete root.dataset.inside;delete root.dataset.travel;highlight=-1;
  root.querySelector('.cluster-switch').hidden=false;back.hidden=true;
}};
})();

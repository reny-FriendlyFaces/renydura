/* A live, perspective-projected passage. Both the small entrance on Home
   and a single full-viewport canvas use the same three-dimensional helix. */
(() => {
'use strict';
const viewport=document.getElementById('flight'),mouth=document.querySelector('.tunnel');
const g=viewport.getContext('2d');
const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
const ramp=x=>{x=clamp(x);return x*x*(3-2*x)};
const strands=Array.from({length:112},(_,i)=>({
 angle:i*2.39996,radius:.82+.42*Math.random(),pitch:.7+Math.random()*.6,
 phase:Math.random()*tau,weight:.26+.98*Math.random(),speed:.77+Math.random()*.44
}));
function passage(ctx,r,t,small=false){
 // Project points on a tapered, banked tube through a travelling pinhole.
 // No texture edges, billboards or source-frame copies are drawn.
 const n=small?30:compact?52:74;
 // Sample the same helical curve at shared depths. The bend and bank are
 // independent of strand number, so calculate them once for a whole frame.
 const steps=small?39:compact?56:78;
 const slices=[];
 for(let k=0;k<=steps;k++){
   const u=k/steps,z=.75+u*u*6.7;
   slices.push({z,dx:.265*u*Math.sin(u*4.2+t*1.43),dy:.18*u*Math.cos(t*1.27+z*.4)});
 }
 ctx.save();
 ctx.globalCompositeOperation='source-over';
 const body=ctx.createRadialGradient(0,0,0,0,0,r*1.45);
 body.addColorStop(0,'#000607');body.addColorStop(.15,'#031514fa');
 body.addColorStop(.29,'#0b3736bc');body.addColorStop(.58,'#16453c36');
 body.addColorStop(1,'#0a1a1800');
 ctx.fillStyle=body;ctx.fillRect(-1.5*r,-1.5*r,3*r,3*r);
 ctx.globalCompositeOperation='lighter';
 // Two reusable ramps eliminate hundreds of gradient stops per frame.
 const ramps=['255,190,111','118,225,217'].map(light=>{
   const gradient=ctx.createRadialGradient(0,0,.06*r,0,0,1.37*r);
   for(const [k,b] of [[0,0],[.085,.15],[.15,.94],[.28,.48],[.55,.24],[1,0]])gradient.addColorStop(k,'rgba('+light+','+b+')');
   return gradient;
 });
 const opacity=ctx.globalAlpha;
 for(let i=0;i<n;i++){
   const s=strands[i],offset=s.angle+t*s.speed;
   ctx.beginPath();
   let cx,cy;
   for(let k=0;k<=steps;k++){
     const {z,dx,dy}=slices[k];
     const theta=offset+z*s.pitch+.125*Math.sin(z*2.+s.phase-t);
     const a=s.radius*(1+.042*Math.cos(t*3.+z*3.8+s.phase));
     const x=a*Math.cos(theta),y=a*Math.sin(theta);
     const depth=z+.149*y;
     const perspective=r/depth;
     cx=perspective*(x+dx);
     cy=perspective*(y*.84-.24*x+dy);
     if(k===0)ctx.moveTo(cx,cy);else ctx.lineTo(cx,cy);
   }
   const warmth= Math.sin(offset*.9+.2*t)>.05;
   ctx.strokeStyle=ramps[warmth?0:1];
   ctx.globalAlpha=opacity*clamp((small?.87:.47*86/n)*s.weight);
   ctx.lineWidth=Math.max(.65,r*(small?.016:.0033))*s.weight;
   ctx.stroke();
 }
 ctx.globalAlpha=opacity;
 // Dust moves along the depth axis. Each particle fades before wrapping.
 if(!small)for(let i=0;i<strands.length;i++){
   const s=strands[i],z=(i*.073+t*.58*s.speed)%1,dist=r*.31/(1.16-z),a=s.angle-z*.72;
   const px=Math.cos(a)*dist,py=Math.sin(a)*dist*.9;
   ctx.strokeStyle='rgba(241,215,174,'+Math.sin(z*Math.PI)*.8+')';
   ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px*1.048,py*1.048);ctx.lineWidth=1.4;ctx.stroke();
 }
 ctx.restore();
}
let last=0,clock=0;
function preview(now,still=false,target=mouth){
 const icon=target.getContext('2d');
 if(!icon||(!still&&now-last<40))return;
 clock+=Math.min(now-last,90)*.001;last=now;
 icon.setTransform(1,0,0,1,95,95);
 icon.clearRect(-95,-95,190,190);
 passage(icon,64,clock*.87,true);
 target.classList.add('active');
}
function wave(x,y,r,alpha){
 if(r<1 || alpha<=0)return;
 const w=Math.min(25,r*.21);
 const rim=g.createRadialGradient(x,y,r-w,x,y,r+w);
 for(const [k,c] of [[0,'#6bdcc900'],[.33,'#94dcc818'],[.44,'#cceede31'],[.49,'#fff6d4e0'],[.515,'#ebcb9685'],[.62,'#c48e572d'],[1,'#dcb98f00']])rim.addColorStop(k,c);
 g.globalAlpha=alpha;g.strokeStyle=rim;g.lineWidth=2*w;
 g.beginPath();g.arc(x,y,r,0,tau);g.stroke();
}
// The Contact sky and its departure use a single camera. Save the last
// displayed pose so a click never resets the disk's phase or framing.
let hole,accretion,tracks;
function makeTracks(){
 // Map true disk azimuth and radius to the observer's screen. Light bends
 // along u'' = 1.5 u² - u, with u in reciprocal Schwarzschild radii.
 // Integrate once and reuse a small table for all the moving hot filaments.
 const paths=[],step=Math.PI/140,critical=2.598076;
 for(let i=0;i<=320;i++){
   const b=.16+.02*i;
   const ray=new Float32Array(141);
   let u=0,v=1/(b*critical);
   for(let k=1;k<=140;k++){
     const a=u*(1.5*u-1);
     u+=step*(v+step*.5*a);v+=.5*step*(a+u*(1.5*u-1));
     if(u>1){ray.fill(1,k);break}
     ray[k]=u;
   }
   paths.push(ray);
 }
 const size=256,angle=8*Math.PI/180;
 return Array.from({length:30},(_,i)=>{
   const r=3.08+10.3*(i/30)**1.27;
   const path=[];
   for(let j=0;j<size;j++){
     const t=j*tau/size;
     const dx=Math.sin(t),dy=Math.sin(angle)*Math.cos(t);
     const phi=Math.acos(Math.cos(angle)*Math.cos(t))/step;
     const k=Math.floor(phi),f=phi-k;
     const at=n=>paths[n][k]*(1-f)+paths[n][k+1]*f;
     let a=0,b=paths.length-1;
     while(b-a>1){const m=(a+b)>>1;if(at(m)>1/r)a=m;else b=m}
     const d=(.16+.02*(a+clamp((at(a)-1/r)/(at(a)-at(b)))))/Math.hypot(dx,dy);
     path.push([dx*d,dy*d]);
   }
   return {path,speed:1.48*(3.08/r)**1.5};
 });
}
function gas(ctx,r,time,bank){
 ctx.save();ctx.rotate(bank);
 if(accretion?.naturalWidth)ctx.drawImage(accretion,-6*r,-3*r,12*r,6*r);
 else{
   ctx.beginPath();ctx.arc(0,0,r,0,tau);
   ctx.fillStyle='#010307';ctx.fill();
   ctx.strokeStyle='#ffdaa6';ctx.lineWidth=r*.021;ctx.stroke();
 }
 ctx.globalCompositeOperation='lighter';
 const maxX=innerWidth*1.3,maxY=innerHeight*1.5;
 tracks.forEach(({path,speed},i)=>{
   for(let j=0;j<4;j++){
     const s=strands[(i*4+j)%strands.length];
     const p=(time*speed+s.phase+1.57*j)*256/tau;
     const start=Math.floor(p),f=p-start;
     const [x,y]=path[start&255];
     if(Math.abs(x*r)>maxX||Math.abs(y*r)>maxY)continue;
     const energy=(.62+.31*Math.sin(s.phase*5+time*1.9))*(1-i/31);
     ctx.lineWidth=Math.max(.43,r*(.002+.004*s.weight));
     ctx.strokeStyle=i%6?'#ffd293':'#cef3eb';
     for(let k=0;k<3;k++){
       ctx.globalAlpha=energy*(.58-k*.2);
       ctx.beginPath();
       for(let l=0;l<=3;l++){
         const n=start-k*3-l,a=path[n&255],b=path[(n+1)&255];
         ctx.lineTo((a[0]+f*(b[0]-a[0]))*r,(a[1]+f*(b[1]-a[1]))*r);
       }
       ctx.stroke();
     }
   }
 });
 ctx.restore();
}
function prepareHole(){
 if(!accretion){
   accretion=new Image();accretion.decoding='async';
   accretion.src='assets/space/accretion.webp';
   if('requestIdleCallback' in window)requestIdleCallback(()=>{tracks??=makeTracks()});
 }
}
function contactSky(ctx,t,x,y,unit,repaint){
 prepareHole();
 if(!accretion.complete)accretion.onload=repaint;
 if(!tracks)tracks=makeTracks();
 const r=innerWidth<=850&&innerHeight>innerWidth*.9?Math.min(31,66*unit):Math.min(69*unit,y*.32);
 const bank=-.205+.031*Math.cos(t*.23);
 hole={x,y,r,time:t,bank};
 gas(ctx,r/unit,t,bank);
}
function spark(x,y,r,alpha){
 if(alpha<=0)return;
 g.save();g.translate(x,y);g.globalCompositeOperation='lighter';
 const hot=g.createRadialGradient(0,0,0,0,0,r);
 for(const [p,c] of [[0,'#fffff9'],[.06,'#fff7ce'],[.17,'#ffe2a4bd'],[.35,'#ffc67748'],[.69,'#f9ab5121'],[1,'#ed9a4700']])hot.addColorStop(p,c);
 g.fillStyle=hot;
 for(const [w,h,a] of [[1,1,.88],[2.6,.035,.94],[.055,.81,.75]]){
   g.save();g.globalAlpha=alpha*a;g.scale(w,h);g.fillRect(-r,-r,2*r,2*r);g.restore();
 }
 g.restore();
}
function dive(p,start,end,pose,w,h,home=true){
 const diagonal=Math.hypot(w,h),size=Math.min(w,h);
 if(!home&&p>=.54){
   // Hold the dark side until the next sky has cleared the disk.
   g.fillStyle='#010307';g.fillRect(0,0,w,h);return;
 }
 if(p<.575){
   const {x,y,r,time,bank}=pose;
   const steer=ramp(p/.426),fall=clamp(p/.56);
   const radius=r*Math.pow(1.47*diagonal/r,fall**1.74);
   const roll=bank-.38*steer+.22*ramp((p-.31)/.24);
   // Bank across the approaching side of the disk, then look just above
   // its near edge. The photon ring passes outside all four corners.
   const cx=x+(w*.5-x)*steer+.16*radius*ramp(p/.4);
   const cy=y+(h*.5-y)*steer+.39*radius*ramp((p-.24)/.28);
   g.save();g.fillStyle='#010307';g.globalAlpha=ramp(p/.32);g.fillRect(0,0,w,h);g.restore();
   g.save();g.translate(cx,cy);
   gas(g,radius,time+1.2*p+1.65*fall**3,roll);g.restore();
   const pull=ramp(p/.24);
   if(home&&pull<1){
     const sx=start[0]+(cx-radius-start[0])*pull,sy=start[1]+(cy-.18*radius-start[1])*pull;
     spark(sx,sy-.071*size*Math.sin(Math.PI*pull),size*(.05+.09*pull),1-ramp((p-.14)/.10));
   }
   g.save();g.globalCompositeOperation='lighter';
   const rush=ramp(p/.18)*(1-ramp((p-.39)/.12));
   if(rush>0)for(let i=0;i<212;i++){
     const s=strands[i%strands.length];
     const u=(i*.18437+fall*.82*s.speed)%1;
     const theta=i*2.4+roll+.14*u*u;
     const d=radius*(1.04+.14*s.weight/(1.01-u));
     const span=(d-radius)*(.034+fall*.29);
     const a=Math.cos(theta),b=Math.sin(theta);
     if(d>diagonal+radius*.5)continue;
     g.globalAlpha=rush*Math.sin(u*Math.PI)*s.weight*.67;
     g.lineWidth=.65+1.4*u;g.strokeStyle=i%4?'#ffe2a7':'#94dacf';
     g.beginPath();g.moveTo(cx+d*a,cy+d*b);
     g.lineTo(cx+(d+span)*a-b*span*.21,cy+(d+span)*b+a*span*.21);g.stroke();
   }
   g.restore();
   g.save();g.fillStyle='#010307';g.globalAlpha=ramp((p-.422)/.117);g.fillRect(0,0,w,h);g.restore();
 }
 if(home&&p>.54){
   const [x,y]=end;
   const u=clamp((p-.59)/.39),s=1-(1-u)**2;
   const distance=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
   const front=distance*s*(1+.17*(1-s));
   // The reveal and the ripples share one clock and the star's true pivot.
   // Soften the leading edge as it leaves the bright central caustic.
   const strength=ramp(u*15)*(1-ramp((u-.39)/.50));
   if(front>1 && strength>0){
     g.save();
     const band=Math.min(front*.42,size*.091);
     const rim=g.createRadialGradient(x,y,front-band,x,y,front+band);
     for(const [at,color] of [[0,'#06161500'],[.23,'#19433e2c'],[.41,'#030c0d9d'],[.5,'#051113ee'],[.61,'#98784631'],[1,'#683d1900']])rim.addColorStop(at,color);
     g.globalAlpha=strength;g.strokeStyle=rim;g.lineWidth=2*band;
     g.beginPath();g.arc(x,y,front,0,tau);g.stroke();
     wave(x,y,front-band*.86,strength*.26);
     wave(x,y,front,strength*.90);
     g.restore();
   }
   spark(x,y,size*(.04+.136*ramp((p-.54)/.12)),ramp((p-.54)/.063)*(1-ramp((p-.623)/.154)));
 }
}
// Motion is displayed on its own layer. Limit its transient fill rate
// independently of the full-resolution art, navigation and text.
let request=0,ticket=0,compact=false;
let pressure=0,poor=0,fast=0;
function pace(delta){
 if(delta<6||delta>320||document.hidden)return;
 if(delta>35){
   fast=0;
   if(++poor>=3){pressure=Math.min(2,pressure+1);poor=0}
 }else if(delta<24){
   poor=0;
   if(++fast>32){pressure=Math.max(0,pressure-1);fast=0}
 }
}
function clear(){
 ticket++;cancelAnimationFrame(request);request=0;
 if(g){g.resetTransform();g.clearRect(0,0,viewport.width,viewport.height)}
}
function begin(effect){
 clear();
 const w=innerWidth,h=innerHeight;
 const software=!document.documentElement.classList.contains('live-sky');
 compact=software||pressure>0||w<700;
 const tunnel=effect==='passage'||effect==='outbound';
 const pixels=(tunnel?780000:1290000)*(software ? .52 : 1)*[1,.76,.56][pressure];
 const scale=Math.min(devicePixelRatio,software?1.08:1.48,Math.sqrt(pixels/(w*h)));
 const pw=Math.round(w*scale),ph=Math.round(h*scale);
 if(viewport.width!==pw)viewport.width=pw;
 if(viewport.height!==ph)viewport.height=ph;
 g?.setTransform(pw/w,0,0,ph/h,0,0);
}
// Dust extends to the sides of the viewport. The near end rushes
// past the camera while the vanishing point banks through the tunnel.
function travelDust(w,h,x,y,p){
 const alpha=ramp((p-.07)/.28)*(1-ramp((p-.6)/.32));
 if(!alpha)return;
 const span=Math.hypot(w,h);
 g.save();g.globalCompositeOperation='lighter';
 for(let i=0;i<360;i++){
   const s=strands[i%strands.length];
   const z=(i*.17463+p*s.speed*1.57)%1;
   const d=span*(.019+.024*s.radius)/(1.014-z);
   const a=i*2.4+s.phase+p*.28;
   if(d>span*1.2)continue;
   const length=1+(.06+.51*z*z)*s.weight;
   const dx=Math.cos(a)*d,dy=Math.sin(a)*d*.9;
   g.globalAlpha=alpha*Math.sin(Math.PI*z)*.87;
   g.strokeStyle=i%3?'#b6e9e2':'#ffe5ab';
   g.lineWidth=.45+z*s.weight;
   g.beginPath();g.moveTo(x+dx,y+dy);g.lineTo(x+dx*length,y+dy*length);g.stroke();
 }
 g.restore();
}
function animate(effect,start,end,duration,pose){
 if(!g)return;
 const id=ticket,w=innerWidth,h=innerHeight;
 const animations=document.getAnimations().filter(a=>a.effect?.pseudoElement==='::view-transition-new(root)');
 const timeline=animations[0];
 const origin=performance.now();
 let lastFrame=0;
 function paint(now){
   if(id!==ticket||document.hidden)return;
   if(lastFrame)pace(now-lastFrame);
   lastFrame=now;
   const p=clamp((timeline?.currentTime??(now-origin))/duration);
   g.globalAlpha=1;g.clearRect(0,0,w,h);
   if(p>(effect==='crossing'?.69:effect==='depart'?.79:.949))return;
   const [x,y]=start;
   if(effect==='crossing'&&pose){
     if(pose.lens)dive(p,start,end,pose.lens,w,h,false);
     else pose.paint(g,p,w,h);
   }else if(effect==='horizon'&&pose){
     dive(p,start,end,pose,w,h);
   }else if(effect==='passage'||effect==='outbound'){
     const reverse=effect==='outbound';
     const q=reverse?1-p:p;
     const anchor=reverse?end:start;
     const curve=ramp(q/.43);
     const ax=reverse?x:w*.5,ay=reverse?y:h*.49;
     const tx=anchor[0]+(w*.5-anchor[0])*curve,ty=anchor[1]+(h*.49-anchor[1])*curve;
     const radius=(w<650?20:27)+Math.pow(ramp((q-.012)/.95),1.25)*Math.hypot(w,h)*1.07;
     const blend=reverse?ramp((q-.59)/.41):0;
     const px=tx+(ax-w*.5)*blend,py=ty+(ay-h*.49)*blend;
     g.save();
     g.translate(px,py);
     g.globalAlpha=(1-ramp((q-.58)/.34))*ramp(q/.062);
     g.rotate(-.48*curve);
     if(g.globalAlpha>0)passage(g,radius,clock*.87+q*4.75);
     g.restore();
     travelDust(w,h,px,py,q);
   }else{
     const out=effect==='depart';
     const [toX,toY]=end;
     const travel=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
     if(out){
       wave(x,y,travel*Math.pow(p,1.54)*1.48,ramp(p/.14)*(1-ramp((p-.26)/.53)));
     }else{
       const v=clamp(p/.405);
       wave(x,y,travel*.52*(1-v)*(1-v),Math.sin(Math.PI*v)*.52);
       const k=clamp((p-.36)/.55);
       wave(toX,toY,Math.hypot(w,h)*.62*k,Math.sin(Math.PI*k)*.54);
     }
   }
   request=requestAnimationFrame(paint);
 }
 paint(origin);
}
preview(0,true);
window.flight={prepareHole,begin,animate,clear,preview,contactSky,get hole(){return hole}};
})();

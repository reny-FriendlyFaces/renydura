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
 const n=small?33:86;
 ctx.save();
 ctx.globalCompositeOperation='source-over';
 const body=ctx.createRadialGradient(0,0,0,0,0,r*1.45);
 body.addColorStop(0,'#000607');body.addColorStop(.15,'#031514fa');
 body.addColorStop(.29,'#0b3736bc');body.addColorStop(.58,'#16453c36');
 body.addColorStop(1,'#0a1a1800');
 ctx.fillStyle=body;ctx.fillRect(-1.5*r,-1.5*r,3*r,3*r);
 ctx.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){
   const s=strands[i],offset=s.angle+t*s.speed;
   ctx.beginPath();
   const steps=small?48:94;
   let cx,cy;
   for(let k=0;k<=steps;k++){
     const u=k/steps;
     const z=.75+u*u*6.7;
     const theta=offset+z*s.pitch+.125*Math.sin(z*2.+s.phase-t);
     const a=s.radius*(1+.042*Math.cos(t*3.+z*3.8+s.phase));
     const x=a*Math.cos(theta),y=a*Math.sin(theta);
     const depth=z+.149*y;
     const perspective=r/depth;
     const bend=Math.sin(u*4.2+t*1.43);
     cx=perspective*(x+.265*u*bend);
     cy=perspective*(y*.84-.24*x+.18*u*Math.cos(t*1.27+z*.4));
     if(k===0)ctx.moveTo(cx,cy);else ctx.lineTo(cx,cy);
   }
   const warmth= Math.sin(offset*.9+.2*t)>.05;
   const light=warmth?'255,190,111':'118,225,217';
   const gradient=ctx.createRadialGradient(0,0,.06*r,0,0,1.37*r);
   const bright=(small?.83:.47)*s.weight;
   for(const [k,b] of [[0,0],[.085,.15],[.15,.94],[.28,.48],[.55,.24],[1,0]]){
     gradient.addColorStop(k,'rgba('+light+','+clamp(b*bright)+')');
   }
   ctx.strokeStyle=gradient;
   ctx.lineWidth=Math.max(.65,r*(small?.016:.0033))*s.weight;
   ctx.stroke();
 }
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
 if(!icon||(!still&&now-last<67))return;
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
 g.globalAlpha=alpha;g.fillStyle=rim;g.fillRect(x-r-w,y-r-w,2*r+2*w,2*r+2*w);
}
let request=0,ticket=0;
function clear(){
 ticket++;cancelAnimationFrame(request);
 if(g){g.resetTransform();g.clearRect(0,0,viewport.width,viewport.height)}
}
function begin(){
 clear();
 const scale=Math.min(window.devicePixelRatio,1.65,3840/innerWidth,2160/innerHeight);
 viewport.width=Math.round(innerWidth*scale);viewport.height=Math.round(innerHeight*scale);
 g?.setTransform(scale,0,0,scale,0,0);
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
   const length=1+(.06+.51*z*z)*s.weight;
   const dx=Math.cos(a)*d,dy=Math.sin(a)*d*.9;
   g.globalAlpha=alpha*Math.sin(Math.PI*z)*.87;
   g.strokeStyle=i%3?'#b6e9e2':'#ffe5ab';
   g.lineWidth=.45+z*s.weight;
   g.beginPath();g.moveTo(x+dx,y+dy);g.lineTo(x+dx*length,y+dy*length);g.stroke();
 }
 g.restore();
}
function animate(effect,start,end,duration){
 if(!g)return;
 const id=ticket,w=innerWidth,h=innerHeight;
 const animations=document.getAnimations().filter(a=>a.effect?.pseudoElement==='::view-transition-new(root)');
 const timeline=animations[0];
 const origin=performance.now();
 function paint(now){
   if(id!==ticket)return;
   const p=clamp((timeline?.currentTime??(now-origin))/duration);
   g.globalAlpha=1;g.clearRect(0,0,w,h);
   if(p>.949)return;
   const [x,y]=start;
   if(effect==='passage'||effect==='outbound'){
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
window.flight={begin,animate,clear,preview};
})();

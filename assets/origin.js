// First Light. All times are seconds on one playhead. Sampling the curves
// directly keeps the titles, particles and camera together through a tab switch.
(()=>{
'use strict';
const room=document.getElementById('opening'), field=room.querySelector('canvas');
const c=field.getContext('2d',{alpha:true,willReadFrequently:true}),dust=room.querySelector('.dust');
const sky=room.querySelector('.universe'),signature=room.querySelector('.signature');
const role=signature.querySelector('.signature-role');
const labels=[...room.querySelectorAll('.star-name')];
// Leave the finished prism on screen while the professional title resolves.
const duration=17.4,arrival=duration-1.2,assembly=11.2;
const {sin,cos,min,max,pow,PI}=Math;
const clamp=x=>max(0,min(1,x));
function ease(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
const pulse=(t,at,width)=>Math.exp(-(((t-at)/width)**2));
const opacity=(el,n)=>{const value=n.toFixed(3);if(el.style.opacity!==value)el.style.opacity=value};

// The 4.6s prism animation settles at 3.2s. Hold that pose through
// the credit, then let the last 1.4s of camera movement lead into Home.
function prismProgress(t){
  const build=min(t-assembly,3.2);
  const push=max(0,t-(duration-1.4));
  return clamp((build+push)/4.6);
}
const cues=[[.24,3.76],[3.82,7.59],[7.65,11.98]];
const cards=[...room.querySelectorAll('.story-card')].map((el,i)=>{
  const [start,end]=cues[i],words=[];
  [...el.children].forEach((row,line)=>{
    const text=row.textContent;
    row.replaceChildren();
    text.split(' ').forEach((word,j)=>{
      const span=document.createElement('b');span.textContent=word;
      if(j)row.append(' ');
      row.append(span);words.push({span,at:start+line*.62+j*.087});
    });
  });
  return {el,start,end,words};
});
function titles(t){
  for(const {el,start,end,words} of cards){
    if(t<start||t>end){opacity(el,0);continue}
    const out=ease(end-.65,end,t);
    opacity(el,1-out);
    el.style.transform='translateY(-50%) scale('+(1+.011*(t-start)+.034*out)+')';
    for(const {span,at} of words){
      const u=1-ease(at,at+.74,t);
      opacity(span,1-u);
      span.style.transform=u?'translateY('+(u*.22)+'em) scale('+(1-u*.095)+')':'none';
      span.style.filter=u?'blur('+(u*.115)+'em)':'none';
    }
  }
  const rise=ease(12.55,13.57,t),credit=ease(13.02,13.92,t);
  const fall=ease(arrival-.69,arrival+.03,t);
  opacity(signature,rise*(1-fall));
  signature.style.transform='translateY('+(16*(1-rise)+7*fall)+'px) scale('+(1-.05*(1-rise))+')';
  opacity(role,credit);
  role.style.transform='translateY('+(8*(1-credit))+'px)';
}
let w,h,px,unit,small,cx,cy,stars,gas,warm,cool,flare;
function resize(){
  w=room.clientWidth;h=room.clientHeight;
  small=h<501&&w>h;
  unit=min(w,h);cx=w/2;
  px=min(2,devicePixelRatio||1,Math.sqrt(2350000/(w*h)));
  field.width=Math.round(w*px);field.height=Math.round(h*px);
  c?.setTransform(px,0,0,px,0,0);
}
// Bake falloff once. Additive light cores stay white as dust crosses them.
function sprite(stops){
  const bitmap=document.createElement('canvas');bitmap.width=bitmap.height=384;
  const ctx=bitmap.getContext('2d'),g=ctx.createRadialGradient(192,192,0,192,192,192);
  stops.forEach(([at,col])=>g.addColorStop(at,col));
  ctx.fillStyle=g;ctx.fillRect(0,0,384,384);
  return bitmap;
}
function start(){
  resize();
  let seed=358;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  stars=Array.from({length:w<650?820:1920},()=>({
    x:rnd()*2-1,y:rnd()*2-1,z:.24+1.6*rnd(),l:pow(rnd(),3),p:rnd()*PI*2
  }));
  // Filaments of a rotating gas cloud, seen at a shallow inclination.
  gas=Array.from({length:w<650?640:1550},(_,i)=>{
    const r=pow(rnd(),1.5);
    return {r,theta:2*PI*(i%5)/5+r*4.8+(rnd()+rnd()-1)*(.15+.6*r),
      height:(rnd()+rnd()-1)*.11,light:rnd()**2};
  });
  if(c&&!warm){
    warm=sprite([[0,'#fffffe'],[.05,'#ffedbe'],[.21,'#ffcb7e68'],[.5,'#fba45920'],[1,'#ef7a3400']]);
    cool=sprite([[0,'#ffffff'],[.07,'#eafffa'],[.2,'#a6f3ff56'],[.43,'#64dfff20'],[1,'#39bbc000']]);
    flare=sprite([[0,'#fff'],[.014,'#fff4df'],[.04,'#ffdfa3b0'],[.11,'#ffbf667a'],[.44,'#da813026'],[1,'#dc742000']]);
  }
  addEventListener('resize',resize);
}
function glow(img,x,y,r,alpha,ry=r){
  if(alpha<.004||r<=0)return;
  c.globalAlpha=min(1,alpha);c.drawImage(img,x-r,y-ry,r*2,ry*2);
}
function sun(x,y,r,a,blue=false){
  const ink=blue?cool:warm;
  glow(ink,x,y,r*3,a*.26);
  glow(ink,x,y,r,a);glow(ink,x,y,r*.34,a);
  glow(ink,x,y,r*2.2,a*.72,.85);
  glow(ink,x,y,.95,a*.86,r*1.36);
  c.save();c.translate(x,y);c.rotate(.76);
  glow(ink,0,0,r*.78,a*.63,.8);glow(ink,0,0,.8,a*.63,r*.78);
  c.restore();
}
function depth(t,fade){
  const expansion=.001+.82*(1-Math.exp(-max(0,t-.47)*1.4)**2)+t*.04;
  const collapse=ease(11.23,12.42,t),dolly=t*.016;
  const zoom=expansion*(1-collapse*.995);
  c.fillStyle='#e2f3f4';
  for(const s of stars){
    const f=zoom/(s.z-dolly);
    const x=cx+w*.63*f*(s.x+sin(.24*t)*.02),y=cy+h*.77*f*(s.y-.004*t);
    if(x<0||x>w||y<0||y>h)continue;
    const lum=fade*(.31+.69*s.l)*(.72+.27*sin(t*.83+s.p));
    const r=min(2.1,(.33+.81*s.l)*f+.21);
    c.globalAlpha=lum;c.fillRect(x,y,r,r);
    if(s.l>.76)glow(s.p<3?cool:warm,x,y,r*4,lum*.83);
  }
}
function gravity(t){
  const fade=ease(.61,2,t)*(1-ease(6.2,8.2,t));
  if(fade<=0)return;
  const pull=ease(2.5,5.92,t),burst=ease(5.23,7.81,t);
  const radius=unit*(.67*ease(.38,3,t)*(1-pull*.94)+.37*burst);
  const tilt=-.20-.08*sin(t*.81);
  c.save();c.translate(cx,cy);c.rotate(tilt);
  c.fillStyle='#ffdc99';
  for(const g of gas){
    const theta=g.theta+t*.25+(pull*.85+t*.083)/(.33+g.r);
    const d=radius*g.r,z=d*sin(theta),f=unit/(unit-z*.84);
    const x=f*d*cos(theta),y=f*(.29*z+radius*g.height);
    c.globalAlpha=fade*(.13+g.light*.74);
    const r=min(2.3,f*(.56+g.light*.89));
    c.fillRect(x,y,r,r);
    if(g.light>.84)glow(warm,x,y,r*4,fade*.43);
  }
  c.restore();
}
// Connect seven points, echoing the seven destinations around the prism.
// Offsets are in camera space so the three captions stay with their stars.
const nodes=[[-.477,.104],[-.341,-.045],[-.149,.037],[.016,-.138],[.13,-.021],[.323,.062],[.468,-.098]];
// A sweeping, inclined orbit anticipates the gold rim on the glass.
function traceOrbit(t,spanX,spanY,fade){
  if(t<=7.55||fade<.01)return;
  const progress=ease(7.55,11.63,t);
  const twist=ease(11,12.16,t);
  let x,y;
  c.save();c.translate(cx,cy);c.lineWidth=.8;
  for(let i=0;i<=96;i++){
    const a=PI*(.86+2.12*progress)-i*.051;
    const z=sin(a);
    const dx=.403*cos(a)/(1-.14*z);
    const dy=(.069*z-.245*dx);
    const nextX=spanX*dx,nextY=spanY*(dy-twist*dx*.21);
    if(i){
      c.globalAlpha=.45*fade*(1-i/96)*(.63+.35*z)*min(1,progress*10);
      c.strokeStyle='#ffe0ab';c.beginPath();c.moveTo(x,y);c.lineTo(nextX,nextY);c.stroke();
    }else{
      glow(warm,nextX,nextY,13,fade*min(1,progress*6));
    }
    x=nextX;y=nextY;
  }
  c.restore();
}
function constellation(t){
  const fade=1-ease(11.15,11.95,t);
  const fold=1-ease(11.15,12.24,t);
  const spanX=min(w*.90,h*1.24)*fold,spanY=h*(small?.68:1)*fold;
  const points=nodes.map(([x,y],i)=>[cx+spanX*(x+.009*sin(t+i)),cy+spanY*(y+.008*cos(.93*t+i))]);
  if(t>=6.5&&t<12.24&&c){
    traceOrbit(t,spanX,spanY,fold);
    c.lineWidth=.85;
    for(let i=1;i<points.length;i++){
      const u=ease(7.33+i*.245,7.91+i*.245,t);
      if(!u)continue;
      const [x,y]=points[i-1],[x2,y2]=points[i];
      const x3=x+(x2-x)*u,y3=y+(y2-y)*u;
      c.globalAlpha=.8*fold;c.strokeStyle='#fbe0a7';
      c.beginPath();c.moveTo(x,y);c.lineTo(x3,y3);c.stroke();
      if(u<1)glow(warm,x3,y3,8,.92);
    }
  }
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],lit=ease(6.54+i*.28,7.56+i*.28,t)*fold;
    if(c&&lit>0)sun(x,y,(i%2?min(34,unit*.049):min(14,unit*.023))*(1+.33*pulse(t,7.75+.253*i,.3)),lit,i%2===0);
    if(i%2){
      const el=labels[(i-1)/2];
      opacity(el,ease(7.65+.23*i,8.34+.23*i,t)*fade);
      if(t>7.6&&t<11.95)el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,'+
        (i===5?'max(13px,2.65svh)':'calc(-100% - max(13px,2.65svh))')+')';
    }
  }
}
function paint(t){
  titles(t);
  opacity(sky,1-ease(arrival,duration,t));
  const flash=pulse(t,1.17,.34),light=pulse(t,5.62,.59),join=pulse(t,12.19,.42);
  opacity(dust,(.08*flash+.86*ease(.66,3.82,t)+light*.11-.27*ease(6.05,8.44,t))*(1-.62*ease(11.23,13.7,t)));
  dust.style.transform='scale('+(1+.016*t+.14*ease(10.95,12.44,t))+') rotate('+(-1.8+.32*t)+'deg)';
  cy=h*((small?.412:.358)+(.43-(small?.412:.358))*ease(11.15,12.24,t));
  if(c)c.clearRect(0,0,w,h);
  if(c&&t<13.8){
    c.globalCompositeOperation='lighter';
    depth(t,ease(.53,1.9,t)*(1-ease(11.54,12.28,t)));
    gravity(t);
    const spark=ease(.06,.94,t)*(1-ease(1.4,3.3,t));
    const a=spark+.26*ease(1.32,4.76,t)*(1-ease(5,6.3,t))+ease(4.26,5.54,t)*(1-ease(5.9,7.42,t))+join;
    const r=unit*(.022+.062*spark+.34*flash+.37*light+.27*join);
    glow(flare,cx,cy,r*1.6,a*.91);
    glow(warm,cx,cy,w*.92,(flash+light+join)*.69,1.4+flash);
    glow(flare,cx,cy,w*.63,a*.54,unit*.021);
    sun(cx,cy,min(68,r*.58),a);
  }
  constellation(t);
}
function stop(){
  removeEventListener('resize',resize);
  field.width=field.height=1;
  gas=stars=null;
}
window.firstLight={start,paint,stop,duration,arrival,assembly,prismProgress};
})();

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
const duration=21.2,arrival=duration-1.2,assembly=15;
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
const cues=[[.24,3.76],[3.82,7.59],[7.65,11.76],[11.83,15.75]];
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
  const rise=ease(assembly+1.35,assembly+2.37,t),credit=ease(assembly+1.82,assembly+2.72,t);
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
  if(c&&!surface.src)surface.src='assets/space/horizon.webp';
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
  const collapse=ease(15.14,16.2,t),dolly=min(.213,t*.015);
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
  const fade=1-ease(10.91,11.63,t);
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
      if(t>7.6&&t<11.63)el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,'+
        (i===5?'max(13px,2.65svh)':'calc(-100% - max(13px,2.65svh))')+')';
    }
  }
}
// The horizon map is an orthographic projection. The focal length and
// angular displacement below also project the lights on the moving surface.
const surface=new Image();
surface.decoding='async';
const routes=[
  [-.302,.129,-.169,.079,.144,12.21],
  [-.169,.079,-.011,.094,.104,12.86],
  [-.011,.094,.143,.073,.125,13.46],
  [.143,.073,.264,.105,.093,14.05],
  [-.18,.173,.056,.142,.098,13.81],
  [.056,.142,.221,.168,.095,14.49]
];
// Interpolate on the sphere, then lift each path out over the atmosphere.
function drawRoutes(t,size,alpha){
  const point=(x,y)=>[x,y-.88,Math.sqrt(max(0,.88*.88-x*x-(y-.88)**2))];
  for(const [x1,y1,x2,y2,lift,at] of routes){
    const u=ease(at,at+.97,t);
    if(!u)continue;
    const a=point(x1,y1),b=point(x2,y2);
    const bright=alpha*(1-ease(at+1.05,at+3.4,t)*.82);
    let x,y;
    c.beginPath();
    for(let i=0;i<=48;i++){
      const v=u*i/48;
      const dx=a[0]+(b[0]-a[0])*v,dy=a[1]+(b[1]-a[1])*v,dz=a[2]+(b[2]-a[2])*v;
      const radius=(.88+lift*4*v*(1-v))*size/Math.hypot(dx,dy,dz);
      x=dx*radius;y=dy*radius;
      if(!i)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.globalAlpha=bright*.61;c.lineWidth=max(.71,unit*.00094);
    c.strokeStyle='#ffe1a6';c.stroke();
    glow(warm,x1*size,(y1-.88)*size,min(15,unit*.022),bright*.87);
    glow(warm,x,y,min(20,unit*.03),bright);
    glow(warm,x,y,min(42,unit*.076),bright*.82,.85);
  }
}
function dawn(t){
  const alpha=ease(10.92,12.25,t)*(1-ease(15.22,16.14,t));
  if(alpha<=0)return;
  const enter=ease(10.9,13.64,t),depart=ease(14.75,16.2,t);
  const size=max(w*1.16,h*.75)*(1+.019*(t-12)+depart*.62);
  const radius=size*.88;
  const top=h*((small?.398:.344)+.38*(1-enter)-.034*ease(12.8,15.3,t)+.119*depart);
  const angle=(t-13.8)*.015;
  const light=ease(12.03,13.88,t),peak=pulse(t,13.9,.45);
  const spread=min(h,w);
  const sunY=top-spread*(.021*light+.011*peak);
  c.save();
  c.translate(cx,top+radius);
  // A moving layer of Rayleigh-like limb colour extends above the night side.
  const rim=spread*.104;
  const air=c.createRadialGradient(0,0,radius-rim,0,0,radius+rim);
  air.addColorStop(0,'#225c6800');
  air.addColorStop(.46,'#39848944');
  air.addColorStop(.50,'#aee4dcb0');
  air.addColorStop(.536,'#549b9e80');
  air.addColorStop(.65,'#3877752b');
  air.addColorStop(1,'#32697200');
  c.globalCompositeOperation='source-over';c.globalAlpha=alpha;
  c.save();
  c.beginPath();c.arc(0,0,radius,0,PI*2);c.clip();
  c.fillStyle='#010607';c.fillRect(-w*.5,-radius,w,h);
  c.rotate(angle);
  if(surface.complete&&surface.naturalWidth){
    c.drawImage(surface,-size/2,-radius,size,size*.375);
  }
  c.restore();
  c.globalCompositeOperation='lighter';c.globalAlpha=alpha;
  c.fillStyle=air;
  c.fillRect(-w/2,-radius-rim,w,rim*2+min(h,.17*size));
  c.strokeStyle='#ade6df';c.lineWidth=max(.75,spread*.0016);
  c.globalAlpha=alpha*.76;
  c.beginPath();c.arc(0,0,radius,PI*1.29,PI*1.71);c.stroke();
  // Shorter, warmer corona around the rising sun.
  const amber=c.createLinearGradient(-spread*.47,0,spread*.47,0);
  for(const [stop,color] of [[0,'#d7884800'],[.27,'#e6a56191'],[.5,'#fffedf'],[.73,'#e6a56191'],[1,'#d7884800']])amber.addColorStop(stop,color);
  c.strokeStyle=amber;
  for(const [width,weight] of [[.025,.09],[.011,.23],[.004,.5],[.0015,.94]]){
    c.globalAlpha=alpha*weight*light;c.lineWidth=max(.85,spread*width);c.stroke();
  }
  c.rotate(angle);
  drawRoutes(t,size,alpha);
  c.restore();
  c.save();c.globalCompositeOperation='lighter';
  const power=alpha*light,scale=spread*(.245+.065*peak+.26*depart);
  glow(flare,cx,sunY,scale*2.34,power*.81,scale*1.39);
  glow(flare,cx,sunY,scale,power);
  glow(warm,cx,sunY,spread*.68,power*.68,spread*.026);
  glow(warm,cx,sunY,w*.67,power*.81,1.8);
  sun(cx,sunY,spread*.072,power);
  c.restore();
  // Keep the lower third legible, including on a tall phone.
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=alpha;
  const shade=c.createLinearGradient(0,h*.43,0,h*.87);
  shade.addColorStop(0,'#01060800');shade.addColorStop(.47,'#020b10ac');shade.addColorStop(1,'#02090bea');
  c.fillStyle=shade;c.fillRect(0,h*.43,w,h*.57);c.restore();
}

// Carry light from the sunrise out past the prism, leaving its silhouette
// and the typography clear. Reuse the opening's seeded stars on replay.
function afterlight(t){
  const fade=ease(15.69,16.65,t)*(1-ease(19.32,20.86,t));
  if(fade<=0)return;
  const age=t-15.68,release=1-Math.exp(-age*1.58);
  const radius=min(.72*w,.56*h,660);
  const rise=pulse(t,18.43,.34);
  glow(flare,cx,cy,radius*.74,fade*(.23+.13*rise));
  glow(warm,cx,cy,radius*1.2,fade*(.24+.22*rise),1.25);
  c.fillStyle='#ffe1ad';
  for(let i=0;i<min(440,stars.length);i++){
    const s=stars[i],theta=s.p+age*(.027+.083*s.z);
    const distance=radius*(.21+s.l*1.32)*release/(s.z+.28-age*.026);
    const x=cx+distance*cos(theta)*1.53;
    const y=cy+distance*(sin(theta)*.72-cos(theta)*.35);
    if(x<0||x>w||y<0||y>cy+.49*radius)continue;
    const a=fade*(.36+.25*sin(2.25*age+10*s.p))*s.z*.66*(1-ease(.29,.49,(y-cy)/radius));
    const r=.7+1.14*s.l;
    c.globalAlpha=a;c.fillRect(x,y,r,r);
    if(s.l>.38)glow(s.x>0?warm:cool,x,y,r*4,a);
  }
}

function paint(t){
  titles(t);
  opacity(sky,1-ease(arrival,duration,t));
  const flash=pulse(t,1.17,.34),light=pulse(t,5.62,.59),join=pulse(t,15.99,.43);
  opacity(dust,(.08*flash+.86*ease(.66,3.82,t)+light*.11-.27*ease(6.05,8.44,t))*(1-.72*ease(11.1,12.88,t)+.14*ease(15.32,17.08,t)));
  dust.style.transform='scale('+(1+.016*t+.14*ease(10.95,12.44,t))+') rotate('+(-1.8+.32*t)+'deg)';
  cy=h*((small?.412:.358)+(.43-(small?.412:.358))*ease(14.93,16.13,t));
  if(c)c.clearRect(0,0,w,h);
  if(c)c.globalCompositeOperation='lighter';
  if(c&&t<17.54){
    if(t<16.19)depth(t,ease(.53,1.9,t)*(1-ease(15.1,16.19,t)));
    gravity(t);
    dawn(t);
    const spark=ease(.06,.94,t)*(1-ease(1.4,3.3,t));
    const a=spark+.26*ease(1.32,4.76,t)*(1-ease(5,6.3,t))+ease(4.26,5.54,t)*(1-ease(5.9,7.42,t))+join;
    const r=unit*(.022+.062*spark+.34*flash+.37*light+.27*join);
    glow(flare,cx,cy,r*1.6,a*.91);
    glow(warm,cx,cy,w*.92,(flash+light+join)*.69,1.4+flash);
    glow(flare,cx,cy,w*.63,a*.54,unit*.021);
    sun(cx,cy,min(68,r*.58),a);
  }
  constellation(t);
  if(c&&t>15.68)afterlight(t);
}
function stop(){
  removeEventListener('resize',resize);
  field.width=field.height=1;
  gas=stars=null;
}
window.firstLight={start,paint,stop,duration,arrival,assembly,prismProgress};
})();

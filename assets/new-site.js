// Navigation and progressive enhancement. All content lives in index.html.
(() => {
'use strict';
const $ = (selector, root=document) => root.querySelector(selector);
const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const html = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const routes = {
  home:'Software & Product Developer', websites:'Websites', newsletters:'HTML Newsletters',
  'work-samples':'Work Samples', certificates:'Certificates', services:'Services', about:'About', contact:'Contact', galaxies:'Tool galaxies'
};
const legacy = {top:'home', work:'websites', mail:'newsletters', samples:'work-samples',
  capabilities:'services', 'about/certificates':'certificates',credentials:'certificates', experience:'about/experience'};
const store = (type, key, value) => {
  try {
    if (value===undefined) return window[type].getItem(key);
    window[type].setItem(key,value);
  } catch {} // Private modes can disable web storage.
};
const symbol = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const menu = $('.menu');
function toggleMenu(state) {
  menu.setAttribute('aria-expanded', String(state));
  $('.bar').classList.toggle('expanded', state);
}
menu.onclick = () => {
  const open=menu.getAttribute('aria-expanded')==='false';
  toggleMenu(open);
  if(open)$('#nav a').focus({preventScroll:true});
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true') {
    toggleMenu(false);menu.focus();
  }
});
document.addEventListener('click',e=>{if(!e.target.closest('.bar')) toggleMenu(false)});
$('.bar').addEventListener('focusout',e=>{if(e.relatedTarget && !e.relatedTarget.closest('.bar'))toggleMenu(false)});
$('.skip-link').onclick=e=>{e.preventDefault();$('#main').focus()};
const clock = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'});
function updateTime(){
 const el=$('#local-time'),value=clock.format(new Date())+' PHT';
 if(el.textContent!==value)el.textContent=value;
}
updateTime();
setInterval(updateTime, 15000);

// Links work on an ordinary HTTP request. In the enhanced view, navigation
// changes only the active section, keeping the player and canvases alive.
const searchPages=window.portfolioPages||{};
const pathKeys=new Map(Object.entries(searchPages).map(([key,item])=>[new URL(item.page.url).pathname.slice(1),key]));
const linked=new Map(all('a[data-route]').map(a=>[a.dataset.route,a.getAttribute('href')]));
const schema=$('#profile-data'),graph=JSON.parse(schema.textContent);
for(const [key,path] of linked){
  if(path!=='./'&&!path.includes('#'))pathKeys.set(path.replace(/\.html$/,''),key);
}
const pathKey=()=>pathKeys.get(location.pathname.split('/').pop().replace(/\.html$/,''))||'home';
const keyOf=a=>a.dataset.route||a.hash.slice(1);
const address=key=>location.protocol==='file:'?'#'+key:linked.get(key)||'#'+key;
function updateSearch(route,part){
  const record=searchPages[route+'/'+part]||searchPages[route]||searchPages.home;
  if(!record){document.title=routes[route]+' — Reny T. Dura Jr.';return}
  const {page}=record;
  document.title=route==='galaxies'?'Tool galaxies — Reny T. Dura Jr.':page.name;
  if(graph['@graph'].at(-1).url===page.url)return;
  $('link[rel="canonical"]').href=page.url;
  $('meta[property="og:url"]').content=page.url;
  for(const tag of all('meta[property="og:title"],meta[name="twitter:title"]'))tag.content=page.name;
  for(const tag of all('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]'))tag.content=page.description;
  graph['@graph'][graph['@graph'].length-1]=page;
  schema.textContent=JSON.stringify(graph);
}
const catalogue=$('.paths');
const paths=all('.path',catalogue);
const serviceHeading=$('#services-title');
function showService(part,focus){
  const selected=paths.find(item=>item.id==='services/'+part)||paths[0];
  const record=searchPages['services/'+part];
  if(record)serviceHeading.textContent=record.heading;
  else serviceHeading.innerHTML='How I can <em>help</em>';
  for(const item of paths){
    const shown=item===selected;
    item.classList.toggle('chosen',shown);
    const link=$('h2 a',item);
    link.setAttribute('aria-expanded',String(shown));
    if(shown&&part)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    $('.service-copy',item).hidden=!shown;
  }
  const control=$('h2 a',selected);
  if(focus)control.focus({preventScroll:true});
  // On a phone, show the service chosen in search directly below the
  // page heading. Keep tab order and arrow-key order the same.
  if(!focus){
    paths.sort((a,b)=>a.dataset.position-b.dataset.position);
    if(part&&innerWidth<=800)paths.unshift(...paths.splice(paths.indexOf(selected),1));
    catalogue.append(...paths);
  }
  if(part&&focus&&innerWidth<=800){
    const rect=control.getBoundingClientRect();
    if(rect.top<$('.mast').offsetHeight||rect.bottom>innerHeight*.58)control.scrollIntoView({block:'start'});
  }
}
paths.forEach((item,i)=>{
  item.dataset.position=i;
  const link=$('h2 a',item),panel=$('.service-copy',item);
  panel.id='service-panel-'+i;
  link.setAttribute('aria-controls',panel.id);
  link.onkeydown=e=>{
    const i=paths.indexOf(item);
    const n={ArrowDown:(i+1)%paths.length,ArrowUp:(i+paths.length-1)%paths.length,Home:0,End:paths.length-1}[e.key];
    if(!Number.isInteger(n)){
      if(e.key===' '){e.preventDefault();link.click()}
      return;
    }
    e.preventDefault();
    // Arrow keys preview the next panel without filling browser history.
    history.replaceState(null,'',address(paths[n].id));
    navigate();
  };
});

// Page content stays in the document. Each selector references an existing article.
const galleries=new Map();
const viewer=$('#viewer'),screen=$('#screen');
const pocket=matchMedia('(max-width:850px), (max-height:540px) and (max-width:1024px)');
function viewportSwitch(root){
  const group=$('.display-switch',root);
  const box=$('.mail-paper,#screen',root);
  // Show the full desktop viewport even in a narrow frame.
  const fit=()=>{
    const email=root!==viewer || root.dataset.kind==='email';
    const scale=Math.min(1,box.clientWidth/(email?660:1240))||1;
    box.style.setProperty('--fit',scale);
    box.classList.toggle('scaled',scale<.999);
  };
  new ResizeObserver(fit).observe(box);
  group.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
    fit();
    all('button',group).forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    root.classList.toggle('narrow',btn.matches('.phone-view'));
    if(root===viewer && viewer.open && viewer.hasAttribute('data-tour')){
      setZoom(false);readPage(pageNo);
    }
  });
  // Preserve an explicit choice on rotation, otherwise follow the device.
  let manual=false;
  group.addEventListener('click',e=>{if(e.isTrusted)manual=true});
  if(root===viewer)root.addEventListener('close',()=>{manual=false});
  const adapt=()=>{
    if(!manual)$(pocket.matches?'.phone-view':'.wide-view',group).click();
  };
  pocket.addEventListener('change',adapt);
  adapt();
}
function createFrame(url,title,isMail){
  const f=document.createElement('iframe');
  f.title=title+' preview';f.referrerPolicy='no-referrer';
  if(isMail)f.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
  f.src=url;
  return f;
}
function revealChoice(box,btn){
  if(!box.isConnected || !btn.offsetWidth)return;
  const x=btn.offsetLeft-(box.clientWidth-btn.offsetWidth)/2;
  const y=btn.offsetTop-(box.clientHeight-btn.offsetHeight)/2;
  if(box.scrollWidth>box.clientWidth+2)box.scrollLeft=x;
  if(box.scrollHeight>box.clientHeight+2)box.scrollTop=y;
}
function gallery(root){
  const kind=root.dataset.gallery,allItems=all('.exhibit',root);
  const strip=$('.switches',root),filters=all('[data-filter]',root);
  let selected=null,items=allItems;
  const choices=allItems.map((item,i)=>{
    const title=item.dataset.choice||$('h2',item).textContent;
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label',title);
    const image=$('img',item).cloneNode(false);
    image.alt='';image.loading='lazy';image.decoding='async';
    if(kind==='award')image.src=image.getAttribute('src').replace('proof/','proof/thumb/');
    const label=document.createElement('span');label.textContent=title;
    if(item.dataset.shortTitle){
      const short=document.createElement('span');
      short.className='compact-title';short.textContent=item.dataset.shortTitle;
      label.className='full-title';
      button.append(image,label,short);
    }else if(kind==='tour')button.append(label);
    else button.append(image,label);
    if(kind==='email')button.insertAdjacentHTML('beforeend',symbol('next'));
    strip.append(button);
    item.hidden=true;
    button.onclick=()=>select(item);
    button.onkeydown=e=>{
      const step=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
      if(!step && e.key!=='Home' && e.key!=='End')return;
      e.preventDefault();
      select(e.key==='Home'?items[0]:e.key==='End'?items.at(-1):adjacent(step));
      choices[allItems.indexOf(selected)].focus({preventScroll:true});
    };
    if(kind==='email')viewportSwitch($('.inbox',item));
    return button;
  });
  const compact=document.createElement('select');
  if(kind==='sample'||kind==='award'||kind==='tour'){
    compact.className='compact-index';
    compact.setAttribute('aria-label',strip.getAttribute('aria-label'));
    strip.after(compact);
    compact.onchange=()=>select(items[compact.selectedIndex]);
  }
  const adjacent=step=>items[(items.indexOf(selected)+step+items.length)%items.length];
  function select(item,animate=true){
    if(!item)return;
    const poster=$('img',item);
    if(poster)poster.decoding='async';
    const direction=allItems.indexOf(selected)>allItems.indexOf(item)?-1:1;
    const prev=selected;
    const morph=animate && !reduce.matches && !paused && prev!==item;
    selected=item;
    allItems.forEach((row,i)=>{
      row.hidden=row!==item;
      choices[i].hidden=!items.includes(row);
      choices[i].setAttribute('aria-pressed',String(row===item));
    });
    if(kind==='email'){
      if(prev && prev!==item)$('iframe',prev)?.remove();
      if(!$('iframe',item)){
        const paper=$('.mail-paper',item),link=$('a',paper);
        const f=createFrame(link.href,$('h2',item).textContent,true);
        link.hidden=true;paper.append(f);
      }
    }
    const idx=items.indexOf(item);
    if(compact.isConnected){
      if(items!==compact.catalog){
        compact.replaceChildren(...items.map(it=>new Option(it.dataset.choice||$('h2',it).textContent)));
        compact.catalog=items;
      }
      compact.selectedIndex=idx;
    }
    if($('.position',root))$('.position',root).textContent=(idx+1)+' / '+items.length;
    if(kind==='website')root.closest('.page').toggleAttribute('data-app',!!item.dataset.system);
    root.dataset.world=item.dataset.tone;
    html.dataset.world=item.dataset.tone;
    const currentBtn=choices[allItems.indexOf(item)];
    revealChoice(strip,currentBtn);
    if(morph){
      const image=$('.media,.inbox',item);
      image.getAnimations().forEach(animation=>animation.cancel());
      image.animate([
        {opacity:0,transform:'perspective(1300px) translateZ(-48px) rotateY('+(-4*direction)+'deg)'},
        {opacity:1,transform:'none'}
      ],{duration:540,easing:'cubic-bezier(.17,.64,.22,1)'});
      $('.info',item).animate([{opacity:0,transform:'translateY(13px)'},{opacity:1,transform:'none'}],{duration:545});
      if(innerWidth<801 && (kind==='award'||kind==='sample') && image.getBoundingClientRect().bottom<120)root.scrollIntoView({block:'start'});
    }
  }
  function filter(key,animate=false){
    const specific=allItems.find(item=>item.id==='work-samples/'+key);
    const group=specific || !filters.some(b=>b.dataset.filter===key)?'all':key;
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===group)));
    items=group==='all'?allItems:allItems.filter(it=>it.dataset.group===group);
    select(specific||items[0],animate);
  }
  filters.forEach(button=>button.onclick=()=>{
    const key=button.dataset.filter;
    history.replaceState(null,'','#'+root.closest('.page').id+(key==='all'?'':'/'+key));
    filter(key,true);
  });
  all('[data-step]',root).forEach(btn=>btn.onclick=()=>select(adjacent(+btn.dataset.step)));
  const stage=$('.galleries',root);
  let origin;
  stage.addEventListener('touchstart',e=>{origin=e.touches.length===1?e.touches[0]:null},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!origin || kind==='email')return;
    const dx=e.changedTouches[0].clientX-origin.clientX,dy=e.changedTouches[0].clientY-origin.clientY;
    if(Math.abs(dx)>70 && Math.abs(dx)>Math.abs(dy)*2)select(adjacent(dx>0?-1:1));
    origin=null;
  },{passive:true});
  return part=>{
    if(kind==='website' && part)select(allItems.find(item=>item.dataset.system===part)||selected||allItems[0],false);
    else if(kind==='email' && !part)select(selected||allItems[0],false);
    else if(!selected || part || filters.length)filter(part);
    else select(selected,false);
  };
}
const studies=new Map(all('[data-study]').map(study=>[study.dataset.study,study]));
for(const root of all('[data-gallery]')){
  const key=root.dataset.study?'websites/'+root.dataset.study:root.closest('.page').id;
  galleries.set(key,gallery(root));
}
let study=null,studyScreens=[];
viewportSwitch(viewer);
const zoom=$('#zoom'),paging=$('.paging',viewer),links=$('.viewer-links',viewer);
let pages=[],pageNo=0,docName='',inTour=false;
function setZoom(large){
  viewer.classList.toggle('zoomed',large);
  zoom.setAttribute('aria-pressed',String(large));
  zoom.innerHTML=symbol('zoom')+(large?' Fit':' Zoom');
  screen.style.removeProperty('--paper-size');
  screen.scrollTo(0,0);
}
function readPage(index){
  pageNo=(index+pages.length)%pages.length;
  const img=document.createElement('img');
  img.src=inTour&&viewer.classList.contains('narrow')?studyScreens[pageNo].dataset.phone:pages[pageNo];
  if(inTour){
    const shot=studyScreens[pageNo];
    $('#viewer-title').textContent=study.dataset.title+' · '+shot.closest('article').dataset.choice;
    img.alt=$('img',shot).alt;
  }else img.alt=docName+' · Page '+(pageNo+1);
  screen.replaceChildren(img);
  $('.position',paging).textContent=(pageNo+1)+' / '+pages.length;
  screen.scrollTo(0,0);
}
// Anchor zoom on the point between the fingers. The title, close button,
// and controls stay put while the document scrolls under them.
function paperAnchor(x,y){
  const img=$('img',screen),r=img.getBoundingClientRect();
  const ratio=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
  const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
  return {u:(x-r.left-r.width/2)/w+.5,v:(y-r.top-r.height/2)/h+.5,w};
}
function sizePaper(point,width,x,y){
  const img=$('img',screen),box=screen.getBoundingClientRect();
  const target=Math.max(screen.clientWidth,Math.min(screen.clientWidth*4,width));
  if(!viewer.classList.contains('zoomed'))setZoom(true);
  screen.style.setProperty('--paper-size',target+'px');
  screen.scrollLeft=point.u*img.offsetWidth-(x-box.left);
  screen.scrollTop=point.v*img.offsetHeight-(y-box.top);
}
function togglePaper(x,y){
  const img=$('img',screen);
  if(viewer.classList.contains('zoomed')){setZoom(false);return}
  if(!pocket.matches||!img?.naturalWidth){setZoom(true);return}
  const box=screen.getBoundingClientRect();
  x??=box.left+box.width/2;y??=box.top+box.height/2;
  sizePaper(paperAnchor(x,y),box.width*(box.width>box.height?1.38:2.35),x,y);
}
zoom.onclick=()=>togglePaper();
let fingers=null,single=null,previousTap=null;
function pair(touches){
  const [a,b]=touches;
  return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
    distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
}
screen.addEventListener('touchstart',e=>{
  if(!pocket.matches||!$('img',screen)?.naturalWidth)return;
  const touches=e.touches;
  if(touches.length===1){
    single={x:touches[0].clientX,y:touches[0].clientY,at:e.timeStamp};
  }else{
    single=previousTap=null;
    const {x,y,distance}=pair(touches);
    fingers={anchor:paperAnchor(x,y),distance};
    if(e.cancelable)e.preventDefault();
  }
},{passive:false});
screen.addEventListener('touchmove',e=>{
  if(!fingers||e.touches.length<2)return;
  if(e.cancelable)e.preventDefault();
  const {x,y,distance}=pair(e.touches);
  const width=fingers.anchor.w*distance/fingers.distance;
  if(width<=screen.clientWidth*1.02)setZoom(false);
  else sizePaper(fingers.anchor,width,x,y);
},{passive:false});
screen.addEventListener('touchend',e=>{
  if(fingers){fingers=single=null;return}
  if(!single||e.touches.length)return;
  const {clientX:x,clientY:y}=e.changedTouches[0],dx=x-single.x,dy=y-single.y;
  const quick=e.timeStamp-single.at<500;
  single=null;
  if(quick&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6&&pages.length>1&&!viewer.classList.contains('zoomed')){
    previousTap=null;readPage(pageNo+(dx<0?1:-1));return;
  }
  if(!quick||Math.hypot(dx,dy)>14)return;
  if(previousTap&&e.timeStamp-previousTap.at<330&&Math.hypot(x-previousTap.x,y-previousTap.y)<38){
    previousTap=null;togglePaper(x,y);
  }else previousTap={x,y,at:e.timeStamp};
},{passive:true});
screen.addEventListener('touchcancel',()=>{fingers=single=previousTap=null});
screen.addEventListener('dblclick',e=>{
  if(e.target.tagName==='IMG'&&!e.sourceCapabilities?.firesTouchEvents&&!previousTap)togglePaper(e.clientX,e.clientY);
});
let paperWidth=0;
new ResizeObserver(()=>{
  if(screen.clientWidth&&paperWidth&&screen.clientWidth!==paperWidth&&pages.length)setZoom(false);
  paperWidth=screen.clientWidth;
}).observe(screen);
all('[data-step]',paging).forEach(btn=>btn.onclick=()=>readPage(pageNo+Number(btn.dataset.step)));
viewer.onkeydown=e=>{
  if(pages.length>1 && ['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();readPage(pageNo+(e.key==='ArrowRight'?1:-1));
  }
};
// Start a new browsing context for every live visit or restart. The site
// retains control of its own intro and navigation within that window.
const restartProject=$('#restart-project');
let liveTarget=null;
function launchProject(){
  if(!liveTarget)return;
  const frame=createFrame(liveTarget,docName,false);
  frame.title=docName+' live website';
  frame.allowFullscreen=true;
  viewer.dataset.live='loading';
  frame.addEventListener('load',()=>{
    if(screen.contains(frame))viewer.dataset.live='ready';
  },{once:true});
  screen.replaceChildren(frame);
}
restartProject.onclick=launchProject;
function preview(link){
  const row=link.closest('article'),kind=link.dataset.preview;
  inTour=kind==='tour';
  viewer.toggleAttribute('data-tour',inTour);
  const paper=inTour||kind==='sample'||kind==='award';
  docName=kind==='demo'?link.dataset.title+' · Interactive demo':$('h2',row).textContent;
  $('#viewer-title').textContent=docName;
  viewer.dataset.kind=inTour?'sample':kind;
  setZoom(false);
  zoom.hidden=!paper;$('.display-switch',viewer).hidden=paper&&!inTour;
  $(pocket.matches?'.phone-view':'.wide-view',viewer).click();
  links.replaceChildren();pages=[];
  // On GitHub Pages, the restaurant and the portfolio share a host.
  // Only relative links point to bundled previews.
  const live=kind==='website' && link.matches('a[href^="https://"]');
  restartProject.hidden=!live;
  delete viewer.dataset.live;
  liveTarget=null;
  if(kind==='demo'){
    const frame=createFrame(link.href,docName,false);
    frame.setAttribute('sandbox','allow-scripts');
    screen.replaceChildren(frame);
    const info=document.createElement('span');
    info.textContent='Fictional data · Closing resets your changes';
    links.append(info);
  }else if(inTour){
    study=link.closest('[data-study]');
    studyScreens=all('[data-preview=tour]',study);
    pages=studyScreens.map(a=>a.href);
    readPage(studyScreens.indexOf(link));
    const note=document.createElement('span');
    note.textContent='Fictional data';
    links.append(note,$('[data-window]',study).cloneNode(true));
  }else if(paper){
    pages=kind==='award'?[link.href]:all('.file-pages a',row).map(a=>a.href);
    readPage(0);
  }else if(live){
    liveTarget=link.href;
    launchProject();
  }else{
    screen.replaceChildren(createFrame(link.href,docName,kind==='email'));
    if(kind==='website')$('#viewer-title').textContent=docName+' · Local preview';
  }
  paging.hidden=pages.length<2;
  if(kind==='website'){
    const visit=$('.links a[href^="https://"]',row);
    const external=document.createElement('a');
    external.href=visit.href;external.target='_blank';external.rel='noopener noreferrer';
    external.innerHTML=(live?'Visit site':'Open live site')+symbol('out');
    links.append(external);
  }else if(kind!=='demo'){
    for(const a of all('.links a:not([data-preview])',row))links.append(a.cloneNode(true));
  }
  if(kind==='sample'||kind==='email'){
    const open=document.createElement('a');
    open.href=kind==='sample'?$('.download',row).href:link.href;
    open.target='_blank';open.rel='noopener noreferrer';
    open.innerHTML=(kind==='sample'?'Open PDF':'Open HTML')+symbol('out');
    links.append(open);
  }
  viewer.showModal();$('#close').focus({preventScroll:true});
}
window.addEventListener('message',event=>{
  if(event.data==='close-portfolio-demo' && viewer.open && viewer.dataset.kind==='demo'
    && event.source===$('iframe',screen)?.contentWindow)viewer.close();
});
$('#close').onclick=()=>viewer.close();
viewer.onclose=()=>{
  if(inTour && !$('#websites').hidden && !study.hidden){
    const pick=$('.compact-index',study);
    if(pick.selectedIndex!==pageNo){
      pick.selectedIndex=pageNo;pick.onchange();
      studyScreens[pageNo].focus({preventScroll:true});
    }
  }
  inTour=false;study=null;studyScreens=[];pages=[];viewer.removeAttribute('data-tour');
  fingers=single=previousTap=null;
  liveTarget=null;delete viewer.dataset.live;screen.replaceChildren();
};
viewer.onclick=e=>{
  const r=viewer.getBoundingClientRect();
  if(e.target===viewer && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))viewer.close();
};
all('[data-preview]').forEach(a=>a.onclick=e=>{
  if(!viewer.showModal || e.metaKey || e.ctrlKey || e.shiftKey)return;
  e.preventDefault();preview(a);
});
// Live sites with frame restrictions need their own top-level document.
// This also covers the launch link in the desktop and phone preview dialog.
document.addEventListener('click',e=>{
  const link=e.target.closest('a[data-window="popup"]');
  if(!link||e.defaultPrevented||pocket.matches||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const width=Math.round(Math.min(window.screen.availWidth*.93,1440));
  const height=Math.round(Math.min(window.screen.availHeight*.90,960));
  const left=Math.round((window.screen.availWidth-width)/2);
  const top=Math.round((window.screen.availHeight-height)/2);
  window.open(link.href,'_blank','noopener,noreferrer,popup,width='+width+',height='+height+',left='+left+',top='+top);
});
function topic(part,focus=false){
  const articles=all('.chapters>article');
  const active=articles.find(a=>a.id==='about/'+part)||articles[0];
  articles.forEach(a=>a.hidden=a!==active);
  all('.topic-link').forEach(a=>{
    if(a.hash==='#'+active.id)a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  });
  if(focus){
    if(!reduce.matches && !paused)active.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:540});
    const title=$('h2',active);title.tabIndex=-1;title.focus({preventScroll:true});
    // A sticky tab bar can already be pinned over a scrolled chapter.
    active.parentElement.scrollIntoView({block:'start',behavior:reduce.matches||paused?'instant':'smooth'});
  }
}
// Inquiry builder. A locally generated draft goes nowhere until a visitor chooses a link.
const form=$('#brief'), draft=$('#draft'), service=$('#service');
const required=all('[required]',form);
function flag(field,invalid){
  const note=$('#'+field.id+'-error');
  note.hidden=!invalid;
  if(invalid){
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby',note.id);
  }else{
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}
form.addEventListener('input',e=>{
  if(e.target.matches('[aria-invalid]')&&e.target.value.trim())flag(e.target,false);
});
function editBrief(){
  required.forEach(field=>flag(field,false));
  draft.hidden=true;form.hidden=false;
  $('#copied').textContent='';
}
form.onsubmit=e=>{
  e.preventDefault();
  const invalid=required.filter(field=>!field.value.trim());
  required.forEach(field=>flag(field,invalid.includes(field)));
  if(invalid.length){
    invalid[0].focus();
    invalid[0].scrollIntoView({block:'center',behavior:'instant'});
    return;
  }
  const topic=service.selectedOptions[0].textContent;
  const name=$('#visitor').value.trim(), need=$('#need').value.trim(), timeline=$('#timeline').value.trim();
  const subject=topic+' — '+name;
  const lead={
    app:'I’d like to discuss a web app or AI feature for my team.',
    va:'I’m looking for a virtual assistant.',
    ads:'I’d like to discuss my Google or Amazon Ads campaigns.',
    web:'I’m interested in a website project.',
    email:'I’d like to discuss an HTML email project.',
    crm:'I’m looking for help with lead generation and CRM management.',
    finance:'I’m interested in bookkeeping support.',
    support:'I’m looking for help with customer support.',
    hire:'I’d like to discuss a full-time role with you.'
  };
  const message=['Hi Reny,','',lead[service.value],'',need,'','Timeline: '+timeline,'','Best,',name].join('\n');
  $('#message').textContent=message;
  const to='durareny4@gmail.com';
  $('#app-link').href='mailto:'+to+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message);
  $('#gmail-link').href='https://mail.google.com/mail/?'+new URLSearchParams({view:'cm',fs:'1',to,su:subject,body:message});
  form.hidden=true;draft.hidden=false;$('h2',draft).focus();
};
form.noValidate=true;
$('#edit').onclick=()=>{editBrief();service.focus()};
$('#copy').onclick=async()=>{
  const text=$('#message'), status=$('#copied');
  try { await navigator.clipboard.writeText(text.textContent);status.textContent='Message copied.' }
  catch{
    const selection=window.getSelection();selection.selectAllChildren(text);
    let copied=false;
    try{copied=document.execCommand('copy')}catch{}
    status.textContent=copied?'Message copied.':'Message selected. Use your device’s Copy command.';
  }
};

// The same canvas travels from a modal opening into the landing scene.
// Lazy loading keeps direct project links independent of the WebGL bundle.
const stage=$('.stage'),emblem=$('.emblem'),canvas=$('#prism'),opening=$('#opening'),pause=$('.pause');
let model,loading,fallback=false,activeFrame=0,visible=true,paused=false,last=0,elapsed=0,started=0;
const {duration:filmLength,assembly,arrival}=window.firstLight||{};
const track=$('#opening .track');
let filmFrame=0,heldAt=null,screenSize=0,limit=1440,slow=0;
const filmTime=(now=performance.now())=>Math.max(0,((heldAt??now)-started)*.001);
const jewels=all('.jewel'),pauseAll=$('.pause-all');
let orbitTime=0;
const hover=matchMedia("(hover:hover)");
const narrowOrbit=matchMedia("(max-width:490px), (max-height:540px) and (max-width:1024px)");
const seed=jewels.map((_,i)=>({
  phase:Math.random()*Math.PI*2, speed:.18+Math.random()*.23,
  angle:i*2*Math.PI/7-1.42, skew:.19*(Math.random()-.5),
  axis:.395+.014*Math.random(), lift:.345+.024*Math.random()
}));
function orbit(t){
 return jewels.map((a,i)=>{
   // Distinct eccentricities, inclinations, depth and phases. Bounded
   // angular drift keeps adjacent targets separate for keyboard and touch.
   const {phase,speed,angle,skew,axis,lift}=seed[i];
   const u=t*speed+phase;
   const wander=skew+.122*Math.sin(u*.71)+.036*Math.cos(u*1.37);
   const theta=angle+t*.067+(narrowOrbit.matches?.32:.86)*wander;
   const z=.87*Math.cos(theta+phase)+.24*Math.sin(u);
   const x=(axis+.018*Math.cos(u))*Math.cos(theta);
   const y=(lift+.015*Math.sin(u*.83))*Math.sin(theta)-x*.105+.013*Math.sin(1.4*u);
   const size=.045+.0065*z+.0016*Math.sin(u);
   const above=y<-.198;
   if(above!==a.above){
     a.above=above;
     a.style.setProperty('--offset',above?'calc(-100% - max(35px, 8.7cqw))':'0px');
     if(t>0&&!reduce.matches)$('.jewel-name',a).animate([{opacity:0},{opacity:1}],{duration:175});
   }
   a.style.setProperty('--x',(50+x*100).toFixed(3)+'%');
   a.style.setProperty('--y',(50+y*100).toFixed(3)+'%');
   a.style.setProperty('--size',(size/.044).toFixed(3));
   return [x,y,size,z,phase];
 });
}
orbit(0);
window.addEventListener('resize',()=>{limit=1440;slow=0;resizeModel();if(!opening.open)orbit(orbitTime)});
function resizeModel(){
  const phone=matchMedia('(max-width: 800px)').matches;
  const dpr=Math.min(devicePixelRatio,phone?1.75:1.65);
  screenSize=Math.min(limit,phone?650:1440,Math.ceil(emblem.offsetWidth*dpr));
}
new ResizeObserver(resizeModel).observe(emblem);
function shouldDraw(){
  return (model || fallback || loading) && !document.hidden && !reduce.matches && (opening.open ? filmTime()>=assembly :
    (!html.dataset.effect && html.dataset.page==='home' && visible && !paused && !viewer.open));
}
function wake(){
  if(!shouldDraw()){
    cancelAnimationFrame(activeFrame);activeFrame=0;last=0;
  }else if(!activeFrame){
    activeFrame=requestAnimationFrame(frame);
  }
}
function frame(now){
  activeFrame=0;
  if(!shouldDraw())return;
  const diff=last?now-last:0;
  if(!last||diff>=1000/40-1){
    const floor=innerWidth<=850?390:660;
    if(diff>49 && ++slow>9 && limit>floor){
      limit=Math.max(floor,Math.round(screenSize*.79));slow=0;resizeModel();
    }
    last=now;
    if(!opening.open)elapsed+=Math.min(diff,90)*.001;
    const progress=opening.open?window.firstLight.prismProgress(filmTime(now)):1;
    if(screenSize>0){
      if(!opening.open && !moving && !$('.jewel:focus-visible, .jewel:active') && !(hover.matches && $('.jewel:hover')))orbitTime+=Math.min(diff,90)*.001;
      if(!opening.open)window.flight.preview(now);
      const locations=opening.open?null:orbit(orbitTime);
      model?.draw(elapsed,progress,screenSize,locations);
      if(model && window.buildPrism)emblem.classList.add('live');
    }
  }
  wake();
}
const visibility=new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;wake()});
visibility.observe(emblem);
document.addEventListener('visibilitychange',wake);
new MutationObserver(wake).observe(viewer,{attributes:true,attributeFilter:['open']});
canvas.addEventListener('webglcontextlost',()=>{
  model=null;fallback=true;emblem.classList.remove('live');wake();
});
function loadScene(){
  if(loading || reduce.matches || html.dataset.effect)return;
  loading=true;
  if('transferControlToOffscreen' in canvas && window.Worker && location.protocol!=='file:'){
    try{
      const worker=new Worker('assets/prism.js');
      const offscreen=canvas.transferControlToOffscreen();
      let busy=false;
      const unavailable=()=>{
        worker.terminate();
        model=null;fallback=true;emblem.classList.remove('live');wake();
      };
      worker.onmessage=({data})=>{
        if(data==='ready'){
          model={draw(...params){
            if(!busy){busy=true;worker.postMessage(params)}
          }};
          pause.hidden=false;resizeModel();wake();
        }else if(data==='painted'){
          busy=false;
          if(!reduce.matches && (!paused || opening.open))emblem.classList.add('live');
        }else unavailable();
      };
      worker.onerror=unavailable;
      worker.postMessage({canvas:offscreen},[offscreen]);
      return;
    }catch{} // Incompatible browsers can render on the main thread.
  }
  const tag=document.createElement('script');
  tag.src='assets/prism.js';
  tag.onload=()=>{
    try{ model=window.buildPrism(canvas) } catch {model=null}
    fallback=!model;pause.hidden=false;resizeModel();wake()
  };
  tag.onerror=()=>{fallback=true;wake()};
  document.head.append(tag);
}
pauseAll.onclick=pause.onclick=()=>{
  finishHeader();paused=!paused;
  pause.classList.toggle('paused',paused);
  html.classList.toggle('paused',paused);
  pauseAll.textContent=pause.title=paused?'Resume motion':'Pause motion';
  pause.setAttribute('aria-label',pause.title);
  wake();
};
function enterHome(automatic){
  if(reduce.matches)return;
  if(automatic && !store('sessionStorage','rd-opening'))startIntro();
  loadScene();wake();
}
// The existing score runs continuously between pages. Use the same
// clock as the prism when permission or buffering delays its first frame.
const score=$('#score'),sounds=all('.sound');
const roomLevel=.135,openingLevel=.255;
let enabled=store('localStorage','rd-music')!=='off';
let blocked=false,alignScore=false,levelFrame=0,attempt=0,inviteTimer;
score.volume=roomLevel;
function setLevel(level,ms=0){
  cancelAnimationFrame(levelFrame);
  const from=score.volume,at=performance.now();
  if(!ms||score.paused||from===level||document.hidden){score.volume=level;return}
  function fade(now){
    const t=Math.max(0,Math.min(1,(now-at)/ms));
    score.volume=from+(level-from)*t*t*(3-2*t);
    if(t<1)levelFrame=requestAnimationFrame(fade);
  }
  levelFrame=requestAnimationFrame(fade);
}
function reflectMusic(){
  const state=enabled && !score.paused && !score.error;
  for(const button of sounds){
    const prompt=blocked && enabled && !state && opening.open && opening.contains(button);
    const label=state?'Sound on':prompt?'Tap for sound':'Sound off';
    button.toggleAttribute('data-invite',prompt);
    button.setAttribute('aria-label',prompt?'Play intro music':label);button.title=label;
    button.setAttribute('aria-pressed',String(state));
    $('.sound-label',button).textContent=label;
  }
}
// Some static hosts send the entire MP3 without range support. Once the
// download is idle, reuse the cached file as a seekable source for a late tap.
let preparingScore=false;
async function prepareCue(){
  if(preparingScore||!blocked||!enabled||!opening.open||!score.paused||
    score.networkState!==HTMLMediaElement.NETWORK_IDLE||!score.readyState||
    !/^https?:/.test(score.currentSrc)||score.seekable.length&&score.seekable.end(0)>=filmLength)return;
  preparingScore=true;
  try{
    const response=await fetch(score.currentSrc,{cache:'force-cache'});
    if(response.status!==200)return;
    const file=await response.blob();
    if(!file.size||!blocked||!enabled||!score.paused||!opening.open)return;
    score.autoplay=false;
    score.src=URL.createObjectURL(file);
  }catch{} // The original stream can still play if a cache read fails.
}
score.addEventListener('suspend',prepareCue);
score.addEventListener('canplay',prepareCue);
function alignToScene(){
  if(!alignScore||!opening.open||!score.readyState)return;
  const cue=Math.min(filmLength,filmTime());
  if(Math.abs(score.currentTime-cue)>.12){
    try{score.currentTime=cue}catch{} // A stream without seeking may still play.
  }
}
score.onplaying=()=>{
  clearTimeout(inviteTimer);
  blocked=false;
  alignToScene();
  alignScore=false;
  reflectMusic();
};
score.onplay=score.onpause=reflectMusic;
score.onerror=()=>{blocked=false;reflectMusic()};
function playMusic(rewind=false){
  if(!enabled || document.hidden || score.error)return;
  const ticket=++attempt;
  alignScore=opening.open;
  function refused(error){
    if(ticket!==attempt||!enabled)return;
    // Native autoplay can still start as the first audio buffer arrives.
    // Avoid briefly showing a play invitation as the control turns into mute.
    if(error?.name==='NotAllowedError' && opening.open){
      clearTimeout(inviteTimer);
      inviteTimer=setTimeout(()=>{
        if(ticket!==attempt||!enabled||!opening.open||!score.paused||score.error)return;
        blocked=true;reflectMusic();prepareCue();
      },390);
    }
    reflectMusic();
  }
  try{
    if(rewind && score.currentTime>0)score.currentTime=0;
    else alignToScene();
    // A gesture must reach play() synchronously, including on touch devices.
    score.play()?.catch(refused);
  }catch(error){refused(error)}
}
sounds.forEach(btn=>btn.onclick=()=>{
  enabled=score.paused;
  store('localStorage','rd-music',enabled?'on':'off');
  if(enabled)playMusic();
  else {attempt++;blocked=false;score.autoplay=false;score.pause()}
  reflectMusic();
});
function unlock(e){
  if(!enabled||!score.paused||e.target.closest?.('.sound,.replay'))return;
  playMusic();
}
document.addEventListener('pointerdown',unlock,{passive:true});
document.addEventListener('touchend',unlock,{passive:true});
document.addEventListener('keydown',unlock);
document.addEventListener('click',unlock);
document.addEventListener('visibilitychange',()=>{
  if(opening.open){
    opening.classList.toggle('sleeping',document.hidden);
    if(document.hidden){
      heldAt=performance.now();
      cancelAnimationFrame(filmFrame);
    }else if(heldAt!==null){
      started+=performance.now()-heldAt;
      heldAt=null;
      filmFrame=requestAnimationFrame(runIntro);
    }
  }
  if(document.hidden){attempt++;score.autoplay=false;score.pause()}
  else if(enabled)playMusic();
});
reflectMusic();

// The light on the lower edge of the bar leads the navigation into view.
// Interrupting the shot immediately leaves every link in its final position.
const mast=$('.mast');
function finishHeader(){mast.classList.remove('arriving')}
mast.addEventListener('pointerdown',finishHeader);
mast.addEventListener('focusin',finishHeader);
mast.addEventListener('animationend',e=>{
  if(e.animationName==='rail-light')finishHeader();
});
function revealHeader(){
  if(paused||reduce.matches||document.hidden||current!=='home')return;
  mast.classList.add('arriving');
}
function startIntro(){
  if(reduce.matches||opening.open||!opening.showModal||!window.firstLight)return;
  store('sessionStorage','rd-opening','1');
  elapsed=0;finishHeader();blocked=false;reflectMusic();
  opening.append(emblem);
  emblem.classList.remove('live');
  opening.showModal();
  $('#skip').focus({preventScroll:true});
  html.classList.add('prologue');
  window.firstLight.start();
  started=performance.now();
  heldAt=document.hidden?started:null;
  resizeModel();wake();
  setLevel(openingLevel);
  score.autoplay=enabled&&!document.hidden;
  playMusic(true);
  runIntro(started);
}
function runIntro(now){
  if(!opening.open)return;
  const t=filmTime(now);
  if(t>=filmLength){endIntro(true);return}
  filmFrame=requestAnimationFrame(runIntro);
  if(t>=assembly&&html.classList.contains('prologue')){
    html.classList.remove('prologue');
    wake();
  }
  track.style.transform='scaleX('+(t/filmLength)+')';
  if(t<assembly+1.9)emblem.style.opacity=String(Math.min(1,Math.max(0,(t-assembly-.62)/1.09)));
  else if(emblem.style.opacity!=='1')emblem.style.opacity='1';
  window.firstLight.paint(t);
  if(t>=arrival&&!opening.classList.contains('entering')){
    // Match the composited camera's last frame to the actual home position.
    const start=emblem.getBoundingClientRect();
    const end=stage.getBoundingClientRect();
    const scale=end.width/start.width*.64;
    opening.style.setProperty('--dx',(end.left+end.width/2-start.left-start.width/2)+'px');
    opening.style.setProperty('--dy',(end.top+end.height/2-start.top-start.height/2)+'px');
    opening.style.setProperty('--scale',scale);
    opening.classList.add('entering');
    setLevel(roomLevel,1200);
  }
}
function endIntro(complete=false){
  if(!opening.open)return;
  cancelAnimationFrame(filmFrame);heldAt=null;
  html.classList.remove('prologue');
  window.firstLight.stop();
  emblem.style.removeProperty('opacity');
  clearTimeout(inviteTimer);blocked=false;score.autoplay=false;alignScore=false;
  if(!complete)setLevel(roomLevel,280);
  else {setLevel(roomLevel);revealHeader()}
  opening.close();
  opening.classList.remove('sleeping','entering');
  stage.append(emblem);
  emblem.classList.remove('live');
  resizeModel();wake();

  if(current==='home')$('#home-title').focus({preventScroll:true});
}
opening.oncancel=e=>{e.preventDefault();endIntro()};
$('#skip').onclick=()=>endIntro();
$('.replay').onclick=()=>{window.scrollTo(0,0);startIntro()};
reduce.addEventListener('change',()=>{
  if(reduce.matches){moving?.skipTransition();finishHeader();endIntro();emblem.classList.remove('live')}
  else if(current==='home')loadScene();
  wake();
});


// The only source of coordinates is the current rendered link. On the way
// home the orbit is held still until the matching star is in view again.
let moving,fromPoint,portalTrip=false,version=0,retreating;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&moving)moving.skipTransition();
});
function anchor(node){
 const b=node?.getBoundingClientRect();
 if(b?.width && b.bottom>0 && b.top<innerHeight){
   return [b.left+b.width/2,b.top+b.height/2];
 }
 const logo=$('.brand img').getBoundingClientRect();
 return [logo.left+logo.width/2,logo.top+logo.height/2];
}
const jewelFor=page=>page==='galaxies'?$('.portal .tunnel'):jewels.find(a=>a.hash==='#'+page);
function transition(route,change){
 const token=++version;
 if(route==='galaxies')window.galaxies.prepare();
 // Cancel a superseded frame before the new view captures its old layers.
 if(moving)window.flight.clear();
 moving?.skipTransition();
 retreating?.style.removeProperty('view-transition-name');
 delete html.dataset.launch;
 const previous=current;
 const origin=fromPoint||(previous==='galaxies'?$('.exit-orbit .tunnel'):previous==='home'?jewelFor(route):$('.wayback',document.getElementById(previous)));
 const departure=anchor(origin);
 const via=portalTrip||route==='galaxies'||previous==='galaxies';
 const leaving=previous==='galaxies';
 fromPoint=null;portalTrip=false;
 const quiet=reduce.matches||paused;
 if(!document.startViewTransition){
   change();
   $('#main').animate?.([{opacity:0},{opacity:1}],{duration:740,easing:'ease-out'});
   return;
 }
 // Save the moving background before the new route replaces its canvas.
 // Only Home can use an orbiting navigation star as the landing point.
 const direct=!via&&previous!=='home'&&route!=='home';
 const scene=direct&&!quiet?window.scenery?.capture():null;
 const lens=previous==='contact'&&route==='home'&&!quiet?window.flight.hole:null;
 const pose=scene||lens;
 const effect=quiet?'fade':scene?'crossing':lens?'horizon':via?(leaving?'outbound':'passage'):
   previous==='home'?'depart':direct?'fade':'return';
 let arrival=departure;
 const duration=effect==='fade'?740:scene?scene.duration:lens?1200:via?1180:1000;
 html.style.setProperty('--duration',duration+'ms');
 html.style.setProperty('--origin',departure.map(n=>n+'px').join(' '));
 html.dataset.effect=effect;
 if(scene)html.dataset.launch=previous;
 if(effect!=='fade')window.flight.begin(effect);
 const retiring=(effect==='return'||pose)?document.getElementById(previous):null;
 retreating=retiring;
 if(retiring){
   const bounds=retiring.getBoundingClientRect();
   const [x,y]=pose?[pose.x,pose.y]:departure;
   html.style.setProperty('--retreat',(x-bounds.left)+'px '+(y-bounds.top)+'px');
   if(pose)html.style.setProperty('--origin',x+'px '+y+'px');
   retiring.style.viewTransitionName='retreat';
 }
 const motion=document.startViewTransition(()=>{
   if(token!==version)return;
   retiring?.style.removeProperty('view-transition-name');
   delete html.dataset.launch;
   change();
   if(route==='home')arrival=anchor(jewelFor(previous));
   else if(scene){
     arrival=window.scenery.focus();
     const [x,y]=arrival;
     // Pan the new sky out of the flight path without exposing a viewport edge.
     const shift=(v,length)=>Math.sign(length*.5-v)*Math.min(Math.abs(length*.5-v),.82*Math.min(v,length-v));
     html.style.setProperty('--bank-x',shift(x,innerWidth)+'px');
     html.style.setProperty('--bank-y',shift(y,innerHeight)+'px');
     const box=document.getElementById(route).getBoundingClientRect();
     html.style.setProperty('--approach',(x-box.left)+'px '+(y-box.top)+'px');
   }
   else if(via)arrival=leaving?anchor($('.wayback',document.getElementById(route))):[innerWidth*.5,innerHeight*.49];
   if(lens){
     const [x,y]=arrival;
     html.style.setProperty('--reach',Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+'px');
   }
   html.style.setProperty('--destination',arrival.map(n=>n+'px').join(' '));
 });
 moving=motion;
 motion.ready.then(()=>{
   if(effect!=='fade' && token===version)window.flight.animate(effect,departure,arrival,duration,pose);
 },()=>{});
 const cleanup=()=>{
   if(motion!==moving)return;
   retiring?.style.removeProperty('view-transition-name');
   delete html.dataset.launch;
   window.flight.clear();
   delete html.dataset.effect;moving=null;retreating=null;
   if(current==='home')loadScene();
   window.scenery.resume();
   wake();
 };
 motion.finished.then(cleanup,cleanup);
}
let current='';
if('scrollRestoration' in history)history.scrollRestoration='manual';
function navigate(initial=false){
  let hash=location.hash.slice(1)||pathKey();
  if(Object.hasOwn(legacy,hash)){
    hash=legacy[hash];history.replaceState(null,'',address(hash));
  }
  let [route,part]=hash.split('/');
  if(!Object.hasOwn(routes,route))route='home';
  // A wormhole visit creates the history entry. Restoring that entry
  // works on reload, Back and Forward without a second menu destination.
  if(route==='galaxies'&&!history.state?.wormhole){
    history.replaceState(null,'',address('home'));route='home';part='';hash='home';
  }
  if(viewer.open)viewer.close();
  if(!initial){finishHeader();endIntro()}
  toggleMenu(false);
  const same=current===route;
  const change=()=>{
    current=route;html.dataset.page=route;
    all('.page').forEach(p=>p.hidden=p.id!==route);
    all('.mast a[data-route]').forEach(a=>{
      if(keyOf(a)===route)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    updateSearch(route,part);
    delete html.dataset.world;
    const tour=route==='websites' && studies.get(part);
    if(route==='websites'){
      const section=$('#websites');
      for(const item of studies.values())item.hidden=item!==tour;
      if(tour)section.dataset.case=part;
      else delete section.dataset.case;
      $('#websites-title').innerHTML=tour
        ?(part==='friendly-faces'?'Friendly Faces <em>Senior Care</em>':'Axis <em>One</em>')
        :'Websites <em>&amp; apps</em>';
    }
    galleries.get(route)?.(part);
    if(tour)galleries.get('websites/'+part)();
    if(route==='contact' && part && all('option',service).some(o=>o.value===part)){
      editBrief();service.value=part;
    }
    if(route==='about')topic(part,same);
    if(route==='galaxies')window.galaxies.show(part,initial);
    else window.galaxies.hide();
    if(!(same&&(route==='about'||route==='services'&&part))){
      if(!initial&&!(same&&route==='galaxies'))$('#'+route+'-title').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
    if(route==='services')showService(part,same&&!!part);
    if(route!=='newsletters')all('.inbox iframe').forEach(f=>f.remove());
    if(route==='home')enterHome(initial&&!hash || initial&&hash==='home');
    else wake();
    if(initial&&!opening.open)playMusic();
  };
  if(!initial && !same)transition(route,change);
  else {fromPoint=null;portalTrip=false;change()}
}
// Hash links remain supported in existing bookmarks and local file previews.
// Give the image decoder the interval between pressing and activating a link.
document.addEventListener('pointerdown',e=>{
  const link=e.target.closest('a[data-route],a.jewel');
  if(!link||e.button!==0)return;
  const route=keyOf(link).split('/')[0];
  if(route==='galaxies')window.galaxies.prepare();
  else window.scenery.prepare(route);
},{passive:true});
document.addEventListener('click',e=>{
  const link=e.target.closest('a[data-route],a.jewel');
  if(!link||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const destination=keyOf(link).split('/')[0];
  // A general inquiry can follow a service-specific draft. Keep the
  // visitor's text, but let them pick a fresh service before continuing.
  if(link.dataset.service===''){editBrief();service.value=''}
  portalTrip=link.matches('.portal');
  fromPoint=portalTrip?$('.tunnel',link):current==='galaxies'?$('.exit-orbit .tunnel'):current==='home'?jewelFor(destination):$('.wayback',document.getElementById(current));
  const target=address(keyOf(link));
  if(new URL(target,location.href).href!==location.href)history.pushState(portalTrip?{wormhole:true,cluster:0}:null,'',target);
  navigate();
});
// popstate covers both pathname changes and fragment history entries.
window.addEventListener('popstate',()=>navigate());
html.classList.add('js');
navigate(true);
html.classList.remove('await-opening','routing');
})();

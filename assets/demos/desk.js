// All records and edits live for the lifetime of this document only.
'use strict';
const glyphs={
 Home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
 Schedule:'M3 5H21V21H3Z M7 3V7 M17 3V7 M3 10H21 M7 14H10 M14 14H17 M7 17H10',
 Verify:'M5 4H19V21H5Z M9 2H15V6H9Z M8 13L11 16 16 10',
 Attendance:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M12 6V12L16 14',
 Messages:'M4 4H20V17H11L5 21V17H3V4Z M7 9H17 M7 13H14',
 Invoices:'M5 3H19V21L15 19 12 21 9 19 5 21Z M9 8H15 M9 12H15 M9 16H12',
 Payroll:'M2 5H22V19H2Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12 M5 12H6 M18 12H19',
 Assistant:'M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4Z M18 2V9 M14.5 5.5H21.5',
 Overview:'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',
 Pipeline:'M3 21V4H21V21Z M9 5V21 M15 5V21 M3 9H9 M9 12H15 M15 16H21',
 Events:'M4 3H16L20 7V21H4Z M8 10H16 M8 14H16 M8 18H13',
 Staffing:'M14 8A4 4 0 1 1 6 8A4 4 0 1 1 14 8 M2 21Q2 14 10 14T18 21 M17 5Q23 8 17 11 M18 14Q22 15 22 20',
 Automations:'M8 6A3 3 0 1 1 2 6A3 3 0 1 1 8 6 M5 9V14Q5 18 9 18H15 M12 15L15 18 12 21 M9 6H19V12 M16 9L19 12 22 9',
 Office:'M3 3H21V21H3Z M3 9H21 M9 9V21 M3 15H21',
 Businesses:'M3 21V3H14V21Z M14 9H21V21H14 M7 7H10 M7 11H10 M7 15H10',
 next:'M5 12H19 M13 6L19 12 13 18',
 reset:'M4 5V11H10 M4 11A8 8 0 1 1 6 18'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
const button=(title,action,style='')=>`<button type="button" class="${style}" data-do="${action}">${title}</button>`;
const go=(title,page,style='text')=>button(title+icon('next'),'go:'+page,style);
const tag=(text,tone='')=>`<span class="tag ${tone}">${text}</span>`;
const row=(name,caption,action='')=>`<div class="row"><div><strong>${name}</strong><small>${caption}</small></div>${action}</div>`;
const group=(title,content,extra='')=>`<section><div class="heading"><h2>${title}</h2>${extra}</div>${content}</section>`;
const metrics=list=>`<div class="metrics">${list.map(([title,n,page])=>button(`<span>${title}${icon('next')}</span><b>${n}</b>`,'go:'+page,'metric')).join('')}</div>`;
const split=(a,b)=>`<div class="split">${a}${b}</div>`;
const tabs=(items,key,action)=>`<div class="tabs">${items.map((item,i)=>`<button type="button" aria-pressed="${i===key}" data-do="${action}:${i}">${item}</button>`).join('')}</div>`;
const selectBox=(name,items,current=0)=>`<label>${name}<select>${items.map((v,i)=>`<option value="${i}" ${i===current?'selected':''}>${v}</option>`).join('')}</select></label>`;
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2});
const $=s=>document.querySelector(s);
const fields=()=>Array.from(document.querySelectorAll('main select'),s=>s.selectedIndex);
function workspace(brand,screens,reset,act){
 const names=Object.keys(screens);
 let current=names[0],timer;
 document.querySelectorAll('.brand').forEach(el=>el.innerHTML=brand);
 $('nav').innerHTML=names.map(name=>button(icon(name)+name,'go:'+name)).join('');
 const pick=$('header select'),title=$('h1'),main=$('main'),status=$('[role=status]');
 pick.replaceChildren(...names.map(name=>new Option(name)));
 $('#reset').innerHTML=icon('reset')+'Reset';
 function render(page,notice,control){
   const stay=!page && control;
   current=page||current;
   title.textContent=pick.value=current;
   Array.from($('nav').children).forEach((el,i)=>el.setAttribute('aria-current',names[i]===current?'page':'false'));
   main.innerHTML=screens[current]();
   if(!stay)window.scrollTo(0,0);
   const restore=stay&&Array.from(main.querySelectorAll('button')).find(el=>el.dataset.do===control);
   if(document.hasFocus())(restore||($('h1').offsetWidth?title:pick)).focus({preventScroll:true});
   clearTimeout(timer);
   status.textContent=notice||'';
   if(notice)timer=setTimeout(()=>status.textContent='',3100);
 }
 pick.onchange=()=>render(pick.value);
 $('#reset').onclick=()=>{reset();render(names[0],'Fictional records restored')};
 document.addEventListener('click',event=>{
   const control=event.target.closest('button[data-do]');
   if(!control)return;
   const action=control.dataset.do,[kind,id,option]=action.split(':');
   if(kind==='go')render(id);
   else{
     const [page,note]=act(kind,Number(id),Number(option))||[];
     render(page,note,action);
   }
 });
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&window.parent!==window)window.parent.postMessage('close-portfolio-demo','*');
 });
 reset();
 render(names[0]);
}

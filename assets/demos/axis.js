'use strict';
// Menu actions operate on a fresh ledger per fictional company.
let companies,company,current,view,question,report;
const active=()=>companies[company];
const jobs=()=>active().jobs;
const picked=()=>jobs()[current];
const pipeline=()=>jobs().filter(j=>j.stage<3);
const quotes=()=>jobs().filter(j=>j.stage===3);
const booked=()=>jobs().filter(j=>j.stage===4);
const issued=()=>jobs().filter(j=>j.stage===5);
const total=(list,key='price')=>list.reduce((n,j)=>n+j[key],0);
const balance=()=>total(issued())-total(issued(),'paid');
const gap=j=>j.need-j.staff;
const names=['New','Contacted','Qualified','Quoted','Booked','Invoiced'];
const status=j=>j.paid===j.price?'Paid':j.paid?'Part paid':names[j.stage];
const jobLink=(j,text='Open',style='quiet')=>button(text,'open:'+jobs().indexOf(j),style);
function reset(){
 companies=['Harbor Events','Pine Street Events'].map((name,i)=>{
 const places=i?['Park Pavilion','The Orchard','Elm Hall','Bay Park','Harbor House','City Square']:['West Gallery','Coastal Forum','Bayfront Arts','Quay Hall','Pier Six','Carlton Hall'];
 const titles=i?['Garden fair','Autumn festival','Book launch','Spring market','Art auction','Courtyard dinner']:['Winter exhibition','Convention support','Gallery launch','Members night','Pier reception','Founders reception'];
 const entries=[[4,8,6,3200,0,'Dec 31'],[0,5,0,3500,0,'Jan 10'],[1,4,0,1700,0,'Jan 8'],[2,6,0,4500,0,'Jan 12'],[5,3,3,2400,600,'Dec 27'],[3,5,0,2900,0,'Jan 1']];
 return {name,follow:true,reminders:false,jobs:entries.map(([stage,need,staff,price,paid,date],k)=>({
  title:titles[k],client:places[k],date,stage,need,staff,price:price*(i?.75:1),paid,contacts:[],cost:need*220
 }))};
 });
 company=0;current=0;view=0;question=-1;report=0;
}
function figures(){
 return metrics([['Open quotes',money(total(quotes())),'Events'],['Booked work',booked().length,'Staffing'],['Outstanding',money(balance()),'Invoices'],['Payments in',money(total(issued(),'paid')),'Businesses']]);
}
function home(){
 const short=booked().reduce((n,j)=>n+gap(j),0);
 return `<div class="hero"><div class="date">Wednesday, December 30</div><h2>${active().name}</h2>
 <p>${short?short+' open positions · ':''}${pipeline().length} active inquiries</p>${go('Explore pipeline','Pipeline','primary')}</div>`+
 figures()+split(group('Upcoming work',booked().map(j=>row(j.title,j.date+' · '+j.client,jobLink(j,j.staff+'/'+j.need+' staffed'))).join('')||'<p>No booked events. Approve a quote to add one.</p>',go('Staffing','Staffing')),
 group('Next actions',(pipeline().length?row('Prepare a quote','Start with an inquiry.',go('Pipeline','Pipeline')):'')+
 row('Quote approvals',quotes().length+' awaiting a decision',go('Events','Events'))+
 row('Review payments',money(balance())+' outstanding',go('Invoices','Invoices'))))+
 '<p>Explore a fictional business. Edits reset when you close this demo.</p>';
}
function leads(){
 const list=view?jobs().filter(j=>j.stage>=3):pipeline();
 const columns=[0,1,2].map(i=>{
 const stage=view?i+3:i,items=list.filter(j=>j.stage===stage);
 return '<div><h3>'+names[stage]+' · '+items.length+'</h3>'+items.map(j=>'<div class="lead"><strong>'+j.title+'</strong><small>'+j.client+' · '+j.date+'</small><b>'+money(j.price)+'</b>'+jobLink(j,stage<3?'Review inquiry':'View event')+'</div>').join('')+'</div>';
 }).join('');
 return group('Pipeline',tabs(['Open inquiries','Converted'],view,'view')+'<div class="board">'+columns+'</div>',tag(money(total(list))+' estimated'));
}
function event(){
 const j=picked();
 let next;
 if(j.stage<3)next=selectBox('Quote amount',[j.price,j.price+250,j.price+500].map(money))+button('Create quote','quote');
 else if(j.stage===3)next=(active().follow?'<p class="note">Follow-up draft ready for day two.</p>':'')+button('Simulate approval','approve');
 else if(j.stage===4)next=gap(j)?go('Assign staff','Staffing','primary'):button('Complete event & invoice','issue');
 else next=go('View invoice','Invoices','primary');
 return split(group(j.title,'<p>'+j.client+' · '+j.date+'</p>'+
 row('Client price','For '+j.need+' positions',money(j.price))+
 row('Provider cost',j.need+' positions × $220',money(j.cost))+
 row('Estimated margin','Before other expenses',money(j.price-j.cost))+
 '<div class="note">'+j.staff+' of '+j.need+' positions filled</div>'+next,tag(status(j),j.stage>3?'good':'')),
 group('Events & quotes',jobs().filter(x=>x.stage>=3||x===j).map(x=>row(x.title,x.date+' · '+status(x),x===j?tag('Selected'):jobLink(x))).join(''),go('Pipeline','Pipeline')));
}
function staffing(){
 const list=booked(),j=list.includes(picked())?picked():list[0];
 return split(group('Staffing',list.map(x=>row(x.title,x.date+' · '+x.staff+' of '+x.need+' confirmed',x===j?tag('Selected'):jobLink(x,'Select'))).join('')||'<p>Approve a quote to add an event here.</p>',go('Events','Events')),
 group(j?j.title:'Assignments',!j?'<p>No events awaiting staff.</p>':j.contacts.map(c=>row(c,'Event staff',tag('Confirmed','good'))).join('')+
 (gap(j)?selectBox('Available for '+j.date,['Alex Reed','Lee Parker','Sam Park','Charlie Fox','Rowan Lane','Jules North','Reese Chen','Fin Avery'].filter(c=>!j.contacts.includes(c)))+button('Assign to event','staff:'+jobs().indexOf(j)):
 '<p class="note">All positions filled.</p>'+jobLink(j,'Review & invoice','primary')),j?tag(gap(j)+' open',gap(j)?'':'good'):''));
}
function invoices(){
 const list=issued(),j=list.includes(picked())?picked():list[0],due=j.price-j.paid;
 return split(group('Invoices',list.map(x=>row(x.title,status(x)+' · '+money(x.price-x.paid)+' due',x===j?tag('Selected'):jobLink(x,'Select'))).join(''),money(balance())+' due'),
 group(j.title,row('Invoice total',j.client,money(j.price))+row('Recorded payments','Sample ledger',money(j.paid))+row('Balance','',money(due))+
 (due?selectBox('Payment',[money(due)+' · Full balance',money(Math.ceil(due/2))+' · Partial'].slice(0,due>1?2:1))+button('Record payment','pay:'+jobs().indexOf(j))+
 '<small>Simulation only. No funds move.</small>':go('View receipts','Businesses','primary')),tag(status(j),due?'':'good')));
}
function rules(){
 return group('Automations · '+active().name,'<p>Try the settings on this business. Nothing is emailed.</p>'+
 row('Quote follow-up','Prepare a draft two days after a quote is created.',button(active().follow?'On':'Off','follow',active().follow?'':'quiet'))+
 row('Balance reminder','Prepare a reminder when an invoice has a balance.',button(active().reminders?'On':'Off','reminders',active().reminders?'':'quiet')))+
 group('Draft queue',((active().follow?quotes().map(j=>row(j.title,'Following up on the '+money(j.price)+' quote for '+j.date+'.',jobLink(j))).join(''):'')+
 (active().reminders?issued().filter(j=>j.paid!==j.price).map(j=>row(j.title,'Reminder for '+money(j.price-j.paid)+' due.',jobLink(j))).join(''):''))||'<p>No drafts pending.</p>');
}
function assistant(){
 const q=[['Which quotes need a reply?',quotes().length+' open quotes worth '+money(total(quotes()))+'.','Events',quotes()],
 ['Where do we need staff?',booked().reduce((n,j)=>n+gap(j),0)+' positions still to cover.','Staffing',booked().filter(gap)],
 ['Who has a balance?',money(balance())+' outstanding.','Invoices',issued().filter(j=>j.price>j.paid)]];
 const a=q[question];
 return split(group('Axis Assistant','<p>Choose a question about the sample workspace.</p>'+q.map(([title],i)=>'<div class="actions">'+button(title,'ask:'+i,i===question?'':'quiet')+'</div>').join('')),
 group(active().name,a?'<p>'+a[1]+'</p>'+a[3].map(j=>row(j.title,j.client,jobLink(j))).join('')+go('Open '+a[2],a[2]):'<p>Answers use the current demo records.</p>'));
}
function office(){
 const list=[issued(),quotes(),booked()][report];
 return group('Office · Report preview',tabs(['Balances','Open quotes','Booked work'],report,'report')+list.map(j=>row(j.title,j.client+' · '+j.date,money(j.price-j.paid))).join('')+
 row('Total',active().name,money(total(list)-total(list,'paid'))));
}
function businesses(){
 return group('All businesses',companies.map((c,i)=>{const list=c.jobs.filter(j=>j.stage===5);return row(c.name,money(total(list,'paid'))+' received · '+money(total(list)-total(list,'paid'))+' due',button(i===company?'Current workspace':'Switch workspace','switch:'+i,i===company?'quiet':''))}).join(''))+
 group('Receipts across businesses','<div class="balance">'+money(total(companies.flatMap(c=>c.jobs),'paid'))+'</div><p>Payments you record in either workspace appear here.</p>',go('View invoices','Invoices'));
}
function act(kind,id){
 const j=picked();
 switch(kind){
 case 'view':view=id;break;
 case 'open':current=id;return [picked().stage===5?'Invoices':picked().stage===4&&gap(picked())?'Staffing':'Events'];
 case 'quote':j.price+=fields()[0]*250;j.stage=3;return ['Events','Quote created · '+money(j.price)];
 case 'approve':j.stage=4;return ['Staffing','Event booked'];
 case 'staff':{
   const x=jobs()[id];current=id;
   x.contacts.push($('main select').selectedOptions[0].textContent);x.staff++;
   return ['Staffing',gap(x)?gap(x)+' positions left':'All positions filled'];
 }
 case 'issue':j.stage=5;return ['Invoices','Invoice created'];
 case 'pay':{
   const x=jobs()[id];current=id;
   const due=x.price-x.paid;
   x.paid+=fields()[0]?Math.ceil(due/2):due;
   return ['Invoices','Demo payment recorded'];
 }
 case 'switch':company=id;current=0;question=-1;view=0;return ['Overview'];
 case 'follow':case 'reminders':active()[kind]=!active()[kind];return [null,'Draft queue updated'];
 case 'ask':question=id;break;
 case 'report':report=id;break;
 }
}
workspace('<img src="axis.svg" alt="">Axis <em>One</em>',{Overview:home,Pipeline:leads,Events:event,Staffing:staffing,Invoices:invoices,Assistant:assistant,Automations:rules,Office:office,Businesses:businesses},reset,act);

'use strict';
const days=['Fri 25','Sat 26','Sun 27','Mon 28','Tue 29','Wed 30','Thu 31'];
const team=['Avery Bell','Jordan Lee','Riley Park'];
const client=v=>'Client '+v.client;
const stamp=v=>days[v.day]+' · '+v.start+' – '+v.end;
const assigned=v=>v.staff===null?'Open shift':team[v.staff];
const dayHours=v=>v.actual??v.hours;
const payRate=v=>v.day===0?30:20;
const billRate=36;
let visits,day,focusVisit,messages,approved,drafted,answer,exportView;
const unverified=()=>visits.filter(v=>v.day<4&&!v.verified);
const verified=()=>visits.filter(v=>v.verified);
const open=()=>visits.filter(v=>v.staff===null);
const pending=()=>visits.filter(v=>v.day>=4&&!v.confirmed&&v.staff!==null);
const sum=(list,fn)=>list.reduce((n,v)=>n+fn(v),0);
const gross=()=>sum(verified(),v=>dayHours(v)*payRate(v));
const billable=()=>verified().filter(v=>!drafted.includes(v.id));
const cost=list=>money(sum(list,dayHours)*billRate);
function reset(){
 visits=[
  [0,'01',0,'8 AM','12 PM',4,true],
  [1,'02',1,'9 AM','1 PM',4,true],
  [2,'03',2,'1 PM','5 PM',4,true],
  [3,'01',0,'8 AM','12 PM',4,false],
  [3,'02',1,'1 PM','4 PM',3,true],
  [4,'04',null,'1 PM','5 PM',4,false],
  [4,'02',1,'9 AM','12 PM',3,false],
  [5,'01',0,'8 AM','12 PM',4,false],
  [6,'03',2,'10 AM','2 PM',4,false]
 ].map(([day,client,staff,start,end,hours,verified],id)=>({id,day,client,staff,start,end,hours,verified,confirmed:day!==4}));
 day=4;focusVisit=6;messages=[];approved=false;drafted=[];answer=-1;exportView=false;
}
const tomorrow=v=>v.day<4?v.verified?'Verified':'Check times':v.confirmed?'Confirmed':v.staff===null?'Open':'Assigned';
const visitTag=v=>tag(tomorrow(v),v.verified||v.confirmed&&v.day>=4?'good':'');
function home(){
 const slots=open().length;
 const need=pending().length;
 const next=slots?['Cover the open shift','Schedule']:need?['Confirm visits','Messages']:unverified().length?['Check reported times','Verify']:!approved?['Review timesheets','Attendance']:billable().length?['Draft invoices','Invoices']:['Review payroll','Payroll'];
 return `<div class="welcome"><div class="date">Tuesday, December 29</div><h2>Good morning</h2><p>Try a coordinator’s day with fictional visits. Your changes last until you close the demo.</p></div>`+
 metrics([['To verify',unverified().length,'Verify'],['Open shifts',slots,'Schedule'],['Awaiting a reply',need,'Messages'],['Ready to bill',billable().length,'Invoices']])+
 split(group('Needs attention',
 row('Open shifts',slots?'A visit starts at 1 PM today.':'All visits have a caregiver.',go('Schedule','Schedule'))+
 row('Visit review',unverified().length?'Two end times for one visit.':'All past visits verified.',go('Verify','Verify'))+
 row('Timesheets',approved?'Approved for payroll.':'Waiting for review.',go('Review','Attendance'))),
 group('Start here','<p>Assign a caregiver, check the times on a completed visit, then prepare billing and payroll.</p>'+go(...next,'primary')+
 row('Verified hours',sum(verified(),dayHours)+' hours this week',go('Payroll','Payroll'))+
 row('Unbilled visits',cost(billable()),go('Invoices','Invoices'))));
}
function schedule(){
 return group('December 25 – 31',tabs(days,day,'day')+visits.filter(v=>v.day===day).map(v=>{
 const detail=v.staff===null?selectBox('Available caregiver',team)+button('Assign caregiver','assign:'+v.id):
 v.day<4?go(v.verified?'Timesheet':'Review times',v.verified?'Attendance':'Verify'):
 button('View messages','thread:'+v.id,'quiet');
 return '<div class="note">'+row(client(v)+' · '+assigned(v),stamp(v),visitTag(v))+'<div class="actions">'+detail+'</div></div>';
 }).join(''),button('Today','day:4','text'));
}
function verify(){
 return split(group('Review visits',unverified().map(v=>
 row(client(v)+' · '+assigned(v),stamp(v),tag('30 min difference'))+
 '<p class="note">The client recalls a noon finish. The caregiver logged 12:30 PM. Choose the confirmed end time for this fictional visit.</p>'+
 selectBox('Confirmed time',['12 PM · 4 hours','12:30 PM · 4.5 hours'])+
 button('Verify visit','verify:'+v.id)).join('')||'<p>All reported times are verified.</p>'+go('Review timesheets','Attendance','primary')),
 group('Verified this week',verified().map(v=>row(client(v)+' · '+assigned(v),days[v.day],tag(dayHours(v)+' h','good'))).join(''),go('Billing','Invoices')));
}
function attendance(){
 const needs=unverified().length;
 return group('Timesheets · December 25 – 31',visits.filter(v=>v.day<4).map(v=>row(assigned(v)+' · '+client(v),days[v.day]+' · '+v.hours+' h scheduled · '+(v.verified?dayHours(v)+' h verified':'End time disputed'),visitTag(v))).join('')+
 '<div class="actions">'+(needs?go('Resolve discrepancy','Verify','primary'):approved?go('Review payroll','Payroll','primary'):button('Approve timesheets','approve'))+'</div>',tag(approved?'Approved':needs?'On hold':'Ready for review',approved?'good':''));
}
function inbox(){
 const threads=visits.filter(v=>v.day>=4&&v.staff!==null),v=visits[focusVisit];
 const template='Hi '+assigned(v).split(' ')[0]+', can you confirm your '+stamp(v)+' shift in the North district?';
 return split(group('Caregiver messages',threads.map(x=>row(assigned(x),stamp(x),button(x.id===v.id?'Viewing':'Open','thread:'+x.id,x===v?'':'quiet'))).join(''),go('Schedule','Schedule')),
 group(assigned(v),'<p>'+stamp(v)+'</p><div class="note">Fictional thread. No messages are sent.</div>'+
 (messages.includes(v.id)?'<blockquote>'+template+'</blockquote>':'')+
 (v.confirmed?'<div class="note">I can cover this shift. See you then.</div>'+go('Back to schedule','Schedule'):
 messages.includes(v.id)?button('Simulate confirmation','confirm'):'<p>'+template+'</p>'+button('Send in demo','message')),visitTag(v)));
}
function invoices(){
 const ready=billable(),saved=verified().filter(v=>drafted.includes(v.id));
 const summary=list=>list.map(v=>row(client(v),days[v.day]+' · '+dayHours(v)+' h × $36',money(dayHours(v)*billRate))).join('');
 return split(group('Ready to bill',summary(ready)+(ready.length?'<div class="actions">'+button('Draft invoices · '+cost(ready),'draft')+'</div>':'<p>No verified visits left to bill.</p>')+
 (unverified().length?go('Review excluded visit','Verify'):go('Review timesheets','Attendance')),cost(ready)),
 group('Drafts by client',saved.length?[...new Set(saved.map(client))].map(c=>{const list=saved.filter(v=>client(v)===c);return row(c,sum(list,dayHours)+' h · Draft only',cost(list))}).join('')+'<p class="note">Drafts stay in this demo.</p>':'<p>Draft invoices to group verified visits by client.</p>',cost(saved)));
}
function payroll(){
 const details=verified().map(v=>row(assigned(v)+' · '+days[v.day],dayHours(v)+' h × '+money(payRate(v))+(v.day===0?' · Holiday':' · Regular'),money(dayHours(v)*payRate(v)))).join('');
 return split(group('Gross pay · December 25 – 31',details,money(gross())),
 group('Payroll review',!approved?'<p>Verify any disputed visits and approve the timesheets to preview the payroll rows.</p>'+go('Review timesheets','Attendance','primary'):
 '<p>Approved hours are ready for review. This sample stays in the viewer.</p>'+button(exportView?'Hide preview':'Preview Viventium rows','export','quiet')+
 (exportView?verified().map(v=>row(assigned(v),days[v.day]+' · '+dayHours(v)+' h · '+money(payRate(v))+'/h',tag(v.day===0?'HO':'RG','good'))).join(''):'')));
}
function guide(){
 const questions=[['Who needs coverage?',open().length?'One afternoon visit has no caregiver. Select an available person under today’s schedule.':'All shifts are assigned. Review any replies in Messages.','Schedule'],
 ['Why is payroll on hold?',unverified().length?'Monday’s visit has two end times. Confirm the correct one before approving timesheets.':approved?'All timesheets are approved.':'Visit times are confirmed. Approve the timesheets next.',unverified().length?'Verify':approved?'Payroll':'Attendance'],
 ['What can I bill?',cost(billable())+' in verified visits is ready to draft. Only verified visits with a rate count.','Invoices']];
 const a=questions[answer];
 return split(group('Guide','<p>Choose a question about these sample records.</p>'+questions.map(([q],i)=>'<div class="actions">'+button(q,'guide:'+i,answer===i?'':'quiet')+'</div>').join('')),
 group('Staff assistant',a?'<p>'+a[1]+'</p>'+go('Open '+a[2],a[2],'primary'):'<p>Check the schedule, payroll or billing for this week.</p>'));
}
function act(kind,id){
 switch(kind){
 case 'day':day=id;break;
 case 'assign':visits[id].staff=fields()[0];focusVisit=id;return ['Schedule','Caregiver assigned. Open messages to confirm.'];
 case 'thread':focusVisit=id;return ['Messages'];
 case 'message':messages.push(focusVisit);return ['Messages','Sample request added'];
 case 'confirm':visits[focusVisit].confirmed=true;day=visits[focusVisit].day;return ['Schedule','Shift confirmed'];
 case 'verify':visits[id].actual=4+fields()[0]*.5;visits[id].verified=true;return ['Attendance','Confirmed hours added to the timesheet'];
 case 'approve':approved=true;return ['Payroll','Timesheets approved'];
 case 'draft':drafted.push(...billable().map(v=>v.id));return ['Invoices','Draft invoices created'];
 case 'export':exportView=!exportView;break;
 case 'guide':answer=id;break;
 }
}
workspace('<img src="care.png" alt="Friendly Faces Senior Care">',{Home:home,Schedule:schedule,Verify:verify,Attendance:attendance,Messages:inbox,Invoices:invoices,Payroll:payroll,Assistant:guide},reset,act);

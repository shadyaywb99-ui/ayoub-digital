import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync('portal-workspace.js','utf8');
for(const lang of ['ar','en','de'])for(const staff of [false,true]){
 test(lang+' workspace '+(staff?'staff':'customer'),async()=>{
  const item=(tag,text)=>({tagName:tag.toUpperCase(),text,children:[],append(el){this.children.push(el)},add(){},replaceChildren(){this.children=[]}});
  const els={detail:item('div'),account:item('div'),'new-request':{elements:{customer_name:{value:''}}}};
  const window={confirm:()=>true};
  const calls=[];
  runInNewContext(source,{window,document:{documentElement:{lang},getElementById:id=>els[id]},Option:class{},fetch:async(url,opt)=>{
   calls.push(JSON.parse(opt.body).prefix);
   return {ok:true,json:async()=>[{name:'a.pdf'},{name:'1700000000000.pdf'},{name:'../bad.pdf'}]};
  }});
  const w=window.createPortalWorkspace({item,root:{dataset:{}},getSession:()=>({access_token:'fixture',user:{}}),getId:()=> 'r',isStaff:()=>staff,action:f=>f(),query:t=>t,detail:async()=>{},api:async(t,opt)=>{
   if(opt)calls.push(opt.body.document_id);
   return t==='portal_documents'?[{kind:'quote',reference:'Q',id:'d',amount:null},{kind:'invoice',reference:'I',id:'i',amount:20,currency:'EUR'}]:t==='portal_payment_confirmations'?[{invoice_id:'i',request_id:'r'}]:[];
  }});
  w.account();await w.show('r');
  const all=e=>[e,...e.children.flatMap(all)];
  const nodes=all(els.detail);
  assert.ok(nodes.some(n=>n.onclick&&n.text.includes(' ? PDF ? ')));
  assert.deepEqual(calls,['r/']);
  assert.ok(nodes.some(n=>n.text==='a.pdf'));
  assert.ok(!nodes.some(n=>n.text==='../bad.pdf'));
  assert.equal(nodes.some(n=>n.name==='file'),staff);
  const buttons=nodes.filter(n=>n.onclick);
  assert.equal(buttons.length,staff?2:4);
  if(!staff){await buttons[0].onclick();assert.equal(calls.at(-1),'d')}
  w.reset();assert.equal(all(els.detail).length,2);
 });
}

for(const [staff,owner,paid] of [[false,false,false],[true,false,false],[true,true,false],[true,true,true],[false,false,true]]) {
 test('payment gate '+JSON.stringify([staff,owner,paid]),async()=>{
  const item=(tag,text)=>({tagName:tag.toUpperCase(),text,children:[],append(el){this.children.push(el)},add(){},replaceChildren(){this.children=[]}});
  const els={detail:item('div'),account:item('div'),'new-request':{elements:{customer_name:{value:''}}}};
  let downloads=0;
  const window={confirm:()=>true};
  runInNewContext(source,{window,document:{documentElement:{lang:'en'},getElementById:id=>els[id]},Option:class{},fetch:async()=>{downloads++;return {ok:true,json:async()=>[]}}});
  const w=window.createPortalWorkspace({item,root:{dataset:{}},getSession:()=>({access_token:'fixture',user:{id:'u'}}),getId:()=> 'r',isStaff:()=>staff,action:f=>f(),query:t=>t,detail:async()=>{},api:async(t)=>{
   return t==='portal_documents'?[{kind:'invoice',reference:'I',id:'i',amount:20,currency:'EUR'}]:
    t==='portal_payment_confirmations'&&paid?[{invoice_id:'i',request_id:'r'}]:
    t==='portal_payment_owners'&&owner?[{user_id:'u'}]:t==='portal_agent_jobs'?[{stage:'intake',state:'waiting_for_worker'}]:t==='portal_owner_events'?[{kind:'request_received',created_at:'2026-12-16T12:00:00Z'}]:t==='portal_agent_intake_drafts'?[{summary:'Private fixture draft',requirements:['Requirement'],clarifications:['Question'],scope_notes:'Not approved'}]:[];
  }});
  await w.show('r');
  const all=e=>[e,...e.children.flatMap(all)];
  const nodes=all(els.detail);
  assert.equal(nodes.some(n=>n.name==='transfer_reference'),owner&&!paid);
  assert.equal(nodes.some(n=>n.text==='Intake · Waiting for agent runtime'),owner);
  assert.equal(nodes.some(n=>n.text==='Private fixture draft'),owner);
  assert.equal(nodes.some(n=>n.text==='Bank transfer confirmed.'),paid);
  assert.equal(downloads,staff||paid?1:0);
  assert.equal(nodes.some(n=>n.name==='file'),staff);
 });
}

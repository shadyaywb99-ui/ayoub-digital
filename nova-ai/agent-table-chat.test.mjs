import test from 'node:test';
import assert from 'node:assert/strict';
import {directTask} from './agent-direct-v1.mjs';
import {runPlan,localPlan} from './agent-engine.mjs';
import {artifactEntries,previousResultContext,restoredPreviousContext} from './agent-artifact-workspace-v1.mjs';
import {readZip} from './studio-core.mjs';
import {tableChatRequest} from './agent-table-chat-v1.mjs';
const execute=async(goal,context,extra={})=>{
 const state={goal,context,lang:'ar',mode:'auto',...extra},p=directTask(state);
 assert.deepEqual(p.plan,['table-chat']);assert.deepEqual(localPlan(state),['table-chat']);
 return (await runPlan(p.plan,state))[0];
};
const json=r=>JSON.parse(r.result.files.find(f=>f.name==='nova-table.json').content);
test('One Arabic chat filters, sorts numerically, and creates native Excel with exact final rows',async()=>{
 const context='الحالة,المبيعات,المعرف\nنشط,5,001\nمتوقف,80,002\nنشط,30,003';
 const r=await execute('فلتر الحالة = نشط ثم رتب المبيعات تنازلياً ثم صدر Excel',context);
 assert.equal(r.status,'done');assert.deepEqual(json(r).rows,[{الحالة:'نشط',المبيعات:'30',المعرف:'003'},{الحالة:'نشط',المبيعات:'5',المعرف:'001'}]);
 assert.deepEqual(r.result.tableChat.steps.map(x=>[x.operation,x.inputRows,x.outputRows]),[['filter',3,2],['sort',2,2]]);
 const wb=await readZip(r.result.files[2].content,n=>n==='xl/worksheets/sheet1.xml'),xml=new TextDecoder().decode(wb.get('xl/worksheets/sheet1.xml'));
 assert.match(xml,/003/);assert.match(xml,/001/);assert(!xml.includes('002'));assert(!xml.includes('متوقف'));
});
test('English commands and Arabic chained grouping handle explicit fields, missing values and exact totals',async()=>{
 const e=await execute('Filter status = active then sort sales descending then export as Excel','status,sales\nactive,2\nactive,80\nclosed,100',{lang:'en'});
 assert.equal(e.status,'done');assert.deepEqual(json(e).rows.map(x=>x.sales),['80','2']);
 const a=await execute('جمّع حسب المدينة واحسب مجموع المبيعات','المدينة,المبيعات\nدمشق,10\nدمشق,20\nدمشق,\nحلب,5');
 assert.equal(a.status,'done');assert.equal(json(a).rows[0].sum,30);assert.equal(json(a).rows[0].mean,15);assert.equal(json(a).rows[0].missing,1);
});
test('Quoted values containing connector text are kept intact; deduplication retains IDs',async()=>{
 const r=await execute('Filter status = "active then sort by sales" then remove duplicates by id','id,status\n001,active then sort by sales\n001,active then sort by sales\n1,active then sort by sales\n3,closed',{lang:'en'});
 assert.equal(r.status,'done');assert.deepEqual(json(r).rows.map(x=>x.id),['001','1']);
});
test('Unsupported actions, ambiguous fields, bad input, or missing Excel rows withhold every partial output',async()=>{
 for(const [goal,input] of [['Filter status = active then delete all files','status\nactive'],['Filter status = active then sort by missing descending','status\nactive'],['Filter status = active then export as Word','status\nactive'],['Filter status = missing then export as Excel','status\nactive'],['Filter status = active','status,qty\nactive']]){
  const r=await execute(goal,input);assert.equal(r.status,'failed',goal);assert.equal(r.result.files,undefined);assert.equal(artifactEntries([r]).length,0);
 }
});
test('Previous table reference selects exact JSON rather than protected CSV or Excel; never picks unrelated output',async()=>{
 const first=await execute('فلتر الحالة = نشط ثم صدر Excel','الحالة,المبيعات\nنشط,2\nنشط,10');
 const goal='رتب النتيجة السابقة حسب المبيعات تنازلياً',file=previousResultContext(goal,[first]);
 assert.match(file.name,/nova-table.json$/);assert.equal(json(await execute(goal,file.content)).rows[0].المبيعات,'10');
 const thread={id:'a',turns:[{id:'b',results:[{tool:'table-chat',status:'done',text:first.result.text}]}]};
 assert.equal(restoredPreviousContext(goal,thread,()=>artifactEntries([first])).content,file.content);
 assert.equal(restoredPreviousContext(goal,thread,()=>[]),null);
 assert.equal(previousResultContext(goal,[first],[{name:'unrelated.txt',content:'abc'}]),null);
});
test('one project table can be used without upload; multiple project tables require clarification',async()=>{
 const files=[{name:'a.csv',content:'status\nactive\nclosed'}];
 const r=await execute('Filter status = active','',{projectFiles:files});assert.equal(r.status,'done');assert.equal(json(r).rows.length,1);
 const multi=await execute('Filter status = active','',{projectFiles:[...files,{name:'b.csv',content:'status\nactive'}]});assert.equal(multi.error,'TABLE_CHAT_MULTIPLE');
});
test('Normal questions and non-table code requests remain outside the table command router',()=>{
 for(const goal of ['How do I sort a list?','sort algorithm in Python','رتب لي خطة العمل','Explain table filters','filter this photo'])assert.equal(tableChatRequest(goal),false,goal);
 assert.equal(tableChatRequest('Sort sales descending'),true);
 assert.equal(tableChatRequest('رتب حسب المبيعات تنازلياً'),true);
});

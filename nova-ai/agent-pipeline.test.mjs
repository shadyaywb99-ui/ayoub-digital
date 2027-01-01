import test from 'node:test';
import assert from 'node:assert/strict';
import {directTask} from './agent-direct-v1.mjs';
import {runPlan,localPlan,requestedFiles} from './agent-engine.mjs';
import {workflowSpec,workflowSources,renderWorkflow,cloudEditSpec,parseCodingDraft} from './agent-pipeline-v1.mjs';
import {readZip} from './studio-core.mjs';
const utf=(map,name)=>new TextDecoder().decode(map.get(name));
const data='الشهر,المبيعات\nيناير,10\nفبراير,25\nمارس,-5';
const goal='حلل البيانات وارسم مخطط بياني وطلعلي تقرير Word وExcel';
test('Arabic multi-action request routes to actual stats, chart and dependent file package',()=>{
 const state={goal,context:data,mode:'auto',lang:'ar'};
 assert.deepEqual(directTask(state).plan,['stats','chart','deliver-results']);
 assert.deepEqual(localPlan(state),['stats','chart','deliver-results']);
 assert.deepEqual(directTask({goal:'Create a chart from Excel',context:data,mode:'auto'}).plan,['chart']);
 assert.deepEqual(directTask({goal:'Analyze CSV data and create a summary report in Word',context:data,mode:'auto'}).plan,['stats','deliver-results']);
 assert.deepEqual(directTask({goal:'ابحث عن الطاقة الشمسية في ملف PDF',mode:'auto'}).plan,['public-research','sources-pdf']);
});
test('native Word and Excel use actual statistical results and chart values, not the original CSV as text',async()=>{
 const state={goal,context:data,mode:'data',lang:'ar'},out=await runPlan(directTask(state).plan,state);
 assert.deepEqual(out.map(r=>r.status),['done','done','done']);
 const files=out[2].result.files;assert.equal(files.length,2);
 const wb=await readZip(files.find(f=>f.name.endsWith('.xlsx')).content,n=>n==='xl/worksheets/sheet1.xml');
 assert.match(utf(wb,'xl/worksheets/sheet1.xml'),/Mean/);assert.match(utf(wb,'xl/worksheets/sheet1.xml'),/المبيعات/);assert.match(utf(wb,'xl/worksheets/sheet1.xml'),/<v>30<\/v>/);
 const doc=await readZip(files.find(f=>f.name.endsWith('.docx')).content,n=>n==='word/document.xml');
 const xml=utf(doc,'word/document.xml');assert.match(xml,/الإحصاءات المحسوبة/);assert.match(xml,/يناير: 10/);assert.match(xml,/فبراير: 25/);assert.match(xml,/مارس: -5/);assert.match(xml,/منفصل/);
});
test('extractive summary stage is exported, with no silent raw-input fallback',async()=>{
 const goal='Summarize this document as a Word document and PowerPoint presentation';
 const state={goal,context:'First project note.\nSecond item is important.\nThird item.\nFourth.\nFifth.\nSixth.\nSeventh.',mode:'auto'};
 const plan=directTask(state).plan;assert.deepEqual(plan,['digest','deliver-results']);const out=await runPlan(plan,state);
 assert.deepEqual(out.map(x=>x.status),['done','done']);assert.equal(out[1].result.files.length,2);
 const word=await readZip(out[1].result.files.find(f=>f.name.endsWith('.docx')).content,n=>n==='word/document.xml');assert.match(utf(word,'word/document.xml'),/Extractive summary/);
 const missing=await runPlan(['deliver-results'],state);assert.equal(missing[0].error,'WORKFLOW_DEPENDENCY');
});
test('a failed prerequisite withholds the dependent bundle, while successful analysis remains',async()=>{
 const state={goal,context:'x,y\nA,1\nB,bad',mode:'auto'};const out=await runPlan(directTask(state).plan,state);
 assert.equal(out[0].status,'done');assert.equal(out[1].status,'failed');assert.equal(out[2].error,'WORKFLOW_DEPENDENCY');assert.equal(out[2].result,undefined);
 const spec=workflowSpec({goal,context:data},requestedFiles(goal));let creates=0;
 const completed=await runPlan(['stats','chart'],{goal,context:data});
 await assert.rejects(renderWorkflow(spec,completed,async(id,source)=>{creates++;if(creates===2)throw Error('RENDER_FAILED');return {file:{name:'first'},text:'done'}}),/RENDER_FAILED/);assert.equal(creates,2);
});
test('document evidence and public-source summary become source-referenced native files',async()=>{
 const local={goal:'Find payment date in the attached report and export as Word',context:'Unrelated\nPayment date is April 15.',lang:'en',mode:'auto'};
 const r=await runPlan(directTask(local).plan,local);assert.deepEqual(r.map(x=>x.status),['done','done']);
 const d=await readZip(r[1].result.files[0].content,n=>n==='word/document.xml');assert.match(utf(d,'word/document.xml'),/\[D2\]/);
 const url='https://github.com/example/project';const state={goal:'Read '+url+' and summarize as a Word document',context:'PRIVATE',researchQuery:url,researchApproved:true,mode:'research'};
 const p=directTask(state).plan;assert.deepEqual(p,['public-read','source-digest','deliver-results']);
 let reads=0;const out=await runPlan(p,state,{publicReader:async(u)=>{reads++;assert.equal(u,url);const source='[L1] Project documentation.\n[L2] Actual implementation details.';return {text:url+'\n'+source,publicRead:{url,source,scope:'Retrieved text; check license.',range:'Two lines'}}}});
 assert.equal(reads,1);assert.deepEqual(out.map(x=>x.status),['done','done','done']);const w=await readZip(out[2].result.files[0].content,n=>n==='word/document.xml');assert.match(utf(w,'word/document.xml'),/\[L2\]/);assert.match(utf(w,'word/document.xml'),/https:\/\/github.com\/example\/project/);assert(!utf(w,'word/document.xml').includes('PRIVATE'));
});
test('translation and rewriting require model, use complete bounded text, create edited document not raw copy',async()=>{
 const state={goal:'Translate to English and export as Word',context:'مرحباً بالعالم',mode:'auto'};
 assert(directTask(state).needsCloud);assert.deepEqual(directTask({...state,cloud:true}).plan,['ai']);
 let calls=0;const out=await runPlan(['ai'],state,{generate:async p=>{calls++;assert(p.includes(state.context));assert.match(p,/COMPLETE supplied text/);return '# Translation\nHello world'}});
 assert.equal(out[0].status,'done');assert.equal(calls,1);const files=await readZip(out[0].result.file.content,n=>n==='word/document.xml');assert.match(utf(files,'word/document.xml'),/Hello world/);assert(!utf(files,'word/document.xml').includes('مرحباً'));
 const tooLong=await runPlan(['ai'],{...state,context:'x'.repeat(3200)},{generate:async()=>{calls++;return 'bad'}});assert.equal(tooLong[0].error,'CLOUD_EDIT_LIMIT');assert.equal(calls,1);
});
test('build-and-test in JavaScript generates one reviewed source with proposed tests, never executes automatically',async()=>{
 const state={goal:'Write JavaScript code for a sum function and test it',context:'',mode:'auto'};assert(directTask(state).needsCloud);assert.deepEqual(directTask({...state,cloud:true}).plan,['ai']);
 let called=0,executed=0;const source='const sum=(a,b)=>a+b;\ntest("normal",()=>assert.equal(sum(2,3),5));\ntest("edge",()=>assert.equal(sum(-1,1),0));';
 const r=await runPlan(['ai'],state,{generate:async p=>{called++;assert.match(p,/at least two actual test/);return JSON.stringify({source})},runJavaScript:async()=>{executed++}});
 assert.equal(called,1);assert.equal(executed,0);assert.equal(r[0].result.file.content,source);assert.match(r[0].result.text,/NOT run/);
 assert.throws(()=>parseCodingDraft(JSON.stringify({source:'console.log(1)'})),/INVALID_DRAFT/);
});

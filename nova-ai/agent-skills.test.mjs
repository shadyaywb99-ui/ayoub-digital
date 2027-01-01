import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {localPlan,runPlan,executeTool,parseCSV,parseCloudPlan,exportRun} from './agent-engine.mjs';
import {tableStatistics,formatExecution} from './agent-skills-v2.mjs';
import {workerSource,normalizeRun} from './code-worker-core.mjs';

test('route explicit JS runs, not review-only tasks; Arabic numeric table routing',()=>{
 assert.deepEqual(localPlan({goal:'شغّل JavaScript',context:'return 3'}),['codecheck','js-run']);
 assert.deepEqual(localPlan({goal:'Review JavaScript and prepare tests',context:'return 3'}),['inspect','codecheck','checklist']);
 assert.deepEqual(localPlan({goal:'احسب المتوسط والمجموع',context:'name,amount\nA,1\nB,2'}),['inspect','csv','stats']);
 assert.deepEqual(parseCloudPlan('["ai","stats","js-run"]'),['stats','js-run','ai']);
});
test('computed sums, medians, mixed cells, and Arabic/Persian digits',()=>{
 const r=tableStatistics('item,amount,cost\nA,١٢٫٥,۴\nB,2.5,6\nC,,8\nD,no,10',parseCSV,'ar');
 const d=JSON.parse(r.file.content);
 assert.deepEqual(d.columns[1],{name:'amount',count:2,missing:1,nonNumeric:1,sum:15,mean:7.5,min:2.5,max:12.5,median:7.5});
 assert.equal(d.columns[2].median,7);assert.equal(d.columns[0].mean,null);
 assert.match(r.text,/الإحصاءات/);
});
test('numeric summary handles cancellation, one value, and nonnumeric strings',()=>{
 const d=JSON.parse(tableStatistics('x,y\n1e16,0x10\n1,10 USD\n-1e16,5',parseCSV).file.content);
 assert.equal(d.columns[0].sum,1);assert.equal(d.columns[0].median,1);
 assert.equal(d.columns[1].sum,5);assert.equal(d.columns[1].nonNumeric,2);
});
test('invalid headers, ragged and excessive rows rejected',()=>{
 for(const bad of ['a,a\n1,2','a, \n1,2','a,b\n1','a\n'+Array(1001).fill('1').join('\n')])assert.throws(()=>tableStatistics(bad,parseCSV));
});
test('JS run has no execution without explicit approval and injected sandbox',async()=>{
 let called=0;const rs=await runPlan(['js-run'],{goal:'run JavaScript',context:'return 2'},{runJavaScript:async()=>{called++;return {status:'done',passed:0,failed:0}}});
 assert.equal(called,0);assert.equal(rs[0].error,'JS_APPROVAL_REQUIRED');
 await assert.rejects(executeTool('js-run',{goal:'run',context:'return 2',jsApproved:true}),/JS_APPROVAL_REQUIRED/);
});
function fixtureRun(code,inputText){
 const {input}=normalizeRun(code,inputText);const events=[];
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('test worker timed out')),1000);
  const scope=vm.createContext({self:{postMessage:m=>{if(m.kind==='complete'){clearTimeout(timer);resolve({status:m.error||m.failed?'failed':'done',passed:m.passed,failed:m.failed,events})}else events.push(m)}},setTimeout,clearTimeout});
  new vm.Script(workerSource(code,input,'00112233445566778899aabbccddeeff')).runInContext(scope,{timeout:500});
 });
}
test('real fixture JavaScript runs with JSON and passing tests through agent',async()=>{
 const code='test("sum",()=>assert.equal(input.a+input.b,10));return input.a+input.b;';
 const rs=await runPlan(['codecheck','js-run'],{goal:'run JavaScript',context:code,jsInput:'{"a":3,"b":7}',jsApproved:true},{runJavaScript:fixtureRun});
 assert.equal(rs[1].status,'done');assert.equal(rs[1].verification,'review');assert.match(rs[1].result.text,/1 passed \/ 0 failed/);assert.match(rs[1].result.text,/\[result\] 10/);
});
test('actual assertion failure is retained, exports evidence and never counted as completed',async()=>{
 const rs=await runPlan(['js-run'],{goal:'run JavaScript',context:'test("wrong",()=>assert.equal(1,2));',jsApproved:true},{runJavaScript:fixtureRun});
 assert.equal(rs[0].status,'failed');assert.match(rs[0].result.text,/0 passed \/ 1 failed/);assert.match(exportRun({goal:'test',planSource:'localPlan',results:rs}),/wrong/);
 assert.equal(formatExecution({status:'done',passed:999,failed:0}).executionFailed,true);
});
test('timeouts and unavailable runner are correctly identified',()=>{
 for(const status of ['timeout','unavailable','outputLimit','cancelled']){const r=formatExecution({status,events:[]});assert(r.executionFailed);assert.match(r.text,/Unavailable/)}
});

test('execution report contains actual bounded events and runner counts, including failures',()=>{
 const out=formatExecution({status:'failed',passed:1,failed:1,events:[{kind:'pass',text:'tests/one.js :: works'},{kind:'fail',text:'tests/two.js :: wrong'},{kind:'bogus',text:'ignored'}]});
 const report=JSON.parse(out.executionReport.content);assert.equal(out.executionFailed,true);assert.equal(report.schema,'nova-javascript-execution-v1');
 assert.deepEqual(report.reportedTests,{passed:1,failed:1});assert.equal(report.testEventsMatchCounts,true);
 assert.equal(report.eventListLocallyOmitted,true);assert.equal(report.events.length,2);
 const partial=JSON.parse(formatExecution({status:'timeout',events:[{kind:'pass',text:'early'}]}).executionReport.content);
 assert.equal(partial.reportedTests,null);assert.equal(partial.testEventsMatchCounts,false);
 const huge=JSON.parse(formatExecution({status:'done',passed:0,failed:0,events:Array.from({length:80},()=>({kind:'log',text:'\u0000'.repeat(1600)}))}).executionReport.content);
 assert.ok(huge.eventListLocallyOmitted);assert.ok(JSON.stringify(huge).length<120000);
});

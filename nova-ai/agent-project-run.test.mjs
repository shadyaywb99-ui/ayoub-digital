import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {projectRunEntries,prepareProjectRun,projectTestEntries,prepareProjectSuite,MAX_SUITE_ENTRIES} from './agent-project-run-v1.mjs';
import {workerSource,LAB_LIMITS} from './code-worker-core.mjs';
import {localPlan,runPlan} from './agent-engine.mjs';
const token='00112233445566778899aabbccddeeff';
const f=(name,content)=>({name,content});
function run(source){
 return new Promise((resolve,reject)=>{
  const events=[],timer=setTimeout(()=>reject(Error('timeout')),2000);
  try{
   const context=vm.createContext({self:{postMessage:m=>{events.push(m);if(m.kind==='complete'){clearTimeout(timer);resolve(events)}}}});
   new vm.Script(workerSource(source,null,token)).runInContext(context,{timeout:500});
  }catch(e){clearTimeout(timer);reject(e)}
 });
}
const project=[
 f('src/math.js','exports.sum=xs=>xs.reduce((a,b)=>a+b,0);'),
 f('fixtures/data.json','[2,3,7]'),
 f('tests/math.test.cjs','const {sum}=require("../src/math");\nconst input=require("../fixtures/data");\ntest("total",()=>assert.equal(sum(input),12));\ntest("empty",()=>assert.equal(sum([]),0));\nmodule.exports={total:sum(input)};'),
 f('README.md','Not executable.'),
];
test('bundles reviewed source and executes attached modules with JSON and actual assertions',async()=>{
 const snapshot=JSON.stringify(project),bundle=prepareProjectRun(project,'tests/math.test.cjs');
 assert.deepEqual(projectRunEntries(project),['src/math.js','tests/math.test.cjs']);
 assert.deepEqual(bundle.omitted,['README.md']);assert.equal(JSON.stringify(project),snapshot);
 const events=await run(bundle.source);assert.equal(events.at(-1).passed,2);assert.equal(events.at(-1).failed,0);
 assert.equal(events.find(x=>x.kind==='result').text,'{"total":12}');
});
test('reports genuine failing test results and maps to the existing plan',async()=>{
 const {source}=prepareProjectRun([f('test.js','test("bad",()=>assert.equal(1,2));')],'test.js');
 assert.deepEqual(localPlan({goal:'شغّل اختبارات JavaScript للمشروع: test.js',context:source,mode:'coding'}),['codecheck','js-run']);
 let called=false;
 const state={goal:'Run JavaScript project tests',context:source,mode:'coding',lang:'en'};
 let r=await runPlan(['js-run'],state,{runJavaScript:async()=>{called=true}});
 assert.equal(r[0].status,'failed');assert.equal(called,false);
 r=await runPlan(['js-run'],{...state,jsApproved:true},{runJavaScript:async code=>{const events=await run(code),done=events.pop();return {status:done.error?'error':'done',events,passed:done.passed,failed:done.failed}}});
 assert.equal(r[0].status,'failed');assert.match(r[0].result.text,/bad/);
 const good=prepareProjectRun(project,'tests/math.test.cjs').source;
 r=await runPlan(['js-run'],{...state,context:good,jsApproved:true},{runJavaScript:async code=>{const events=await run(code),done=events.pop();return {status:done.error?'error':'done',events,passed:done.passed,failed:done.failed}}});
 assert.equal(r[0].status,'done');assert.match(r[0].result.text,/total/);
});
test('matches index modules, caches shared exports, and supports circular dependencies',async()=>{
 const files=[f('main.js','const a=require("./lib"); const b=require("./lib/index"); test("cached",()=>assert.equal(a,b)); test("cycle",()=>assert.equal(a.answer,42));'),
 f('lib/index.js','exports.ready=true;exports.answer=require("./b").answer;'),
 f('lib/b.js','exports.answer=require("./index").ready?42:0;')];
 assert.equal((await run(prepareProjectRun(files,'main.js').source)).at(-1).passed,2);
});
test('rejects external, missing, absolute and escaping require targets in real execution',async()=>{
 for(const spec of ['node:fs','lodash','/root','../../private','./missing','./x\\y']){
  const events=await run(prepareProjectRun([f('main.js','require('+JSON.stringify(spec)+')')],'main.js').source);
  assert.equal(events.at(-1).error,true,spec);assert.ok(events.some(e=>e.kind==='error'));
 }
});
test('retains JSON reserved keys and ignores unrequired modules at runtime',async()=>{
 const files=[f('main.js','test("data",()=>assert.ok(Object.hasOwn(require("./meta"),"__proto__")));'),f('meta.json','{"__proto__":{"check":true}}'),f('unused.js','throw Error("must not execute")')];
 assert.equal((await run(prepareProjectRun(files,'main.js').source)).at(-1).passed,1);
});
test('checks entry, attached JSON, path and total code limit before returning a snapshot',()=>{
 for(const [files,entry,pattern] of [
  [[f('test.mjs','export default 1')],'test.mjs',/PROJECT_RUN_ENTRY/],
  [[f('main.js','return 2'),f('bad.json','{')],'main.js',/PROJECT_RUN_JSON/],
  [[f('../x.js','')],'../x.js',/PROJECT_FILE_INVALID/],
  [[f('main.js',' '.repeat(LAB_LIMITS.code))],'main.js',/PROJECT_RUN_LIMIT/],
 ])assert.throws(()=>prepareProjectRun(files,entry),pattern);
});
test('preparation does not execute attached code and handles unicode path safely',async()=>{
 const path='test\u2028name.js',files=[f(path,'test("unicode",()=>assert.ok(__filename.includes("\\u2028")));')];
 assert.equal((await run(prepareProjectRun(files,path).source)).at(-1).passed,1);
 assert.doesNotThrow(()=>prepareProjectRun([f('main.js','throw Error("not executed")')],'main.js'));
});

test('suite recognizes conventional test entries and executes multiple real test files',async()=>{
 const files=[f('src/counter.js','let n=0;exports.next=()=>++n;'),f('tests/first.js','const {next}=require("../src/counter");test("starts fresh",()=>assert.equal(next(),1));'),f('second.spec.cjs','const {next}=require("./src/counter");test("fresh cache",async()=>assert.equal(next(),1));'),f('notes.md','not executable')];
 assert.deepEqual(projectTestEntries(files),['tests/first.js','second.spec.cjs']);
 const snapshot=JSON.stringify(files),bundle=prepareProjectSuite(files),messages=await run(bundle.source);
 assert.equal(JSON.stringify(files),snapshot);
 assert.deepEqual(bundle.entries,['tests/first.js','second.spec.cjs']);
 assert.equal(messages.at(-1).passed,2);assert.equal(messages.at(-1).failed,0);
 assert.ok(messages.some(x=>x.kind==='pass'&&x.text.includes('tests/first.js :: starts fresh')));
 assert.ok(messages.some(x=>x.kind==='pass'&&x.text.includes('second.spec.cjs :: fresh cache')));
 assert.deepEqual(JSON.parse(messages.find(x=>x.kind==='result').text).loaded,bundle.entries);
});
test('suite retains assertion failure, missing modules and empty entries while continuing',async()=>{
 const files=[f('bad.test.js','test("wrong",()=>assert.equal(1,2));'),f('missing.test.js','require("./missing");'),f('empty.test.js','module.exports=1;'),f('good.test.js','test("ok",()=>assert.equal(9,9));')];
 const events=await run(prepareProjectSuite(files).source),last=events.at(-1);
 assert.equal(last.passed,1);assert.equal(last.failed,3);assert.ok(!last.error);
 for(const label of ['bad.test.js :: wrong','missing.test.js :: entry loading failed','empty.test.js :: no tests registered'])assert.ok(events.some(e=>e.kind==='fail'&&e.text.includes(label)));
 assert.ok(events.some(e=>e.kind==='pass'&&e.text.includes('good.test.js :: ok')));
});
test('suite keeps existing worker caps and rejects oversized and missing test sets',async()=>{
 assert.throws(()=>prepareProjectSuite([f('src/x.js','')]),/PROJECT_SUITE_EMPTY/);
 assert.throws(()=>prepareProjectSuite(Array.from({length:MAX_SUITE_ENTRIES+1},(_,i)=>f('tests/'+i+'.js',''))),/PROJECT_SUITE_LIMIT/);
 assert.throws(()=>prepareProjectSuite([f('tests/x.js',' '.repeat(LAB_LIMITS.code))]),/PROJECT_RUN_LIMIT/);
 const messages=await run(prepareProjectSuite([f('tests/a.js','for(let i=0;i<31;i++)test("x"+i,()=>assert.ok(true))')]).source);
 assert.equal(messages.at(-1).error,true);
});

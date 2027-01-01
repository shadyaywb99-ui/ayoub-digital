import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {projectRunEntries,prepareProjectRun} from './agent-project-run-v1.mjs';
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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localPlan,selectMode,codeReview,runPlan,generationPrompt} from './agent-engine.mjs';
import {archiveRun,wordRun,resultFiles,projectOutputFiles} from './agent-artifacts.mjs';
import {readZip} from './studio-core.mjs';
const source='// TODO: review\nconst x = 1;\nfetch("/data");\nconst password = "example";\n';
test('Code review is a bounded local workflow; no code execution',async()=>{
 assert.equal(selectMode('Review JavaScript code'),'coding');
 assert.equal(selectMode('Apply for a programmer job'),'outreach');
 assert.deepEqual(localPlan({goal:'Review JavaScript code',context:source}),['inspect','codecheck','checklist']);
 const result=await runPlan(['codecheck'],{goal:'review',context:source,lang:'en'});
 assert.equal(result[0].status,'done');
 assert.equal(result[0].result.lines,5);
 assert.equal(result[0].result.nonempty,4);
 assert.deepEqual(result[0].result.matches.map(m=>m.lines),[[1],[3],[4]]);
 assert.ok(!result[0].result.text.includes('example'));
 assert.match(result[0].result.text,/no code was executed/);
 assert.throws(()=>codeReview('  '),/EMPTY_DATA/);
 assert.match(generationPrompt({goal:'review',mode:'coding'}),/Do not claim to execute/);
});
const run={goal:'Sample task',planSource:'localPlan',results:[
 {tool:'json',status:'done',result:{text:'{"n":1}',file:{name:'data.json',content:'{"n":1}'}}},
 {tool:'ai',status:'done',result:{text:'Example\n```javascript ../../bad.js\nreturn 42;\n```\n\n```python src/demo.py\nprint(7)\n```'}},
 {tool:'website',status:'failed',result:{file:{name:'bad.html',content:'bad'}}}
]};
test('Bundle contains report and genuine downloadable artifacts, not failed outputs',async()=>{
 const files=await readZip(archiveRun(run));
 assert.deepEqual([...files.keys()],['report.md','step-1/output-1-data.json','step-2/output-1-artifact-1.js','step-2/output-2-demo.py']);
 assert.equal(new TextDecoder().decode(files.get('step-2/output-1-artifact-1.js')),'return 42;');
 assert.match(new TextDecoder().decode(files.get('report.md')),/Sample task/);
 assert.equal(resultFiles({tool:'ai',status:'done',result:{text:'```js\nunfinished'}}).length,0);
});
test('Native Word report contains real results and status',async()=>{
 const files=await readZip(wordRun(run,'ar'),n=>n==='word/document.xml');
 const xml=new TextDecoder().decode(files.get('word/document.xml'));
 assert.match(xml,/Sample task/);assert.match(xml,/w:bidi/);
});

test('failed JavaScript execution evidence is included in ZIP without fake successful outputs',async()=>{
 const report={name:'nova-execution-results.json',type:'application/json',content:'{"status":"failed","reportedTests":{"passed":0,"failed":1}}'};
 const files=await readZip(archiveRun({goal:'suite',planSource:'localPlan',results:[{tool:'js-run',status:'failed',result:{executionReport:report,text:'failed',file:{name:'unverified.txt',content:'not an output'}}}]}));
 assert.deepEqual([...files.keys()],['report.md','step-1/output-1-nova-execution-results.json']);
 assert.equal(JSON.parse(new TextDecoder().decode(files.get('step-1/output-1-nova-execution-results.json'))).reportedTests.failed,1);
});

test('project output candidates retain a generated code family and actual failed-run evidence',()=>{
 const files=projectOutputFiles([{tool:'ai',status:'done',result:{text:'\u0060\u0060\u0060js src/math.js\nexports.sum=(a,b)=>a+b;\n\u0060\u0060\u0060\n\u0060\u0060\u0060js tests/math.test.js\nrequire("../src/math");\n\u0060\u0060\u0060'}},{tool:'js-run',status:'failed',result:{executionReport:{name:'nova-execution-results.json',type:'application/json',content:'{"status":"failed"}'},file:{name:'bad.txt',content:'not a report'}}},{tool:'xlsx',status:'done',result:{file:{name:'data.xlsx',content:new Uint8Array([0])}}}]);
 assert.deepEqual(files.map(f=>f.name),['step-1/src/math.js','step-1/tests/math.test.js','step-2/nova-execution-results.json']);
 assert.equal(files[1].content,'require("../src/math");');
});

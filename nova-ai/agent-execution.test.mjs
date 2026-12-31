import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,localPlan,editPlan,runPlan,verifyToolResult,planPrompt,generationPrompt,exportRun} from './agent-engine.mjs';
import {csvToJson,jsonToCsv,verifyDataArtifact} from './agent-data-v1.mjs';
import {archiveRun} from './agent-artifacts.mjs';
import {readZip} from './studio-core.mjs';

test('Explicit conversion goals route to real tools in English and Arabic',()=>{
 assert.deepEqual(localPlan({goal:'Convert CSV to JSON',context:'a,b\n1,2'}),['inspect','csv','csv-to-json']);
 assert.deepEqual(localPlan({goal:'حوّل JSON إلى CSV',context:'[{"a":1}]'}),['inspect','json','json-to-csv']);
});
test('User can reorder, add and remove unique tools; no arbitrary or extra cloud tool',()=>{
 let plan=editPlan(['inspect','csv','ai'],'add','csv-to-json');
 assert.deepEqual(plan,['inspect','csv','csv-to-json','ai']);
 plan=editPlan(plan,'up','csv-to-json');assert.deepEqual(plan,['inspect','csv-to-json','csv','ai']);
 assert.deepEqual(editPlan(plan,'remove','ai'),['inspect','csv-to-json','csv']);
 for(const [action,tool] of [['add','shell'],['add','ai'],['add','csv'],['down','csv'],['up','ai']])assert.throws(()=>editPlan(plan,action,tool));
 assert.throws(()=>editPlan(['inspect'],'remove','inspect'));
 assert.throws(()=>editPlan(['inspect','csv','json','digest','codecheck'],'add','checklist'));
});
test('CSV conversion retains quoted cells, whitespace, Arabic and reserved keys',()=>{
 const source='name;__proto__;note\n"أحمد";"safe";"a,b\n  line"\n"  B  ";x;""';
 const out=csvToJson(source,parseCSV,'ar');
 const data=JSON.parse(out.file.content);assert.equal(data[0].name,'أحمد');assert.equal(data[0].__proto__,'safe');assert.equal(data[0].note,'a,b\n  line');assert.equal(data[1].name,'  B  ');
 assert.equal(verifyDataArtifact('csv-to-json',source,out,parseCSV),true);
 assert.equal(verifyDataArtifact('csv-to-json',source,{file:{content:'[]'}},parseCSV),false);
 assert.throws(()=>csvToJson('a,a\nx,y',parseCSV),/INVALID_HEADERS/);
 assert.throws(()=>csvToJson('a,b\nx',parseCSV),/IRREGULAR_ROWS/);
});
test('JSON conversion protects spreadsheet text, retains numbers and escaped quotes',()=>{
 const raw=JSON.stringify([{name:'أحمد',formula:'=1+1',negative:-2,quoted:'a"b'},{name:'B',formula:'  @SUM(1)',quoted:'x\ny',other:null}]);
 const out=jsonToCsv(raw,'en'),matrix=parseCSV(out.file.content,',');
 assert.deepEqual(matrix[0],['name','formula','negative','quoted','other']);
 assert.equal(matrix[1][1],"'=1+1");assert.equal(matrix[1][2],'-2');assert.equal(matrix[1][3],'a"b');assert.equal(matrix[2][1],"'  @SUM(1)");assert.equal(matrix[2][3],'x\ny');
 assert.equal(verifyDataArtifact('json-to-csv',raw,out,parseCSV),true);
 assert.equal(verifyDataArtifact('json-to-csv',raw,{file:{content:'"x"'}},parseCSV),false);
 assert.throws(()=>jsonToCsv('[{"nested":{"a":1}}]'),/FLAT_ARRAY_REQUIRED/);
});
test('Execution labels verified data and unverified model / drafts, includes failures',async()=>{
 const state={goal:'Convert CSV to JSON',context:'name,amount\nA,5',lang:'en'};
 const results=await runPlan(['csv','csv-to-json','checklist','ai'],state,{generate:async prompt=>{assert.match(prompt,/verification/);return 'Draft answer'}});
 assert.deepEqual(results.map(r=>r.verification),['verified','verified','review','review']);
 assert.ok(results.every(r=>r.status==='done'));
 const archive=await readZip(archiveRun({...state,planSource:'localPlan',results}));
 assert.ok([...archive.keys()].some(n=>n.endsWith('nova-converted.json')));
 assert.match(exportRun({...state,planSource:'localPlan',results}),/Data structure \/ round-trip check passed/);
 assert.equal(verifyToolResult('json',{context:'{"a":1}'},{text:'{"a":2}',file:{content:'{"a":2}'}}),'failed');
 const failed=await runPlan(['csv-to-json','ai'],{...state,context:'name,name\nA,B'},{generate:async prompt=>{assert.match(prompt,/"status":"failed"/);return 'Input requires correction'}});
 assert.equal(failed[0].status,'failed');assert.equal(failed[0].result,undefined);assert.equal(failed[1].verification,'review');
});
test('Cloud prompt budget preserves valid JSON with escape-heavy content',()=>{
 const input={goal:'"\\'.repeat(800),context:'"\\'.repeat(800),memory:'"\\'.repeat(300),results:[{tool:'csv',status:'done',verification:'verified',result:{text:'"\\'.repeat(200)}}]};
 for(const p of [planPrompt(input),generationPrompt(input)]){assert.ok(p.length<=3000);const data=JSON.parse(p.slice(p.indexOf('{"goal"')));assert.ok(data.goal)}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareProjectTransaction,prepareLiteralReplace,applyProjectTransaction,undoProjectTransaction,describeProjectTransaction,projectPatchRequest,parseProjectPatch,validateProjectText,exportProjectZip} from './agent-project-edit-v1.mjs';
import {readProjectArchive} from './agent-project-v1.mjs';
import {localPlan,runPlan} from './agent-engine.mjs';
const a={name:'src/app.js',content:'const answer = 1;\nconsole.log(answer);'},b={name:'src/util.js',content:'export const answer = 1;\n// شرح'};
test('multi-file literal replace previews without modifying input',()=>{
 const base=[a,b],before=JSON.stringify(base),tx=prepareLiteralReplace(base,{find:'answer = 1',replacement:'answer = 42'});
 assert.equal(JSON.stringify(base),before);assert.equal(tx.details.length,2);
 assert(tx.next.every(f=>f.content.includes('answer = 42')));
 assert(describeProjectTransaction(tx,'ar').includes('قبل:'));
 const applied=applyProjectTransaction(base,tx);assert.deepEqual(applied.next,tx.next);
 assert.deepEqual(undoProjectTransaction(applied.next,applied),base);
});
test('selected scope and empty replacement',()=>{
 const tx=prepareLiteralReplace([a,b],{find:'answer',replacement:'',path:a.name});
 assert.equal(tx.details[0].count,2);assert.equal(tx.next[1].content,b.content);
 assert.throws(()=>prepareLiteralReplace([a,b],{find:'not present',replacement:'x'}),/PATCH_NO_MATCH/);
});
test('stale preview and undo fail atomically',()=>{
 const tx=prepareLiteralReplace([a,b],{find:'answer = 1',replacement:'answer = 2'});
 const edited=[a,{...b,content:b.content+'\n// change'}];
 assert.throws(()=>applyProjectTransaction(edited,tx),/PATCH_STALE/);
 assert.throws(()=>undoProjectTransaction(edited,tx),/PATCH_STALE/);assert.equal(edited[0],a);
});
test('cloud-style exact anchor must be unique and operations atomic',()=>{
 assert.throws(()=>prepareProjectTransaction([a,b],[{path:a.name,old:'answer',new:'result'}]),/PATCH_CONFLICT/);
 assert.throws(()=>prepareProjectTransaction([a,b],[{path:a.name,old:'const answer',new:'const result'},{path:b.name,old:'missing',new:'x'}]),/PATCH_CONFLICT/);
 assert(a.content.includes('const answer'));
});
test('create new text file, reject duplicate, secret path and directory collision',()=>{
 const tx=prepareProjectTransaction([a],[{path:'src/new.js',old:null,new:'export const x=1;'}]);
 assert.equal(tx.next.length,2);assert.deepEqual(undoProjectTransaction(tx.next,tx),[a]);
 assert.throws(()=>prepareProjectTransaction([a],[{path:'SRC/APP.JS',old:null,new:'x'}]),/PATCH_CONFLICT/);
 assert.throws(()=>prepareProjectTransaction([a],[{path:'../evil.js',old:null,new:'x'}]),/PATCH_INVALID/);
 assert.throws(()=>prepareProjectTransaction([a],[{path:'secret.json',old:null,new:'x'}]),/PATCH_INVALID/);
 assert.throws(()=>prepareProjectTransaction([a],[{path:'src/app.js/nested.js',old:null,new:'x'}]),/PATCH_CONFLICT/);
});
test('bounded repeated replacement and output length',()=>{
 const f={name:'x.txt',content:'a'.repeat(201)};assert.throws(()=>prepareLiteralReplace([f],{find:'a',replacement:'b'}),/PATCH_EMPTY_OR_LIMIT/);
 assert.throws(()=>prepareProjectTransaction([{name:'x.txt',content:'a'.repeat(119999)+'X'}],[{path:'x.txt',old:'X',new:'abc'}]),/PATCH_EMPTY_OR_LIMIT/);
});
test('exact source excerpt request bounded, unrelated private file excluded',()=>{
 const request=projectPatchRequest([a,b,{name:'private.txt',content:'irrelevant-private-data'}],'change answer',a.name);
 assert(request.prompt.length<=3000);assert(request.prompt.includes('const answer = 1;'));assert(!request.prompt.includes('irrelevant-private-data'));
});
test('cloud response validates sent exact source, rejects guessed anchor and unknown keys',()=>{
 const req=projectPatchRequest([a,b],'change answer',a.name);
 const result=parseProjectPatch(JSON.stringify({changes:[{path:a.name,old:'const answer = 1;',new:'const answer = 42;'}]}),[a,b],req);
 assert(result.patch.changes.length===1);assert(result.text.includes('Nothing has been applied'));assert(a.content.includes(' = 1'));
 assert.throws(()=>parseProjectPatch(JSON.stringify({changes:[{path:b.name,old:'// شرح',new:'// explanation'}]}),[a,b],{excerpts:[{path:a.name,text:a.content}]}),/PATCH_UNSEEN/);
 assert.throws(()=>parseProjectPatch('{"changes":[]}',[a,b],req),/PATCH_EMPTY_OR_LIMIT/);
 assert.throws(()=>parseProjectPatch('{"changes":[],"other":true}',[a,b],req),/PATCH_INVALID/);
});
test('patch plan makes one optional cloud call and never executes or writes',async()=>{
 const state={goal:'change answer to 42',projectFiles:[a,b],projectSelected:a.name,projectPatch:true,cloud:true};
 assert.deepEqual(localPlan(state),['ai']);let calls=0;
 const r=await runPlan(['ai'],state,{generate:async prompt=>{calls++;assert(prompt.includes('const answer = 1;'));return JSON.stringify({changes:[{path:a.name,old:'const answer = 1;',new:'const answer = 42;'}]})}});
 assert.equal(calls,1);assert.equal(r[0].status,'done');assert(r[0].result.patch);assert(a.content.includes(' = 1'));
});
test('validate JSON and export changed working files as real ZIP',async()=>{
 const tx=prepareLiteralReplace([a,b],{find:'answer = 1',replacement:'answer = 7'});
 const result=validateProjectText([...tx.next,{name:'ok.json',content:'{"ok":true}'},{name:'bad.json',content:'{'}],'ar');
 assert.equal(result.checked,2);assert.deepEqual(result.invalid,['bad.json']);
 assert.deepEqual(await readProjectArchive(exportProjectZip(tx.next)),tx.next);
});

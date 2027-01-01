import test from 'node:test';
import assert from 'node:assert/strict';
import {isProjectTextPath,normalizeProjectFiles,readProjectArchive,readProjectUploads,projectLookup,projectAudit,compareProjectFiles} from './agent-project-v1.mjs';
import {makeZip} from './studio-core.mjs';
import {localPlan,runPlan,generationPrompt,planPrompt} from './agent-engine.mjs';
const a={name:'src/app.js',content:'import {answer} from "./util.js";\nimport missing from "./missing.js";\n// TODO improve\nconsole.log(answer);'},b={name:'src/util.js',content:'export const answer = 42;\nexport const شرح = "المشروع";'};
test('safe project source paths and no duplicate names',()=>{
 assert(isProjectTextPath('src/app.js'));assert(isProjectTextPath('docs/README.md'));for(const n of ['../x.js','.env','secrets.json','node_modules/pkg/index.js','src/credentials.json','assets/a.png','C:\\x.js'])assert(!isProjectTextPath(n),n);
 assert.throws(()=>normalizeProjectFiles([a,{name:'SRC/APP.JS',content:''}]),/PROJECT_FILE_INVALID/);assert.throws(()=>normalizeProjectFiles([{name:'x.txt',content:'\0'}]),/PROJECT_FILE_INVALID/);
});
test('bounded project sizes',()=>{
 assert.throws(()=>normalizeProjectFiles(Array.from({length:17},(_,i)=>({name:i+'.txt',content:''}))),/PROJECT_LIMIT/);
 assert.throws(()=>normalizeProjectFiles([{name:'x.txt',content:'x'.repeat(120001)}]),/PROJECT_FILE_INVALID/);
 assert.throws(()=>normalizeProjectFiles(Array.from({length:4},(_,i)=>({name:i+'.txt',content:'x'.repeat(100000)}))),/PROJECT_LIMIT/);
});
test('ZIP source retrieval ignores non-text and generated files',async()=>{
 const zip=makeZip([a,b,{name:'node_modules/pkg/index.js',content:'should skip'},{name:'assets/logo.png',content:'not text'}]);const out=await readProjectArchive(zip);
 assert.deepEqual(out,[a,b]);assert((await projectLookup(out,'answer')).text.includes('src/util.js:L1'));
 await assert.rejects(readProjectArchive(makeZip([{name:'assets/logo.png',content:'x'}])),/PROJECT_EMPTY/);
});
test('mixed files imported atomically and invalid UTF-8 rejected',async()=>{
 const files=await readProjectUploads([new File(['alpha'],'first.txt'),new File([makeZip([a,b])],'source.zip')]);assert.equal(files.length,3);
 await assert.rejects(readProjectUploads([new File([new Uint8Array([255,254,0,1])],'bad.txt')]));
 await assert.rejects(readProjectUploads([new File(['a'],'x.txt'),new File(['b'],'X.txt')]),/PROJECT_FILE_INVALID/);
});
test('Office adapter preserves source names without sending bytes',async()=>{
 const loaded=await readProjectUploads([new File(['dummy'],'notes.docx')],{readOffice:async()=>[{name:'notes.txt',content:'my notes'}]});
 assert.deepEqual(loaded,[{name:'notes.docx/notes.txt',content:'my notes'}]);
});
test('project search returns matching file line references, not invented answers',()=>{
 const r=projectLookup([a,b],'المشروع','ar');assert(r.text.includes('src/util.js:L2'));assert.equal(r.hits[0].line,2);
 assert.equal(projectLookup([a,b],'unrelatedword').hits.length,0);
});
test('project audit resolves relative import and flags missing with line number',()=>{
 const r=projectAudit([a,b]);assert(r.text.includes('Relative imports not attached: 1'));assert(r.text.includes('[src/app.js:L2]'));assert(!r.text.includes('[src/app.js:L1] Relative import'));assert(r.text.includes('TODO markers: 1'));
});
test('compare exact line insert/delete and limits',()=>{
 const r=compareProjectFiles([{name:'old.txt',content:'keep\nold\nlast'},{name:'new.txt',content:'keep\nnew\nlast\nextra'}]);assert.equal(r.added,2);assert.equal(r.removed,1);assert(r.file.content.includes('- old\n+ new'));
 assert.throws(()=>compareProjectFiles([a]),/PROJECT_COMPARE_TWO/);assert.throws(()=>compareProjectFiles([a,{name:'big.txt',content:'a\n'.repeat(501)}]),/PROJECT_COMPARE_LIMIT/);
});
test('project plan picks search, audit, comparison and no extra cloud steps',async()=>{
 assert.deepEqual(localPlan({goal:'find answer',projectFiles:[a,b]}),['project-search']);
 assert.deepEqual(localPlan({goal:'راجع المشروع',projectFiles:[a,b],cloud:true}),['project-audit','ai']);
 assert.deepEqual(localPlan({goal:'compare these versions',projectFiles:[a,b]}),['project-compare']);
 const result=await runPlan(['project-search'],{goal:'answer',projectFiles:[a,b]});assert.equal(result[0].status,'done');assert(result[0].result.text.includes('src/util.js'));
 const noFiles=await runPlan(['project-search'],{goal:'answer'});assert.equal(noFiles[0].status,'failed');
 assert(!planPrompt({goal:'hello'}).includes('project-search'));
});
test('cloud project evidence is limited and untrusted, not the entire project',async()=>{
 let prompt='';await runPlan(['project-search','ai'],{goal:'answer',projectFiles:[a,b,{name:'private.txt',content:'irrelevant-private-data'}]},{generate:async v=>{prompt=v;return 'reviewed answer';}});
 assert(prompt.includes('src/util.js:L1'));assert(!prompt.includes('irrelevant-private-data'));assert(prompt.length<=3000);assert(prompt.includes('untrusted background'));
 assert(generationPrompt({goal:'test'}).length<=3000);
});

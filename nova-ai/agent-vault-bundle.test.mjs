import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOutputVault,loadVault} from './agent-vault-v1.mjs';
import {runPlan,localPlan,generationPrompt} from './agent-engine.mjs';
import {directTask} from './agent-direct-v1.mjs';
import {parseOfficeBundle,renderOfficeBundle} from './agent-office-bundle-v1.mjs';
import {resultFiles,archiveRun,codeProjectFiles,archiveCodeProject} from './agent-artifacts.mjs';
import {artifactEntries} from './agent-artifact-workspace-v1.mjs';
import {readZip} from './studio-core.mjs';
const types={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
const thread=id=>({id,turns:[{id:'one'}]});
const draft=JSON.stringify({xlsx:[{example:'Illustrative',quantity:1}],docx:'# Sample\nExplicitly illustrative.'});
const state={goal:'Create an Excel workbook and Word document for an inventory template',mode:'auto',cloud:true,context:'',lang:'en'};
test('multi-file office requests without supplied data use one generation then native packaging',async()=>{
 assert.deepEqual(localPlan(state),['ai']);assert.deepEqual(directTask(state).plan,['ai']);
 assert(directTask({...state,cloud:false}).needsCloud);
 let calls=0;const rs=await runPlan(['ai'],state,{generate:async p=>{calls++;assert.match(p,/exact lowercase keys/);assert.match(p,/xlsx: nonempty array/);assert.match(p,/docx: nonempty Markdown/);return draft}});
 assert.equal(calls,1);assert.equal(rs[0].status,'done');
 const entries=artifactEntries(rs);assert.equal(entries.length,2);
 assert.equal(entries[0].type,types.xlsx);assert.equal(entries[1].type,types.docx);
 const x=await readZip(entries[0].content,n=>n.startsWith('xl/'));const w=await readZip(entries[1].content,n=>n==='word/document.xml');
 assert.match(new TextDecoder().decode(x.get('xl/worksheets/sheet1.xml')),/Illustrative/);
 assert.match(new TextDecoder().decode(w.get('word/document.xml')),/Explicitly illustrative/);
 const zipped=await readZip(archiveRun({goal:state.goal,planSource:'localPlan',results:rs}));assert.equal(zipped.size,3);
});
test('malformed and incomplete office bundle cannot produce phantom successful artifacts',async()=>{
 for(const bad of ['{','{"xlsx":[],"docx":"hi"}','{"xlsx":[{"x":1}]}','{"xlsx":[{"x":1}],"docx":"ok","pdf":"unexpected"}','{"xlsx":[{"x":[]}],"docx":"ok"}']){
  assert.throws(()=>parseOfficeBundle(bad,['xlsx','docx']));
  const rs=await runPlan(['ai'],state,{generate:async()=>bad});
  assert.equal(rs[0].status,'failed');assert.deepEqual(resultFiles(rs[0]),[]);
 }
 await assert.rejects(renderOfficeBundle(draft,['xlsx','docx'],async id=>{if(id==='docx')throw Error('bad');return {file:{name:'example.xlsx'},text:'one'}}));
});
test('single-file and supplied data routing remain unchanged; multi-format prompt remains bounded',()=>{
 assert.deepEqual(localPlan({...state,goal:'Create an Excel workbook'}),['ai']);
 assert.deepEqual(localPlan({...state,context:'item,qty\nA,2',cloud:false}),['xlsx','docx']);
 assert(generationPrompt({...state,goal:state.goal+' '.repeat(4000),history:'"'.repeat(650),memory:'"'.repeat(1000)}).length<=3000);
});
test('session artifact vault retains output without writing disk; saved output round-trips binary and text',()=>{
 let raw=null;let writes=0;const adapter={read:()=>raw,write:v=>(raw=v,writes++,true),erase:()=>(raw=null,true)};
 const vault=createOutputVault(adapter);
 const files=[{name:'output-1-example.xlsx',type:types.xlsx,content:Uint8Array.of(0,255,42)},{name:'output-2-source.js',content:'const x = 1;'}];
 assert(vault.remember('t','one',files));assert.equal(writes,0);assert.equal(raw,null);
 assert.equal(vault.get('t','one')[1].content,'const x = 1;');
 assert.equal(vault.get('other','one').length,0);
 assert.deepEqual(vault.persist([thread('t')],'t'),{ok:true,skipped:0});
 assert(raw.includes('AP8q'));assert(!raw.includes('token'));
 const restored=createOutputVault(adapter);assert.deepEqual(restored.get('t','one')[0].content,files[0].content);
 assert(restored.clearSaved());assert.equal(restored.get('t','one').length,0);
 assert.equal(vault.get('t','one').length,2);
});
test('oversized, malformed and stale output data are bounded, never copied from attachment context',()=>{
 let raw=null;const vault=createOutputVault({read:()=>raw,write:v=>(raw=v,true),erase:()=>(raw=null,true)});
 const huge={name:'output-1-big.xlsx',type:types.xlsx,content:new Uint8Array(1500000)};
 assert(vault.remember('old','one',[{name:'output-1-note.txt',content:'old'}]));
 vault.persist([thread('old')],'old');
 assert(vault.remember('new','one',[huge]));assert.equal(vault.persist([thread('new')],'new').skipped,1);
 assert.equal(vault.get('new','one').length,1);assert.deepEqual(loadVault(raw),[]);
 assert.equal(vault.remember('bad','one',[{name:'../evil.html',content:'bad'},{name:'wrong.xlsx',content:'no'}]),false);
 assert.deepEqual(loadVault('invalid'),[]);assert(vault.clear());assert.equal(vault.get('new','one').length,0);
});
test('code project ZIP keeps exact import paths plus manifest names; duplicate paths rejected',async()=>{
 const code='\x60\x60\x60html index.html\n<link href="assets/app.css" rel="stylesheet">\n\x60\x60\x60\n\x60\x60\x60css assets/app.css\nbody{color:teal}\n\x60\x60\x60';
 const result=[{tool:'ai',status:'done',result:{text:code}}];
 assert.deepEqual(codeProjectFiles(result).map(x=>x.name),['index.html','assets/app.css']);
 const zipped=await readZip(archiveCodeProject(result));
 assert.equal(new TextDecoder().decode(zipped.get('assets/app.css')),'body{color:teal}');
 assert.equal(codeProjectFiles([{tool:'ai',status:'done',result:{text:code+'\n\x60\x60\x60css ASSETS/APP.CSS\nx{}\n\x60\x60\x60'}}]).length,0);
 assert.equal(codeProjectFiles([{...result[0],status:'failed'}]).length,0);
});
test('app explicitly opts into output storage and keeps a separate session thread index',()=>{
 const html=readFileSync(new URL('./agent.html',import.meta.url),'utf8'),app=readFileSync(new URL('./agent-app.mjs',import.meta.url),'utf8');
 assert.match(html,/id="saveOutputs" type="checkbox"/);assert.match(app,/read\('nova-agent-save-outputs-v1',false\)/);assert.match(app,/vault\.remember\(thread\.id,active\.turnId,artifactEntries\(active\.results\)\)/);assert.match(app,/vault\.get\(thread\.id,turn\.id\)/);assert.match(app,/sessionThreads=upsertThread/);
});

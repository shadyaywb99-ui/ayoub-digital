import {test} from 'node:test';
import assert from 'node:assert/strict';
import {retrieveProject,localContextReport,relevantContext,retrievalTerms} from './project-retrieval.mjs';
import {cloudPacket,localCommand,newProject,putFile} from './studio-core.mjs';
const files=[
 {name:'launch.md',content:'Unrelated opening.\nThe deployment budget is 25 EUR.\nSchedule: Tuesday.'},
 {name:'finance.txt',content:'Secret test marker not relevant.\nBudget approval requires review.'},
 {name:'عقد.txt',content:'معلومات أولية\nالمَوْعِد النِهائي لتسليم المشروع الخميس.\nالبند الآخر.'},
 {name:'code.js',content:'const x = 1;\n'+('x '.repeat(500))+' deployment budget = 25;'},
];
test('Ranks relevant excerpts, preserves source line and long-line evidence',()=>{
 const hits=retrieveProject(files,'What is the deployment budget?');
 assert.equal(hits[0].name,'code.js'); // deterministic tie by filename
 assert.equal(hits[0].line,2);
 assert.match(hits[0].text,/deployment budget/);
 assert.ok(hits.some(h=>h.name==='launch.md'&&h.line===2));
 assert.ok(!hits.some(h=>h.text.includes('Secret test marker')));
 assert.ok(hits.length<=6);
});
test('Arabic diacritics and query stopwords normalize to matching evidence',()=>{
 assert.deepEqual(retrievalTerms('ما الموعد النهائي؟'),['الموعد','النهايي']);
 const hits=retrieveProject(files,'ما الموعد النهائي؟');
 assert.equal(hits[0].name,'عقد.txt');assert.equal(hits[0].line,2);
 assert.match(localContextReport(files,'ما الموعد النهائي؟','ar'),/الخميس/);
 assert.match(localContextReport(files,'unmatchedword','en'),/No keyword-matching/);
});
test('Cloud scope remains opt-in, exact bounded excerpts include attribution',()=>{
 let p=newProject('p','Test');for(const f of files)p=putFile(p,f.name,f.content);
 p={...p,selected:'finance.txt',notes:'private note',turns:[{user:'question',answer:'private past answer',engine:'cloud'}]};
 const input='What is the deployment budget?';
 const absent=cloudPacket({prompt:input,project:p});
 assert.equal(absent.input,input);assert.equal(absent.history.length,0);
 const packet=cloudPacket({prompt:input,project:p,useRelevant:true,useFile:true});
 assert.match(packet.input,/launch\.md:L2/);assert.match(packet.input,/deployment budget is 25 EUR/);
 assert.ok(!packet.input.includes('Secret test marker'));assert.ok(!packet.input.includes('private note'));assert.equal(packet.history.length,0);
 assert.ok(packet.input.length<=3000);
 assert.match(localCommand('/context deployment budget',p,'en'),/launch\.md:L2/);
});
test('Relevant evidence is JSON encoded and never cut in mid-record',()=>{
 const files=[{name:'a.txt',content:'budget says "quote" [data] '+('z'.repeat(500))},{name:'b.txt',content:'budget 2'}];
 for(const budget of [100,220,500,1300]){
  const s=relevantContext(files,'budget',budget);assert.ok(s.length<=budget);
  for(const line of s.split('\n').filter(l=>l.startsWith('{'))){const row=JSON.parse(line);assert.ok(row.source);assert.match(row.excerpt,/budget/)}
 }
 assert.match(relevantContext(files,'unknown',500),/No matching/);
});
test('Caps output across repeated files and rejects empty query',()=>{
 const f=[{name:'repeated.txt',content:('needle\n').repeat(10000)}];
 assert.equal(retrieveProject(f,'needle').length,2);
 assert.deepEqual(retrieveProject(f,''),[]);
});

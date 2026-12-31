import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorkbook,makeDeck,makeDocument,deckOutline,workbookMatrix} from './agent-office-v1.mjs';
import {pdfFromJpegPages} from './agent-pdf-v1.mjs';
import {requestedFiles,localPlan,parseCSV,runPlan,generationPrompt} from './agent-engine.mjs';
import {readZip,LIMITS,makeZip} from './studio-core.mjs?v=56.1';
import {archiveRun,resultFiles} from './agent-artifacts.mjs';
import {normalizeRecipe,readRecipes,addRecipe} from './agent-recipes-v1.mjs';
import {TOOL_IDS} from './agent-engine.mjs';
const text=(map,path)=>new TextDecoder().decode(map.get(path));
test('explicit file format routing, not accidental Word/PDF mentions',()=>{
 assert.deepEqual(requestedFiles('create a PowerPoint presentation to explain this'),['pptx']);
 assert.deepEqual(requestedFiles('حوّل CSV إلى Excel'),['xlsx']);
 assert.deepEqual(requestedFiles('حوّل PDF إلى Word'),['docx']);
 assert.deepEqual(requestedFiles('write a word count'),[]);
 assert.deepEqual(requestedFiles('Summarize PDF file'),[]);
 assert.deepEqual(localPlan({goal:'أنشئ مستند Word',context:'ملاحظات'}),['docx']);
 assert.deepEqual(localPlan({goal:'Create an Excel workbook',cloud:true,context:''}),['ai']);
 assert.match(generationPrompt({goal:'Create a PowerPoint presentation'}),/Return ONLY JSON/);
});
test('Excel matrix preserves identifiers, formula-looking strings and JSON typed data',()=>{
 const {rows}=workbookMatrix('id,qty,note\n001,3,=SUM(1+1)\n002,-4,"مرحبا, نص"',parseCSV);
 assert.deepEqual(rows,[['001',3,'=SUM(1+1)'],['002',-4,'مرحبا, نص']]);
 assert.deepEqual(workbookMatrix('[{"id":"001","qty":2,"flag":true},{"id":"002","qty":null}]',parseCSV).rows,[['001',2,true],['002',null,null]]);
 for(const bad of ['a,a\n1,2','a,b\n1','[{"a":{"b":1}}]','[{"x":9007199254740992}]'])assert.throws(()=>workbookMatrix(bad,parseCSV));
});
test('XLSX package contains typed data, filters and formulas only in trusted summary',async()=>{
 const r=makeWorkbook('id,qty,note\n001,3,=1+1\n002,7,مرحبا',parseCSV,'ar');
 const files=await readZip(r.file.content,n=>n.startsWith('xl/'));
 const data=text(files,'xl/worksheets/sheet1.xml'),summary=text(files,'xl/worksheets/sheet2.xml');
 assert.match(data,/rightToLeft="1"/);assert.match(data,/autoFilter/);assert.match(data,/<t xml:space="preserve">=1\+1<\/t>/);assert(!data.includes('<f>'));
 assert.match(summary,/<f>SUM\(&apos;Data&apos;!B2:B3\)<\/f><v>10<\/v>/);
 assert.match(summary,/<f>AVERAGE\(&apos;Data&apos;!B2:B3\)<\/f><v>5<\/v>/);
});
test('PPTX package contains editable slide text, theme and relationships',async()=>{
 const r=makeDeck('# Title\n## One\n- نص عربي\n- English\n## Two\n- Last','Goal','ar');
 const files=await readZip(r.file.content,n=>n.startsWith('ppt/'));
 assert(files.has('ppt/theme/theme1.xml'));assert(files.has('ppt/slides/_rels/slide3.xml.rels'));
 assert.match(text(files,'ppt/presentation.xml'),/sldId id="258"/);
 assert.match(text(files,'ppt/slides/slide2.xml'),/نص عربي/);assert.match(text(files,'ppt/slides/slide2.xml'),/rtl="1"/);
 const long='example '.repeat(60);const slides=deckOutline('# T\n## Topic\n'+long,'Goal');assert(slides.length>2);
 assert.throws(()=>deckOutline('# X\n## '+('q'.repeat(100))+'\nTest','Goal'),/DECK_TITLE_LIMIT/);
});
test('WORD creation and binary archive preserve document bytes',async()=>{
 const r=makeDocument('# Arabic\n- مرحبا','Title','ar');
 const files=await readZip(r.file.content,n=>n==='word/document.xml');assert.match(text(files,'word/document.xml'),/مرحبا/);
 const run={goal:'doc',planSource:'localPlan',results:[{tool:'docx',status:'done',result:r}]};
 const zip=await readZip(archiveRun(run));assert.deepEqual(zip.get('step-1/output-1-nova-document.docx'),r.file.content);
 assert.equal(resultFiles(run.results[0])[0].type,r.file.type);
 assert.throws(()=>makeZip([{name:'x.bin',content:Uint8Array.of(1)}]));
});
test('binary archives are bounded and path validated',()=>{
 assert.throws(()=>makeZip([{name:'../x',content:Uint8Array.of(1)}],{binary:true}));
 assert.throws(()=>makeZip([{name:'x.bin',content:new Uint8Array(LIMITS.zipBytes)}],{binary:true}));
});
test('PDF pages produce binary header, trailer and correct xref offsets',()=>{
 const data=Uint8Array.of(255,216,1,2,255,217),pdf=pdfFromJpegPages([{width:10,height:20,data},{width:10,height:20,data}]);
 const s=new TextDecoder('latin1').decode(pdf);assert(s.startsWith('%PDF-1.4'));assert.match(s,/\/Count 2/);assert.match(s,/\/Filter \/DCTDecode/);const start=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(start,start+4),'xref');assert(s.endsWith('%%EOF\n'));
 const table=s.slice(start).split('\n').slice(3,11);for(let i=0;i<table.length;i++){const pos=Number(table[i].slice(0,10));assert(s.slice(pos).startsWith((i+1)+' 0 obj'))}
 assert.throws(()=>pdfFromJpegPages([{width:10,height:20,data:Uint8Array.of(1)}]));
});
test('cloud file creation uses one generation call; malformed generated structure does not fake file',async()=>{
 let count=0;const rs=await runPlan(['ai'],{goal:'Create Excel workbook',context:''},{generate:async()=>{count++;return '[{"item":"sample","count":2}]'}});
 assert.equal(count,1);assert.equal(rs[0].status,'done');assert.equal(rs[0].result.file.name,'nova-workbook.xlsx');
 const fail=await runPlan(['ai'],{goal:'Create PowerPoint presentation',context:''},{generate:async()=> 'not JSON'});
 assert.equal(fail[0].status,'failed');assert(!fail[0].result.file);
});
test('research requires explicit approval; only goal excerpt is sent and partial sources retained',async()=>{
 let called=[];const provider=async(p,q,lang)=>{called.push([p,q,lang]);if(p==='crossref')throw Error('offline');return [{provider:'wiki',title:'Real title',url:'https://en.wikipedia.org/?curid=12',authors:[],year:'',detail:'2026',type:'encyclopedia'}]};
 let rs=await runPlan(['public-research'],{goal:'search solar',context:'secret context'},{researchProvider:provider});assert.equal(called.length,0);assert.equal(rs[0].error,'RESEARCH_APPROVAL_REQUIRED');
 rs=await runPlan(['public-research'],{goal:'search solar',context:'secret context',researchApproved:true},{researchProvider:provider});assert.equal(called.length,2);assert(called.every(x=>x[1]==='search solar'));assert.equal(rs[0].status,'done');assert.match(rs[0].result.text,/Crossref: unavailable/);assert.match(rs[0].result.text,/not full-text reading/);
 const offline=await runPlan(['public-research'],{goal:'search',researchApproved:true},{researchProvider:async()=>{throw Error('offline')}});assert.equal(offline[0].error,'RESEARCH_UNAVAILABLE');
});
test('reusable skill recipes preserve local allowlists and strip data',()=>{
 const a={id:'a',name:'Office',plan:['xlsx','pptx'],context:'secret',token:'secret'};
 const r=normalizeRecipe(a,TOOL_IDS);assert.deepEqual(r,{id:'a',name:'Office',plan:['xlsx','pptx']});
 assert.equal(normalizeRecipe({...a,plan:['ai']},TOOL_IDS),null);assert.equal(normalizeRecipe({...a,plan:['shell']},TOOL_IDS),null);
 assert.equal(readRecipes([a,a,{...a,id:'b',plan:['ai']}],TOOL_IDS).length,1);
 assert.throws(()=>addRecipe([r],{id:'b',name:'office',plan:['stats']},TOOL_IDS),/DUPLICATE_RECIPE/);
});

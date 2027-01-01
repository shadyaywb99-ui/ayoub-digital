import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directTask,publicQuery} from './agent-direct-v1.mjs';
import {runPlan,parseCSV} from './agent-engine.mjs';
import {researchOutputFormats,sourceDossier,makeResearchFile} from './agent-research-delivery-v1.mjs';
import {readZip} from './studio-core.mjs';
import {artifactEntries,previousResultContext,staticPreview} from './agent-artifact-workspace-v1.mjs';
const utf=(map,name)=>new TextDecoder().decode(map.get(name));
const records=[{provider:'github',title:'react/react',url:'https://github.com/react/react',detail:'JavaScript',excerpt:'Real repository description'}];
test('one natural request uses actual search then requested downloadable formats, with clean external query',()=>{
 const goal='Find GitHub repositories for React and create an Excel file and Word document';
 assert.deepEqual(directTask({goal,mode:'auto'}).plan,['public-research','sources-xlsx','sources-docx']);
 assert.equal(publicQuery(goal),'React');
 const ar='ابحثلي عن فرص عمل برمجة واعمللي تقرير Excel وWord';
 assert.deepEqual(directTask({goal:ar,mode:'auto'}).plan,['public-research','sources-xlsx','sources-docx']);
 assert.equal(publicQuery(ar),'فرص عمل برمجة');
 assert.deepEqual(researchOutputFormats('Search for PDF tutorials'),[]);
 assert.deepEqual(directTask({goal:'ابحث عن الطاقة الشمسية في ملف PDF',mode:'auto'}).plan,['public-research','sources-pdf']);
});
test('approved compound search produces real OOXML source files with URLs and metadata',async()=>{
 const state={goal:'Find GitHub repositories for React and create an Excel file and Word document',researchApproved:true,researchQuery:'React',lang:'en'};
 let calls=0;const plan=directTask({...state,mode:'auto'}).plan;
 const results=await runPlan(plan,state,{researchProvider:async(p,q)=>{calls++;assert.equal(p,'github');assert.equal(q,'React');return records}});
 assert.equal(calls,1);assert.deepEqual(results.map(x=>x.status),['done','done','done']);
 const x=await readZip(results[1].result.file.content,n=>n==='xl/worksheets/sheet1.xml');
 assert.match(utf(x,'xl/worksheets/sheet1.xml'),/https:\/\/github.com\/react\/react/);
 assert.match(utf(x,'xl/worksheets/sheet1.xml'),/Real repository description/);
 assert.match(utf(x,'xl/worksheets/sheet1.xml'),/not a full-text analysis/);
 const w=await readZip(results[2].result.file.content,n=>n==='word/document.xml');
 assert.match(utf(w,'word/document.xml'),/https:\/\/github.com\/react\/react/);
 assert.match(utf(w,'word/document.xml'),/not a full-text analysis/);
 assert.equal(artifactEntries(results).length,3);
});
test('research export with failed or empty source does not invent an artifact',async()=>{
 const state={goal:'Search React and make a Word document',researchApproved:true,researchQuery:'React',lang:'en'};
 for(const fetcher of [async()=>[],async()=>{throw Error('NETWORK')}]){const r=await runPlan(['public-research','sources-docx'],state,{researchProvider:fetcher});assert.equal(r[1].status,'failed');assert.equal(r[1].error,'NO_RESEARCH_EVIDENCE');assert.equal(r[1].result,undefined)}
 assert.throws(()=>sourceDossier([{tool:'public-research',status:'done',result:{sources:[{title:'bad',url:'javascript:alert(1)'}]}}]),/NO_RESEARCH_EVIDENCE/);
});
test('PowerPoint report creates a compact source-backed deck',async()=>{
 const r=await makeResearchFile('sources-pptx',[{tool:'public-research',status:'done',result:{sources:records,text:'GitHub: 1'}}],'en',parseCSV);
 const map=await readZip(r.file.content,n=>n.startsWith('ppt/slides/slide')&&n.endsWith('.xml'));
 assert([...map.values()].some(v=>new TextDecoder().decode(v).includes('https://github.com/react/react')));
});
test('previous source is carried forward only when explicit and unambiguous',()=>{
 const r=[{tool:'website',status:'done',result:{text:'Created prototype',file:{name:'example.html',content:'<h1>Test</h1>',type:'text/html'}}}];
 assert.equal(previousResultContext('عدّل الكود السابق',r).content,'<h1>Test</h1>');assert.equal(previousResultContext('New unrelated request',r),null);
 assert.equal(previousResultContext('Edit the previous code',[...r,...r]),null);
});
test('static preview rebuilds allowlisted nodes, rejects active markup and resource URLs',()=>{
 const ns='http://www.w3.org/1999/xhtml',T=nodeValue=>({nodeType:3,nodeValue}),E=(localName,childNodes=[],attributes=[],textContent='')=>({nodeType:1,namespaceURI:ns,localName,childNodes,attributes:attributes.map(([name,value])=>({name,value})),textContent});
 const tree={nodeType:11,childNodes:[E('style',[],[],'h1{color:teal}'),E('style',[],[],'@import "https://evil.test"'),E('h1',[T('Safe <title>')],[['onclick','bad()'],['class','hero']]),E('script',[T('alert(0)')]),E('a',[T('Visit')],[['href','https://evil.test']]),E('iframe',[],[['src','https://evil.test']]),E('button',[T('Click')])]};
 const doc={createElement:()=>({innerHTML:'',content:tree})};const html=staticPreview('<html dir="rtl">',doc);
 assert.match(html,/default-src 'none'/);assert.match(html,/h1\{color:teal\}/);assert.match(html,/Safe &lt;title&gt;/);assert.match(html,/<button disabled>/);assert.doesNotMatch(html,/evil.test|onclick|<script>|<iframe/);
});
test('workspace CSS/script is loaded from the project and parent CSP remains restricted',()=>{
 const html=readFileSync(new URL('./agent.html',import.meta.url),'utf8');assert.match(html,/agent-artifact-workspace-v1.css/);assert.match(html,/agent-app.mjs\?v=70.1/);assert.match(html,/script-src 'self'/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parsePublicTarget,publicReadInput,readPublicSource,supportedPublicURL} from './agent-public-reader-v1.mjs';
import {chartData,makeChart,wantsChart} from './agent-chart-v1.mjs';
import {runPlan,parseCSV,parseCloudPlan,localPlan,generationPrompt,editPlan} from './agent-engine.mjs';
import {directTask,publicQuery} from './agent-direct-v1.mjs';
const wiki='https://en.wikipedia.org/wiki/Solar_energy';
const git='https://github.com/example/project/blob/main/src/app.js#L2-L3';
const state={goal:'Read '+git,lang:'en',mode:'research',context:'PRIVATE ATTACHMENT',memory:'PRIVATE NOTES'};
test('public read only permits explicit approved Wikipedia/GitHub text routes',()=>{
 assert.equal(publicReadInput('اقرألي '+wiki),wiki);
 assert.equal(publicQuery('Open '+git),git);
 assert.deepEqual(directTask({goal:'Read '+wiki,mode:'auto'}).plan,['public-read']);
 assert.deepEqual(directTask({goal:wiki,mode:'auto',cloud:true}).plan,['public-read','ai']);
 assert.deepEqual(localPlan({goal:'اقرأ '+wiki,cloud:false}),['public-read']);
 assert.equal(publicReadInput('Search for GitHub examples about React'),'');
 assert.deepEqual(directTask({goal:'Find GitHub chart libraries',mode:'auto'}).plan,['public-research']);
 assert.throws(()=>parseCloudPlan('["public-read","public-research"]'));
 assert.throws(()=>editPlan(['public-read'],'add','public-research'));
 const w=new URL(parsePublicTarget(wiki).api);assert.equal(w.origin,'https://en.wikipedia.org');assert.equal(w.searchParams.get('titles'),'Solar energy');assert.equal(w.searchParams.get('explaintext'),'1');
 const g=new URL(parsePublicTarget(git).api);assert.equal(g.origin,'https://api.github.com');assert.equal(g.pathname,'/repos/example/project/contents/src/app.js');assert.equal(g.searchParams.get('ref'),'main');
 assert.equal(parsePublicTarget('https://github.com/example/project').api,'https://api.github.com/repos/example/project/readme');
});
test('URL allowlist refuses credentials, arbitrary sites, traversal, query strings and binary/secret files before network',async()=>{
 for(const bad of ['http://github.com/example/project','https://github.com.evil.example/example/project','https://github.com@evil.example/example/project','https://x:pass@github.com/example/project','https://example.com/a','https://en.wikipedia.org/wiki/X?secret=1','https://github.com/example/project/blob/main/%2e%2e/a.js','https://github.com/example/project/blob/main/.env','https://github.com/example/project/blob/main/a.png','https://github.com/example/project/blob/main/src/app.js?token=abc','https://ar.wikipedia.org/wiki/X#section']){
  assert.equal(supportedPublicURL(bad),null,bad);await assert.rejects(readPublicSource(bad,'en',{fetcher:async()=>{throw Error('unexpected network')}}),/UNSUPPORTED_PUBLIC_URL/);
 }
});
test('reader obtains numbered actual Wikipedia extract with canonical source, not a search snippet',async()=>{
 const r=await readPublicSource(wiki,'en',{fetcher:async(url,opts)=>{
  assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.redirect,'error');assert(!url.includes('PRIVATE'));
  return new Response(JSON.stringify({query:{pages:[{pageid:54,title:'Solar energy',extract:'First source line.\nActual second line.\nAnother paragraph.'}]}}));
 }});
 assert.match(r.text,/https:\/\/en.wikipedia.org\/\?curid=54/);assert.match(r.text,/\[L2\] Actual second line/);assert.match(r.text,/not independent fact-checking/);assert.equal(r.file.name,'nova-public-reading.txt');
 assert.deepEqual(r.links,[{label:'Solar energy',url:'https://en.wikipedia.org/?curid=54'}]);
});
test('GitHub reader decodes UTF-8 bytes and honors exact requested line range',async()=>{
 const raw='const a = 1;\n// مرحبا\nreturn a;\nSECRET-OUTSIDE-RANGE';
 const bytes=new TextEncoder().encode(raw);
 const r=await readPublicSource(git,'ar',{fetcher:async(url,opts)=>{assert.match(url,/ref=main/);assert.equal(opts.credentials,'omit');return new Response(JSON.stringify({type:'file',path:'src/app.js',encoding:'base64',size:bytes.length,content:btoa(String.fromCharCode(...bytes))}))}});
 assert.match(r.text,/\[L2\] \/\/ مرحبا/);assert.match(r.text,/\[L3\] return a/);assert(!r.text.includes('SECRET-OUTSIDE-RANGE'));assert.match(r.text,/مقتطف محدود/);
 await assert.rejects(readPublicSource(git,'en',{fetcher:async()=>new Response(JSON.stringify({type:'dir',encoding:'none'}))}),/NO_SOURCE_TEXT/);
});
test('external read requires approval, never calls AI after retrieval failure, and includes retrieved lines for approved analysis',async()=>{
 let reads=0,ai=0;
 const provider=async(url,lang)=>{reads++;assert.equal(url,git);return {text:'Example\n'+git+'\n[L2] Actual code line',file:{name:'nova-public-reading.txt',content:'[L2] Actual code line'}}};
 const denied=await runPlan(['public-read'],{...state,researchQuery:git},{publicReader:provider});
 assert.equal(denied[0].error,'RESEARCH_APPROVAL_REQUIRED');assert.equal(reads,0);
 const result=await runPlan(['public-read','ai'],{...state,researchQuery:git,researchApproved:true},{publicReader:provider,generate:async p=>{ai++;assert.match(p,/Actual code line/);assert.match(p,/Cite exact \[L#\]/);return 'The line says actual code. [L2]'}});
 assert.equal(reads,1);assert.equal(ai,1);assert.equal(result[1].status,'done');
 const failed=await runPlan(['public-read','ai'],{...state,researchQuery:git,researchApproved:true},{publicReader:async()=>{throw Error('HTTP_404')},generate:async()=>{ai++;return 'bad'}});
 assert.equal(ai,1);assert.equal(failed[0].error,'HTTP_404');assert.equal(failed[1].error,'NO_SOURCE_TEXT');
});
test('reader enforces response and line limits and does not create outputs on HTTP failure',async()=>{
 await assert.rejects(readPublicSource(wiki,'en',{fetcher:async()=>new Response('no',{status:429})}),/HTTP_429/);
 await assert.rejects(readPublicSource(wiki,'en',{fetcher:async()=>new Response('x'.repeat(1200001))}),/RESPONSE_LIMIT/);
 const source=Array.from({length:300},(_,i)=>'line '+(i+1)).join('\n');
 const out=await readPublicSource(wiki,'en',{fetcher:async()=>new Response(JSON.stringify({query:{pages:[{pageid:1,title:'Source',extract:source}]}}))});
 assert.match(out.text,/1–220 of 300/);assert(!out.text.includes('[L221]'));
});
test('local signed bar chart uses exact data, negative/positive values and shared zero scale',async()=>{
 const csv='Month,Sales\nJan,-5\nFeb,10\nMar,0';
 const d=chartData(csv,'Create a chart',parseCSV);assert.equal(d.min,-5);assert.equal(d.max,10);assert(Math.abs(d.zero-100/3)<1e-10);
 const output=makeChart(csv,'Create a chart','en',parseCSV);assert.match(output.file.content,/negative" style="left:0\.00000%;width:33\.33333%/);assert.match(output.file.content,/positive" style="left:33\.33333%;width:66\.66667%/);
 assert(!/<script\b|<iframe\b/i.test(output.file.content));assert.match(output.text,/Minimum: -5; maximum: 10/);
 const plan=directTask({goal:'اعمل مخطط بياني',mode:'auto',context:csv,cloud:false});assert.deepEqual(plan.plan,['chart']);
 const results=await runPlan(plan.plan,{goal:'اعمل مخطط بياني',context:csv,lang:'ar'});assert.equal(results[0].status,'done');assert.equal(results[0].result.file.name,'nova-data-chart.html');
});
test('charts require real columns, bound rows and escape user labels; no fake data',()=>{
 const data='Month,Sales,Costs\nJan,5,3\nFeb,8,4';
 assert.throws(()=>chartData(data,'Create a chart',parseCSV),/CHART_COLUMN_REQUIRED/);
 assert.equal(chartData(data,'Chart x=Month y=Costs',parseCSV).values[1].value,4);
 assert.throws(()=>chartData('Month,Sales\na,missing','Chart x=Month y=Sales',parseCSV),/CHART_NUMERIC_REQUIRED/);
 assert.throws(()=>chartData('','Chart',parseCSV),/CHART_DATA_REQUIRED/);
 assert.throws(()=>chartData('x,y\n'+Array.from({length:25},(_,i)=>'a'+i+','+i).join('\n'),'Chart',parseCSV),/CHART_ROW_LIMIT/);
 const out=makeChart('[{"name":"<script>alert(1)</script>","value":2}]','Chart','en',parseCSV);
 assert(!out.file.content.includes('<script>'));assert(out.file.content.includes('&lt;script&gt;'));
 assert.throws(()=>makeChart(data,'Create a pie chart','en',parseCSV),/CHART_TYPE_UNSUPPORTED/);
 assert(!wantsChart('Explain graph theory'));assert(!wantsChart('Find chart libraries'));
});
test('approval UI and CSP preserve the fixed allowlisted public source hosts',()=>{
 const html=readFileSync(new URL('./agent.html',import.meta.url),'utf8'),app=readFileSync(new URL('./agent-app.mjs',import.meta.url),'utf8');
 assert.match(html,/id="researchQueryLabel"/);assert.match(app,/hasExternal\(active\.plan\)/);assert.match(app,/readPublicNotice/);assert.match(app,/supportedPublicURL\(u\.href\)/);
 assert.match(html,/connect-src 'self'[^;]+https:\/\/en.wikipedia.org[^;]+https:\/\/api.github.com/);
});

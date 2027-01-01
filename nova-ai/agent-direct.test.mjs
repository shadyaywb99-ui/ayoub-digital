import test from 'node:test';
import assert from 'node:assert/strict';
import {directTask,explicitResearch,publicQuery} from './agent-direct-v1.mjs';
import {runPlan,generationPrompt} from './agent-engine.mjs?v=64.2';
import {queryURL,normalizeResults,researchEvidence,searchProvider} from './research-core.mjs?v=64.1';

test('one-send research overrides website, coding and job subject keywords',()=>{
 for(const goal of ['ابحثلي عن فرص عمل برمجة','دور لي على مواقع تعلم Python','Find websites for research','Search for JavaScript repositories']){
  assert(explicitResearch(goal));assert.deepEqual(directTask({goal,context:'',mode:'auto'}),{mode:'research',plan:['public-research']});
  assert.deepEqual(directTask({goal,context:'',mode:'auto',cloud:true}).plan,['public-research','ai']);
 }
 assert(!explicitResearch('Finding the total in this spreadsheet'));
 assert.equal(publicQuery('دورلي عن الطاقة الشمسية'),'الطاقة الشمسية');
 assert.equal(publicQuery('Please search for renewable energy'),'renewable energy');
 assert.equal(publicQuery('Find GitHub repositories for React'),'React');
});
test('direct cloud question uses one generation, while local files and reviewed JS stay allowlisted',()=>{
 assert.deepEqual(directTask({goal:'explain recursion',cloud:true,mode:'auto',context:''}).plan,['ai']);
 assert.equal(directTask({goal:'كيفك اليوم؟',mode:'auto',context:''}).needsCloud,true);
 assert.deepEqual(directTask({goal:'بدي منك ابحثلي عن PDF tutorials',mode:'auto',context:''}).plan,['public-research']);
 assert.deepEqual(directTask({goal:'Write Python code',cloud:true,mode:'auto',context:''}).plan,['ai']);
 assert.deepEqual(directTask({goal:'Convert CSV to JSON',mode:'auto',context:'a,b\n1,2'}).plan,['inspect','csv','csv-to-json']);
 assert.deepEqual(directTask({goal:'Run JavaScript',mode:'auto',context:'return 1'}).plan,['codecheck','js-run']);
 assert.deepEqual(directTask({goal:'Find error',mode:'auto',projectFiles:[{name:'a.js',content:'x'}]}).plan,['project-search']);
});
test('edited research query is sent only after approval and no private context is leaked',async()=>{
 const calls=[];let generations=0;
 const provider=async(p,q,lang)=>{calls.push({p,q,lang});return [{title:p+' source',url:p==='wiki'?'https://en.wikipedia.org/?curid=5':'https://doi.org/10.1234/abc',excerpt:'Verified returned snippet',provider:p}]};
 const state={goal:'Search for a topic',researchQuery:'public terms',context:'PRIVATE ATTACHMENT',memory:'PRIVATE NOTES',lang:'en',mode:'research'};
 const denied=await runPlan(['public-research'],state,{researchProvider:provider});assert.equal(denied[0].error,'RESEARCH_APPROVAL_REQUIRED');assert.equal(calls.length,0);
 const result=await runPlan(['public-research','ai'],{...state,researchApproved:true},{researchProvider:provider,generate:async p=>{generations++;assert.match(p,/wiki source/);assert.match(p,/crossref source/);assert.match(p,/Verified returned snippet/);assert.match(p,/Cite only numbered supplied results/);return 'A brief [1] [2]';}});
 assert.deepEqual(calls.map(x=>x.q),['public terms','public terms']);assert.equal(generations,1);assert.equal(result[1].status,'done');
});
test('public GitHub repositories use fixed provider and locally constructed safe links',async()=>{
 const url=new URL(queryURL('github','React & ui'));assert.equal(url.origin,'https://api.github.com');assert.equal(url.searchParams.get('q'),'React & ui is:public');
 const calls=[];const results=await runPlan(['public-research'],{goal:'Find GitHub repositories for React',researchQuery:'React',researchApproved:true},{researchProvider:async(p,q)=>{calls.push([p,q]);return normalizeResults(p,{items:[{full_name:'example/project',description:'UI library',html_url:'javascript:evil()'},{full_name:'example/../bad'},{full_name:'private/project',private:true}]})}});
 assert.deepEqual(calls,[['github','React']]);assert.equal(results[0].status,'done');assert.deepEqual(results[0].result.links,[{label:'example/project',url:'https://github.com/example/project'}]);assert.match(results[0].result.text,/UI library/);
});
test('Wiki snippets and available publication abstracts are text only and evidence is bounded',()=>{
 const wiki=normalizeResults('wiki',{query:{search:[{pageid:9,title:'Solar',snippet:'<span class="searchmatch">Solar</span> &amp; wind'}]}},'en');
 assert.equal(wiki[0].excerpt,'Solar & wind');assert.equal(wiki[0].url,'https://en.wikipedia.org/?curid=9');
 const paper=normalizeResults('crossref',{message:{items:[{DOI:'10.1234/paper',title:['Paper'],abstract:'<jats:p>Experiment &amp; findings</jats:p>'}]}});
 assert.equal(paper[0].excerpt,'Experiment & findings');assert.match(researchEvidence([...wiki,...paper]),/\[2\] Paper/);
 assert.equal(researchEvidence(Array(16).fill({...wiki[0],excerpt:'x'.repeat(5000)})).length<=1250,true);
});
test('public fetch does not transmit credentials or referrer; errors remain errors',async()=>{
 const result=await searchProvider('github','React','en',{fetcher:async(url,opts)=>{assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');return new Response(JSON.stringify({items:[{full_name:'sample/react'}]}))}});
 assert.equal(result[0].title,'sample/react');await assert.rejects(searchProvider('github','React','en',{fetcher:async()=>new Response('limited',{status:429})}));
});

test('unavailable external provider produces a visible manual fallback, never a successful retrieval',async()=>{
 const state={goal:'Find GitHub repositories for React',researchQuery:'React',researchApproved:true};
 const result=await runPlan(['public-research'],state,{researchProvider:async()=>{throw Error('HTTP_403')}});
 assert.equal(result[0].status,'failed');assert.equal(result[0].error,'RESEARCH_UNAVAILABLE');
 assert.match(result[0].result.text,/not retrieved evidence/);assert.match(result[0].result.text,/GitHub: HTTP 403/);
 const u=new URL(result[0].result.links[0].url);assert.equal(u.origin,'https://github.com');assert.equal(u.searchParams.get('q'),'React');
 assert.equal(result[0].result.file,undefined);
});

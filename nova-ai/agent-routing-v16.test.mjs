import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {researchProviders,queryURL,searchProvider,normalizeResults} from './research-core.mjs';
import {directTask,explicitResearch,publicQuery} from './agent-direct-v1.mjs';
import {runPlan} from './agent-engine.mjs';
test('Arabic dialect commands and naturally phrased technical questions are routed',()=>{
 for(const g of ['جيبلي وظائف برمجة','لاقيلي فرص عمل عن بعد','طلعلي مشاريع GitHub'])assert(explicitResearch(g),g);
 for(const g of ['اشرحلي JavaScript','كيف أتعلم Python','شو الفرق بين Excel وCSV؟','اكتبلي رسالة للعميل','Explain JSON to me']){
  assert.equal(directTask({goal:g,mode:'auto'}).needsCloud,true,g);
  assert.deepEqual(directTask({goal:g,mode:'auto',cloud:true}).plan,['ai']);
 }
 assert.equal(publicQuery('جيبلي وظائف React عن بعد'),'وظائف React عن بعد');
 assert.equal(publicQuery('ابحث في الإنترنت عن الطاقة الشمسية'),'الطاقة الشمسية');
});
test('job requests select a job index, and debugging requests select programming questions',()=>{
 for(const goal of ['ابحثلي عن فرص عمل برمجة','Find remote React developer jobs'])assert.deepEqual(researchProviders(goal),['jobs','hiring']);
 assert.deepEqual(researchProviders('Search for React error useEffect'),['stack']);
 assert.deepEqual(researchProviders('Search GitHub repos for Python'),['github']);
});
test('public jobs feed filters locally, ranks relevant roles, respects remote, constructs safe links',async()=>{
 const sample={data:[
 {slug:'react-frontend-1',title:'React frontend developer',company_name:'Example Co',remote:true,location:'Europe',tags:['React','TypeScript'],created_at:1760000000,url:'javascript:bad()'},
 {slug:'software-engineer-2',title:'Software developer',company_name:'Other',remote:true,location:'Germany',tags:['Python'],created_at:1760000000},
 {slug:'react-local-3',title:'React developer',company_name:'Other',remote:false,location:'Berlin'},
 {slug:'remote-accountant-4',title:'Accountant',company_name:'Other',remote:true},
 {slug:'../../evil',title:'React engineer',company_name:'Fake',remote:true}
 ]};
 assert.equal(queryURL('jobs','private query'),'https://www.arbeitnow.com/api/job-board-api');
 const records=await searchProvider('jobs','React developer remote jobs','en',{fetcher:async(url,opts)=>{assert.equal(url,'https://www.arbeitnow.com/api/job-board-api');assert.equal(opts.credentials,'omit');return new Response(JSON.stringify(sample))}});
 assert.equal(records[0].title,'React frontend developer');
 assert.equal(records[0].url,'https://www.arbeitnow.com/view/react-frontend-1');
 assert.match(records[0].detail,/verify eligible countries/);
 assert.equal(records.length,2);
 assert.equal(normalizeResults('jobs',sample,'ar','فرص عمل برمجة عن بعد').length,2);
 assert.equal(normalizeResults('jobs',sample,'en','remote astrophysicist jobs').length,0);
});
test('programming question links are safe and never pretend to contain verified solutions',()=>{
 const url=new URL(queryURL('stack','React useEffect & error'));
 assert.equal(url.origin,'https://api.stackexchange.com');
 assert.equal(url.searchParams.get('q'),'React useEffect & error');
 const records=normalizeResults('stack',{items:[{question_id:42,title:'Why does &quot;x&quot; fail?',tags:['reactjs'],answer_count:2,is_answered:true,link:'javascript:bad()'},{question_id:'bad',title:'unsafe'}]});
 assert.equal(records.length,1);assert.equal(records[0].url,'https://stackoverflow.com/questions/42');assert.match(records[0].detail,/2 answers/);
});
test('approved jobs search executes only the selected source and displays scope and empty state',async()=>{
 let calls=0;
 const provider=async(p,q)=>{calls++;assert(['jobs','hiring'].includes(p));assert.equal(q,'remote React jobs');return []};
 const state={goal:'Find React jobs',researchQuery:'remote React jobs',lang:'en'};
 let r=await runPlan(['public-research'],state,{researchProvider:provider});assert.equal(calls,0);
 r=await runPlan(['public-research'],{...state,researchApproved:true},{researchProvider:provider});
 assert.equal(calls,2);assert.match(r[0].result.text,/No matching records/);assert.match(r[0].result.text,/Remote does not imply worldwide eligibility/);
});
test('specific index hosts are allowlisted without a wildcard and cloud consent action is explicit',()=>{
 const html=readFileSync(new URL('./agent.html',import.meta.url),'utf8');const csp=html.match(/connect-src ([^;]+);/)[1];
 assert(csp.includes('https://api.stackexchange.com'));assert(csp.includes('https://www.arbeitnow.com'));assert(!csp.includes('*'));assert.match(html,/id="cloudSend"/);
});
test('image question routes to actual cloud analysis rather than metadata summary',()=>{
 const state={goal:'حلل الصورة',mode:'analyze',context:'only metadata',image:true};
 assert.equal(directTask(state).needsCloud,true);
 assert.deepEqual(directTask({...state,cloud:true}).plan,['ai']);
});
test('image payload is bounded JPEG with no filename or metadata in envelope',async()=>{
 const {cloudImagePayload}=await import('./agent-vision-v1.mjs');
 const calls=[];
 const r=await cloudImagePayload({name:'secret.jpg'},async(_image,size,type)=>{
  calls.push(size);const bytes=new Uint8Array(size===1024?615001:100);bytes.set([255,216,255]);return{bytes,type};
 });
 assert.deepEqual(calls,[1024,768]);assert.deepEqual(Object.keys(r).sort(),['data','mime']);assert.equal(r.mime,'image/jpeg');assert.match(r.data,/^\/9j\//);
 await assert.rejects(cloudImagePayload({},async()=>({bytes:new Uint8Array(100),type:'image/jpeg'})),/INVALID_IMAGE/);
});

test('Hacker News fallback finds official hiring thread and searches only its public comments',async()=>{
 const calls=[];const rows=await searchProvider('hiring','فرص عمل برمجة عن بعد','en',{fetcher:async(url)=>{calls.push(new URL(url));return new Response(JSON.stringify(calls.length===1?{hits:[{title:'Ask HN: Who is hiring? (January)',author:'whoishiring',objectID:'681'}]}:{hits:[{objectID:'900',comment_text:'<p>Software developer | Remote | Company hiring for web development. contact@sample.com</p>',created_at:'2027-01-01'}]}))}});
 assert.equal(calls.length,2);assert.equal(calls[0].searchParams.get('tags'),'story,author_whoishiring');assert.equal(calls[1].searchParams.get('tags'),'comment,story_681');assert.match(calls[1].searchParams.get('query'),/remote software developer/);assert.equal(rows[0].url,'https://news.ycombinator.com/item?id=900');assert(!rows[0].excerpt.includes('contact@sample.com'));
});

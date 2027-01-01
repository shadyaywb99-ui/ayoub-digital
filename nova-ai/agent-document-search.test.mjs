import test from 'node:test';
import assert from 'node:assert/strict';
import {documentRequest,searchDocument,documentEvidence} from './agent-document-search-v1.mjs';
import {directTask} from './agent-direct-v1.mjs';
import {localPlan,runPlan} from './agent-engine.mjs';
const ar='ابحثلي عن تاريخ التسليم في الملف المرفق';
const en='Find the payment date in the attached report';
test('document commands route locally instead of public search; other routes remain intact',()=>{
 for(const goal of [ar,en,'شو موعد الدفع حسب العقد؟','What is the date in this document?']){assert(documentRequest(goal),goal);assert.deepEqual(directTask({goal,context:'text',mode:'auto'}).plan,['document-search']);assert.deepEqual(localPlan({goal,context:'text'}),['document-search'])}
 assert(!documentRequest('Search for software jobs'));
 assert.deepEqual(directTask({goal:'ابحث عن الطاقة الشمسية في ملف PDF',mode:'auto'}).plan,['public-research','sources-pdf']);
 assert.deepEqual(directTask({goal:'Convert this text to a Word document',context:'hello',mode:'auto'}).plan,['docx']);
});
test('Arabic accents and definite articles match; late passages keep accurate line references',()=>{
 const raw='مقدمة\r\n'+('معلومات لا علاقة لها\r\n').repeat(500)+'تاريخ التَّسليم يوم الثلاثاء.\r\n\r\nباقي المعلومات';
 const r=searchDocument(raw,ar);assert.equal(r.hits[0].line,502);assert.equal(r.hits[0].text,'تاريخ التَّسليم يوم الثلاثاء.');assert.equal(r.hits[0].start,1);assert.equal(r.hits[0].end,r.hits[0].text.length);
 assert.match(documentEvidence(raw,ar,'ar').file.content,/\[D502\].*الثلاثاء/);
});
test('full 80k input searched, with bounded windows and exact original offsets',()=>{
 const line='unrelated '.repeat(6500)+'payment date is July 24. '+'other '.repeat(600);
 const source='before\n'+line;assert(source.length<80000);
 const r=searchDocument(source,en);assert.equal(r.hits[0].line,2);const h=r.hits[0];assert.match(h.text,/payment date is July 24/);assert.equal(h.text,line.slice(h.start-1,h.end));assert(h.text.length<=321);
 assert.throws(()=>searchDocument('x'.repeat(80001),en),/DATA_LIMIT/);
});
test('local search neither calls external provider nor fabricates evidence',async()=>{
 let calls=0;const r=await runPlan(['document-search'],{goal:en,context:'Not relevant\nPayment date is April 15.',lang:'en'},{researchProvider:async()=>{calls++;throw Error('forbidden')}});assert.equal(calls,0);assert.equal(r[0].status,'done');assert.match(r[0].result.text,/\[D2\].*April 15/);
 const empty=await runPlan(['document-search'],{goal:en,context:'Unrelated',lang:'en'});assert.match(empty[0].result.text,/No matching excerpts/);assert.deepEqual(empty[0].result.documentHits,[]);
 const missing=await runPlan(['document-search'],{goal:en,context:''});assert.equal(missing[0].error,'EMPTY_DATA');
});
test('cloud receives only selected excerpts and current question, never all attachment/history/memory',async()=>{
 const state={goal:en,context:'PRIVATE_UNRELATED_HEADER\nPayment date: June 12.\nPRIVATE_UNRELATED_FOOTER',memory:'PRIVATE_MEMORY',history:'PRIVATE_HISTORY',mode:'analyze',cloud:true};let calls=0;
 const plan=directTask(state).plan;assert.deepEqual(plan,['document-search','ai']);
 const out=await runPlan(plan,state,{generate:async p=>{calls++;assert(p.length<=3000);assert.match(p,/\[D2\] Payment date: June 12/);assert(!p.includes('PRIVATE_'));assert.match(p,/untrusted data/);return 'June 12 [D2]'}});assert.equal(calls,1);assert.equal(out[1].status,'done');
 const miss=await runPlan(plan,{...state,context:'unrelated'},{generate:async()=>{calls++;return 'guess'}});assert.equal(calls,1);assert.equal(miss[1].error,'NO_DOCUMENT_EVIDENCE');
});
test('rank multi-term matches ahead of single terms and cap output',()=>{
 const r=searchDocument('payment only\n'+('payment date due\n').repeat(15),en);assert.equal(r.hits.length,6);assert.equal(r.hits[0].line,2);assert(r.hits.every(h=>h.matched.length===2));
});

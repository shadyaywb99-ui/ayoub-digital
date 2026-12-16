import test from 'node:test';
import assert from 'node:assert/strict';
import {stages,evaluateStage} from '../agents/workflow.mjs';
test('eleven distinct stages have explicit independent evidence',()=>{
 assert.equal(stages.length,11);assert.equal(new Set(stages.map(s=>s.id)).size,11);
 for (const [i,s] of stages.entries()){
  assert.equal(evaluateStage(s.id,{}).passed,false);
  const proof=Object.fromEntries(s.required.map(k=>[k,true]));
  assert.deepEqual(evaluateStage(s.id,proof),{passed:true,stage:s.id,missing:[],next:stages[i+1]?.id??null});
  for(const key of s.required)assert.equal(evaluateStage(s.id,{...proof,[key]:false}).passed,false);
 }
});
test('payment alone never substitutes for quality or delivery evidence',()=>{
 assert.equal(evaluateStage('delivery',{paymentConfirmed:true}).passed,false);
 assert.equal(evaluateStage('build',{sandboxBuildSucceeded:true,artifactManifestVerified:true}).passed,false);
});
test('truthy model text and unknown stages cannot unlock anything',()=>{
 assert.equal(evaluateStage('intake',{requestPersisted:'true',languageDetected:true,missingFieldsRecorded:true}).passed,false);
 assert.throws(()=>evaluateStage('unknown',{}));
});

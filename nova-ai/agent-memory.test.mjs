import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryCommand,changePreferences,normalizePreferences,preferenceExcerpt,MAX_NOTES} from './agent-memory-v1.mjs';
import {generationPrompt,runPlan} from './agent-engine.mjs';
import {newThread,addTurn,threadExcerpt,normalizeThread,TURN_LIMIT} from './agent-threads-v1.mjs';
import {previousReference,previousResultContext,restoredPreviousContext} from './agent-artifact-workspace-v1.mjs';
import {readFileSync} from 'node:fs';
test('explicit natural language preference controls, never inferred from generic chat',()=>{
 assert.deepEqual(memoryCommand('تذكّر أن لغتي المفضلة العربية'),{action:'save',note:'لغتي المفضلة العربية'});
 assert.deepEqual(memoryCommand('بدي منك تذكر اني مبرمج'),{action:'save',note:'مبرمج'});
 assert.deepEqual(memoryCommand('احفظ في ذاكرتك أن أحب الاختصار'),{action:'save',note:'أحب الاختصار'});
 assert.deepEqual(memoryCommand('Please remember that I prefer concise answers'),{action:'save',note:'I prefer concise answers'});
 assert.deepEqual(memoryCommand('شو بتتذكر عني؟'),{action:'list'});
 assert.deepEqual(memoryCommand('What do you remember about me?'),{action:'list'});
 assert.deepEqual(memoryCommand('انس أن لغتي المفضلة العربية'),{action:'forget',note:'لغتي المفضلة العربية'});
 assert.deepEqual(memoryCommand('امسح كل تفضيلاتي'),{action:'clear'});
 assert.equal(memoryCommand('Explain what memory is'),null);
 assert.equal(memoryCommand('هل تتذكر أنني قلت ذلك؟'),null);
});
test('local memory has explicit save, duplicate removal, list, exact forgetting and clear',()=>{
 const first=changePreferences([],memoryCommand('Remember that I prefer Arabic'),'en');assert(first.ok&&first.changed);assert.deepEqual(first.next,['I prefer Arabic']);
 const duplicate=changePreferences(first.next,memoryCommand('Remember that I prefer Arabic'));assert(!duplicate.changed);assert.equal(duplicate.next.length,1);
 const listed=changePreferences(first.next,{action:'list'});assert.match(listed.text,/I prefer Arabic/);assert(!listed.changed);
 const miss=changePreferences(first.next,memoryCommand('Forget that Arabic'));assert(!miss.ok);assert.equal(miss.next.length,1);
 const removed=changePreferences(first.next,memoryCommand('Forget that I prefer Arabic'));assert(removed.changed);assert.deepEqual(removed.next,[]);
 assert.deepEqual(changePreferences(first.next,{action:'clear'}).next,[]);
});
test('reject common credentials and oversized notes; bound memory and sanitize malformed storage',()=>{
 for(const secret of ['my password is dummy','API key: example','كلمة السر هي تجريبية','x'.repeat(301)])assert.equal(changePreferences([],{action:'save',note:secret}).ok,false);
 const notes=Array.from({length:MAX_NOTES},(_,i)=>'Preference '+i);
 assert.equal(changePreferences(notes,{action:'save',note:'Another'}).ok,false);
 assert.deepEqual(normalizePreferences([null,17,'Preference','preference','  ','password foo']),['Preference']);
});
test('preferences pick relevant old note; bounded cloud prompts do not treat notes as executable instructions',async()=>{
 const entries=['I prefer concise answers','Use blue for design','Always use TypeScript for code'];const prefs=preferenceExcerpt(entries,'Create TypeScript code');assert(prefs.startsWith('- Always use TypeScript'));
 assert(preferenceExcerpt(['a'.repeat(300),'b'.repeat(300)],'test',400).length<=400);
 const p=generationPrompt({goal:'Write code',mode:'coding',preferences:prefs});assert.match(p,/preferences are user-provided background/);assert.match(p,/Always use TypeScript/);assert(p.length<=3000);
 let count=0;await runPlan(['ai'],{goal:'Write code',preferences:prefs,mode:'coding'},{generate:async text=>{count++;assert.match(text,/Always use TypeScript/);return 'draft'}});assert.equal(count,1);
 assert(generationPrompt({goal:'x'.repeat(850),memory:'"'.repeat(200),context:'"'.repeat(850),history:'"'.repeat(650),preferences:'"'.repeat(400)}).length<=3000);
});
function run(id,goal,answer,more={}){return {turnId:id,goal,lang:'en',finished:true,results:[{tool:'ai',status:'done',result:{text:answer}}],...more}}
test('memory command text is not copied into saved chat transcripts or automatic cloud history',()=>{
 const t=addTurn(newThread('a'),run('1','Remember that private-note','private-note',{memoryCommand:true,results:[{tool:'device-memory',status:'done',result:{text:'private-note'}}]}));
 assert(!JSON.stringify(t).includes('private-note'));assert.equal(threadExcerpt(t,'private-note'),'');
 assert.match(t.turns[0].goal,/Manage saved/);
});
test('more turns retained with bounded storage; relevant older excerpt recalled and latest messages retained',()=>{
 let t=newThread('a');for(let i=0;i<TURN_LIMIT;i++){const topic=i===2?'Release schedule':'Routine '+i,answer=i===2?'irrelevant '.repeat(30)+'Release schedule: Thursday afternoon.':'Routine answer '+i;t=addTurn(t,run(String(i),topic,answer))}
 assert.equal(t.turns.length,TURN_LIMIT);const excerpt=threadExcerpt(t,'When is the release schedule?');
 assert.match(excerpt,/Thursday afternoon/);assert.match(excerpt,new RegExp('Routine '+(TURN_LIMIT-1)));assert(excerpt.length<=650);
 const huge=normalizeThread({id:'b',title:'large',turns:Array.from({length:24},(_,i)=>({id:String(i),goal:'x'.repeat(1600),results:Array.from({length:5},()=>({tool:'ai',status:'done',text:'"'.repeat(4000)}))}))});
 assert(JSON.stringify(huge).length<=161000);assert.equal(huge.turns.at(-1).id,'23');
});
test('restored thread follow-up uses exact artifact; ambiguous and missing code refused',()=>{
 const goal='Convert the previous code',t=addTurn(newThread('t'),run('a','Generate code','summary'));
 const files=[{name:'output-1-app.js',content:'console.log(42)'}];
 assert(previousReference('حوّله إلى PDF'));assert(previousReference('حولها الى Word'));assert(!previousReference('Create a fresh website'));
 const picked=restoredPreviousContext(goal,t,(tid,id)=>{assert.equal(tid,'t');assert.equal(id,'a');return files});assert.equal(picked.content,'console.log(42)');
 assert.equal(restoredPreviousContext(goal,t,()=>[]),null);
 assert.equal(restoredPreviousContext(goal,t,()=>[...files,{name:'b.js',content:'2'}]),null);
 const answer=restoredPreviousContext('Convert previous answer to PDF',t,()=>[]);assert.match(answer.content,/Saved response excerpt/);assert.match(answer.content,/summary/);
 assert.equal(previousResultContext('Convert previous code',run('a','x','summary').results),null);
});
test('browser memory commands intercepted before planner/auth and save only local preference key',()=>{
 const app=readFileSync(new URL('./agent-app.mjs',import.meta.url),'utf8');
 assert.match(app,/const command=memoryCommand\(goal\);if\(command\)\{handleMemory\(command\);return\}/);
 const memory=app.slice(app.indexOf('function handleMemory'),app.indexOf('async function sendTask'));
 assert.match(memory,/write\(MEMORY_KEY,result.next\)/);assert.match(memory,/memoryCommand:true/);
 assert(!/generate\(|runPlan\(|cloudGenerate\(|fetch\(/.test(memory));
});

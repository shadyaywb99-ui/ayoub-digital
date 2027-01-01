import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chatDestination} from './chat-entry-v1.mjs';
import {primaryResultIndex,enterSends,canDictate,canSpeak} from './agent-conversation-v2.mjs';
import {directTask} from './agent-direct-v1.mjs?v=66.1';
const base='https://example.test/nova-ai/';
test('the original default chat and old Arabic/English chat bookmarks open the unified chat',()=>{
 for(const old of ['hub-v5.html?lang=ar','hub-v5.html?lang=ar&tool=chat','index.html?lang=ar','?lang=ar']){
  assert.equal(chatDestination(base+old),'https://example.test/nova-ai/agent.html?lang=ar');
 }
 assert.equal(chatDestination(base+'hub-v5.html','en-US'),base+'agent.html?lang=en');
});
test('account, old tool/voice/attachment, draft and other language URLs keep their specialized behavior',()=>{
 for(const old of ['hub-v5.html?lang=ar&legacy=1','hub-v5.html?lang=ar&account=1#membership','hub-v5.html?lang=ar&tool=translate','hub-v5.html?lang=ar&tool=chat#studioControls','hub-v5.html?lang=ar&tool=chat#attach','hub-v5.html?lang=ar&handoff=1','hub-v5.html?lang=ar&starter=1','hub-v5.html?lang=de','agent.html?lang=ar'])
  assert.equal(chatDestination(base+old),null);
});
test('assistant answer dominates supporting tool trace; failed research still appears if no answer',()=>{
 assert.equal(primaryResultIndex([{tool:'inspect',status:'done'},{tool:'public-research',status:'done'},{tool:'ai',status:'done'}]),2);
 assert.equal(primaryResultIndex([{tool:'inspect',status:'done'},{tool:'csv-to-json',status:'done'}]),1);
 assert.equal(primaryResultIndex([{tool:'public-research',status:'failed'}]),0);
 assert.equal(primaryResultIndex([{tool:'public-research',status:'running'}]),-1);
});
test('Enter sends; Shift+Enter and composing text do not',()=>{
 assert(enterSends({key:'Enter'}));assert(!enterSends({key:'Enter',shiftKey:true}));assert(!enterSends({key:'Enter',isComposing:true}));assert(!enterSends({key:'Enter',keyCode:229}));
 assert(!canDictate({}));assert(!canSpeak({}));assert(canDictate({SpeechRecognition:function(){}}));assert(canSpeak({speechSynthesis:{},SpeechSynthesisUtterance:function(){}}));
});
test('open-ended code and file generation use cloud instead of fake local outputs',()=>{
 assert.equal(directTask({goal:'Write Python code for a game',context:'',mode:'auto'}).needsCloud,true);
 assert.equal(directTask({goal:'Create a Word document',context:'',mode:'auto'}).needsCloud,true);
 assert.deepEqual(directTask({goal:'Create a Word document',context:'# Notes',mode:'auto'}).plan,['docx']);
 assert.deepEqual(directTask({goal:'Find GitHub repositories for React',context:'',mode:'auto'}).plan,['public-research']);
});
test('main chat CSP permits the specific GitHub public API without a wildcard',()=>{
 const html=readFileSync(new URL('./agent.html',import.meta.url),'utf8');
 const csp=html.match(/connect-src ([^;]+);/)[1];
 assert(csp.split(/\s+/).includes('https://api.github.com'));
 assert(!csp.includes('*'));
 assert(html.indexOf('id="activePrompt"')<html.indexOf('id="resultCard"'));
 assert(html.indexOf('id="resultCard"')<html.indexOf('id="goal"'));
});

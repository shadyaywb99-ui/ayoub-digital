import assert from 'node:assert/strict';
import {LANGS,TOOLS,AI_TOOLS,buildPrompt,localStats,extractSummary,formatJSON,cleanText,searchURL,modelOptions,modelStatus,invokeModel} from './hub-core-v4.mjs';
import {UI_LANGS,translations,examples} from './hub-i18n-v4.mjs';
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=a=>{assert.ok(a);n++};
eq(new Set(LANGS).size,186);eq(UI_LANGS.length,12);eq(TOOLS.length,11);
for(const l of UI_LANGS){ok(examples[l]);for(const t of TOOLS)ok(translations[l][t]);for(const k of Object.keys(translations.en))ok(translations[l][k]);}
eq(localStats('Hello world.\nNext.','en'),{words:3,characters:18,sentences:2,lines:2});eq(localStats('مرحبا بالعالم','ar').words,2);ok(localStats('你好世界','zh').words>0);eq(cleanText('   A   B\n\n\n  C  '),'A B\n\nC');
eq(formatJSON('{"a":1}'),'{\n  "a": 1\n}');assert.throws(()=>formatJSON('{'));n++;
ok(extractSummary('One. Two. Three. Four. Five. Six. Seven.','en',2).split('\n').length===2);ok(extractSummary('النص الأول. النص الثاني.','ar').includes('النص الأول'));
eq(searchURL('a & b'), 'https://www.google.com/search?q=a%20%26%20b');assert.throws(()=>searchURL(''));n++;
for(const tool of Object.keys(AI_TOOLS)){const p=buildPrompt({tool,source:'en',target:'ar',input:'Example <script>',history:[{user:'Old',answer:'Prior'}]});ok(p.includes('respond in language: ar'));ok(p.includes('Example <script>'));eq(p.includes('"user":"Old"'),tool==='chat');}
assert.throws(()=>buildPrompt({tool:'__proto__',source:'en',target:'ar',input:'x'}));n++;assert.throws(()=>modelOptions('xx','ar'));n++;
let destroyed=false,created=0;const api={availability:async opts=>opts.expectedOutputs[0].languages[0]==='ar'?'unavailable':'available',create:async opts=>{created++;return {prompt:async input=>input+'!',destroy(){destroyed=true}}}};
eq(await modelStatus(api,'en','en'),'available');eq(await modelStatus(api,'en','ar'),'unavailable');eq(await modelStatus(null,'en','en'),'unavailable');eq(await modelStatus(null,'ar','ar',true),'same');
eq(await invokeModel({api,source:'en',target:'en',status:'available',input:'test'}),'test!');ok(destroyed);eq(created,1);
await assert.rejects(invokeModel({api,source:'en',target:'en',status:'downloadable',input:'test'}));n++;eq(created,1);
eq(await invokeModel({api,source:'en',target:'en',status:'downloadable',approved:true,input:'test'}),'test!');
const tr={availability:async opts=>opts.sourceLanguage==='en'&&opts.targetLanguage==='fr'?'downloadable':'unavailable',create:async opts=>({translate:async input=>input==='hello'?'bonjour':'',destroy(){destroyed=true}})};
eq(await modelStatus(tr,'en','fr',true),'downloadable');eq(await modelStatus(tr,'en','zu',true),'unavailable');eq(await invokeModel({api:tr,source:'en',target:'fr',status:'downloadable',approved:true,input:'hello',translator:true}),'bonjour');eq(await invokeModel({source:'en',target:'en',status:'same',input:'hello',translator:true}),'hello');
let ac=new AbortController();ac.abort();await assert.rejects(invokeModel({api,source:'en',target:'en',status:'available',input:'test',signal:ac.signal}));n++;
destroyed=false;await assert.rejects(invokeModel({api:{create:async()=>({prompt:async()=>{throw Error('test')},destroy:()=>{destroyed=true}})},source:'en',target:'en',status:'available',input:'test'}));n++;ok(destroyed);
console.log(n+' assertions passed (AI integration mocked; live inference requires compatible device).');

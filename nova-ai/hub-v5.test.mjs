import assert from 'node:assert/strict';
import {extra,localDraft,phraseTranslate,phraseExample} from './hub-local-v5.mjs';
import {UI_LANGS,examples} from './hub-i18n-v4.mjs';
import {qwenGenerate,stopQwen,isQwenReady,qwenPrompt,translationLooksLikeTarget} from './hub-qwen-v5.mjs';
import {M2M_LANGS,supportsM2M,translateM2M,stopM2M,m2mReady} from './hub-m2m-v5.mjs';
import {cloudStatus,cloudGenerate,signIn,signUp,signOut} from './hub-cloud-v5.mjs';
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=a=>{assert.ok(a);n++};
for(const l of UI_LANGS){for(const k of Object.keys(extra.en))ok(extra[l][k]);for(const tool of ['chat','write','email','summary','study','plan','ideas']){const result=localDraft({tool,input:examples[l],source:l,target:l,locale:l});ok(typeof result==='string'&&result.length>10);ok(result.includes(examples[l])||tool==='study')}}
for(const source of UI_LANGS)for(const target of UI_LANGS){eq(phraseTranslate(phraseExample(source),source,target),phraseExample(target))}
eq(phraseTranslate('arbitrary sentence with no matching phrase','en','ar'),null);eq(phraseTranslate('text','en','en'),'text');eq(phraseTranslate('hello','en','zu'),null);
let calls=[];globalThis.fetch=async (url,options={})=>{calls.push({url,options});if(String(url).includes('token?'))return new Response(JSON.stringify({access_token:'mock',user:{email_confirmed_at:'confirmed'}}),{status:200});if(String(url).includes('signup'))return new Response(JSON.stringify({user:{id:'mock'}}),{status:200});if(String(url).includes('logout'))return new Response(null,{status:204});if(options.method==='POST')return new Response(JSON.stringify({answer:'Response',remaining:4,tier:'free'}),{status:200});return new Response(JSON.stringify({configured:false}),{status:200})};
eq((await cloudStatus()).configured,false);eq((await signIn('example@example.test','safe-test-password')).access_token,'mock');ok((await signUp('example@example.test','safe-test-password')).user.id);await signOut('mock');n++;
eq((await cloudGenerate({token:'mock',tool:'chat',source:'en',target:'en',input:'Example',history:[]})).answer,'Response');
await assert.rejects(cloudGenerate({token:'',tool:'chat',source:'en',target:'en',input:'Example',history:[]}));n++;
await assert.rejects(cloudGenerate({token:'mock',tool:'chat',source:'en',target:'en',input:'a'.repeat(3001),history:[]}));n++;
ok(calls.every(c=>c.url.startsWith('https://uxadtwyqwnpelgggxeui.supabase.co/')));
class WorkerMock extends EventTarget{postMessage(m){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:m.type==='load'?{type:'ready'}:{type:'result',answer:'Qwen test'}})))}terminate(){}}
globalThis.Worker=WorkerMock;
await assert.rejects(qwenGenerate({prompt:'test'}));n++;
eq(await qwenGenerate({prompt:'test',approved:true}),'Qwen test');eq(isQwenReady(),true);eq(await qwenGenerate({prompt:'test'}),'Qwen test');stopQwen();eq(isQwenReady(),false);
ok(qwenPrompt({tool:'translate',source:'en',target:'ar',input:'Hello'}).includes('into Arabic'));
eq(translationLooksLikeTarget('hello','ar'),false);eq(translationLooksLikeTarget('مرحباً','ar'),true);
eq(M2M_LANGS.length,96);eq(supportsM2M('en','ar'),true);eq(supportsM2M('en','zh-Hant'),false);
eq(await translateM2M({input:'Hello',source:'en',target:'en'}),'Hello');
await assert.rejects(translateM2M({input:'Hello',source:'en',target:'ar'}));n++;
await assert.rejects(translateM2M({input:'a'.repeat(1501),source:'en',target:'ar',approved:true}));n++;
await assert.rejects(translateM2M({input:'Hello',source:'en',target:'zh-Hant',approved:true}));n++;
eq(await translateM2M({input:'Hello',source:'en',target:'ar',approved:true}),'Qwen test');eq(m2mReady(),true);stopM2M();eq(m2mReady(),false);
console.log(n+' tests passed; Qwen/M2M workers and cloud calls are mocked for unit integration.');

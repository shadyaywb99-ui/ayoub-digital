import fs from 'node:fs';import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('./hub-v5.html',import.meta.url),'utf8');
class El{constructor(){this.value='';this.textContent='';this.children=[];this.dataset={};this.handlers={};this.className='';this.classList={add:()=>{}};this.disabled=false;this.checked=false;this.hidden=false;}append(...els){this.children.push(...els)}replaceChildren(){this.children=[]}setAttribute(k,v){this[k]=v}addEventListener(k,v){this.handlers[k]=v}querySelectorAll(){return this.children}focus(){this.focused=true}select(){}click(){}async trigger(k,extra={}){return this.handlers[k]?.({key:'Enter',preventDefault(){},...extra})}}
const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new El()]));
ids.quick.children=[...html.matchAll(/data-quick="([^"]+)"/g)].map(m=>Object.assign(new El(),{dataset:{quick:m[1]}}));
const labels=[...html.matchAll(/data-t="([^"]+)"/g)].map(m=>Object.assign(new El(),{dataset:{t:m[1]}}));const top=new El();globalThis.document={documentElement:new El(),getElementById:id=>ids[id],querySelectorAll:()=>labels,querySelector:()=>top,createElement:()=>new El()};globalThis.location={href:'https://example.test/hub-v5.html?lang=ar',hash:''};globalThis.window={history:{replaceState(){}}};let configured=false;globalThis.fetch=async (url,options={})=>{if(String(url).includes('token?'))return new Response(JSON.stringify({access_token:'mock',user:{email_confirmed_at:'confirmed'}}),{status:200});if(options.method==='POST')return new Response(JSON.stringify({answer:'Gemini test',remaining:4,tier:'free'}),{status:200});return new Response(JSON.stringify({configured}),{status:200})};
class WorkerMock extends EventTarget{constructor(url){super();this.type=String(url).includes('m2m')?'m2m':'qwen'}postMessage(m){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:m.type==='load'?{type:'ready'}:{type:'result',answer:this.type==='m2m'?'فريقنا يبني مواقع الويب.':'مرحباً! أنا نوفا.'}})))}terminate(){}}
globalThis.Worker=WorkerMock;
await import('./hub-v5.mjs');const settle=()=>new Promise(r=>setTimeout(r,5));await settle();
assert.equal(document.documentElement.dir,'rtl');assert.equal(ids.nav.children.length,11);assert.equal(ids.ui.children.length,12);assert.equal(ids.source.children.length,186);assert.equal(ids.engine.children.length,5);
const select=async t=>{await ids.nav.children.find(b=>b.dataset.tool===t).trigger('click');await settle()};
const input=async value=>{ids.input.value=value;await ids.input.trigger('input');await settle()};
const engine=async mode=>{ids.engine.value=mode;await ids.engine.trigger('change');await settle()};
await input('مرحباً');assert.equal(ids.run.disabled,false);assert.ok(ids.run.textContent.includes('512'));
await ids.input.trigger('keydown');assert.equal(ids.output.value,'');assert.equal(ids.run.focused,true);
await ids.run.trigger('click');assert.equal(ids.output.value,'مرحباً! أنا نوفا.');assert.equal(ids.history.children.length,1);assert.equal(ids.companion.dataset.state,'done');assert.equal(ids.input.value,'');
await input('سؤال آخر');await ids.run.trigger('click');assert.equal(ids.history.children.length,2);
await ids.clearHistory.trigger('click');assert.equal(ids.history.children.length,0);
for(const tool of ['write','email','summary','study','plan','ideas','text','json']){await select(tool);if(tool!=='text'&&tool!=='json')await engine('local');await input(tool==='json'?'{"a":1}':'مرحبا بالعالم. هذا مثال لفريق صغير.');assert.equal(ids.run.disabled,false);await ids.run.trigger('click');assert.ok(ids.output.value.trim(),tool)}
await select('translate');assert.notEqual(ids.source.value,ids.target.value);ids.source.value='ar';ids.target.value='en';await ids.target.trigger('change');await settle();await input('شكراً');await ids.run.trigger('click');assert.equal(ids.output.value,'Thank you');
ids.source.value='en';ids.target.value='ar';await ids.target.trigger('change');await settle();await input('Our team builds websites.');assert.ok(ids.run.textContent.includes('650'));await ids.run.trigger('click');assert.equal(ids.output.value,'فريقنا يبني مواقع الويب.');
await select('chat');await engine('cloud');assert.equal(ids.accountPanel.hidden,true);assert.equal(ids.run.disabled,false);await ids.run.trigger('click');assert.equal(ids.engine.value,'auto');assert.ok(ids.run.textContent.includes('512'));
configured=true;await engine('cloud');assert.equal(ids.accountPanel.hidden,false);await input('Hello!');await ids.run.trigger('click');assert.equal(ids.email.focused,true);
ids.email.value='test@example.test';ids.password.value='test-password-long';await ids.login.trigger('click');await settle();assert.equal(ids.password.value,'');await ids.run.trigger('click');assert.equal(ids.consent.focused,true);
ids.consent.checked=true;await ids.consent.trigger('change');await ids.run.trigger('click');assert.equal(ids.output.value,'Gemini test');assert.equal(ids.consent.checked,false);
ids.ui.value='ja';await ids.ui.trigger('change');assert.equal(document.documentElement.dir,'ltr');
console.log('PASS simulated DOM: chat send/download, history, cat state, local tools, translation auto-route, unavailable cloud fallback, cloud account and explicit consent (mock).');

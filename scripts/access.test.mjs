import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync(f,'utf8');
for(const lang of ['ar','en','de'])for(const open of [false,true]){
 test(lang+' public access '+open,async()=>{
  let button,body;
  const elements={},link={hidden:true};
  const getElementById=id=>elements[id]??={dataset:{states:'new:New'},querySelectorAll:()=>[],append:b=>button=b};
  getElementById('login').elements={email:{value:' visitor@example.invalid ',reportValidity:()=>true,closest:()=>({after:b=>button=b})}};
  const window={location:{hash:''},addEventListener(){},createPortalWorkspace:()=>({})};
  const document={documentElement:{lang},querySelectorAll:()=>[link],createElement:()=>({}),getElementById};
  const ctx={window,document,URLSearchParams,fetch:async(url,opt)=>{body=JSON.parse(opt.body);return Response.json({})}};
  runInNewContext(read('portal-config.js').replace(/PUBLIC_PORTAL = (true|false)/,'PUBLIC_PORTAL = '+open),ctx);
  runInNewContext(read('portal-client.js'),ctx);
  assert.equal(link.hidden,!open);
  if(open)assert.equal(link.href,(lang==='ar'?'':lang+'-')+'portal.html');
  button.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(body,{email:'visitor@example.invalid',create_user:open});
 });
}
test('every page offering portal access loads the shared switch',()=>{
 for(const page of readdirSync('.').filter(p=>p.endsWith('.html'))){
  const html=read(page);
  if(html.includes('data-portal')||page.endsWith('portal.html'))assert.match(html,/src="portal-config.js"/);
  if(page.endsWith('portal.html'))assert.match(html,/id="access-help"/);
 }
});

test('public beta is enabled',()=>assert.match(read('portal-config.js'),/PUBLIC_PORTAL = true/));

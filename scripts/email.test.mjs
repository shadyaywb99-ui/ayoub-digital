import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync('portal-client.js','utf8');
for(const mode of ['signup','magiclink','unverified','cancel','error']){
 test('email callback '+mode,async()=>{
  const calls=[],els={};
  const getElementById=id=>els[id]??={hidden:true,reset(){},replaceChildren(){},append(){},querySelectorAll:()=>[],dataset:{states:'new:New',error:'failure'}};
  const window={location:{hash:mode==='error'?'#error=expired':'#access_token=fixture&type='+(mode==='signup'?mode:'magiclink'),pathname:'/portal.html'},
   history:{replaceState:(a,b,path)=>calls.push(path)},confirm:()=>mode!=='cancel',
   createPortalWorkspace:()=>({account(){},reset(){}}),addEventListener(){}};
  const fetch=async(url,opt)=>{
   calls.push(opt.headers.Authorization);
   return Response.json(url.endsWith('/user')?{email:'test@example.invalid',email_confirmed_at:mode!=='unverified',id:'a'}:[]);
  };
  runInNewContext(src,{window,document:{documentElement:{lang:'en'},getElementById,createElement:()=>({})},fetch,URLSearchParams});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls[0],'/portal.html');
  assert.equal(calls.length,mode==='error'?1:['cancel','unverified'].includes(mode)?2:4);
  assert.ok(calls.slice(1).every(v=>v==='Bearer fixture'));
  assert.equal(els.account?.hidden===false,['signup','magiclink'].includes(mode));
 });
}

test('rate limit and saved-but-not-refreshed are distinct',async()=>{
 const els={};
 const getElementById=id=>els[id]??={querySelectorAll:()=>[],dataset:{states:'new:New',error:'failure'}};
 const context={window:{addEventListener(){},createPortalWorkspace:()=>({})},document:{getElementById,documentElement:{lang:'en'}},fetch:async()=>new Response(null,{status:429})};
 runInNewContext(src.replace("window.addEventListener('pagehide',reset);","globalThis.probe={api,action,afterWrite};"),context);
 const {action,api,afterWrite}=context.probe;
 await action(()=>api('/auth/v1/otp'));
 assert.match(els.notice.textContent,/limit reached/);
 await action(()=>afterWrite(async()=>{throw Error('offline')}));
 assert.match(els.notice.textContent,/Saved.*without resubmitting/);
});

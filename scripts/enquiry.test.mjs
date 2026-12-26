import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const script=readFileSync(new URL('../studio.js',import.meta.url),'utf8');
for(const lang of ['ar','en','de'])test(lang+' direct enquiry retries without browser storage',async()=>{
 const nodes=new Map(),requests=[];
 const element=()=>({dataset:{},style:{},value:'Example',checked:true,
  append(child){this.child=child},before(){},after(){},setAttribute(){},
  addEventListener(){},querySelector:find,querySelectorAll:()=>[]});
 function find(key){
  if(!nodes.has(key))nodes.set(key,element());
  return nodes.get(key);
 }
 let tick,sequence=0;
 runInNewContext(script,{
  document:{...element(),documentElement:{lang},createElement:element,createTextNode:String},
  location:{pathname:'/index.html',search:'?src=instagram'},URL,URLSearchParams,AbortSignal,
  crypto:{randomUUID:()=>String(++sequence)},setTimeout(fn){tick=fn},clearTimeout(){tick=null},
  fetch:async(_,options)=>{
   requests.push(JSON.parse(options.body));
   if(requests.length===1)throw Error('offline');
   return {ok:true,json:async()=>({lead_id:321})};
  }
 });
 const submit=()=>find('form').onsubmit({preventDefault(){},submitter:{value:'direct'}});
 const status=find('#status'),first=submit(),initial=status.textContent;
 tick();
 assert.notEqual(status.textContent,initial);
 await first;
 assert.match(status.child.href,/^https:\/\/wa\.me\/963936898717\?text=/);
 assert.equal(requests[0].customer.source,'instagram');
 await submit();
 assert.equal(requests[0].idempotency,requests[1].idempotency);
 assert.match(status.textContent,/321$/);
 find('form').oninput();
 await submit();
 assert.notEqual(requests[1].idempotency,requests[2].idempotency);
 assert.equal(tick,null);
});

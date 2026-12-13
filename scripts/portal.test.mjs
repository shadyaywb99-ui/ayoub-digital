import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';

const source = readFileSync('portal-client.js','utf8');
function client(response) {
  const context = {
    document: {getElementById:()=>({dataset:{states:'new:New'}})},
    window:{addEventListener(){},createPortalWorkspace(){return {}}},
    fetch: async()=>response
  };
  runInNewContext(source.replace('window.addEventListener(\'pagehide\',reset);','globalThis.call=api;'),context);
  return context.call;
}
test('request and message inserts accept empty 201 responses', async()=>{
  for (const table of ['portal_requests','portal_messages']) {
    const call=client(new Response(null,{status:201}));
    assert.equal(await call('/rest/v1/'+table,{method:'POST',prefer:'return=minimal'}),null);
  }
});
test('204 logout and JSON responses are both supported', async()=>{
  assert.equal(await client(new Response(null,{status:204}))('/logout'),null);
  assert.equal((await client(Response.json([{progress:60}]))('/read'))[0].progress,60);
});
test('rejected writes and malformed representations do not appear successful',async()=>{
  await assert.rejects(client(new Response(null,{status:403}))('/write',{prefer:'return=minimal'}));
  await assert.rejects(client(new Response('bad'))('/read'));
});
test('browser scripts parse and portal stays noindex with no referrer in each language',()=>{
  for(const name of readdirSync('.').filter(n=>n.endsWith('.js')))new Script(readFileSync(name,'utf8'));
  for(const prefix of ['', 'de-', 'en-']){
    const html=readFileSync(prefix+'portal.html','utf8');
    assert.match(html,/content="noindex"/);
    assert.match(html,/name="referrer" content="no-referrer"/);
    assert.match(html,/src="portal-client.js"/);
  }
  assert.doesNotMatch(source,/localStorage|sessionStorage/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildQuickProjectDraft } from '../quick-projects.mjs';

test('builds a bilingual brief and safely encodes message text',()=>{
  const ar=buildQuickProjectDraft({lang:'ar',service:'fix',website:'https://example.com/public?q=private#token',details:'خلل في النموذج & زر الإرسال'});
  assert.match(ar.message,/إصلاح مشكلة بالموقع/);
  assert.match(ar.message,/https:\/\/example\.com\/public/);
  assert.doesNotMatch(ar.message,/private|token/);
  const wa=new URL(ar.whatsapp);
  assert.equal(wa.hostname,'wa.me');
  assert.equal(wa.pathname,'/963936898717');
  assert.equal(wa.searchParams.get('text'),ar.message);
  assert.equal(new URL(ar.email).searchParams.get('body'),ar.message);
  const en=buildQuickProjectDraft({service:'care',details:'Check the public contact page.'});
  assert.match(en.subject,/Monthly website care/);
  assert.match(en.message,/Not applicable/);
  assert.ok(en.email.startsWith('mailto:shadyaywb99@gmail.com?'));
});

test('rejects unknown services, blank briefs and unsafe websites',()=>{
  for (const service of ['bad','constructor','__proto__']) assert.throws(()=>buildQuickProjectDraft({service,details:'Test'}));
  assert.throws(()=>buildQuickProjectDraft({service:'fix',details:'  '}));
  for (const website of ['javascript:alert(1)','https://user:pass@example.com','file:///secret']) {
    assert.throws(()=>buildQuickProjectDraft({service:'fix',website,details:'Check'}));
  }
});

test('both language pages expose manual fallbacks and an explicit on-device form',async()=>{
  for (const path of ['quick-projects.html','en-quick-projects.html']){
    const html=await readFile(new URL('../'+path,import.meta.url),'utf8');
    assert.match(html,/<script type="module" src="quick-projects\.mjs"><\/script>/);
    assert.match(html,/<section[^>]*id="brief"[^>]*hidden>/);
    assert.equal((html.match(/data-quick-service="/g)||[]).length,6);
    assert.equal((html.match(/href="mailto:shadyaywb99@gmail\.com\?subject=/g)||[]).length,6);
    assert.match(html,/<button[^>]*type="submit"/);
  }
  for(const path of ['index.html','en-index.html','services.html','en-services.html','de-index.html','de-services.html']){
    const html=await readFile(new URL('../'+path,import.meta.url),'utf8');
    assert.match(html,/href="(?:en-)?quick-projects\.html"/);
  }
  const sitemap=await readFile(new URL('../sitemap.xml',import.meta.url),'utf8');
  assert.match(sitemap,/\/quick-projects\.html<\/loc>/);
  assert.match(sitemap,/\/en-quick-projects\.html<\/loc>/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');

test('RPMS is fourth device slide on every homepage, private system never linked',async()=>{
  for (const prefix of ['', 'en-', 'de-']) {
    const html=await read(prefix+'index.html');
    const slides=[...html.matchAll(/<button data-img="([^"]+)"([^>]+)>/g)];
    assert.equal(slides.length,4);
    assert.match(slides[3][2],/data-ref="rpms"/);
    assert.match(slides[3][2],/data-extension="\.svg"/);
    assert.match(slides[3][2],/data-case-note="/);
    assert.match(html,/class="device-case-note" hidden/);
    const card=html.match(/<article id="rpms"[\s\S]*?<\/article>/)[0];
    assert.equal([...card.matchAll(/<a\b/g)].length,1);
    assert.match(card,/#contact/);
    assert.doesNotMatch(html,/spu-rpms\.netlify\.app/);
    for(const suffix of ['.svg','-mobile.svg']) await access(new URL('../'+slides[3][1]+suffix,import.meta.url));
  }
});
test('showroom resolves SVG and JPEG assets; single-link cards skip demo setup',async()=>{
  const devices=await read('devices.js');
  assert.match(devices,/item\.dataset\.extension\|\|'\.jpg'/);
  assert.match(devices,/item\.dataset\.img\+'-mobile'\+extension/);
  const showcase=await read('showcase.js');
  assert.match(showcase,/if \(!demo\) continue/);
  assert.match(showcase,/const quote = links\.at\(-1\)/);
});

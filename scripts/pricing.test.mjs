import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const expected = [350, 200, 550, 200, 150, 400, 100];
const tiers = [150, 350, 650];
const names = ['starter', 'professional', 'advanced'];
for (const prefix of ['', 'en-', 'de-']) {
  for (const page of ['index.html', 'services.html']) {
    test(prefix + page + ' approved launch pricing', () => {
      const html = readFileSync(prefix + page, 'utf8');
      const section = html.match(/<section class="ad-pricing ad-directory" id="packages"[\s\S]*?<\/section>/)?.[0];
      assert.ok(section, 'Pricing directory must exist');
      assert.deepEqual([...section.matchAll(/class="ad-list-amount"><span class="ad-from">[^<]*<\/span><bdi dir="ltr">(\d+)/g)].map(m => Number(m[1])), expected);
      assert.deepEqual([...section.matchAll(/class="ad-tier-price"><span>[^<]*<\/span><div><bdi dir="ltr">(\d+)/g)].map(m => Number(m[1])), tiers);
      assert.deepEqual([...section.matchAll(/href="[^"]+\?service=3&amp;package=(starter|professional|advanced)#contact"/g)].map(m => m[1]), names);
      assert.doesNotMatch(section, /href="[^"]+\.pdf"/);
    });
  }
}

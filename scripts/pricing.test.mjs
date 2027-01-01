import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const names = ['starter', 'professional', 'advanced'];
// The company now quotes each project individually. Preserve every service and route.
for (const prefix of ['', 'en-', 'de-']) {
  for (const page of ['index.html', 'services.html']) {
    test(prefix + page + ' quote-first service directory', () => {
      const html = readFileSync(prefix + page, 'utf8');
      const section = html.match(/<section class="ad-pricing ad-directory" id="packages"[\s\S]*?<\/section>/)?.[0];
      assert.ok(section, 'Service directory must exist');
      assert.equal([...section.matchAll(/class="ad-service-row"/g)].length, 7);
      assert.equal([...section.matchAll(/class="ad-tier(?: ad-tier-featured)?"/g)].length, 3);
      assert.equal([...section.matchAll(/class="ad-request"/g)].length, 11);
      assert.doesNotMatch(section, /class="ad-(?:list-amount|tier-price)"/);
      assert.doesNotMatch(section, /(?:\$\s*\d+|\d+\s*(?:USD|دولار|US-Dollar)|\bUSD\s*\d+)/i);
      assert.deepEqual([...section.matchAll(/href="[^"]+\?service=3&amp;package=(starter|professional|advanced)#contact"/g)].map(m => m[1]), names);
      assert.doesNotMatch(section, /href="[^"]+\.pdf"/);
    });
  }
}

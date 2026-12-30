import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const base = 'https://shadyaywb99-ui.github.io/ayoub-digital/';
const xml = await readFile(new URL('sitemap.xml', root), 'utf8');
const entries = [...xml.matchAll(/<url\s*>([\s\S]*?)<\/url>/g)].map(m => m[1]);
const locations = entries.map(entry => {
  const loc = [...entry.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)];
  assert.equal(loc.length, 1, 'Each URL entry must have one loc');
  return loc[0][1];
});
const translations = [
  ['ar', base + 'partners.html'],
  ['en', base + 'en-partners.html'],
  ['de', base + 'de-partners.html'],
  ['x-default', base + 'en-partners.html']
];
const sort = pairs => [...pairs].sort((a, b) => a[0].localeCompare(b[0]));

test('sitemap lists unique, real local HTML pages under the deployed project path', async () => {
  assert.ok(entries.length > 0);
  assert.equal(new Set(locations).size, locations.length, 'Duplicate sitemap loc');
  for (const loc of locations) {
    const url = new URL(loc);
    assert.ok(loc.startsWith(base), loc);
    assert.equal(url.search + url.hash, '', loc);
    const path = decodeURIComponent(url.pathname.slice(new URL(base).pathname.length)) || 'index.html';
    assert.match(path, /^[a-zA-Z0-9._/-]+\.html$/, loc);
    assert.ok(!path.split('/').includes('..'), loc);
    assert.ok((await stat(new URL(path, root))).isFile(), loc);
  }
});

test('partnership canonical URLs and reciprocal hreflang match sitemap in all languages', async () => {
  for (const [language, loc] of translations.slice(0, 3)) {
    const index = locations.indexOf(loc);
    assert.notEqual(index, -1, loc);
    const sitemapPairs = [...entries[index].matchAll(/<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g)].map(m => m.slice(1));
    assert.deepEqual(sort(sitemapPairs), sort(translations), loc);
    const html = await readFile(new URL(loc.slice(base.length), root), 'utf8');
    assert.match(html, new RegExp('<html\\b[^>]*\\blang="' + language + '"'));
    assert.equal(html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1], loc);
    const pagePairs = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)].map(m => m.slice(1));
    assert.deepEqual(sort(pagePairs), sort(translations), loc);
  }
});

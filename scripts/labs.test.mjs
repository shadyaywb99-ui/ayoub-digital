import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { completedCount, validPalette } from '../labs.mjs';
test('prototype counts completed tasks', () => {
 assert.equal(completedCount([true,false,true]),2);
 assert.equal(completedCount([]),0);
});
test('prototype palette keys are restricted', () => {
 for (const key of ['green','blue','earth']) assert.equal(validPalette(key),true);
 assert.equal(validPalette('other'),false);
});
test('localized prototype pages have all six branches and local download', async () => {
 for (const page of ['labs.html','en-labs.html','de-labs.html']) {
  const html = await readFile(new URL('../'+page,import.meta.url),'utf8');
  for (const name of ['AI','Marketing','Creative','Apps','Academy','Store']) assert.ok(html.includes('NOVA ROW '+name));
  assert.ok(html.includes('landing-starter.txt'));
  assert.ok(html.includes('data-checklist'));
  assert.ok(html.includes('data-palette'));
 }
});

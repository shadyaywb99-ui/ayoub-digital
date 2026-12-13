import { readdir, readFile, access } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pages = (await readdir(root)).filter(name => name.endsWith('.html') && !name.startsWith('google'));
const errors = [];
let links = 0;
for (const page of pages) {
  const html = await readFile(resolve(root, page), 'utf8');
  const expected = page.startsWith('en-') ? 'en' : page.startsWith('de-') ? 'de' : 'ar';
  if (!new RegExp('<html\\b[^>]*\\blang="' + expected + '"').test(html)) errors.push(page + ': incorrect language');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  if (new Set(ids).size !== ids.length) errors.push(page + ': duplicate IDs');
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const target = match[1];
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(target)) continue;
    const local = target.split(/[?#]/)[0];
    if (!local) continue;
    links++;
    try { await access(resolve(root, decodeURIComponent(local))); }
    catch { errors.push(page + ': missing local reference ' + local); }
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Checked ' + pages.length + ' HTML pages and ' + links + ' local references.');
}

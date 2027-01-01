import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url),read=name=>readFileSync(new URL(name,root),'utf8');
for(const [file,lang] of [['index.html','ar'],['en-index.html','en'],['de-index.html','de']]){
 test(file+' is a company homepage with a separate product section and preserved tools',()=>{
  const text=read(file);
  assert.match(text,new RegExp('<html lang="'+lang+'"'));
  const position=id=>text.indexOf('id="'+id+'"');
  assert(position('company-intro')>0&&position('company-intro')<position('nr-stage-image'));
  assert(position('nr-stage-image')<position('company-services'));
  assert(position('company-services')<position('company-work'));
  assert(position('company-work')<position('nova-products'));
  assert(position('nova-products')<position('nr-ai-panel'));
  assert(position('nr-ai-panel')<position('packages'));
  for(const id of ['nr-stage-link','nr-stage-title','nr-stage-note','nr-main-links','nr-ai-panel','nr-ai-draft','nr-ai-launch','nr-ai-dock','contact','packages','trial','industries','founder'])assert(position(id)>0,id);
  assert.match(text,/class="nr-ai-quick"><summary>/);
  assert.match(text,/class="nr-mobile-toggle"[^>]+aria-controls="nr-main-links"/);
  assert.match(text,/class="nr-direct-agent"|class="nr-tile-link nr-direct-agent"/);
  assert.match(text,/nova-ai\/product(?:-ar|-de)?\.html/);
  assert.match(text,/desk\/index\.html/);
  assert.match(text,/property-intake\/index\.html/);
  assert.match(text,/data-portal/);
  assert.match(text,/data-ready=/);
  assert.match(text,/nova-company-v1\.css\?v=1/);
  assert.match(text,/nova-company-v1\.js\?v=1/);
  const ids=[...text.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 });
}
test('Mobile menu and AI dock have progressive enhancements without changing product launch handoff',()=>{
 const mobile=read('nova-company-v1.js'),ai=read('nova-ai-front.js'),css=read('nova-company-v1.css');
 assert.match(mobile,/aria-expanded/);assert.match(mobile,/Escape/);assert.match(mobile,/matchMedia\('\(max-width:720px\)'\)/);
 assert.match(css,/nr-mobile-ready\.nr-mobile-open/);
 assert.match(ai,/companyVisible/);assert.match(ai,/rect\.height>0/);
 assert.match(ai,/nova-row:homepage-draft:v1/);
 assert.match(ai,/sessionStorage\.setItem/);
});

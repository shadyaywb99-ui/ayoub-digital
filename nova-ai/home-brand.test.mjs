import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const pages=['index','services','work','partners','demo','planner','privacy'].flatMap(page=>['','en-','de-'].map(prefix=>prefix+page+'.html')).concat(['quick-projects.html','en-quick-projects.html','flow.html','tools.html','portal.html']);
const price=/(?:\$\s*\d+|\d+\s*(?:USD|دولار|US-Dollar)|(?:from USD|ab)\s+\d+\s*(?:USD)?)/i;
test('All company pages share the corporate identity without changing separate product apps',()=>{
 for(const page of pages){const content=read(page);assert.match(content,/<body class="[^"]*\bnova-brand\b[^"]*">/,page);assert.match(content,/nova-brand-v2\.css\?v=1"><\/head>/,page)}
 assert.match(read('nova-brand-v2.css'),/--nr-ink:#152b38/);
 assert.match(read('mark.svg'),/fill="#152b38"/);
});
test('Public service prices are replaced by quotes and the service query routes are retained',()=>{
 for(const p of ['','en-','de-'])for(const kind of ['index','services']){
   const content=read(p+kind+'.html'),section=content.match(/<section class="ad-pricing ad-directory" id="packages"[\s\S]*?<\/section>/)?.[0];
   assert.ok(section,p+kind);assert.doesNotMatch(section,price);
   assert.doesNotMatch(section,/class="ad-tier-price"|class="ad-list-amount"/);
   assert.equal([...section.matchAll(/class="ad-request"/g)].length,11);
   for(const tier of ['starter','professional','advanced'])assert.ok(section.includes('package='+tier+'#contact'));
 }
 for(const p of ['quick-projects.html','en-quick-projects.html']){
   const content=read(p);assert.doesNotMatch(content,price);assert.equal([...content.matchAll(/data-quick-service=/g)].length,6);
   assert.ok(content.includes('id="brief"'));assert.ok(content.includes('quick-projects.mjs'));
 }
 const labels=read('studio.js').match(/const launchPackages=Object\.freeze\(.*?\);/s)?.[0];
 assert.ok(labels);assert.doesNotMatch(labels,price);
});

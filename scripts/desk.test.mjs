import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {predict,due,dateKey} from '../desk/intent.js';
for(const [input,label] of [
 ['بدي موقع لشركتي بدمشق',1],['مونتاج ريلز لمطعم',2],['اختبار تطبيق عيادات',4],
 ['ai evaluation please',3],['Website erstellen lassen',1],['Videoschnitt Hamburg',2],
 ['Software testen',4],['?',0],['web design video editing',0]
])test('NOVA Intent '+input,()=>assert.equal(predict(input),label));
test('delivery and closing stop follow-ups on and after the date',()=>{
 const today=dateKey(new Date(2026,0,1,0,3));
 assert.equal(today,'2026-01-01');
 for(const stage of [0,1,2,3,4]){
  assert.equal(due({stage,date:'2026-01-01'},today),stage<3);
  assert.equal(due({stage,date:'2026-01-02'},today),false);
 }
});
test('install icons and offline files exist',()=>{
 const read=f=>readFileSync('desk/'+f);
 const manifest=JSON.parse(read('manifest.webmanifest'));
 for(const icon of manifest.icons){
  const png=read(icon.src);
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
 }
 const sw=read('sw.js').toString();
 for(const path of ['index.html','desk.css','app.js','intent.js','manifest.webmanifest']){
  assert.ok(sw.includes(path));assert.ok(read(path).length);
 }
});
test('cached launch handles languages offline and never intercepts requests outside Desk',async()=>{
 const origin='https://example.org',scope=origin+'/site/desk/',listeners={},data=new Set();
 const cache={addAll:async paths=>paths.forEach(p=>data.add(p)),match:async href=>data.has(href)?href:null};
 const self={registration:{scope},addEventListener:(name,fn)=>listeners[name]=fn};
 runInNewContext(readFileSync('desk/sw.js','utf8'),{self,location:{origin},URL,caches:{open:async()=>cache},fetch:()=>{throw Error('offline')}});
 let install;
 listeners.install({waitUntil(value){install=value}});
 await install;
 function load(url,method='GET'){
  let response;
  listeners.fetch({request:{url,method},respondWith(v){response=v}});
  return response;
 }
 for(const f of ['index.html','app.js','intent.js','desk.css','manifest.webmanifest','icon-192.png','icon-512.png']){
  assert.equal(await load(scope+f+'?lang=de'),scope+f);
 }
 assert.equal(await load(scope),scope+'index.html');
 assert.equal(load(origin+'/site/index.html'),undefined);
 assert.equal(load(scope+'index.html','POST'),undefined);
 assert.equal(load('https://other.invalid/site/desk/app.js'),undefined);
});

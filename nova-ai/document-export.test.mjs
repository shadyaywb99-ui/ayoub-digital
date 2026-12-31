import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDocx} from './document-export.mjs';
import {readZip,makeZip} from './studio-core.mjs';
test('Word export has required package entries and escapes XML',async()=>{
 const bytes=makeDocx('NOVA & ROW','# Heading\nHello <world> & test\n- مرحباً','ar');
 const files=await readZip(bytes,n=>n==='word/document.xml'||n==='word/styles.xml'||n==='[Content_Types].xml');
 assert.equal(files.size,3);
 const xml=new TextDecoder().decode(files.get('word/document.xml'));
 assert.match(xml,/NOVA &amp; ROW/);assert.match(xml,/Hello &lt;world&gt; &amp; test/);assert.match(xml,/مرحبا/);assert.match(xml,/w:bidi/);assert.match(xml,/Heading1/);
 assert.ok(new TextDecoder().decode(bytes).includes('_rels/.rels'));
});
test('generic ZIP still rejects hidden relationship path',()=>assert.throws(()=>makeZip([{name:'_rels/.rels',content:'x'}])));
test('Word rejects oversized document',()=>assert.throws(()=>makeDocx('test','a'.repeat(120001))));

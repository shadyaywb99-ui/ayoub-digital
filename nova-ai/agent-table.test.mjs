import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTable,readTable,tableFiles,TABLE_LIMITS} from './agent-table-v1.mjs';
import {parseCSV} from './agent-engine.mjs';
import {makeWorkbook} from './agent-office-v1.mjs';
import {readZip} from './studio-core.mjs';
import {prepareProjectImport,applyProjectTransaction} from './agent-project-edit-v1.mjs';
const f=(name,content)=>({name,content});

test('parses CSV, TSV and imported Excel worksheet tables, preserving quoted and Unicode cells',()=>{
 const files=[f('book.xlsx/sheet1.csv','id,name\n001,"سامي, أحمد"'),f('more.tsv','code\ttext\n02\ta,b'),f('readme.txt','text')];
 assert.deepEqual(tableFiles(files).map(x=>x.name),['book.xlsx/sheet1.csv','more.tsv']);
 assert.deepEqual(readTable(files[0]).rows,[['001','سامي, أحمد']]);
 assert.deepEqual(readTable(files[1]).rows,[['02','a,b']]);
});
test('deduplicates exact non-blank keys and preserves the first row and all missing-key rows',()=>{
 const files=[f('a.csv','id,name\n001,first\n001,second\n1,different\n,blank1\n,blank2\n  ,blank3')],before=JSON.stringify(files);
 const r=computeTable(files,{first:'a.csv',operation:'deduplicate',key:'id'});
 assert.deepEqual(r.rows,[['001','first'],['1','different'],['','blank1'],['','blank2'],['  ','blank3']]);
 assert.deepEqual(r.stats,{inputRows:6,duplicatesRemoved:1,blankKeys:3,outputRows:5});
 assert.equal(JSON.stringify(files),before);assert.equal(JSON.parse(r.json).rows[0].id,'001');
});
test('group counts, optional compensated sums and means use Arabic decimals and missing-value counts',()=>{
 const files=[f('a.csv','count,amount\nA,١٠٫٥\nA,2.5\nA,text\nA,\nB,-4\nB,4\n,')];
 const r=computeTable(files,{first:'a.csv',operation:'group',key:'count',value:'amount'});
 assert.deepEqual(r.columns,['count','count (2)','numeric_count','missing','non_numeric','sum','mean']);
 assert.deepEqual(r.rows,[['A',4,2,1,1,13,6.5],['B',2,2,0,0,0,0],['',1,0,1,0,null,null]]);
 assert.equal(r.stats.missing,2);assert.equal(r.stats.nonNumeric,1);
 const counts=computeTable(files,{first:'a.csv',operation:'group',key:'count',value:null});assert.deepEqual(counts.rows,[['A',4],['B',2],['',1]]);
 const cancel=computeTable([f('b.csv','group,measure\na,1e16\na,1\na,-1e16')],{first:'b.csv',operation:'group',key:'group',value:'measure'});assert.equal(cancel.rows[0][5],1);
});
test('inner and left joins retain multiple matches, avoid header collisions and never match blank keys',()=>{
 const files=[f('a.csv','id,right.name\n001,A\n002,B\n,unknown\n1,C'),f('b.csv','key,name\n001,one\n001,two\n,blank\n003,other')];
 const c={first:'a.csv',second:'b.csv',key:'id',otherKey:'key'};
 const left=computeTable(files,{...c,operation:'left'});
 assert.deepEqual(left.columns,['id','right.name','right.name (2)']);
 assert.deepEqual(left.rows,[['001','A','one'],['001','A','two'],['002','B',null],['','unknown',null],['1','C',null]]);
 assert.equal(left.stats.matchedLeft,1);assert.equal(left.stats.unmatchedLeft,3);assert.equal(left.stats.matchedRight,2);assert.equal(left.stats.unmatchedRight,2);
 const inner=computeTable(files,{...c,operation:'inner'});assert.deepEqual(inner.rows,left.rows.slice(0,2));
});
test('CSV export guards formula-like strings, while JSON and genuine Excel retain exact text',async()=>{
 const files=[f('a.csv','__proto__,amount\n001,=1+1\n002,+cmd\n003,-7\n004,"a,b"')];
 const r=computeTable(files,{first:'a.csv',operation:'deduplicate',key:'__proto__'});
 const rows=parseCSV(r.csv,',');assert.deepEqual(rows.slice(1).map(x=>x[1]),["'=1+1","'+cmd","'-7",'a,b']);
 assert.equal(r.guarded,3);const records=JSON.parse(r.data);assert.equal(records[0].__proto__,'001');assert.equal(records[0].amount,'=1+1');
 assert.equal(r.workbookReady,true);const wb=makeWorkbook(r.data,parseCSV,'en');
 const parts=await readZip(wb.file.content,k=>k==='xl/worksheets/sheet1.xml'),xml=new TextDecoder().decode(parts.get('xl/worksheets/sheet1.xml'));
 assert.match(xml,/001/);assert.match(xml,/=1\+1/);assert.ok(!xml.includes('<f>'));assert.match(xml,/inlineStr/);
});
test('rejects duplicate headers, inconsistent rows, wrong columns, same-table joins and excessive cardinality',()=>{
 assert.throws(()=>readTable(f('x.csv','a, a\n1,2')),/TABLE_HEADERS/);
 assert.throws(()=>readTable(f('x.csv','a,b\n1')),/TABLE_ROWS/);
 const files=[f('a.csv','id\n1')];
 assert.throws(()=>computeTable(files,{first:'a.csv',operation:'group',key:'missing'}),/TABLE_FIELD/);
 assert.throws(()=>computeTable(files,{first:'a.csv',operation:'left',key:'id',second:'a.csv',otherKey:'id'}),/TABLE_SECOND/);
 const big=[f('a.csv','id\n'+Array(40).fill('1').join('\n')),f('b.csv','id,name\n'+Array(40).fill('1,x').join('\n'))];
 assert.throws(()=>computeTable(big,{first:'a.csv',second:'b.csv',operation:'inner',key:'id',otherKey:'id'}),/TABLE_OUTPUT_LIMIT/);
 assert.throws(()=>readTable(f('a.csv','id\n'+'a'.repeat(TABLE_LIMITS.input))),/TABLE_LIMIT/);
});
test('empty join has explicit columns in JSON and CSV and does not invent rows',()=>{
 const r=computeTable([f('a.csv','id\n1'),f('b.csv','id,name\n2,b')],{first:'a.csv',second:'b.csv',operation:'inner',key:'id',otherKey:'id'});
 assert.equal(r.rows.length,0);assert.deepEqual(JSON.parse(r.json).columns,['id','right.name']);assert.deepEqual(JSON.parse(r.json).rows,[]);assert.equal(r.workbookReady,false);
 assert.deepEqual(parseCSV(r.csv,','),[['id','right.name']]);
});

test('filter matches exact text, blanks, Arabic decimal comparisons and rejects malformed thresholds',()=>{
 const files=[f('a.csv',`id,amount
001,١٢٫٥
002,7
003,unknown
004,
005,12.5`)];
 const run=(comparison,query,key='amount')=>computeTable(files,{first:'a.csv',operation:'filter',key,comparison,query});
 assert.deepEqual(run('gte','12.5').rows.map(r=>r[0]),['001','005']);
 assert.equal(run('gt','7').stats.nonNumeric,2);
 assert.deepEqual(run('blank','').rows.map(r=>r[0]),['004']);
 assert.deepEqual(run('equals','001','id').rows.map(r=>r[0]),['001']);
 assert.deepEqual(run('contains','00','id').rows.length,5);
 assert.throws(()=>run('gt','bad'),/TABLE_FILTER/);
});
test('sort supports stable numeric asc/desc and lexical order without losing original values',()=>{
 const files=[f('a.csv',`id,value
A,2
B,10
C,2
D,unknown
E,`)];
 const sort=order=>computeTable(files,{first:'a.csv',operation:'sort',key:'value',order});
 assert.deepEqual(sort('numAsc').rows.map(r=>r[0]),['A','C','B','D','E']);
 assert.deepEqual(sort('numDesc').rows.map(r=>r[0]),['B','A','C','D','E']);
 assert.deepEqual(sort('textAsc').rows.map(r=>r[0]),['B','A','C','D','E']);
 assert.equal(sort('numDesc').stats.unranked,2);
});
test('flat JSON preserves primitive data types and rejects nested or imprecise integer values',()=>{
 const f1=f('source.json','[{"id":"001","value":2,"flag":true},{"id":"002","value":null}]');
 assert.deepEqual(readTable(f1).rows,[['001',2,true],['002',null,null]]);
 assert.equal(tableFiles([f('package.json','{"name":"app"}'),f1]).length,1);
 assert.throws(()=>readTable(f('bad.json','[{"id":9007199254740993}]')),/TABLE_NUMBER/);
 assert.throws(()=>readTable(f('bad.json','[{"nested":{"x":1}}]')),/TABLE_INPUT/);
});
test('group result imports atomically as a project table and can feed a numeric sort without CSV mutation',()=>{
 const base=[f('sales.csv',`region,amount
A,2
B,9
A,3`)];
 const grouped=computeTable(base,{first:'sales.csv',operation:'group',key:'region',value:'amount'});
 const tx=prepareProjectImport(base,[f('table-result.json',grouped.json)]),applied=applyProjectTransaction(base,tx);
 assert.deepEqual(applied.next[0],base[0]);assert.equal(applied.next[1].content,grouped.json);
 const sorted=computeTable(applied.next,{first:tx.added[0],operation:'sort',key:'sum',order:'numDesc'});
 assert.deepEqual(sorted.rows.map(r=>[r[0],r[5]]),[['B',9],['A',5]]);
 assert.equal(typeof JSON.parse(sorted.json).rows[0].sum,'number');
});

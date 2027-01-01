import test from 'node:test';
import assert from 'node:assert/strict';
import {renderChartPng,validChartPng,chartPngURL} from './agent-chart-raster-v1.mjs';
import {chartData} from './agent-chart-v1.mjs';
import {parseCSV} from './agent-engine.mjs';
import {resultFiles} from './agent-artifacts.mjs';
import {createOutputVault} from './agent-vault-v1.mjs';
function samplePng(w=1100,h=303){
 // Header fixture tests the guard and artifact plumbing. The live browser
 // verifies full encoded PNG output.
 const b=new Uint8Array(33);b.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);const v=new DataView(b.buffer);v.setUint32(16,w);v.setUint32(20,h);b[24]=8;b[25]=2;return b;
}
test('chart raster uses real values and a shared zero baseline with positive and negative bar geometry',()=>{
 const rects=[],labels=[],ctx={fillStyle:'',fillRect(x,y,w,h){rects.push({x,y,w,h,color:this.fillStyle})},fillText(value){labels.push(String(value))}};
 const doc={createElement(tag){assert.equal(tag,'canvas');return {getContext:type=>{assert.equal(type,'2d');return ctx},toDataURL:()=>chartPngURL(samplePng())}}};
 const d=chartData('Month,Sales\nJan,-5\nFeb,10\nMar,0','Chart',parseCSV);
 const f=renderChartPng(d,'en',doc);assert.equal(f.type,'image/png');
 const negative=rects.find(x=>x.color==='#b34854'),positive=rects.find(x=>x.color==='#16766e');
 assert.equal(negative.x,295);assert(Math.abs(negative.x+negative.w-positive.x)<1e-8);assert(Math.abs(positive.w/negative.w-2)<1e-8);
 assert(labels.includes('-5')&&labels.includes('10')&&labels.includes('0'));assert(validChartPng(f.content));
});
test('only bounded PNG headers and image/png content can be previewed, exported and restored',()=>{
 const bytes=samplePng();assert.equal(validChartPng(bytes),true);assert.equal(validChartPng(samplePng(99999)),false);assert.equal(chartPngURL(Uint8Array.of(0)),null);
 const files=resultFiles({tool:'chart',status:'done',result:{files:[{name:'nova-data-chart.png',type:'image/png',content:bytes},{name:'bad.png',type:'image/png',content:Uint8Array.of(1)}]}});
 assert.equal(files.length,1);assert.match(chartPngURL(files[0].content),/^data:image\/png;base64,/);
 let saved=null;const opts={read:()=>saved,write:v=>(saved=v,true),erase:()=>true};
 const vault=createOutputVault(opts);assert(vault.remember('t','x',files));assert(vault.persist([{id:'t',turns:[{id:'x'}]}],'t').ok);
 assert.deepEqual(createOutputVault(opts).get('t','x')[0].content,bytes);
});

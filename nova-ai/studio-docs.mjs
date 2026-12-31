import {readZip,LIMITS,validPath} from './studio-core.mjs';
import {escapeHTML} from './agent-engine.mjs';
const utf=new TextDecoder('utf-8',{fatal:true});
function xml(data){
 if(!data)throw Error('MISSING_DOCUMENT_PART');const text=utf.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('INVALID_XML');
 const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagNameNS('*','parsererror').length)throw Error('INVALID_XML');return doc
}
const items=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
const text=(node)=>items(node,'t').map(e=>e.textContent).join('');
const cellEsc=s=>'"'+String(s).replace(/"/g,'""')+'"';
function col(ref){const m=String(ref).match(/^([A-Z]+)\d+$/);if(!m)return -1;let n=0;for(const c of m[1]){n=n*26+c.charCodeAt(0)-64;if(n>100)return -1}return n-1}
export async function officeToText(name,bytes){
 const base=name.replace(/\.(docx|xlsx)$/i,'').replace(/[\\/:\x00-\x1f]/g,'-').slice(0,70)||'document';
 if(/\.docx$/i.test(name)){
  const parts=await readZip(bytes,k=>k==='word/document.xml');const doc=xml(parts.get('word/document.xml'));const content=items(doc,'p').map(text).join('\n').slice(0,LIMITS.fileChars);
  if(!content.trim())throw Error('EMPTY_DOCUMENT');return [{name:base+'.txt',content}];
 }
 if(/\.xlsx$/i.test(name)){
  const parts=await readZip(bytes,k=>/^xl\/worksheets\/sheet[1-3]\.xml$/.test(k)||k==='xl/sharedStrings.xml');
  const shared=parts.has('xl/sharedStrings.xml')?items(xml(parts.get('xl/sharedStrings.xml')),'si').map(text):[];
  const result=[];for(const [key,data] of parts){if(!/worksheets\//.test(key))continue;const doc=xml(data),rows=[];let width=0;
   for(const row of items(doc,'row').slice(0,1000)){const values=[];for(const c of items(row,'c').slice(0,100)){const index=col(c.getAttribute('r'));if(index<0)continue;const type=c.getAttribute('t'),raw=items(c,'v')[0]?.textContent||'',val=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?text(c):type==='b'?raw==='1'?'TRUE':'FALSE':raw;values[index]=String(val).slice(0,4000);width=Math.max(width,index+1)}rows.push(values);}
   const out=rows.map(r=>Array.from({length:width},(_,i)=>cellEsc(r[i]||'')).join(',')).join('\n');if(out.length>LIMITS.fileChars)throw Error('FILE_LIMIT');
   result.push({name:base+'-'+key.match(/sheet\d+/)[0]+'.csv',content:out})
  }if(!result.length)throw Error('EMPTY_DOCUMENT');return result;
 }throw Error('UNSUPPORTED_FILE')
}
const SAFE_TAGS=new Set('article aside blockquote br caption code dd div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr li main mark nav ol p pre section small span strong sub sup table tbody td th thead tr ul'.split(' '));
const DROP=new Set('script style iframe frame object embed svg math img image video audio source link meta base input textarea select form button noscript template'.split(' '));
export function staticHTMLPreview(source,lang='en'){
 // Strip resource-bearing attributes before HTML parsing; reconstruct only inert tags/text.
 const stripped=String(source).slice(0,LIMITS.fileChars).replace(/<(?:script|style|iframe|object|svg|math|template)\b[^>]*>[\s\S]*?<\/\s*(?:script|style|iframe|object|svg|math|template)\s*>/gi,'').replace(/<([a-z][\w:-]*)\b[^>]*>/gi,(_,tag)=>'<'+tag+'>');
 const parsed=new DOMParser().parseFromString(stripped,'text/html');let count=0;
 function render(node,depth=0){if(++count>5000||depth>40)return '';if(node.nodeType===3)return escapeHTML(node.textContent);if(node.nodeType!==1)return '';const tag=node.localName.toLowerCase();if(DROP.has(tag))return '';const inside=Array.from(node.childNodes).map(n=>render(n,depth+1)).join('');return SAFE_TAGS.has(tag)?['br','hr'].includes(tag)?'<'+tag+'>':'<'+tag+'>'+inside+'</'+tag+'>':inside;}
 const body=Array.from(parsed.body.childNodes).map(n=>render(n)).join('');return '<!doctype html><html lang="'+(lang==='ar'?'ar':'en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font:16px/1.6 system-ui;margin:1.5rem;color:#1b263b;background:#fff;overflow-wrap:anywhere}pre,code{background:#edf1f4;padding:.3rem;white-space:pre-wrap}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:.4rem}h1,h2{line-height:1.2}</style></head><body dir="auto">'+body+'</body></html>';
}
export function markdownPreview(raw){
 // Pure text, minimal markdown; no links, images or raw HTML are interpreted.
 const lines=String(raw).split(/\r?\n/);const out=[];let block=false;for(const l of lines){if(/^\s*```/.test(l)){out.push(block?'</code></pre>':'<pre><code>');block=!block;continue}const safe=escapeHTML(l);if(block){out.push(safe+'\n');continue}const h=l.match(/^(#{1,4})\s+(.*)$/);if(h){out.push('<h'+h[1].length+'>'+escapeHTML(h[2])+'</h'+h[1].length+'>');continue}out.push('<p>'+safe+'</p>')}if(block)out.push('</code></pre>');return out.join('');
}

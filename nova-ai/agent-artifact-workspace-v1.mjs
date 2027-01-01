import {tableChatRequest} from './agent-table-chat-v1.mjs?v=76.1';
import {chartPngURL} from './agent-chart-raster-v1.mjs?v=72.1';
// Device-local artifact workspace. Preview content is untrusted and always static.
// The original file is not modified; edits apply only to the current editor copy.
import {resultFiles,codeProjectFiles,archiveCodeProject} from './agent-artifacts.mjs?v=72.1';
const MAX=120000;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tags=new Set('article aside header footer main section nav h1 h2 h3 h4 h5 h6 div span p pre code blockquote ul ol li dl dt dd b strong i em small mark s abbr br hr table thead tbody tfoot tr td th caption figure figcaption a button label input textarea select option details summary'.split(' '));
const drop=new Set('script iframe frame frameset object embed link meta base noscript title svg math video audio source track canvas template form'.split(' '));
const empty=new Set(['br','hr','input']);
const attrs=new Set(['class','id','dir','lang','title','role','aria-label','colspan','rowspan','scope','type','placeholder','value','open']);
const badCSS=/(?:url\s*\(|@import|expression\s*\(|image-set\s*\(|behavior\s*:|binding\s*:|[<>\\])/iu;
function css(value){const s=String(value);return s.length<=30000&&!badCSS.test(s)?s:''}
export function artifactEntries(results){
 if(!Array.isArray(results)||results.length>5)return [];
 return results.flatMap((r,i)=>resultFiles(r).map((f,j)=>({...f,key:(i+1)+'-'+(j+1),html:typeof f.content==='string'&&/\.html?$/i.test(f.name)}))).slice(0,20);
}
// Explicit references only; never silently reuse old inputs for an unrelated task.
export function previousReference(goal){
 const g=String(goal??'').trim();
 return /(?:previous|last|above)\s+(?:answer|result|output|report|file|code|document)|(?:النتيجة|الجواب|الرد|الملف|الكود|التقرير|المستند)\s+(?:السابق|السابقة|فوق|الأخير|الأخيرة)|(?:الكود|التقرير|الملف|النتيجة|الرد|الجواب)\s+(?:يلي|اللي)\s+(?:فوق|قبل)|^(?:convert|export|turn)\s+it\s+(?:to|into|as)\b|^(?:حوّ?له|حوّ?لها|صدّ?ره|صدّ?رها)\s+(?:إلى|الى)\s+/iu.test(g);
}
export function previousResultContext(goal,results,entries){
 const g=String(goal??'');
 if(!previousReference(g))return null;
 const files=(Array.isArray(entries)?entries:artifactEntries(results)).filter(f=>typeof f.content==='string'&&f.content.length<=80000);
 if(tableChatRequest(g)){
  const table=files.filter(f=>/^output-\d+-nova-table\.json$/u.test(f.name)&&f.content.startsWith('{"schema":"nova-table-v1"'));
  return table.length===1?table[0]:null;
 }
 const preferCode=/\bcode\b|الكود/iu.test(g),preferReport=/report|التقرير|المستند/iu.test(g);
 const candidates=files.filter(f=>preferCode?/\.(?:js|mjs|ts|jsx|tsx|py|html|css|sql|java|cpp|c|go|rs)$/i.test(f.name):preferReport?/\.(?:md|txt)$/i.test(f.name):true);
 if(candidates.length===1)return candidates[0];
 if(candidates.length>1)return null;
 // A missing file/code must not be silently replaced with a summary.
 if(preferCode||/\b(?:previous|last|above)\s+file\b|الملف\s+(?:السابق|الأخير|فوق|يلي|اللي)/iu.test(g))return null;
 const output=(Array.isArray(results)?results:[]).findLast(r=>r?.status==='done'&&r.tool==='ai'&&typeof r.result?.text==='string'&&r.result.text.trim()&&r.result.text.length<=80000)||(Array.isArray(results)?results:[]).findLast(r=>r?.status==='done'&&typeof r.result?.text==='string'&&r.result.text.trim()&&r.result.text.length<=80000);
 return output?{name:'previous-result.txt',content:output.result.text}:null;
}
export function restoredPreviousContext(goal,thread,getFiles){
 if(!previousReference(goal)||!Array.isArray(thread?.turns)||typeof getFiles!=='function')return null;
 const turn=thread.turns.findLast(t=>Array.isArray(t.results)&&t.results.some(r=>r.status==='done'&&r.tool!=='device-memory'));
 if(!turn)return null;
 const found=getFiles(thread.id,turn.id),entries=Array.isArray(found)?found:[],results=turn.results.map(r=>({tool:r.tool,status:r.status,result:{text:r.text}}));
 const file=previousResultContext(goal,results,entries);
 if(!file)return null;
 if(file.name==='previous-result.txt'&&!entries.some(x=>x===file))return {...file,content:'[Saved response excerpt / مقتطف محفوظ من الرد]\\n'+file.content};
 return file;
}
// Parse in a template (inert subtree). Rebuild only allowlisted static nodes;
// no href/src/action/event handlers, external media, SVG, script, or embedded frame.
export function staticPreview(source,doc){
 if(typeof source!=='string'||source.length>MAX||!doc?.createElement)throw Error('PREVIEW_LIMIT');
 const template=doc.createElement('template');template.innerHTML=source;
 let n=0;const styles=[];
 function render(node,depth=0){
  if(++n>2500||depth>40)throw Error('PREVIEW_LIMIT');
  if(node.nodeType===3)return esc(node.nodeValue||'');
  if(node.nodeType===11)return Array.from(node.childNodes).map(x=>render(x,depth+1)).join('');
  if(node.nodeType!==1)return '';
  const tag=node.localName.toLowerCase();
  if(node.namespaceURI!=='http://www.w3.org/1999/xhtml')return '';
  if(tag==='style'){const safe=css(node.textContent);if(safe&&styles.length<12)styles.push(safe);return ''}
  if(drop.has(tag))return '';
  const contents=()=>Array.from(node.childNodes).map(x=>render(x,depth+1)).join('');
  if(!tags.has(tag))return contents();
  let attributes='';
  for(const a of Array.from(node.attributes)){
   const key=a.name.toLowerCase();if(key==='style'){const s=css(a.value);if(s)attributes+=' style="'+esc(s)+'"';continue}
   if(!attrs.has(key)||a.value.length>400)continue;
   if(tag==='input'&&key==='type'&&!['text','number','checkbox','radio','range','date','color','email','search'].includes(a.value.toLowerCase()))continue;
   attributes+=' '+key+'="'+esc(a.value)+'"';
  }
  if(['input','textarea','select','button'].includes(tag))attributes+=' disabled';
  if(empty.has(tag))return '<'+tag+attributes+'>';
  return '<'+tag+attributes+'>'+contents()+'</'+tag+'>';
 }
 const body=render(template.content);const rtl=/\bdir\s*=\s*["']rtl["']/i.test(source)?'rtl':'auto';
 return '<!doctype html><html dir="'+rtl+'"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src \'none\'; font-src \'none\'; base-uri \'none\'; form-action \'none\'; object-src \'none\'; frame-src \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;font:16px/1.5 system-ui;overflow-wrap:anywhere}pre{white-space:pre-wrap}*{box-sizing:border-box}</style>'+styles.map(s=>'<style>'+s+'</style>').join('')+'</head><body>'+body+'</body></html>';
}
function el(doc,tag,txt='',cls=''){const e=doc.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e}
function button(doc,label,cb){const b=el(doc,'button',label,'outline');b.type='button';b.onclick=cb;return b}
export function renderArtifactWorkspace(results,{document:doc,lang='en',download,copy,prepareCodeRun,useContext,notice,entries}={}){
 const files=entries??artifactEntries(results);if(!files.length)return null;
 const root=el(doc,'section','','artifact-workspace');root.setAttribute('aria-label',tr(lang,'Created files','الملفات الناتجة'));
 root.append(el(doc,'h3',tr(lang,'Created files','الملفات الناتجة')));
 if(codeProjectFiles(results).length)root.append(button(doc,tr(lang,'Download source project ZIP','تنزيل المشروع البرمجي ZIP'),()=>{try{download('nova-source-project.zip',archiveCodeProject(results),'application/zip')}catch{notice?.(tr(lang,'Project archive failed','تعذر إنشاء أرشيف المشروع'))}}));
 for(const file of files){
  const card=el(doc,'article','','artifact-card'),head=el(doc,'div','','artifact-head'),name=el(doc,'strong',file.name,'artifact-name'),meta=el(doc,'small',file.content instanceof Uint8Array?Math.ceil(file.content.length/1024)+' KB':Math.ceil(new TextEncoder().encode(file.content).length/1024)+' KB');
  const controls=el(doc,'div','','artifact-actions');let draft=file.content;
  controls.append(button(doc,tr(lang,'Download','تنزيل'),()=>download(file.name,draft,file.content instanceof Uint8Array?file.type:undefined)));
  head.append(name,meta,controls);card.append(head);
  if(file.type==='image/png'&&draft instanceof Uint8Array){
   const url=chartPngURL(draft);if(url){const img=el(doc,'img','','artifact-chart-image');img.alt=tr(lang,'Generated data bar chart (exact values are also in the HTML file)','مخطط أعمدة من البيانات؛ القيم الدقيقة موجودة أيضاً في ملف HTML');img.src=url;card.append(img)}
  }
  if(typeof draft==='string'){
   const editor=el(doc,'details','','artifact-editor');editor.append(el(doc,'summary',tr(lang,'View / edit source','عرض وتعديل المصدر')));
   const source=el(doc,'textarea');source.maxLength=MAX;source.value=draft;source.dir='auto';source.spellcheck=false;source.rows=10;source.setAttribute('aria-label',tr(lang,'Edit working copy: ','تعديل نسخة العمل: ')+file.name);
   const actions=el(doc,'div','','artifact-actions'),edited=el(doc,'small',tr(lang,'Working copy only; the original result is unchanged.','نسخة عمل فقط، لا يتغير المخرج الأصلي.'));
   source.oninput=()=>{draft=source.value};
   actions.append(button(doc,tr(lang,'Copy source','نسخ المصدر'),()=>copy(draft)),button(doc,tr(lang,'Restore original','استرجاع الأصل'),()=>{draft=file.content;source.value=draft;notice?.(tr(lang,'Original restored','تم استرجاع الأصل'))}));
   if(typeof useContext==='function')actions.append(button(doc,tr(lang,'Use in next request','استخدمه في الطلب التالي'),()=>useContext({name:file.name,content:draft})));
   if(/\.(?:js|mjs)$/i.test(file.name))actions.append(button(doc,tr(lang,'Review and run JavaScript','راجع وشغّل JavaScript'),()=>prepareCodeRun({name:file.name,content:draft})));
   editor.append(source,actions,edited);card.append(editor);
   if(file.html){
    const preview=el(doc,'details','','artifact-preview');preview.append(el(doc,'summary',tr(lang,'Safe static preview','معاينة ثابتة آمنة')));
    const frame=el(doc,'iframe','','artifact-frame');frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';frame.title=tr(lang,'Static preview of ','معاينة ثابتة لـ ')+file.name;
    const label=el(doc,'small',tr(lang,'Scripts, forms, links and network resources are disabled. Download the original to use it independently.','لا تعمل السكربتات والنماذج والروابط وموارد الشبكة هنا. نزّل الأصل لاستخدامه بشكل مستقل.'));
    const update=()=>{try{frame.srcdoc=staticPreview(draft,doc)}catch{frame.srcdoc='';notice?.(tr(lang,'Preview is unavailable for this source','تعذّرت معاينة هذا المصدر'))}};
    preview.append(label,button(doc,tr(lang,'Refresh preview','تحديث المعاينة'),update),frame);preview.open=!(/nova-data-chart\.html$/i.test(file.name)&&files.some(f=>f.type==='image/png'&&/nova-data-chart\.png$/i.test(f.name)));card.append(preview);update();
   }
  }
  root.append(card);
 }
 return root;
}

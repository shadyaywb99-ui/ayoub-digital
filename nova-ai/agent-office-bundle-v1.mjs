// One provider response can produce several native files. Strictly validate
// requested formats and refuse incomplete or malformed bundles atomically.
const supported=new Set(['xlsx','docx','pptx','pdf']);
export function bundleDraftPrompt(formats){
 if(!Array.isArray(formats)||formats.length<2||formats.length>4||new Set(formats).size!==formats.length||formats.some(x=>!supported.has(x)))throw Error('INVALID_DRAFT');
 const shapes={xlsx:'xlsx: nonempty array of flat objects (strings, finite numbers, booleans or null; no formulas).',docx:'docx: nonempty Markdown document string.',pptx:'pptx: object {"title":"short title","slides":[{"title":"short heading","bullets":["short bullet"]}]}.',pdf:'pdf: nonempty Markdown document string.'};
 return 'Return ONLY a valid JSON object with these exact lowercase keys and no others. '+formats.map(x=>shapes[x]).join(' ')+' Each draft must address the same goal. Do not invent real facts or data; use explicitly labeled examples or blank template rows if no data was supplied. No code fences.';
}
export function parseOfficeBundle(raw,formats){
 if(typeof raw!=='string'||raw.length>45000)throw Error('INVALID_DRAFT');
 bundleDraftPrompt(formats);
 const text=raw.trim();const fence=text.match(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i);
 let v;try{v=JSON.parse(fence?fence[1]:text)}catch{throw Error('INVALID_DRAFT')}
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==formats.length||formats.some(x=>!Object.hasOwn(v,x)))throw Error('INVALID_DRAFT');
 return formats.map(id=>{
  const data=v[id];let source;
  if(id==='xlsx'){
   if(!Array.isArray(data)||!data.length||data.some(row=>!row||Array.isArray(row)||typeof row!=='object'||Object.values(row).some(x=>x!==null&&!['string','number','boolean'].includes(typeof x))))throw Error('INVALID_DRAFT');
   source=JSON.stringify(data);
  }else if(id==='pptx'){
   if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.title!=='string'||!Array.isArray(data.slides)||!data.slides.length)throw Error('INVALID_DRAFT');
   source=JSON.stringify(data);
  }else{
   if(typeof data!=='string'||!data.trim())throw Error('INVALID_DRAFT');
   source=data;
  }
  return {id,source};
 });
}
export async function renderOfficeBundle(raw,formats,render,signal){
 const drafts=parseOfficeBundle(raw,formats),outputs=[];
 for(const {id,source} of drafts){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const output=await render(id,source);
  if(!output?.file||!output.text)throw Error('INVALID_DRAFT');
  outputs.push(output);
 }
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 return {files:outputs.map(x=>x.file),descriptions:outputs.map(x=>x.text)};
}

import {readZip,LIMITS} from './studio-core.mjs';
const utf=new TextDecoder('utf-8',{fatal:true});
const MAX_CHARS=80000, MAX_SLIDES=24, MAX_PIXELS=16000000;
const P=['http://schemas.openxmlformats.org/presentationml/2006/main','http://purl.oclc.org/ooxml/presentationml/main'];
const A=['http://schemas.openxmlformats.org/drawingml/2006/main','http://purl.oclc.org/ooxml/drawingml/main'];
const R=['http://schemas.openxmlformats.org/officeDocument/2006/relationships','http://purl.oclc.org/ooxml/officeDocument/relationships'];
const REL='http://schemas.openxmlformats.org/package/2006/relationships';
const O='urn:oasis:names:tc:opendocument:xmlns:office:1.0',T='urn:oasis:names:tc:opendocument:xmlns:text:1.0',D='urn:oasis:names:tc:opendocument:xmlns:drawing:1.0';
const by=(node,ns,name)=>Array.from(node.getElementsByTagNameNS('*',name)).filter(x=>ns.includes(x.namespaceURI));
function xml(data){
 if(!data)throw Error('MISSING_DOCUMENT_PART');
 const value=utf.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(value))throw Error('INVALID_XML');
 const doc=new DOMParser().parseFromString(value,'application/xml');
 if(doc.getElementsByTagNameNS('*','parsererror').length)throw Error('INVALID_XML');
 return doc;
}
function checked(parts){
 const content=parts.join('\n\n');
 if(content.length>MAX_CHARS)throw Error('DOCUMENT_LIMIT');
 if(!content.trim())throw Error('EMPTY_DOCUMENT');
 return content;
}
function slidePath(target){
 // Only internal slide members in the PPT package; no URI resolution or external access.
 const m=String(target).match(/^(?:\/ppt\/|ppt\/)?slides\/(slide[1-9]\d{0,5}\.xml)$/);
 if(!m)throw Error('INVALID_SLIDE_REFERENCE');return 'ppt/slides/'+m[1];
}
function pptParagraphs(slide){
 return by(slide,A,'p').map(p=>by(p,A,'t').map(t=>t.textContent).join('')).filter(Boolean);
}
function odText(node){
 let out='',length=0;
 function add(s){length+=s.length;if(length>MAX_CHARS)throw Error('DOCUMENT_LIMIT');out+=s}
 function walk(n,depth=0){
  if(depth>64)throw Error('DOCUMENT_LIMIT');
  if(n.nodeType===3||n.nodeType===4){add(n.nodeValue||'');return}
  if(n.nodeType!==1)return;
  if(n.namespaceURI===T&&n.localName==='s'){
   const raw=n.getAttributeNS(T,'c')||'1';if(!/^\d{1,5}$/.test(raw)||Number(raw)>1000)throw Error('DOCUMENT_LIMIT');add(' '.repeat(Number(raw)));return;
  }
  if(n.namespaceURI===T&&n.localName==='tab'){add('\t');return}
  if(n.namespaceURI===T&&n.localName==='line-break'){add('\n');return}
  for(const child of n.childNodes)walk(child,depth+1);
 }
 walk(node);return out;
}
function odParagraphs(node){
 return Array.from(node.getElementsByTagNameNS(T,'*')).filter(n=>n.localName==='p'||n.localName==='h').filter(n=>{
  // Skip annotations, speaker notes and separately embedded text documents.
  for(let p=n.parentElement;p&&p!==node;p=p.parentElement){
   if((p.namespaceURI===O&&['annotation','text'].includes(p.localName))||(p.namespaceURI===D&&['object','object-ole'].includes(p.localName))||p.localName==='notes')return false;
  }return true
 }).map(odText).filter(s=>s.trim());
}
export async function extendedDocumentToText(name,bytes,lang='en'){
 const base=String(name).replace(/\.(pptx|odt|odp)$/i,'').replace(/[\\/:\x00-\x1f]/g,'-').slice(0,70)||'document';
 let result;
 if(/\.pptx$/i.test(name)){
  const meta=await readZip(bytes,k=>k==='ppt/presentation.xml'||k==='ppt/_rels/presentation.xml.rels');
  const presentation=xml(meta.get('ppt/presentation.xml')),rels=xml(meta.get('ppt/_rels/presentation.xml.rels'));
  if(!P.includes(presentation.documentElement.namespaceURI)||presentation.documentElement.localName!=='presentation'||rels.documentElement.namespaceURI!==REL||rels.documentElement.localName!=='Relationships')throw Error('INVALID_XML');
  const ids=by(presentation,P,'sldId');if(!ids.length)throw Error('EMPTY_DOCUMENT');if(ids.length>MAX_SLIDES)throw Error('DOCUMENT_LIMIT');
  const refs=new Map();
  for(const rel of by(rels,[REL],'Relationship')){
   const id=rel.getAttribute('Id');if(!id||refs.has(id))throw Error('INVALID_SLIDE_REFERENCE');refs.set(id,rel);
  }
  const paths=ids.map(e=>{
   const id=R.map(ns=>e.getAttributeNS(ns,'id')).find(Boolean),rel=refs.get(id);
   if(!rel||!R.some(ns=>rel.getAttribute('Type')===ns+'/slide')||!['','Internal'].includes(rel.getAttribute('TargetMode')||''))throw Error('INVALID_SLIDE_REFERENCE');
   return slidePath(rel.getAttribute('Target'));
  });
  if(new Set(paths).size!==paths.length)throw Error('INVALID_SLIDE_REFERENCE');
  const selected=new Set(paths),parts=await readZip(bytes,k=>selected.has(k));
  let hasText=false;
  result=checked(paths.map((path,i)=>{
   const slide=xml(parts.get(path));if(!P.includes(slide.documentElement.namespaceURI)||slide.documentElement.localName!=='sld')throw Error('INVALID_XML');
   const lines=pptParagraphs(slide);hasText ||= !!lines.join('').trim();
   return '## '+(lang==='ar'?'الشريحة ':'Slide ')+(i+1)+'\n'+lines.join('\n');
  }));
  if(!hasText)throw Error('EMPTY_DOCUMENT');
 }else if(/\.(odt|odp)$/i.test(name)){
  const parts=await readZip(bytes,k=>k==='content.xml'||k==='mimetype');
  const presentation=/\.odp$/i.test(name),expected='application/vnd.oasis.opendocument.'+(presentation?'presentation':'text');
  if(!parts.has('mimetype')||utf.decode(parts.get('mimetype')).trim()!==expected)throw Error('INVALID_DOCUMENT_TYPE');
  const doc=xml(parts.get('content.xml')),body=by(doc,[O],'body')[0],section=body&&by(body,[O],presentation?'presentation':'text')[0];
  if(!section)throw Error('INVALID_XML');
  if(presentation){
   const pages=by(section,[D],'page');if(!pages.length)throw Error('EMPTY_DOCUMENT');if(pages.length>MAX_SLIDES)throw Error('DOCUMENT_LIMIT');
   const blocks=pages.map(odParagraphs);if(!blocks.some(x=>x.length))throw Error('EMPTY_DOCUMENT');
   result=checked(blocks.map((lines,i)=>'## '+(lang==='ar'?'الشريحة ':'Slide ')+(i+1)+'\n'+lines.join('\n')));
  }else result=checked(odParagraphs(section));
 }else throw Error('UNSUPPORTED_FILE');
 return [{name:base+'.txt',content:result}];
}
export const isImageName=name=>/\.(png|jpe?g|webp)$/i.test(name);
export function imageHeader(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24||bytes.length>LIMITS.zipBytes)throw Error('IMAGE_LIMIT');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),s=(p,n)=>String.fromCharCode(...bytes.subarray(p,p+n));
 let width,height,type;
 if(bytes[0]===137&&s(1,3)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10&&v.getUint32(8)===13&&s(12,4)==='IHDR'){
  type='image/png';width=v.getUint32(16);height=v.getUint32(20);
 }else if(bytes[0]===255&&bytes[1]===216){
  type='image/jpeg';let p=2;
  while(p+4<=bytes.length){
   if(bytes[p++]!==255)throw Error('INVALID_IMAGE');while(bytes[p]===255)p++;
   const mark=bytes[p++];if(mark===0xd9||mark===0xda)break;
   if(p+2>bytes.length)break;const size=v.getUint16(p);
   if(size<2||p+size>bytes.length)throw Error('INVALID_IMAGE');
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(mark)){
    if(size<8)throw Error('INVALID_IMAGE');height=v.getUint16(p+3);width=v.getUint16(p+5);break;
   }p+=size;
  }
 }else if(s(0,4)==='RIFF'&&s(8,4)==='WEBP'){
  type='image/webp';
  if(v.getUint32(4,true)+8!==bytes.length)throw Error('INVALID_IMAGE');
  const kind=s(12,4),size=v.getUint32(16,true);if(20+size>bytes.length)throw Error('INVALID_IMAGE');
  if(kind==='VP8X'&&size===10&&bytes.length>=30){
   width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);
  }else if(kind==='VP8L'&&size>=5&&bytes[20]===0x2f){const bits=v.getUint32(21,true);width=1+(bits&0x3fff);height=1+((bits>>>14)&0x3fff);}
  else if(kind==='VP8 '&&size>=10&&bytes[23]===0x9d&&bytes[24]===1&&bytes[25]===0x2a){width=v.getUint16(26,true)&0x3fff;height=v.getUint16(28,true)&0x3fff;}
 }
 if(!type||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw Error('INVALID_IMAGE');
 if(width>8192||height>8192||width*height>MAX_PIXELS)throw Error('IMAGE_LIMIT');
 return {type,width,height,bytes:bytes.length};
}
export function imageSize(width,height,max){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>MAX_PIXELS||!Number.isInteger(max)||max<128||max>2048)throw Error('IMAGE_LIMIT');
 const scale=Math.min(1,max/Math.max(width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export async function readLocalImage(name,bytes){
 const header=imageHeader(bytes),ext=header.type.split('/')[1];
 if(!(ext==='jpeg'?/\.jpe?g$/i:new RegExp('\\.'+ext+'$','i')).test(name))throw Error('INVALID_IMAGE');
 if(typeof createImageBitmap!=='function')throw Error('IMAGE_UNAVAILABLE');
 const blob=new Blob([bytes],{type:header.type});const bm=await createImageBitmap(blob,{imageOrientation:'from-image'});
 try{if(!bm.width||!bm.height||bm.width*bm.height>MAX_PIXELS||bm.width>8192||bm.height>8192)throw Error('IMAGE_LIMIT');return {blob,width:bm.width,height:bm.height,type:header.type,bytes:bytes.length};}finally{bm.close()}
}
export async function convertLocalImage(image,max,type){
 if(!image||!['image/png','image/jpeg','image/webp'].includes(type))throw Error('INVALID_IMAGE');
 const bm=await createImageBitmap(image.blob,{imageOrientation:'from-image'});
 try{
  const {width,height}=imageSize(bm.width,bm.height,max),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('IMAGE_UNAVAILABLE');
  if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height)}
  ctx.drawImage(bm,0,0,width,height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,0.86));
  if(!blob||blob.type!==type||blob.size>LIMITS.zipBytes)throw Error('IMAGE_LIMIT');
  const bytes=new Uint8Array(await blob.arrayBuffer()),verified=imageHeader(bytes);if(verified.type!==type||verified.width!==width||verified.height!==height)throw Error('INVALID_IMAGE');
  return {bytes,width,height,type};
 }finally{bm.close()}
}

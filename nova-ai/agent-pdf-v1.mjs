const te=new TextEncoder(),MAX_PAGES=8,MAX_BYTES=5*1024*1024;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
function bytes(s){return te.encode(s)}
function concat(items){const o=new Uint8Array(items.reduce((n,a)=>n+a.length,0));let at=0;for(const a of items){o.set(a,at);at+=a.length}return o}
// The PDF has no actions, links, fonts fetched from the web or executable content.
// JPEG pages preserve the browser's rendering of Unicode and bidirectional text.
export function pdfFromJpegPages(pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>MAX_PAGES)throw Error('PDF_LIMIT');
 const chunks=[bytes('%PDF-1.4\n%'),Uint8Array.of(0xe2,0xe3,0xcf,0xd3),bytes('\n')],offsets=[0];let offset=chunks.reduce((n,b)=>n+b.length,0);
 function add(id,parts){if(id!==offsets.length)throw Error('PDF_ORDER');offsets.push(offset);const a=[bytes(id+' 0 obj\n'),...parts,bytes('\nendobj\n')];for(const v of a){chunks.push(v);offset+=v.length;if(offset>MAX_BYTES)throw Error('PDF_LIMIT')}}
 add(1,[bytes('<< /Type /Catalog /Pages 2 0 R >>')]);
 add(2,[bytes('<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')]);
 for(const [i,p] of pages.entries()){
  if(!(p?.data instanceof Uint8Array)||p.data.length<4||p.data[0]!==255||p.data[1]!==216||p.data.at(-2)!==255||p.data.at(-1)!==217||!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>3000||p.height>3000)throw Error('INVALID_PDF_IMAGE');
  const id=3+i*3,stream=bytes('q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n');
  add(id,[bytes('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>')]);
  add(id+1,[bytes('<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.data.length+' >>\nstream\n'),p.data,bytes('\nendstream')]);
  add(id+2,[bytes('<< /Length '+stream.length+' >>\nstream\n'),stream,bytes('endstream')]);
 }
 const xref=offset,tail=bytes('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 if(offset+tail.length>MAX_BYTES)throw Error('PDF_LIMIT');return concat([...chunks,tail]);
}
function fitLines(ctx,text,maxWidth){
 if(!text)return [''];const lines=[];let current='';
 for(const word of text.split(/\s+/)){
  if(ctx.measureText(word).width>maxWidth){
   if(current){lines.push(current);current=''}
   let segment='';for(const char of Array.from(word)){const x=segment+char;if(segment&&ctx.measureText(x).width>maxWidth){lines.push(segment);segment=char}else segment=x}current=segment;continue;
  }
  const combined=current?current+' '+word:word;if(current&&ctx.measureText(combined).width>maxWidth){lines.push(current);current=word}else current=combined;
 }
 if(current)lines.push(current);return lines;
}
export async function makeRasterPdf(raw,goal,lang='en',signal){
 if(typeof raw!=='string'||!raw.trim())throw Error('NOTES_REQUIRED');if(raw.length>15000)throw Error('PDF_LIMIT');
 if(typeof document==='undefined')throw Error('PDF_UNAVAILABLE');
 const width=1240,height=1754,margin=100,bottom=height-110,maxWidth=width-2*margin,pages=[];let canvas,ctx,y,pageNumber=0,bytesTotal=0;
 function check(){if(signal?.aborted)throw Error('CANCELLED')}
 function openPage(){check();if(++pageNumber>MAX_PAGES)throw Error('PDF_LIMIT');canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('PDF_UNAVAILABLE');ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,width,height);ctx.fillStyle='#176E64';ctx.fillRect(0,0,width,14);y=100}
 function paint(text,style){const rtl=/[\u0590-\u08ff]/u.test(text)||lang==='ar';ctx.direction=rtl?'rtl':'ltr';ctx.textAlign=rtl?'right':'left';ctx.textBaseline='top';ctx.font=style.font;ctx.fillStyle=style.color;ctx.fillText(text,rtl?width-margin:margin,y);y+=style.line}
 async function closePage(){check();ctx.direction='ltr';ctx.textAlign='center';ctx.textBaseline='top';ctx.font='22px Arial, sans-serif';ctx.fillStyle='#576970';ctx.fillText(String(pageNumber),width/2,height-65);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88));if(!blob)throw Error('PDF_UNAVAILABLE');const data=new Uint8Array(await blob.arrayBuffer());bytesTotal+=data.length;if(bytesTotal>MAX_BYTES-20000)throw Error('PDF_LIMIT');pages.push({width,height,data});canvas.width=0;canvas.height=0;check();
 }
 const title={font:'bold 48px Arial, sans-serif',color:'#173832',line:62},heading={font:'bold 37px Arial, sans-serif',color:'#176E64',line:51},body={font:'31px Arial, sans-serif',color:'#203430',line:44};
 async function paragraph(text,style){ctx.font=style.font;const lines=fitLines(ctx,text,maxWidth);for(const l of lines){if(y+style.line>bottom){await closePage();openPage()}paint(l,style)}}
 openPage();await paragraph(String(goal||tr(lang,'Document','مستند')).trim().slice(0,120),title);y+=18;
 for(const line of raw.replace(/\r\n?/g,'\n').split('\n')){check();const h=line.match(/^#{1,3}\s+(.+)$/);if(h){y+=12;await paragraph(h[1],heading)}else{await paragraph(line.replace(/^\s*[-*]\s+/,'• ').trim(),body)}}
 await closePage();return {text:tr(lang,'PDF created locally from supplied notes ('+pages.length+' pages). Arabic and other scripts are rendered using browser fonts. These are image pages: text is not selectable or searchable.','تم إنشاء PDF محلي من الملاحظات ('+pages.length+' صفحة). تُرسم العربية واللغات الأخرى بخطوط المتصفح. الصفحات صور؛ النص غير قابل للتحديد أو البحث.'),file:{name:'nova-document.pdf',type:'application/pdf',content:pdfFromJpegPages(pages)}};
}

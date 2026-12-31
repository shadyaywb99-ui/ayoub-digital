import {makeZip} from './studio-core.mjs?v=56.1';
import {makeDocx,DOCX_TYPE} from './document-export.mjs';
export const XLSX_TYPE='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const PPTX_TYPE='application/vnd.openxmlformats-officedocument.presentationml.presentation';
const X='http://schemas.openxmlformats.org/spreadsheetml/2006/main',P='http://schemas.openxmlformats.org/presentationml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT='http://schemas.openxmlformats.org/package/2006/content-types',REL='http://schemas.openxmlformats.org/package/2006/relationships';
const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const bad=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u;
function safeText(v){const s=String(v);if(bad.test(s)||/[\ud800-\udfff]/u.test(s))throw Error('INVALID_TEXT');return s}
const xml=s=>safeText(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const part=(name,content)=>({name,content:head+content});
const rels=items=>'<Relationships xmlns="'+REL+'">'+items.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+R+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
const types=items=>'<Types xmlns="'+CT+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+items.map(([name,type])=>'<Override PartName="/'+name+'" ContentType="'+type+'"/>').join('')+'</Types>';
function assertInput(raw){if(typeof raw!=='string'||!raw.trim())throw Error('NOTES_REQUIRED');if(raw.length>80000)throw Error('DATA_LIMIT');return safeText(raw)}
function col(i){let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
function asNum(s){
 if(typeof s!=='string'||!/^[-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)||s.replace(/[-.]/g,'').replace(/^0+/,'').length>15)return s;
 const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=1e100?n:s;
}
function jsonNumber(v){if(typeof v!=='number')return v;if(!Number.isFinite(v)||Math.abs(v)>1e100||String(v).split(/e/i)[0].replace(/[-.]/g,'').replace(/^0+/,'').length>15)throw Error('NUMERIC_PRECISION');return v}
export function workbookMatrix(raw,parseCSV){
 const s=assertInput(raw);let header,rows;
 if(/^\s*\[/.test(s)){
  let a;try{a=JSON.parse(s)}catch{throw Error('INVALID_JSON')}
  if(!Array.isArray(a)||!a.length||a.length>1000||a.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('FLAT_ARRAY_REQUIRED');
  header=[...new Set(a.flatMap(x=>Object.keys(x)))];rows=a.map(x=>header.map(k=>Object.hasOwn(x,k)?jsonNumber(x[k]):null));
  if(rows.some(r=>r.some(v=>v!==null&&!['number','string','boolean'].includes(typeof v))))throw Error('FLAT_ARRAY_REQUIRED');
 }else{
  const [h,...body]=parseCSV(s);header=h;rows=body.map(r=>r.map(asNum));
 }
 if(!header?.length||!rows.length)throw Error('EMPTY_DATA');
 if(header.length>100||rows.length>1000||header.length*(rows.length+1)>45000)throw Error('DATA_LIMIT');
 if(header.some(x=>!x.trim())||new Set(header.map(x=>x.trim())).size!==header.length)throw Error('INVALID_HEADERS');
 if(rows.some(r=>r.length!==header.length))throw Error('IRREGULAR_ROWS');
 for(const v of [...header,...rows.flat()])if(typeof v==='string'&&safeText(v).length>32767)throw Error('CELL_LIMIT');
 return {header,rows};
}
function cell(v,r,c,style=0){
 const ref=col(c)+r,attr=' r="'+ref+'"'+(style?' s="'+style+'"':'');
 if(v===null||v==='')return '<c'+attr+'/>';
 if(typeof v==='number')return '<c'+attr+'><v>'+v+'</v></c>';
 if(typeof v==='boolean')return '<c'+attr+' t="b"><v>'+(v?1:0)+'</v></c>';
 return '<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
}
function formula(r,c,f,value){return '<c r="'+col(c)+r+'"><f>'+xml(f)+'</f><v>'+value+'</v></c>'}
function row(values,i,header=false){return '<row r="'+i+'">'+values.map((v,c)=>cell(v,i,c,header?1:0)).join('')+'</row>'}
function sheet(rows,widths,last,lang,filter=false){
 const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
 return '<worksheet xmlns="'+X+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"'+(lang==='ar'?' rightToLeft="1"':'')+'><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>'+cols+'</cols><sheetData>'+rows.join('')+'</sheetData>'+(filter?'<autoFilter ref="A1:'+last+'"/>':'')+'</worksheet>';
}
const xstyles='<styleSheet xmlns="'+X+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF176E64"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
export function makeWorkbook(raw,parseCSV,lang='en'){
 const {header,rows}=workbookMatrix(raw,parseCSV);
 const dataRows=[row(header,1,true),...rows.map((r,i)=>row(r,i+2))];
 const widths=header.map((h,i)=>Math.min(42,Math.max(14,h.length+3,...rows.slice(0,100).map(r=>String(r[i]??'').length+2))));
 const last=col(header.length-1)+(rows.length+1),summaryHeader=tr(lang,['Column','Count','Sum','Average','Minimum','Maximum'],['العمود','العدد','المجموع','المتوسط','الأدنى','الأعلى']);
 const summary=[row(summaryHeader,1,true)];let ncol=0;
 for(const [i,h] of header.entries()){
  const present=rows.map(r=>r[i]).filter(v=>v!==null&&v!=='');if(!present.length||!present.every(v=>typeof v==='number'))continue;
  const n=++ncol+1,range="'Data'!"+col(i)+'2:'+col(i)+(rows.length+1);
  // Only formulas generated from fixed names and validated cell coordinates.
  const sum=present.reduce((a,b)=>a+b,0),values=[present.length,sum,sum/present.length,Math.min(...present),Math.max(...present)];
  summary.push('<row r="'+n+'">'+cell(h,n,0)+['COUNT','SUM','AVERAGE','MIN','MAX'].map((fn,j)=>formula(n,j+1,fn+'('+range+')',values[j])).join('')+'</row>');
 }
 if(!ncol)summary.push(row([tr(lang,'No wholly numeric columns','لا توجد أعمدة رقمية بالكامل')],2));
 const prefix='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 const files=[
 part('[Content_Types].xml',types([['xl/workbook.xml',prefix+'sheet.main+xml'],['xl/styles.xml',prefix+'styles+xml'],['xl/worksheets/sheet1.xml',prefix+'worksheet+xml'],['xl/worksheets/sheet2.xml',prefix+'worksheet+xml']])),
 part('_rels/.rels',rels([['rId1','officeDocument','xl/workbook.xml']])),
 part('xl/workbook.xml','<workbook xmlns="'+X+'" xmlns:r="'+R+'"><bookViews><workbookView/></bookViews><sheets><sheet name="Data" sheetId="1" r:id="rId1"/><sheet name="Summary" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>'),
 part('xl/_rels/workbook.xml.rels',rels([['rId1','worksheet','worksheets/sheet1.xml'],['rId2','worksheet','worksheets/sheet2.xml'],['rId3','styles','styles.xml']])),
 part('xl/styles.xml',xstyles),
 part('xl/worksheets/sheet1.xml',sheet(dataRows,widths,last,lang,true)),
 part('xl/worksheets/sheet2.xml',sheet(summary,[32,14,18,18,18,18],'F'+Math.max(2,ncol+1),lang,false))];
 const content=makeZip(files,{office:true});
 return {text:tr(lang,'Excel workbook created: '+rows.length+' data rows, '+header.length+' columns, two sheets and '+ncol*5+' working summary formulas. CSV canonical decimals become numbers; formula-like source text remains text. Review identifier columns and formatting.','تم إنشاء Excel: '+rows.length+' صفاً و'+header.length+' عموداً، ورقتان و'+ncol*5+' معادلة ملخص قابلة لإعادة الحساب. الأعداد العشرية الواضحة في CSV تصبح أرقاماً والنصوص الشبيهة بالمعادلات تبقى نصوصاً. راجع المعرّفات والتنسيق.'),file:{name:'nova-workbook.xlsx',type:XLSX_TYPE,content}};
}
// Notes -> editable slide content. Do not invent claims; split instead of
// truncating long lines. A clear error is returned if the deck cannot fit.
function wrapWords(text,limit){
 const chunks=[];let current='';
 for(const word of text.trim().split(/\s+/)){
  if(word.length>limit){if(current){chunks.push(current);current=''}const points=Array.from(word);while(points.length>limit)chunks.push(points.splice(0,limit).join(''));current=points.join('');continue}
  if(current&&current.length+1+word.length>limit){chunks.push(current);current=word}else current+=(current?' ':'')+word;
 }
 if(current)chunks.push(current);return chunks;
}
export function deckOutline(raw,goal,lang='en'){
 const text=assertInput(raw);if(text.length>10000)throw Error('DECK_LIMIT');
 let title='',sections=[];
 if(/^\s*\{/.test(text)){
  let v;try{v=JSON.parse(text)}catch{throw Error('INVALID_JSON')}
  if(typeof v?.title!=='string'||!Array.isArray(v.slides)||!v.slides.length||v.slides.length>10||v.slides.some(x=>typeof x?.title!=='string'||!Array.isArray(x.bullets)||x.bullets.some(b=>typeof b!=='string')))throw Error('DECK_FORMAT');
  title=safeText(v.title.trim());sections=v.slides.map(x=>({title:safeText(x.title.trim()),lines:x.bullets.map(safeText)}));
 }else{
  let section={title:'',lines:[]};for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
   const l=line.trim();if(!l)continue;
   const h=l.match(/^(#{1,3})\s+(.+)$/);
   if(h&&h[1].length===1&&!title&&!sections.length&&!section.lines.length&&!section.title){title=h[2];continue}
   if(h){if(section.lines.length||section.title)sections.push(section);section={title:h[2],lines:[]};continue}
   section.lines.push(l.replace(/^[-*•]\s+/,''));
  }
  if(section.lines.length||section.title)sections.push(section);
  title=title||String(goal||tr(lang,'Presentation','عرض تقديمي')).trim();
 }
 if(!title||title.length>100)throw Error('DECK_TITLE_LIMIT');
 const slides=[{title,bullets:[],cover:true}];
 for(const sec of sections){
  const heading=sec.title||title;if(heading.length>90)throw Error('DECK_TITLE_LIMIT');
  const chunks=sec.lines.flatMap(x=>wrapWords(x,90)).filter(Boolean);
  if(!chunks.length){slides.push({title:heading,bullets:[]});continue}
  for(let i=0;i<chunks.length;i+=4)slides.push({title:heading+(i?tr(lang,' (cont.)',' (تابع)'):''),bullets:chunks.slice(i,i+4)});
  if(slides.length>10)throw Error('DECK_LIMIT');
 }
 if(slides.length<2||slides.length>10)throw Error('DECK_LIMIT');return slides;
}
const pns=' xmlns:p="'+P+'" xmlns:a="'+A+'" xmlns:r="'+R+'"';
const tree='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const colorMap='accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"';
const masterClr='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
const solid=color=>'<a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill>';
function textShape(id,name,content,x,y,w,h,pt,lang,{bold=false,color='173832',bullet=false}={}){
 const rtl=lang==='ar'||/[\u0590-\u08ff]/u.test(content),align=rtl?'r':'l';
 const text='<a:p><a:pPr algn="'+align+'"'+(rtl?' rtl="1"':'')+'>'+(bullet?'<a:buChar char="•"/>':'<a:buNone/>')+'</a:pPr><a:r><a:rPr lang="'+(rtl?'ar-SA':'en-US')+'" sz="'+pt*100+'"'+(bold?' b="1"':'')+'>'+solid(color)+'<a:latin typeface="Arial"/><a:cs typeface="Arial"/></a:rPr><a:t>'+xml(content)+'</a:t></a:r><a:endParaRPr lang="'+(rtl?'ar-SA':'en-US')+'"/></a:p>';
 return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="'+name+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0" anchor="ctr"/><a:lstStyle/>'+text+'</p:txBody></p:sp>';
}
function rect(id,x,y,w,h,color){return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Accent"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'+solid(color)+'<a:ln><a:noFill/></a:ln></p:spPr></p:sp>'}
function slideXML(s,lang){
 const shapes=[rect(2,0,0,12192000,100000,'176E64')];
 if(s.cover){shapes.push(textShape(3,'Title',s.title,1000000,1900000,10192000,2400000,40,lang,{bold:true}))}
 else{shapes.push(textShape(3,'Title',s.title,850000,470000,10492000,1100000,32,lang,{bold:true}));s.bullets.forEach((v,i)=>{const y=1830000+i*1150000;shapes.push(rect(4+i*2,lang==='ar'?11200000:850000,y+180000,85000,85000,'176E64'));shapes.push(textShape(5+i*2,'Point '+(i+1),v,1100000,y,9900000,1010000,23,lang,{color:'284440'}));});}
 return '<p:sld'+pns+'><p:cSld><p:bg><p:bgPr>'+solid(s.cover?'E6F2EE':'FFFFFF')+'<a:effectLst/></p:bgPr></p:bg><p:spTree>'+tree+shapes.join('')+'</p:spTree></p:cSld>'+masterClr+'</p:sld>';
}
const themeColors={dk1:'173832',lt1:'FFFFFF',dk2:'284440',lt2:'E6F2EE',accent1:'176E64',accent2:'3C8479',accent3:'5A8D98',accent4:'C1A35E',accent5:'715C86',accent6:'A76652',hlink:'105F8B',folHlink:'715C86'};
function themeXML(){
 const fills=['176E64','E6F2EE','FFFFFF'].map(solid).join(''),lines=[9525,19050,28575].map(w=>'<a:ln w="'+w+'">'+solid('176E64')+'<a:prstDash val="solid"/></a:ln>').join('');
 const font=(k)=>'<a:'+k+'><a:latin typeface="Arial"/><a:ea typeface="Arial"/><a:cs typeface="Arial"/></a:'+k+'>';
 return '<a:theme xmlns:a="'+A+'" name="NOVA ROW"><a:themeElements><a:clrScheme name="NOVA">'+Object.entries(themeColors).map(([k,v])=>'<a:'+k+'><a:srgbClr val="'+v+'"/></a:'+k+'>').join('')+'</a:clrScheme><a:fontScheme name="NOVA">'+font('majorFont')+font('minorFont')+'</a:fontScheme><a:fmtScheme name="NOVA"><a:fillStyleLst>'+fills+'</a:fillStyleLst><a:lnStyleLst>'+lines+'</a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>'+fills+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
}
export function makeDeck(raw,goal,lang='en'){
 const slides=deckOutline(raw,goal,lang),prefix='application/vnd.openxmlformats-officedocument.presentationml.';
 const parts=[['ppt/presentation.xml',prefix+'presentation.main+xml'],['ppt/slideMasters/slideMaster1.xml',prefix+'slideMaster+xml'],['ppt/slideLayouts/slideLayout1.xml',prefix+'slideLayout+xml'],['ppt/theme/theme1.xml','application/vnd.openxmlformats-officedocument.theme+xml'],...slides.map((_,i)=>['ppt/slides/slide'+(i+1)+'.xml',prefix+'slide+xml'])];
 const pres='<p:presentation'+pns+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+slides.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
 const master='<p:sldMaster'+pns+'><p:cSld name="NOVA"><p:spTree>'+tree+'</p:spTree></p:cSld><p:clrMap '+colorMap+'/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';
 const layout='<p:sldLayout'+pns+' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>'+tree+'</p:spTree></p:cSld>'+masterClr+'</p:sldLayout>';
 const files=[part('[Content_Types].xml',types(parts)),part('_rels/.rels',rels([['rId1','officeDocument','ppt/presentation.xml']])),part('ppt/presentation.xml',pres),
 part('ppt/_rels/presentation.xml.rels',rels([['rId1','slideMaster','slideMasters/slideMaster1.xml'],...slides.map((_,i)=>['rId'+(i+2),'slide','slides/slide'+(i+1)+'.xml'])])),
 part('ppt/slideMasters/slideMaster1.xml',master),part('ppt/slideMasters/_rels/slideMaster1.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],['rId2','theme','../theme/theme1.xml']])),
 part('ppt/slideLayouts/slideLayout1.xml',layout),part('ppt/slideLayouts/_rels/slideLayout1.xml.rels',rels([['rId1','slideMaster','../slideMasters/slideMaster1.xml']])),part('ppt/theme/theme1.xml',themeXML())];
 slides.forEach((s,i)=>{files.push(part('ppt/slides/slide'+(i+1)+'.xml',slideXML(s,lang)),part('ppt/slides/_rels/slide'+(i+1)+'.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml']])));});
 return {text:tr(lang,'Created '+slides.length+' editable PowerPoint slides from supplied notes. No outside facts were added; review text, line breaks and layout before presenting.','تم إنشاء '+slides.length+' شرائح PowerPoint قابلة للتحرير من الملاحظات المرفقة، دون إضافة معلومات خارجية. راجع النص والتنسيق قبل العرض.'),file:{name:'nova-presentation.pptx',type:PPTX_TYPE,content:makeZip(files,{office:true})}};
}
export function makeDocument(raw,goal,lang='en'){
 const notes=assertInput(raw);return {text:tr(lang,'Editable Word document created from supplied notes; Markdown headings and bullets are formatted.','تم إنشاء مستند Word قابل للتحرير من الملاحظات، مع تنسيق العناوين والنقاط.'),file:{name:'nova-document.docx',type:DOCX_TYPE,content:makeDocx(safeText(String(goal||'NOVA ROW')).slice(0,120),notes,lang)}};
}

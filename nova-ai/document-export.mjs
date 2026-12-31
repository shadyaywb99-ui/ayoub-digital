import {makeZip,LIMITS} from './studio-core.mjs';
export const DOCX_TYPE='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function paragraph(text,{style='',rtl=false}={}){
 const run='<w:r>'+(rtl?'<w:rPr><w:rtl/></w:rPr>':'')+'<w:t xml:space="preserve">'+xml(text)+'</w:t></w:r>';
 return '<w:p><w:pPr>'+(style?'<w:pStyle w:val="'+style+'"/>':'')+(rtl?'<w:bidi/><w:jc w:val="right"/>':'')+'</w:pPr>'+run+'</w:p>';
}
export function documentXML(title,text,lang='en'){
 if(typeof text!=='string'||text.length>LIMITS.fileChars||typeof title!=='string')throw Error('DOCUMENT_LIMIT');
 const rtl=s=>/[\u0590-\u08ff]/u.test(s)||lang==='ar';
 const parts=[paragraph(title.slice(0,120),{style:'Title',rtl:rtl(title)})];
 for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
  const h=line.match(/^(#{1,3})\s+(.+)$/),bullet=line.match(/^\s*[-*]\s+(.+)$/);
  const content=h?h[2]:bullet?'• '+bullet[1]:line;parts.push(paragraph(content,{style:h?'Heading'+h[1].length:'',rtl:rtl(content)}));
 }
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+NS+'"><w:body>'+parts.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="540" w:footer="540" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="'+NS+'"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:color w:val="203040"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="320"/></w:pPr><w:rPr><w:b/><w:color w:val="176B70"/><w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr></w:style>'+[1,2,3].map(n=>'<w:style w:type="paragraph" w:styleId="Heading'+n+'"><w:name w:val="heading '+n+'"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/><w:outlineLvl w:val="'+(n-1)+'"/></w:pPr><w:rPr><w:b/><w:color w:val="176B70"/><w:sz w:val="'+(n===1?32:n===2?28:24)+'"/><w:szCs w:val="'+(n===1?32:n===2?28:24)+'"/></w:rPr></w:style>').join('')+'</w:styles>';
export function makeDocx(title,text,lang='en'){
 const files=[
 {name:'[Content_Types].xml',content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
 {name:'_rels/.rels',content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
 {name:'word/document.xml',content:documentXML(title,text,lang)},
 {name:'word/styles.xml',content:styles},
 {name:'word/_rels/document.xml.rels',content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'}
 ];
 return makeZip(files,{office:true});
}

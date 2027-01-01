// A source dossier is built only from successful public retrieval, never from an AI guess.
import {makeWorkbook,makeDeck,makeDocument} from './agent-office-v1.mjs?v=56.1';
import {makeRasterPdf} from './agent-pdf-v1.mjs?v=56.1';
import {providerName} from './research-core.mjs?v=69.1';
export const RESEARCH_EXPORT_IDS=Object.freeze(['sources-xlsx','sources-docx','sources-pdf','sources-pptx']);
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const text=(v,max=400)=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/gu,' ').trim().slice(0,max);
export function researchOutputFormats(goal){
 const g=String(goal??'');
 // Only an explicit output instruction qualifies. "Search for PDF tutorials" is still research only.
 const match=g.match(/(?:\b(?:and|then)\s+(?:create|make|write|export|generate|save|prepare|produce|give me)\b|\b(?:export|save|deliver)\s+(?:the\s+)?(?:results|sources|report)\b|(?:[،,.؛;]\s*|\s+و\s*|\s+ثم\s+|\s+وبعدين\s+)(?:اعمل|اعملي|اعمللي|جهّز|جهز|جهزلي|أنشئ|انشئ|اكتب|اكتبلي|صدّر|صدر|حول|حوّل|حط|طلع|عطيني|ارسل|سلمني))([\s\S]*)/iu);
 // Also recognize "search ... in an Excel file" or Arabic ... "بملف Excel".
 const suffix=match?.[1]??g.match(/(?:\b(?:into|as|in)\s+(?:an?\s+)?(?:file|report|document|workbook|spreadsheet)?\s*|(?:بملف|في ملف|ضمن ملف|بتقرير)\s*)(?:xlsx|excel|docx|word|pdf|pptx|powerpoint|إكسل|اكسل|وورد|عرض تقديمي|بوربوينت)(?:\s*[,،و&+]\s*[^\n]+)?\s*$/iu)?.[0]??'';
 if(!suffix)return [];
 const tests=[['sources-xlsx',/\bxlsx\b|\bexcel\b|إكسل|اكسل|أكسل|spreadsheet/iu],['sources-docx',/\bdocx\b|\bword\b|وورد/iu],['sources-pdf',/\bpdf\b|بي دي إف|بي دي اف/iu],['sources-pptx',/\bpptx\b|power\s*point|عرض تقديمي|بوربوينت|باوربوينت/iu]];
 return tests.filter(([,re])=>re.test(suffix)).map(([id])=>id);
}
export function searchTopic(goal){
 const s=String(goal??'').trim();
 if(!researchOutputFormats(s).length)return s;
 return s.replace(/(?:\b(?:and|then)\s+(?:create|make|write|export|generate|save|prepare|produce|give me)\b|\b(?:export|save|deliver)\s+(?:the\s+)?(?:results|sources|report)\b|(?:[،,.؛;]\s*|\s+و\s*|\s+ثم\s+|\s+وبعدين\s+)(?:اعمل|اعملي|اعمللي|جهّز|جهز|جهزلي|أنشئ|انشئ|اكتب|اكتبلي|صدّر|صدر|حول|حوّل|حط|طلع|عطيني|ارسل|سلمني))[\s\S]*$/iu,'').replace(/(?:\b(?:into|as|in)\s+(?:an?\s+)?(?:file|report|document|workbook|spreadsheet)?\s*|(?:بملف|في ملف|ضمن ملف|بتقرير)\s*)(?:xlsx|excel|docx|word|pdf|pptx|powerpoint|إكسل|اكسل|وورد|عرض تقديمي|بوربوينت)[\s\S]*$/iu,'').trim()||s;
}
export function sourceDossier(results,lang='en'){
 const r=(Array.isArray(results)?results:[]).find(x=>x?.tool==='public-research'&&x.status==='done');
 const raw=r?.result?.sources;if(!Array.isArray(raw)||!raw.length)throw Error('NO_RESEARCH_EVIDENCE');
 const sources=[];
 for(const item of raw.slice(0,16)){
  let url;try{url=new URL(item.url);if(url.protocol!=='https:'||url.username||url.password||url.href.length>500)continue}catch{continue}
  if(!text(item.title,250))continue;
  sources.push({title:text(item.title,250),provider:text(providerName(item.provider),80),url:url.href,detail:text([item.year,item.detail,item.type].filter(Boolean).join(' · '),200),excerpt:text(item.excerpt,320)});
 }
 if(!sources.length)throw Error('NO_RESEARCH_EVIDENCE');
 const note=tr(lang,'Source index only. The retrieved titles, metadata and snippets are not a full-text analysis or verified claims. Job availability and geographic eligibility require independent confirmation.','فهرس مصادر فقط: العناوين والبيانات والمقتطفات المسترجعة ليست تحليلاً للنصوص الكاملة ولا حقائق متحققة. تحقق من صلاحية إعلانات العمل والبلدان المسموحة.');
 const coverage=text(String(r.result.text||'').split('\n')[0],350);
 const title=tr(lang,'Research source dossier','تقرير مصادر البحث');
 const body=[note,coverage,'',...sources.flatMap((s,i)=>['## ['+(i+1)+'] '+s.title,s.provider+' · '+s.detail,s.url,s.excerpt,''])].join('\n');
 return {sources,note,coverage,title,body};
}
export async function makeResearchFile(tool,results,lang,parseCSV,signal){
 const d=sourceDossier(results,lang);if(signal?.aborted)throw Error('CANCELLED');
 const count=d.sources.length;let output;
 if(tool==='sources-docx')output=makeDocument(d.body,d.title,lang);
 else if(tool==='sources-pdf')output=await makeRasterPdf(d.body,d.title,lang,signal);
 else if(tool==='sources-xlsx'){
  const cols=tr(lang,['Number','Title','Provider','Details','URL','Excerpt','Coverage','Limitations'],['الرقم','العنوان','المصدر','التفاصيل','الرابط','المقتطف','التغطية','القيود']);
  const rows=d.sources.map((s,i)=>Object.fromEntries(cols.map((c,j)=>[c,[i+1,s.title,s.provider,s.detail,s.url,s.excerpt,d.coverage,d.note][j]])));
  output=makeWorkbook(JSON.stringify(rows),parseCSV,lang);
 }else if(tool==='sources-pptx'){
  // Keep the summary compact. All records remain available in the original result.
  const selected=d.sources.slice(0,4);
  const slides=[{title:tr(lang,'Scope and verification','النطاق والتحقق'),bullets:[tr(lang,'Retrieved source metadata, not full-text verification.','بيانات مسترجعة، وليست تحققاً من النص الكامل.'),tr(lang,'Selected '+selected.length+' of '+count+' records. See chat for the full source list.','مختارات '+selected.length+' من '+count+' مصادر. القائمة الكاملة في المحادثة.')]},...selected.map((s,i)=>({title:'['+(i+1)+'] '+s.title.slice(0,76),bullets:[s.provider,s.url.length<=175?s.url:tr(lang,'Full source link in the chat.', 'الرابط الكامل للمصدر في المحادثة.')]}))];
  output=makeDeck(JSON.stringify({title:d.title,slides}),d.title,lang);
 }else throw Error('UNKNOWN_TOOL');
 const extension=tool.slice(8);
 return {...output,text:tr(lang,'Created a source-based '+extension.toUpperCase()+' file from '+(tool==='sources-pptx'?Math.min(count,4):count)+' retrieved records. '+(tool==='sources-pptx'?'The complete source list remains in the chat. ':'')+d.note,'تم إنشاء ملف '+extension.toUpperCase()+' مستند إلى '+(tool==='sources-pptx'?Math.min(count,4):count)+' سجلات مسترجعة. '+(tool==='sources-pptx'?'القائمة الكاملة للمصادر في المحادثة. ':'')+d.note),file:{...output.file,name:'nova-research-sources.'+extension}};
}

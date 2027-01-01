// Bounded, deterministic workflows. Each deliverable depends on successful real
// tool results, never on a model's claimed output or an invented source.
import {wantsChart} from './agent-chart-v1.mjs?v=72.1';
import {documentRequest} from './agent-document-search-v1.mjs?v=73.1';
import {publicReadInput} from './agent-public-reader-v1.mjs?v=71.1';
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const allowed=['xlsx','pptx','docx','pdf'];
const formatPatterns=[['xlsx',/\b(?:xlsx|excel|spreadsheet)\b|إكسل|اكسل|أكسل/iu],['pptx',/\b(?:pptx|powerpoint|power point|slides)\b|بوربوينت|باوربوينت|عرض تقديمي/iu],['docx',/\b(?:docx|word)\b|وورد/iu],['pdf',/\bpdf\b|بي دي إف|بي دي اف/iu]];
const summaryIntent=/\bsummari[sz](?:e|ing|ation)\b|\bsummary\b|\bextract (?:the )?key (?:points|passages)\b|لخّ?ص(?:لي)?|تلخيص|ملخّ?ص|اختصر|استخرج أهم (?:النقاط|المقاطع)/iu;
const statsIntent=/\b(?:statistics|statistical|average|mean|median|sum|totals?|numeric analysis)\b|إحصاء|احصاء|إحصائيات|احصائيات|متوسط|مجموع|وسيط|إحصائي|احصائي/iu;
const analyzeTable=/\b(?:analy[sz]e|analysis|profile)\b[^.\n]{0,80}\b(?:csv|table|data|spreadsheet)\b|(?:حلل|حلّل|تحليل|احسب|أحسب)[^.\n]{0,65}(?:البيانات|الجدول|جدول|بيانات|csv|الأرقام|الارقام)/iu;
const editingIntent=/\b(?:translate|rewrite|proofread|paraphrase|polish)\b|ترج[مّ]|ترجمة|أعد صياغة|اعد صياغة|إعادة صياغة|صحّ?ح النص|دقّ?ق لغويا/iu;
function explicitFormats(goal,requested){
 const found=new Set();
 const value=String(goal).trim();
 const start=/^(?:xlsx|excel|spreadsheet|pptx|powerpoint|power point|slides|docx|word|pdf|إكسل|اكسل|أكسل|بوربوينت|باوربوينت|عرض تقديمي|وورد|بي دي إف|بي دي اف)(?=$|\s|[,،.;])/iu;
 function add(clause){
  const destination=String(clause??'').trim().replace(/^(?:(?:an?|the|editable|native|file|files|report|document|ملف|ملفات|مستند|تقرير|بصيغة)\s+)+/iu,'').split(/\s+(?:from|using|based on|من|باستخدام|اعتماداً على)\s+/iu)[0];
  if(!start.test(destination))return;
  for(const [id,re] of formatPatterns)if(re.test(destination))found.add(id);
 }
 const clauses=value.matchAll(/(?:\b(?:as|into|to|in|export|create|generate|produce|make|save)\s+|(?:بصيغة|بملف|في ملف|على شكل|إلى|الى|و?اعمل(?:لي)?|و?جهّ?ز(?:لي)?|و?طلّ?ع(?:لي)?|و?أنشئ|و?انشئ|و?صدّ?ر|تقرير|مستند)\s*)(?=([^\n]{1,150}))/giu);
 for(const m of clauses)add(m[1]);
 return allowed.filter(id=>found.has(id));
}
export function workflowSpec(state,requested=[]){
 const goal=String(state?.goal??''),context=String(state?.context??''),formats=explicitFormats(goal,requested);
 if(state?.image||state?.projectPatch||state?.projectFiles?.length)return null;
 const read=!!publicReadInput(goal),chart=wantsChart(goal),stats=statsIntent.test(goal)||analyzeTable.test(goal);
 // Explicit language editing uses a separate, consented model operation.
 if(!read&&context.trim()&&editingIntent.test(goal))return null;
 if(read&&formats.length)return {mode:'research',stages:['public-read',...(summaryIntent.test(goal)?['source-digest']:[])],formats};
 if(context.trim()&&documentRequest(goal)&&formats.length&&!summaryIntent.test(goal))return {mode:'analyze',stages:['document-search'],formats};
 
 // Statistics operate on CSV/TSV; charts also support structured JSON.
 if(context.trim()&&chart&&stats&&!/^\s*[\[{]/.test(context))return {mode:'data',stages:['stats','chart'],formats};
 if(context.trim()&&chart&&formats.length)return {mode:'data',stages:['chart'],formats};
 if(context.trim()&&stats&&formats.length&&!/^\s*[\[{]/.test(context)&&/[,;\t]/.test(context)&&/\r?\n/.test(context))return {mode:'data',stages:['stats'],formats};
 if(context.trim()&&summaryIntent.test(goal)&&formats.length&&!read&&!chart)return {mode:'analyze',stages:['digest'],formats};
 return null;
}
export function workflowPlan(spec){return spec?[...spec.stages,...(spec.formats.length?['deliver-results']:[])]:null}
export function cloudEditSpec(state,requested=[]){
 if(state?.image||state?.projectPatch||state?.projectFiles?.length||!String(state?.context??'').trim()||!editingIntent.test(String(state?.goal??'')))return null;
 const formats=explicitFormats(state.goal,requested);
 return formats.length?formats:null;
}
function stageResult(results,id){
 const value=results.find(r=>r?.tool===id);
 if(value?.status!=='done'||typeof value.result?.text!=='string'||!value.result.text.trim())throw Error('WORKFLOW_DEPENDENCY');
 return value.result;
}
const txt=(value,limit=80000)=>typeof value==='string'&&value.length<=limit?value:'';
function statsRecords(r){
 let report;try{report=JSON.parse(r.file?.content)}catch{throw Error('WORKFLOW_DEPENDENCY')}
 if(!Number.isInteger(report?.rows)||!Array.isArray(report.columns)||!report.columns.length||report.columns.length>100)throw Error('WORKFLOW_DEPENDENCY');
 const keys=['count','missing','nonNumeric','sum','mean','min','max','median'];
 return report.columns.map(c=>{
  if(typeof c.name!=='string'||!c.name.trim()||keys.some(k=>c[k]!==null&&!Number.isFinite(c[k])))throw Error('WORKFLOW_DEPENDENCY');
  return {Column:c.name,Rows:report.rows,Numeric:c.count,Missing:c.missing,NonNumeric:c.nonNumeric,Sum:c.sum,Mean:c.mean,Median:c.median,Minimum:c.min,Maximum:c.max};
 });
}
export function sourceDigest(results,goal,lang='en'){
 const r=stageResult(results,'public-read'),source=r.publicRead;
 if(!source||!txt(source.url,500)||!txt(source.source)||!txt(source.scope,3000))throw Error('WORKFLOW_DEPENDENCY');
 const lines=source.source.split('\n').filter(line=>/^\[L\d+\]\s+\S/.test(line));
 if(!lines.length)throw Error('WORKFLOW_DEPENDENCY');
 const words=v=>String(v).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[];
 const common=new Set(['read','summarize','summary','create','document','report','word','excel','pdf','https','github','wikipedia','اقرا','اقرأ','لخص','تلخيص','تقرير','ملف','المصدر']);const terms=new Set(words(goal).filter(x=>!common.has(x)));
 const selected=lines.map((line,i)=>({line,i,score:words(line).filter(w=>terms.has(w)).length*5+Math.min(words(line).length,35)/35+(i===0?1:0)})).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,8).sort((a,b)=>a.i-b.i).map(x=>x.line.slice(0,500)+(x.line.length>500?' …':''));
 const text=[tr(lang,'Extractive summary of retrieved source (selected original numbered lines, not independent fact-checking).','ملخص استخراجي للمصدر المسترجع (أسطر أصلية مختارة ومرقّمة؛ ليس تدقيقاً مستقلاً).'),source.url,source.scope,source.range,...selected].filter(Boolean).join('\n');
 return {text,sourceDigest:{url:source.url,scope:source.scope,lines:selected},file:{name:'nova-source-extract.txt',type:'text/plain',content:text}};
}
export function workflowSources(spec,results,lang='en'){
 if(!spec||!Array.isArray(spec.stages)||!spec.stages.length||!Array.isArray(results)||!spec.formats.length)throw Error('INVALID_WORKFLOW');
 const sections=[],rows=[];
 for(const id of spec.stages){
  const r=stageResult(results,id);
  if(id==='stats'){
   const data=statsRecords(r);rows.push(...data);sections.push('## '+tr(lang,'Computed statistics','الإحصاءات المحسوبة')+'\n'+r.text);
  }else if(id==='chart'){
   const chart=r.chartRows;if(!chart||!Array.isArray(chart.values)||!chart.values.length||chart.values.length>24||typeof chart.label!=='string'||typeof chart.value!=='string'||chart.values.some(v=>typeof v.label!=='string'||!Number.isFinite(v.value)))throw Error('WORKFLOW_DEPENDENCY');
   sections.push('## '+tr(lang,'Chart data','بيانات المخطط')+'\n'+r.text+'\n'+tr(lang,'Chart image/HTML is a separate artifact. Exact values:','المخطط صورة/HTML منفصل؛ القيم الدقيقة:')+'\n'+chart.values.map(v=>'- '+v.label+': '+v.value).join('\n'));
   if(!spec.stages.includes('stats'))rows.push(...chart.values.map(v=>({Category:chart.label,Label:v.label,Measure:chart.value,Value:v.value})));
  }else if(id==='digest'){
   sections.push('## '+tr(lang,'Extractive summary','ملخص استخراجي')+'\n'+r.text);
   rows.push(...r.text.split('\n').slice(1).filter(x=>x.trim()).map((x,i)=>({Excerpt:i+1,Text:x})));
  }else if(id==='document-search'){
   const hits=r.documentHits;if(!Array.isArray(hits)||!hits.length||hits.some(h=>!Number.isInteger(h.line)||typeof h.text!=='string'))throw Error('WORKFLOW_DEPENDENCY');
   sections.push('## '+tr(lang,'Document evidence','أدلة المستند')+'\n'+r.text);rows.push(...hits.map(h=>({Line:h.line,Start:h.start,End:h.end,Text:h.text})));
  }else if(id==='source-digest'){
   const source=r.sourceDigest;if(!source||!source.lines?.length)throw Error('WORKFLOW_DEPENDENCY');sections.push('## '+tr(lang,'Selected source passages','مقاطع المصدر المختارة')+'\n'+r.text);rows.push(...source.lines.map(x=>({Source:source.url,Scope:source.scope,Excerpt:x})));
  }else if(id==='public-read'){
   const source=r.publicRead;if(!source||!txt(source.url,500)||!txt(source.source,80000)||!txt(source.scope,3000))throw Error('WORKFLOW_DEPENDENCY');
   if(spec.stages.includes('source-digest'))continue;
   sections.push('## '+tr(lang,'Retrieved public source','المصدر العام المسترجع')+'\n'+r.text);
   rows.push(...source.source.split('\n').filter(x=>/^\[L\d+\]/.test(x)).map(x=>({Source:source.url,Scope:source.scope,Excerpt:x})));
  }else throw Error('INVALID_WORKFLOW');
 }
 const title=tr(lang,'Results report','تقرير النتائج'),notice=tr(lang,'Derived from completed tools, not generated factual claims.','مستخرج من نتائج الأدوات المنفّذة فعلياً؛ ليس ادعاءات مولّدة.');
 const report='# '+title+'\n'+notice+'\n\n'+sections.join('\n\n');
 if(report.length>80000||spec.formats.includes('xlsx')&&!rows.length)throw Error('WORKFLOW_LIMIT');
 return spec.formats.map(id=>({id,source:id==='xlsx'?JSON.stringify(rows):report}));
}
export async function renderWorkflow(spec,results,render,signal,lang='en'){
 const drafts=workflowSources(spec,results,lang),files=[],descriptions=[];
 for(const draft of drafts){
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const out=await render(draft.id,draft.source);if(!out?.file)throw Error('WORKFLOW_RENDER_FAILED');
  files.push(out.file);descriptions.push(out.text);
 }
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 return {text:tr(lang,'Created '+files.length+' native files using the completed analysis, not the original unprocessed input.','تم إنشاء '+files.length+' ملفات فعلية من نتائج التحليل المكتملة، وليس من المدخلات الخام.')+'\n'+descriptions.join('\n'),files};
}
// A direct build-and-test command without source must generate a real draft,
// never run static checks against the user's prose. Execution remains reviewed.
export function codeDraftRequest(state){
 const goal=String(state?.goal??'');
 return !state?.image&&!state?.projectFiles?.length&&!state?.projectPatch&&!String(state?.context??'').trim()&&/(?:\bjavascript\b|جافا\s*سكريبت)/iu.test(goal)&&/(?:\b(?:write|create|build|generate|implement|develop)\b|اكتب|أنشئ|انشئ|اعمل|برمج|طوّر|طور)/iu.test(goal)&&/(?:\b(?:test|tests|testing|unit tests)\b|اختبر|اختبارات|اختباره|اختبار)/iu.test(goal);
}
export function codingDraftPrompt(goal){
 const prompt='Return ONLY a JSON object with exactly one key "source" containing complete standalone JavaScript source (no imports, browser DOM, network, shell, dependencies, or credentials). Implement the user task and include at least two actual test(name, callback) registrations using assert.equal, assert.deepEqual, assert.ok or assert.throws; test typical and edge cases. The local runner provides test, assert, input and console. Do not execute anything, claim test success, or include prose. '+JSON.stringify({goal:String(goal??'').trim()});
 if(prompt.length>3000)throw Error('CODE_LIMIT');
 return prompt;
}
export function parseCodingDraft(answer,lang='en'){
 if(typeof answer!=='string'||answer.length>30000)throw Error('INVALID_DRAFT');
 const raw=answer.trim().replace(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i,'$1');let obj;try{obj=JSON.parse(raw)}catch{throw Error('INVALID_DRAFT')}
 if(!obj||Array.isArray(obj)||Object.keys(obj).length!==1||typeof obj.source!=='string'||!obj.source.trim()||obj.source.length>20000||(obj.source.match(/\btest\s*\(/g)||[]).length<2)throw Error('INVALID_DRAFT');
 return {text:tr(lang,'Created JavaScript source with proposed tests. Tests have NOT run. Open the file, review the code, then choose Review and run JavaScript; the isolated runner will report actual pass/fail results.','تم إنشاء كود JavaScript مع اختبارات مقترحة. لم تُشغّل الاختبارات بعد. افتح الملف وراجع الكود ثم اختر «راجع وشغّل JavaScript» ليعرض المشغّل المعزول نتائج الاختبارات الفعلية.'),file:{name:'nova-program-with-tests.js',type:'text/javascript',content:obj.source},cloud:true};
}

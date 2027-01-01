import {computeTable,readTable,tableFiles} from './agent-table-v1.mjs?v=63.1';
import {makeWorkbook} from './agent-office-v1.mjs?v=56.1';
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const head=String.raw`(?:filter(?:\s+(?:the\s+)?(?:rows|table|data|previous\s+result))?(?:\s+where)?|sort(?:\s+(?:the\s+)?(?:rows|table|data|previous\s+result))?(?:\s+by)?|group(?:\s+(?:the\s+)?(?:rows|table|data|previous\s+result))?\s+by|(?:remove\s+duplicates|deduplicate)\s+by|فلتر(?:\s+(?:الصفوف|الجدول|البيانات|النتيجة السابقة))?(?:\s+حسب)?|صفّ?ي(?:\s+(?:الصفوف|الجدول|البيانات|النتيجة السابقة))?(?:\s+حسب)?|رتّ?ب(?:\s+(?:الصفوف|الجدول|البيانات|النتيجة السابقة))?(?:\s+حسب)?|جمّ?ع(?:\s+(?:الصفوف|الجدول|البيانات|النتيجة السابقة))?\s+حسب|(?:احذف|أزل|ازل)\s+(?:التكرارات|التكرار)\s+حسب)`;
const prefix=/^(?:(?:please|بدي منك|بدي ياك|لو سمحت)\s+)+/iu;
const starts=new RegExp('^'+head+'(?=\\s|$)','iu');
const excel=/^(?:(?:export|save|download|create|make)\s+(?:(?:the\s+)?(?:result|file|table)\s+)?(?:as\s+|to\s+|an?\s+)?(?:Excel|xlsx)(?:\s+file)?|(?:صدّ?ر|حوّ?ل|احفظ|طلعلي|طلّعلي|اعمل)\s+(?:(?:النتيجة|الجدول|ملف)\s+)?(?:(?:إلى|الى|بصيغة)\s+)?(?:Excel|xlsx|إكسل|اكسل|أكسل))$/iu;
const commandText=g=>String(g??'').trim().replace(prefix,'').replace(/[.!؟]+$/u,'').trim();
export function tableChatRequest(goal){
 const text=commandText(goal);
 if(!starts.test(text))return false;
 if(/^(?:sort|رتّ?ب)(?=\s|$)/iu.test(text))return /(?:\bby\b|\b(?:ascending|descending|asc|desc)\b|تصاعدي|تنازلي)/iu.test(text);
 if(/^(?:filter|فلتر|صفّ?ي)(?=\s|$)/iu.test(text))return /[=<>]|\b(?:contains|equals|where|blank|empty)\b|يحتوي|يساوي|أكبر|اكبر|أصغر|اصغر|فارغ/iu.test(text);
 return true;
}
function split(text){
 // The only connectors are outside quoted literals, so quoted values may
 // contain command words, punctuation, and the word "then" unchanged.
 const parts=[];let start=0,quote='';
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quote){if(c===quote){if(text[i+1]===quote)i++;else quote=''}continue}
  if((c==='"'||c==="'")&&(i===0||/[\s=<>]/u.test(text[i-1]))){quote=c;continue}
  const join=/^(?:\s*(?:;|؛|،)\s*|\s+(?:and then|then|ثم)\s+|\s+and\s+|\s+و\s*)/iu.exec(text.slice(i));
  if(!join)continue;
  const rest=text.slice(i+join[0].length).trim();
  if(/;|؛|،|\bthen\b|ثم/iu.test(join[0])||starts.test(rest)||excel.test(rest)||/^(?:and\s+|و\s*)?(?:export|save|create|make|صدّ?ر|طلعلي|اعمل|حوّ?ل|احفظ)(?:\s|$)/iu.test(rest)){
   parts.push(text.slice(start,i).trim());start=i+join[0].length;i=start-1;
  }
 }
 if(quote)throw Error('TABLE_CHAT_SYNTAX');
 parts.push(text.slice(start).trim());return parts;
}
function literal(s){
 s=s.trim();
 if(/^["']/u.test(s)){const q=s[0];if(s.at(-1)!==q)throw Error('TABLE_CHAT_SYNTAX');const inner=s.slice(1,-1);if(inner.replaceAll(q+q,'').includes(q))throw Error('TABLE_CHAT_SYNTAX');return inner.replaceAll(q+q,q)}
 if(!s||s.length>1000||/["']/u.test(s))throw Error('TABLE_CHAT_SYNTAX');return s;
}
function column(raw,table){
 const name=literal(raw.replace(/^(?:column|عمود|العمود)\s+/iu,''));
 const exact=table.columns.filter(c=>c===name||c.trim()===name);
 if(exact.length===1)return exact[0];
 const lower=table.columns.filter(c=>c.trim().toLowerCase()===name.toLowerCase());
 if(lower.length===1)return lower[0];throw Error('TABLE_CHAT_COLUMN');
}
function tail(part){const m=part.match(new RegExp('^'+head+'\\s+','iu'));if(!m)throw Error('TABLE_CHAT_SYNTAX');return part.slice(m[0].length).trim()}
function operation(part,table){
 const body=tail(part);
 if(/^(?:filter|فلتر|صفّ?ي)/iu.test(part)){
  const empty=body.match(/^(.+?)\s+(?:is blank|is empty|فارغ|فارغة)$/iu);
  if(empty)return {operation:'filter',key:column(empty[1],table),comparison:'blank',query:''};
  const m=body.match(/^(.+?)\s*(>=|<=|==|=|>|<|\s+(?:contains|equals|is equal to|يحتوي على|يساوي|أكبر من أو يساوي|اكبر من او يساوي|أصغر من أو يساوي|اصغر من او يساوي|أكبر من|اكبر من|أصغر من|اصغر من)\s+)\s*(.+)$/iu);
  if(!m)throw Error('TABLE_CHAT_SYNTAX');
  const op=m[2].trim().toLowerCase(),comparison=({'>=':'gte','<=':'lte','>':'gt','<':'lt','=':'equals','==':'equals',contains:'contains',equals:'equals','is equal to':'equals','يحتوي على':'contains','يساوي':'equals','أكبر من':'gt','اكبر من':'gt','أصغر من':'lt','اصغر من':'lt','أكبر من أو يساوي':'gte','اكبر من او يساوي':'gte','أصغر من أو يساوي':'lte','اصغر من او يساوي':'lte'})[op];
  if(!comparison)throw Error('TABLE_CHAT_SYNTAX');
  return {operation:'filter',key:column(m[1],table),comparison,query:literal(m[3])};
 }
 if(/^(?:sort|رتّ?ب)/iu.test(part)){
  const m=body.match(/^(.+?)\s+(?:(numeric|text|رقمي[اً]*|نصي[اً]*)\s+)?(ascending|descending|asc|desc|تصاعدي[اً]*|تنازلي[اً]*)$/iu);
  if(!m)throw Error('TABLE_CHAT_SYNTAX');
  const key=column(m[1],table),i=table.columns.indexOf(key),present=table.rows.map(r=>String(r[i]??'').trim()).filter(Boolean);
  const number=m[2]?/^(?:numeric|رقمي)/iu.test(m[2]):present.length>0&&present.every(v=>/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0))).replace(/٫/g,'.'))&&Number.isFinite(Number(v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0))).replace(/٫/g,'.'))));
  return {operation:'sort',key,order:(number?'num':'text')+(/^(?:desc|تنازلي)/iu.test(m[3])?'Desc':'Asc')};
 }
 if(/^(?:group|جمّ?ع)/iu.test(part)){
  const m=body.match(/^(.+?)(?:\s+(?:and\s+(?:sum|aggregate)|و(?:احسب\s+)?(?:مجموع|اجمع))\s+(.+))?$/iu);
  return {operation:'group',key:column(m[1],table),value:m[2]?column(m[2],table):null};
 }
 return {operation:'deduplicate',key:column(body,table)};
}
function tableSource(state){
 const source=String(state.context??'');
 if(source.trim())return {name:/^\s*[\[{]/u.test(source)?'attached.json':'attached.csv',content:source};
 const entries=tableFiles(state.projectFiles||[]);if(entries.length===1)return entries[0];
 throw Error(entries.length>1?'TABLE_CHAT_MULTIPLE':'TABLE_CHAT_INPUT');
}
export function runTableChat(state,parseCSV){
 const {lang='en'}=state;
 try{
  const parts=split(commandText(state.goal));const wantsExcel=excel.test(parts.at(-1));
  if(wantsExcel)parts.pop();
  if(!parts.length||parts.length>4)throw Error('TABLE_CHAT_SYNTAX');
  let file=tableSource(state),result;const stats=[];
  for(const part of parts){
   const table=readTable(file),config=operation(part,table);
   result=computeTable([file],{first:file.name,...config});
   stats.push({operation:config.operation,key:config.key,mode:config.order||config.comparison||config.value||null,...result.stats});
   file={name:'nova-table.json',content:result.json};
  }
  const text=[tr(lang,'Completed '+stats.length+' table operation(s) on actual data. Original input unchanged.','تم تنفيذ '+stats.length+' عمليات على البيانات الفعلية دون تغيير الأصل.'),...stats.map((s,i)=>(i+1)+'. '+tr(lang,({filter:'Filter',sort:'Sort',group:'Group',deduplicate:'Deduplicate'})[s.operation],({filter:'تصفية',sort:'ترتيب',group:'تجميع',deduplicate:'إزالة التكرار'})[s.operation])+' · '+s.key+(s.mode?' ('+s.mode+')':'')+' · '+s.inputRows+' → '+s.outputRows+tr(lang,' rows',' صفوف')),tr(lang,'Result columns: ','أعمدة النتيجة: ')+result.columns.join(' | '),tr(lang,'Preview (up to 5 rows):','معاينة (حتى 5 صفوف):'),...result.rows.slice(0,5).map(r=>r.map(v=>String(v??'').slice(0,100)).join(' | ')),tr(lang,'JSON retains exact values; CSV guards formula-like strings: ','يحفظ JSON القيم الأصلية؛ يحمي CSV النصوص الشبيهة بالمعادلات: ')+result.guarded];
  const files=[{name:'nova-table.json',type:'application/json',content:result.json},{name:'nova-table.csv',type:'text/csv',content:result.csv}];
  if(wantsExcel){
   if(!result.workbookReady)throw Error('TABLE_CHAT_EXCEL');
   const workbook=makeWorkbook(result.data,parseCSV,lang);files.push(workbook.file);text.push(tr(lang,'Excel created from the final table. Exact strings (including text identifiers and CSV cells) remain text; calculated numeric values remain numbers.','أنشئ Excel من الجدول النهائي. تبقى النصوص والمعرّفات وخلايا CSV النصية كما هي؛ وتبقى القيم الرقمية المحسوبة أرقاماً.'));
  }
  return {text:text.join('\n'),files,tableChat:{steps:stats,rows:result.rows.length,columns:result.columns}};
 }catch(e){
  const code=String(e?.message||'TABLE_CHAT_SYNTAX');
  const message=code==='TABLE_CHAT_COLUMN'?tr(lang,'A column name is missing or ambiguous. Use its exact header.','اسم العمود غير موجود أو غير واضح. استخدم الاسم كما يظهر في الجدول.'):code==='TABLE_CHAT_INPUT'||code==='TABLE_CHAT_MULTIPLE'?tr(lang,'Attach one CSV/JSON table or select exactly one project table.','أرفق جدول CSV أو JSON واحداً أو اختر جدولاً واحداً من المشروع.'):code==='TABLE_CHAT_EXCEL'?tr(lang,'Excel export needs at least one row and a result within workbook limits.','تصدير Excel يتطلب صفاً واحداً على الأقل ونتيجة ضمن حدود المصنف.'):tr(lang,'Could not complete the entire requested table operation. Check columns, command syntax, and data limits.','تعذّر إكمال كل عمليات الجدول المطلوبة. تحقق من الأعمدة وصيغة الطلب وحدود البيانات.');
  return {text:message+'\n'+tr(lang,'Example: Filter status = active then sort sales descending then export as Excel.','مثال: فلتر الحالة = نشط ثم رتب المبيعات تنازلياً ثم صدر Excel.')+'\n'+tr(lang,'No partial output was saved.','لم يتم حفظ أي نتيجة جزئية.'),executionFailed:true,tableChatError:code};
 }
}

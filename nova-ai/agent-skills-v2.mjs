// Local, deterministic skills. No model calls or external network access.
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const MAX_INPUT=80000, MAX_ROWS=1000, MAX_COLS=100;
function numeric(cell){
 const s=cell.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0))).replace(/٫/g,'.');
 if(!s||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s))return null;
 const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=1e100?n:null;
}
export function tableStatistics(raw,parseCSV,lang='en'){
 if(typeof raw!=='string'||raw.length>MAX_INPUT)throw Error('DATA_LIMIT');
 const [header,...body]=parseCSV(raw);
 if(!header?.length||!body.length)throw Error('EMPTY_DATA');
 if(body.length>MAX_ROWS||header.length>MAX_COLS)throw Error('DATA_LIMIT');
 if(header.some(x=>!x.trim())||new Set(header.map(x=>x.trim())).size!==header.length)throw Error('INVALID_HEADERS');
 if(body.some(row=>row.length!==header.length))throw Error('IRREGULAR_ROWS');
 const columns=header.map((name,i)=>{
  let missing=0,rejected=0;const nums=[];
  for(const row of body){if(!row[i].trim()){missing++;continue}const n=numeric(row[i]);if(n===null)rejected++;else nums.push(n)}
  nums.sort((a,b)=>a-b);
  // Neumaier compensated summation reduces cancellation in mixed magnitudes.
  let sum=0,compensation=0;for(const value of nums){const next=sum+value;compensation+=Math.abs(sum)>=Math.abs(value)?(sum-next)+value:(value-next)+sum;sum=next}
  sum+=compensation;const count=nums.length,mid=Math.floor(count/2);
  return {name,count,missing,nonNumeric:rejected,sum:count?sum:null,mean:count?sum/count:null,min:count?nums[0]:null,max:count?nums[count-1]:null,median:count?(count%2?nums[mid]:(nums[mid-1]+nums[mid])/2):null};
 });
 const report={rows:body.length,columns,method:'Finite decimal numbers (ASCII or Arabic digits); blank and non-numeric cells excluded; floating-point arithmetic.'};
 const sections=[tr(lang,'Computed numeric statistics','الإحصاءات الرقمية المحسوبة'),tr(lang,'Rows: ','الصفوف: ')+body.length,tr(lang,'Blank and non-numeric cells are excluded. Mixed columns may contain identifiers, currencies or dates: review whether calculating them makes sense. Floating-point results are approximate.','تُستثنى الخلايا الفارغة وغير الرقمية. قد تحتوي الأعمدة المختلطة على معرّفات أو عملات أو تواريخ؛ راجع جدوى حسابها. حسابات الفاصلة العائمة تقريبية.')];
 for(const c of columns){sections.push('',c.name+' — '+tr(lang,'Numeric: ','رقمية: ')+c.count+' · '+tr(lang,'Missing: ','فارغة: ')+c.missing+' · '+tr(lang,'Other: ','أخرى: ')+c.nonNumeric);if(c.count)sections.push(tr(lang,'Sum / mean / median: ','المجموع / المتوسط / الوسيط: ')+[c.sum,c.mean,c.median].join(' / '),tr(lang,'Min / max: ','الأدنى / الأعلى: ')+c.min+' / '+c.max)}
 return {text:sections.join('\n'),file:{name:'nova-statistics.json',type:'application/json',content:JSON.stringify(report,null,2)}};
}
export function formatExecution(execution,lang='en'){
 const allowed=['done','failed','timeout','cancelled','outputLimit','unavailable','invalid','busy'];
 const status=allowed.includes(execution?.status)?execution.status:'unavailable';
 const testCounts=Number.isInteger(execution?.passed)&&execution.passed>=0&&Number.isInteger(execution?.failed)&&execution.failed>=0&&execution.passed+execution.failed<=30;
 const passed=testCounts?execution.passed:null,failed=testCounts?execution.failed:null;
 const labels={done:['Completed','اكتمل'],failed:['Code or tests failed','فشل الكود أو الاختبارات'],timeout:['Time limit','تجاوز المهلة'],cancelled:['Cancelled','ملغى'],outputLimit:['Output limit','تجاوز حد المخرجات'],unavailable:['Runner unavailable','المشغّل غير متاح'],invalid:['Invalid code/input','كود أو مدخلات غير صحيحة'],busy:['Runner busy','المشغّل مشغول']};
 const logs=(Array.isArray(execution?.events)?execution.events:[]).slice(0,80).map(x=>'['+String(x?.kind||'output').slice(0,20)+'] '+String(x?.text||'').slice(0,1600)).join('\n').slice(0,30000);
 const text=[tr(lang,'Local JavaScript run — isolated worker','تشغيل JavaScript محلي — عامل معزول'),tr(lang,...labels[status]),tr(lang,'Tests reported by code runner: ','نتائج الاختبارات المُبلّغ عنها من المشغّل: ')+(testCounts?passed+' '+tr(lang,'passed','ناجحة')+' / '+failed+' '+tr(lang,'failed','فاشلة'):tr(lang,'Unavailable','غير متاحة')),tr(lang,'Only the supplied tests ran; this does not prove correctness or safety. No external actions were executed.','شُغّلت الاختبارات المرفقة فقط؛ هذا لا يثبت صحة الكود أو أمانه. لم تُنفّذ إجراءات خارجية.'),String(execution?.message||'').slice(0,400),logs].filter(Boolean).join('\n');
 // Machine-readable evidence from actual runner messages, not model-generated
 // test claims. Keep bounded data and distinguish runner counts from visible events.
 const events=[],allowedKinds=new Set(['log','warn','error','pass','fail','result']);
 const raw=Array.isArray(execution?.events)?execution.events:[];
 let budget=80000,omitted=raw.length>80;
 for(const x of raw.slice(0,80)){
  if(!x||!allowedKinds.has(x.kind)||typeof x.text!=='string'){omitted=true;continue}
  const event={kind:x.kind,text:x.text.slice(0,1600)};
  const cost=JSON.stringify(event).length;
  if(cost>budget){omitted=true;break}
  if(x.text.length>1600)omitted=true;
  budget-=cost;events.push(event);
 }
 const observed={passed:events.filter(e=>e.kind==='pass').length,failed:events.filter(e=>e.kind==='fail').length};
 const report={schema:'nova-javascript-execution-v1',status,reportedTests:testCounts?{passed,failed}:null,observedTests:observed,
  testEventsMatchCounts:testCounts&&observed.passed===passed&&observed.failed===failed,
  eventListLocallyOmitted:omitted,events,message:typeof execution?.message==='string'?execution.message.slice(0,400):'',
  note:'Runner-reported results for supplied code only. Events may be limited by the runner. Not proof of correctness or security.'};
 return {text,executionFailed:status!=='done'||!testCounts||failed>0,file:{name:'nova-execution-log.txt',type:'text/plain',content:text},executionReport:{name:'nova-execution-results.json',type:'application/json',content:JSON.stringify(report)}};
}

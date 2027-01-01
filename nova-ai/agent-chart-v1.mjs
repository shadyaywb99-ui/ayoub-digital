import {renderChartPng} from './agent-chart-raster-v1.mjs?v=72.1';
import {workbookMatrix} from './agent-office-v1.mjs?v=56.1';
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function wantsChart(goal){
 const g=String(goal??'').trim();
 const topic=/(?:\b(?:chart|bar graph|bar chart|visuali[sz]e|visuali[sz]ation|plot|graph)\b|رسم\s*بياني|مخطط\s*بياني|مخطط\s*أعمدة|تصو[يّ]*ر\s*بياني)/iu;
 if(!topic.test(g)||/^(?:(?:please|بدي منك|بدي ياك|لو سمحت)\s+)*(?:explain|what is|how to|search|research|find|look up|browse|اشرح|ما هو|ما هي|كيف|ابحث|دور|لاقي|جيب|فتش)/iu.test(g))return false;
 return /(?:\b(?:create|make|build|generate|draw|plot|visuali[sz]e|show|chart)\b|اعمل|أنشئ|انشئ|ارسم|إرسم|بدي|أريد|اريد|صمم|جهز|مخطط|رسم بياني)/iu.test(g);
}
function column(goal,axis){
 const re=axis==='x'?/(?:^|[\s،,;])(?:x|label|س)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s,،;]+))/iu:/(?:^|[\s،,;])(?:y|value|ص)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s,،;]+))/iu;
 const m=String(goal).match(re);return m?(m[1]??m[2]??m[3]).trim():'';
}
export function chartData(raw,goal,parseCSV){
 if(typeof raw!=='string'||!raw.trim())throw Error('CHART_DATA_REQUIRED');
 const {header,rows}=workbookMatrix(raw,parseCSV);
 if(rows.length>24)throw Error('CHART_ROW_LIMIT');
 const numeric=header.map((_,i)=>i).filter(i=>rows.every(r=>typeof r[i]==='number'&&Number.isFinite(r[i])));
 const pick=axis=>{const name=column(goal,axis);if(!name)return null;const idx=header.findIndex(h=>h.trim().toLocaleLowerCase()===name.toLocaleLowerCase());if(idx<0)throw Error('CHART_COLUMN_REQUIRED');return idx};
 let x=pick('x'),y=pick('y');
 if(y===null){const candidates=numeric.filter(i=>i!==x);if(candidates.length!==1)throw Error('CHART_COLUMN_REQUIRED');y=candidates[0]}
 if(!numeric.includes(y))throw Error('CHART_NUMERIC_REQUIRED');
 if(x===null){const candidates=header.map((_,i)=>i).filter(i=>i!==y);if(candidates.length!==1)throw Error('CHART_COLUMN_REQUIRED');x=candidates[0]}
 if(x===y)throw Error('CHART_COLUMN_REQUIRED');
 const values=rows.map(r=>({label:String(r[x]??''),value:r[y]}));
 if(values.some(r=>!r.label.trim()||r.label.length>100))throw Error('CHART_LABEL_REQUIRED');
 const min=Math.min(0,...values.map(r=>r.value)),max=Math.max(0,...values.map(r=>r.value)),span=max-min||1;
 return {label:header[x],value:header[y],values,min,max,zero:(-min/span)*100,span};
}
export function makeChart(raw,goal,lang,parseCSV){
 if(/\b(?:pie chart|scatter plot|line chart|line graph)\b|مخطط\s*(?:دائري|خطي|مبعثر)/iu.test(String(goal)))throw Error('CHART_TYPE_UNSUPPORTED');
 const d=chartData(raw,goal,parseCSV),title=d.value+' · '+d.label;
 const fmt=v=>String(v),pct=v=>Math.max(0,Math.min(100,v)).toFixed(5)+'%';
 const bars=d.values.map(r=>{
  const from=(Math.min(0,r.value)-d.min)/d.span*100,width=Math.abs(r.value)/d.span*100;
  return '<div class="chart-row"><span class="label" dir="auto">'+esc(r.label)+'</span><div class="track" aria-hidden="true"><i class="zero" style="left:'+pct(d.zero)+'"></i><b class="'+(r.value<0?'negative':'positive')+'" style="left:'+pct(from)+';width:'+pct(width)+'"></b></div><strong dir="ltr">'+esc(fmt(r.value))+'</strong></div>';
 }).join('');
 const css='*{box-sizing:border-box}body{margin:0;padding:24px;background:#f6f7fa;color:#192838;font:15px/1.5 system-ui,sans-serif}main{max-width:980px;margin:auto;background:white;border:1px solid #dfe5e9;border-radius:20px;padding:24px}h1{font-size:clamp(1.3rem,4vw,2.1rem);margin:0 0 8px;overflow-wrap:anywhere}p{color:#48606d;margin:0 0 20px}.chart-row{display:grid;grid-template-columns:minmax(72px,1fr) minmax(100px,3fr) minmax(54px,auto);gap:10px;align-items:center;margin:10px 0;direction:ltr}.label{overflow-wrap:anywhere}.track{height:20px;background:#edf2f3;border-radius:5px;position:relative;overflow:hidden;direction:ltr}.track b,.zero{position:absolute;height:100%;top:0}.zero{width:1px;background:#53737a;z-index:2}.positive{background:#16766e}.negative{background:#b34854}.axis{display:flex;justify-content:space-between;margin:12px 0;color:#52666f;direction:ltr}strong{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}small{color:#506672}@media(max-width:450px){body{padding:10px}main{padding:12px}.chart-row{gap:5px;grid-template-columns:minmax(55px,1fr) minmax(70px,2fr) minmax(40px,auto)}}';
 const content='<!doctype html><html lang="'+(lang==='ar'?'ar':'en')+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+esc(title)+'</title><style>'+css+'</style></head><body><main><h1>'+esc(title)+'</h1><p>'+esc(tr(lang,'Horizontal bar chart · '+d.values.length+' rows · values as supplied','مخطط أعمدة أفقي · '+d.values.length+' صفاً · القيم كما وردت'))+'</p><div role="group" aria-label="'+esc(title)+'">'+bars+'</div><div class="axis"><span>'+esc(fmt(d.min))+'</span><span>'+esc(fmt(d.max))+'</span></div><small>'+esc(tr(lang,'Positive and negative values share the zero baseline. No aggregation, interpolation or invented data.','القيم الموجبة والسالبة تشترك في خط الصفر. لا تجميع أو تقدير أو بيانات مختلقة.'))+'</small></main></body></html>';
 let raster=null;try{raster=renderChartPng(d,lang)}catch{/* HTML remains a valid export. */}
 const actualMin=Math.min(...d.values.map(r=>r.value)),actualMax=Math.max(...d.values.map(r=>r.value));
 return {text:tr(lang,'Bar chart created from '+d.values.length+' provided rows. X/category: '+d.label+'; Y/value: '+d.value+'. Minimum: '+actualMin+'; maximum: '+actualMax+'. No data was fabricated or aggregated.','تم إنشاء مخطط من '+d.values.length+' صفاً مقدّماً. التصنيف: '+d.label+'؛ القيمة: '+d.value+'. الأدنى: '+actualMin+'؛ الأعلى: '+actualMax+'. لم تُختلق أو تُجمّع بيانات.'),chartRows:{label:d.label,value:d.value,values:d.values},file:{name:'nova-data-chart.html',type:'text/html',content},...(raster?{files:[raster]}:{})};
}

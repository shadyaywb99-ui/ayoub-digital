import {parseCSV} from './agent-engine.mjs';
export const TABLE_LIMITS=Object.freeze({input:80000,rows:1000,cols:100,output:120000});
const {input:MAX_INPUT,rows:MAX_ROWS,cols:MAX_COLS,output:MAX_OUTPUT}=TABLE_LIMITS;
const TABULAR=/\.(?:csv|tsv)$/i,JSON_FILE=/\.json$/i;
const isJsonTable=f=>JSON_FILE.test(f.name)&&typeof f.content==='string'&&/^\s*(?:\[|\{\s*"schema"\s*:\s*"nova-table-v1")/.test(f.content);
export const tableFiles=files=>files.filter(f=>typeof f?.name==='string'&&(TABULAR.test(f.name)||isJsonTable(f)));
function jsonMatrix(raw){
 let data;try{data=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('TABLE_INPUT')}
 const structured=data&&!Array.isArray(data)&&data.schema==='nova-table-v1';
 const records=structured?data.rows:data;
 if(!Array.isArray(records)||records.length>MAX_ROWS||records.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('TABLE_INPUT');
 const columns=structured?data.columns:[...new Set(records.flatMap(r=>Object.keys(r)))];
 if(!Array.isArray(columns)||!columns.length||columns.length>MAX_COLS||columns.some(c=>typeof c!=='string'))throw Error('TABLE_HEADERS');
 const keys=new Set(columns);
 const rows=records.map(record=>{
  if(Object.keys(record).some(k=>!keys.has(k)))throw Error('TABLE_HEADERS');
  return columns.map(k=>{
   const v=Object.hasOwn(record,k)?record[k]:null;
   if(v!==null&&typeof v!=='string'&&typeof v!=='boolean'&&typeof v!=='number')throw Error('TABLE_INPUT');
   if(typeof v==='number'&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('TABLE_NUMBER');
   return v;
  });
 });
 return [columns,...rows];
}
export function readTable(file){
 if(!file||(!TABULAR.test(file.name)&&!isJsonTable(file))||typeof file.content!=='string'||!file.content.trim())throw Error('TABLE_INPUT');
 if(file.content.length>MAX_INPUT)throw Error('TABLE_LIMIT');
 const [columns,...rows]=isJsonTable(file)?jsonMatrix(file.content):parseCSV(file.content,/\.tsv$/i.test(file.name)?'\t':null);
 if(!columns?.length||columns.length>MAX_COLS||rows.length>MAX_ROWS)throw Error('TABLE_LIMIT');
 if(columns.some(c=>!c.trim()||c.length>240)||new Set(columns.map(c=>c.trim())).size!==columns.length)throw Error('TABLE_HEADERS');
 if(rows.some(r=>r.length!==columns.length))throw Error('TABLE_ROWS');
 return {name:file.name,columns,rows};
}
function field(table,key){const i=table.columns.indexOf(key);if(i<0)throw Error('TABLE_FIELD');return i}
const cellText=x=>x==null?'':String(x);
const blank=x=>!cellText(x).trim();
function uniqueName(base,used){let name=base,n=2;while(used.has(name.trim()))name=base+' ('+(n++)+')';used.add(name.trim());return name}
function numeric(raw){
 const s=cellText(raw).trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0))).replace(/٫/g,'.');
 if(!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s))return null;
 const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=1e100?n:null;
}
function collector(columns){
 if(columns.length>MAX_COLS)throw Error('TABLE_OUTPUT_LIMIT');
 const rows=[];let total=0;
 return {rows,add(row){if(rows.length>=MAX_ROWS||(total+=JSON.stringify(row).length)>MAX_OUTPUT)throw Error('TABLE_OUTPUT_LIMIT');rows.push(row)}};
}
// Values remain exactly as attached. Blank keys do not join or deduplicate by
// identifier; aggregation uses exact strings, including blank values.
export function computeTable(files,config){
 const first=readTable(tableFiles(files).find(f=>f.name===config?.first));
 const {operation,key,value,second,otherKey,comparison,query,order}=config||{};
 let columns=first.columns.slice(),stats={inputRows:first.rows.length},out;
 if(operation==='deduplicate'){
  const i=field(first,key),seen=new Set();let duplicates=0,blankKeys=0;out=collector(columns);
  for(const row of first.rows){
   const k=cellText(row[i]);if(blank(k)){blankKeys++;out.add(row.slice());continue}
   if(seen.has(k)){duplicates++;continue}seen.add(k);out.add(row.slice());
  }
  stats={...stats,duplicatesRemoved:duplicates,blankKeys};
 }else if(operation==='group'){
  const i=field(first,key),j=value==null?null:field(first,value),groups=new Map();
  for(const row of first.rows){
   const k=cellText(row[i]);let g=groups.get(k);
   if(!g){g={keyValue:row[i],count:0,numericCount:0,missing:0,nonNumeric:0,sum:0,compensation:0};groups.set(k,g)}
   g.count++;
   if(j===null)continue;const raw=row[j];if(blank(raw)){g.missing++;continue}const n=numeric(raw);if(n===null){g.nonNumeric++;continue}
   g.numericCount++;const next=g.sum+n;g.compensation+=Math.abs(g.sum)>=Math.abs(n)?(g.sum-next)+n:(n-next)+g.sum;g.sum=next;
  }
  const used=new Set([key.trim()]);columns=[key,uniqueName('count',used)];
  if(j!==null)for(const col of ['numeric_count','missing','non_numeric','sum','mean'])columns.push(uniqueName(col,used));
  out=collector(columns);let missing=0,nonNumeric=0;
  for(const [k,g] of groups){const sum=g.sum+g.compensation;const r=[g.keyValue,g.count];if(j!==null){r.push(g.numericCount,g.missing,g.nonNumeric,g.numericCount?sum:null,g.numericCount?sum/g.numericCount:null);missing+=g.missing;nonNumeric+=g.nonNumeric}out.add(r)}
  stats={...stats,groups:groups.size,measure:value??null,missing,nonNumeric};
 }else if(operation==='filter'){
  const i=field(first,key),mode=comparison,allowed=['equals','contains','blank','gt','gte','lt','lte'];
  if(!allowed.includes(mode)||typeof query!=='string'||query.length>1000)throw Error('TABLE_FILTER');
  const numberMode=['gt','gte','lt','lte'].includes(mode),threshold=numberMode?numeric(query):null;
  if(numberMode&&threshold===null)throw Error('TABLE_FILTER');
  out=collector(columns);let excluded=0,nonNumeric=0;
  for(const row of first.rows){
   const raw=row[i],text=cellText(raw);let match=false;
   if(mode==='equals')match=text===query;
   else if(mode==='contains')match=text.includes(query);
   else if(mode==='blank')match=blank(raw);
   else{const n=numeric(raw);if(n===null)nonNumeric++;else match=mode==='gt'?n>threshold:mode==='gte'?n>=threshold:mode==='lt'?n<threshold:n<=threshold}
   if(match)out.add(row.slice());else excluded++;
  }
  stats={...stats,excluded,nonNumeric,comparison:mode,query:mode==='blank'?null:query};
 }else if(operation==='sort'){
  const i=field(first,key),m=order;
  if(!['textAsc','textDesc','numAsc','numDesc'].includes(m))throw Error('TABLE_SORT');
  const num=m.startsWith('num'),desc=m.endsWith('Desc'),items=first.rows.map((row,index)=>({row,index,v:num?numeric(row[i]):blank(row[i])?null:cellText(row[i])}));
  items.sort((a,b)=>{
   if(a.v===null||b.v===null)return a.v===null&&b.v===null?a.index-b.index:a.v===null?1:-1;
   const cmp=a.v<b.v?-1:a.v>b.v?1:0;return (desc?-cmp:cmp)||a.index-b.index;
  });
  out=collector(columns);for(const item of items)out.add(item.row.slice());stats={...stats,order:m,unranked:items.filter(x=>x.v===null).length};
 }else if(operation==='inner'||operation==='left'){
  if(!second||second===first.name)throw Error('TABLE_SECOND');
  const right=readTable(tableFiles(files).find(f=>f.name===second)),a=field(first,key),b=field(right,otherKey);
  const indices=right.columns.map((_,i)=>i).filter(i=>i!==b),used=new Set(columns.map(c=>c.trim()));
  columns.push(...indices.map(i=>uniqueName('right.'+right.columns[i],used)));out=collector(columns);
  const byKey=new Map(),matchedRight=new Set();let matchedLeft=0,unmatchedLeft=0,blankLeft=0,blankRight=0;
  for(const [i,row] of right.rows.entries()){const k=cellText(row[b]);if(blank(k)){blankRight++;continue}if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(i)}
  for(const row of first.rows){const k=cellText(row[a]),matches=blank(k)?[]:(byKey.get(k)||[]);
   if(blank(k))blankLeft++;
   if(matches.length){matchedLeft++;for(const i of matches){matchedRight.add(i);out.add([...row,...indices.map(j=>right.rows[i][j])])}}
   else{unmatchedLeft++;if(operation==='left')out.add([...row,...indices.map(()=>null)])}
  }
  stats={...stats,rightRows:right.rows.length,matchedLeft,unmatchedLeft,matchedRight:matchedRight.size,unmatchedRight:right.rows.length-matchedRight.size,blankLeft,blankRight};
 }else throw Error('TABLE_OPERATION');
 const result={operation,columns,rows:out.rows,stats:{...stats,outputRows:out.rows.length},sources:[first.name,...(operation==='inner'||operation==='left'?[second]:[])],key,otherKey:operation==='inner'||operation==='left'?otherKey:null};
 // Build both representations before exposing any output: no partial result if a
 // many-to-many join or escaped strings exceed the configured export limits.
 return {...result,...tableArtifacts(result)};
}
const quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
function protect(s){
 return typeof s==='string'&&(/^[\u0000-\u001f]/.test(s)||/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(s))?{value:"'"+s,guard:1}:{value:s,guard:0};
}
export function tableArtifacts(result){
 const {columns,rows}=result;let guarded=0;
 const csv=[columns,...rows].map(row=>row.map(cell=>{const p=protect(cell);guarded+=p.guard;return quote(p.value)}).join(',')).join('\r\n');
 // JSON retains unmodified cells (including leading zeros and negative-looking
 // strings); column order is explicit even for zero rows.
 if(rows.length*columns.reduce((n,key)=>n+JSON.stringify(key).length+2,0)>MAX_OUTPUT)throw Error('TABLE_OUTPUT_LIMIT');
 const records=rows.map(row=>Object.fromEntries(columns.map((name,i)=>[name,row[i]])));
 const data=JSON.stringify(records),json=JSON.stringify({schema:'nova-table-v1',operation:result.operation,sources:result.sources,key:result.key,otherKey:result.otherKey,columns,stats:result.stats,rows:records});
 if(csv.length>MAX_OUTPUT||json.length>MAX_OUTPUT||data.length>MAX_OUTPUT)throw Error('TABLE_OUTPUT_LIMIT');
 return {csv,json,data,guarded,workbookReady:rows.length>0&&data.length<=MAX_INPUT&&columns.length*(rows.length+1)<=45000};
}

// Deterministic bounded data transformations and output re-parsing.
// No model, network, code execution or automatic spreadsheet formulas.
const MAX_INPUT=80000, MAX_OUTPUT=120000, MAX_ROWS=1000, MAX_COLS=100;
const requireInput=raw=>{if(typeof raw!=='string'||!raw.trim())throw Error('EMPTY_DATA');if(raw.length>MAX_INPUT)throw Error('DATA_LIMIT');return raw};
const boundOutput=content=>{if(content.length>MAX_OUTPUT)throw Error('OUTPUT_LIMIT');return content};
const ar=lang=>lang==='ar';
const csvCell=value=>'"'+String(value).replace(/"/g,'""')+'"';
// Prefix text that spreadsheets could interpret as a formula, including leading whitespace.
const safeCell=value=>typeof value==='string'&&(/^[\u0000-\u001f]/.test(value)||/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(value))?{text:"'"+value,protected:true}:{text:value==null?'':String(value),protected:false};
function csvSource(raw,parseCSV){
 const rows=parseCSV(requireInput(raw)),header=rows[0],body=rows.slice(1);
 if(!header.length||header.length>MAX_COLS||body.length>MAX_ROWS)throw Error('DATA_LIMIT');
 if(header.some(x=>!x.trim())||new Set(header).size!==header.length)throw Error('INVALID_HEADERS');
 if(body.some(row=>row.length!==header.length))throw Error('IRREGULAR_ROWS');
 return {header,body};
}
function jsonSource(raw){
 let rows;try{rows=JSON.parse(requireInput(raw))}catch(e){if(e.message==='EMPTY_DATA'||e.message==='DATA_LIMIT')throw e;throw Error('INVALID_JSON')}
 if(!Array.isArray(rows)||!rows.length||rows.length>MAX_ROWS||rows.some(row=>!row||Array.isArray(row)||typeof row!=='object'))throw Error('FLAT_ARRAY_REQUIRED');
 const header=[...new Set(rows.flatMap(row=>Object.keys(row)))];
 if(!header.length||header.length>MAX_COLS||header.some(x=>!x.trim()))throw Error('INVALID_HEADERS');
 if(rows.some(row=>Object.values(row).some(value=>value!==null&&(typeof value==='object'||typeof value==='number'&&!Number.isFinite(value)))))throw Error('FLAT_ARRAY_REQUIRED');
 let guarded=0,empty=0;const protect=value=>{const cell=safeCell(value);if(cell.protected)guarded++;return cell.text};
 const matrix=[header.map(protect),...rows.map(row=>header.map(key=>{const v=Object.hasOwn(row,key)?row[key]:null;if(v===null)empty++;return protect(v)}))];
 return {header,matrix,guarded,empty,rows:rows.length};
}
export function csvToJson(raw,parseCSV,lang='en'){
 const {header,body}=csvSource(raw,parseCSV);
 const content=boundOutput(JSON.stringify(body.map(row=>Object.fromEntries(header.map((key,i)=>[key,row[i]]))),null,2));
 return {text:ar(lang)?'تم تحويل '+body.length+' صفاً و'+header.length+' عموداً إلى JSON. جميع قيم الخلايا نصوص كما وردت في الملف.':'Converted '+body.length+' rows and '+header.length+' columns to JSON. All cells remain input strings.',file:{name:'nova-converted.json',type:'application/json',content}};
}
export function jsonToCsv(raw,lang='en'){
 const {matrix,guarded,empty,rows,header}=jsonSource(raw);
 const content=boundOutput(matrix.map(row=>row.map(csvCell).join(',')).join('\r\n'));
 return {text:ar(lang)?'تم تحويل '+rows+' صفاً و'+header.length+' عموداً إلى CSV. الخلايا الفارغة من مفاتيح مفقودة أو null: '+empty+'. نصوص حُميت من تفسيرها كمعادلات: '+guarded+'.':'Converted '+rows+' rows and '+header.length+' columns to CSV. Missing/null values exported blank: '+empty+'. Text cells prefixed to avoid formula interpretation: '+guarded+'.',file:{name:'nova-converted.csv',type:'text/csv',content}};
}
export function verifyDataArtifact(tool,raw,result,parseCSV){
 if(!result?.file||typeof result.file.content!=='string'||result.file.content.length>MAX_OUTPUT)return false;
 try{
  if(tool==='csv-to-json'){
   const {header,body}=csvSource(raw,parseCSV),data=JSON.parse(result.file.content);
   return Array.isArray(data)&&data.length===body.length&&data.every((row,i)=>row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).length===header.length&&header.every((key,j)=>Object.hasOwn(row,key)&&row[key]===body[i][j]));
  }
  if(tool==='json-to-csv'){
   const {matrix}=jsonSource(raw),actual=parseCSV(result.file.content,',');
   return actual.length===matrix.length&&actual.every((row,i)=>row.length===matrix[i].length&&row.every((value,j)=>value===matrix[i][j]));
  }
 }catch{return false}
 return false;
}

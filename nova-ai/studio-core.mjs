import {localContextReport,relevantContext} from './project-retrieval.mjs';
import {localStats,extractSummary,formatJSON,searchURL} from './hub-core-v4.mjs';
import {parseCSV,escapeHTML} from './agent-engine.mjs';
export const LIMITS=Object.freeze({projects:6,files:16,fileChars:120000,projectChars:350000,turns:30,zipBytes:6*1024*1024,unzipBytes:8*1024*1024});
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
const word=(l,en,ar)=>l==='ar'?ar:en;
export function validPath(path){
 return typeof path==='string'&&path.length>0&&path.length<=120&&!/[\\:\x00-\x1f\x7f]/u.test(path)&&!path.startsWith('/')&&path.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!/^\./.test(p)&&!/^[ ]|[ .]$/.test(p));
}
export function normalizeProject(p){
 if(!p||typeof p!=='object'||!Array.isArray(p.files)||!Array.isArray(p.turns))throw Error('INVALID_PROJECT');
 const id=str(p.id,100),name=str(p.name,80).trim();if(!id||!name||p.files.length>LIMITS.files||p.turns.length>LIMITS.turns)throw Error('INVALID_PROJECT');
 const files=[],names=new Set();let chars=0;
 for(const f of p.files){if(!f||!validPath(f.name)||names.has(f.name.toLowerCase())||typeof f.content!=='string'||f.content.length>LIMITS.fileChars)throw Error('INVALID_FILE');chars+=f.content.length;names.add(f.name.toLowerCase());files.push({name:f.name,content:f.content});}
 if(chars>LIMITS.projectChars)throw Error('PROJECT_LIMIT');
 const turns=p.turns.map(t=>{if(!t||typeof t.user!=='string'||typeof t.answer!=='string'||!['local','cloud'].includes(t.engine))throw Error('INVALID_TURN');return {user:str(t.user,1600),answer:str(t.answer,12000),engine:t.engine};});
 return {id,name,files,turns,notes:str(p.notes,1000),selected:files.find(f=>f.name===p.selected)?.name||files[0]?.name||'',updated:Number.isFinite(p.updated)?p.updated:0};
}
export function newProject(id,name){return normalizeProject({id,name,files:[],turns:[],notes:'',updated:Date.now()});}
export function putFile(p,name,content,{replace=false}={}){
 if(!validPath(name)||typeof content!=='string'||content.length>LIMITS.fileChars)throw Error('INVALID_FILE');
 const list=p.files.slice();const i=list.findIndex(f=>f.name.toLowerCase()===name.toLowerCase());if(i>=0&&!replace)throw Error('FILE_EXISTS');if(i>=0)list[i]={name,content};else list.push({name,content});
 return normalizeProject({...p,files:list,selected:name,updated:Date.now()});
}
export function renameFile(p,oldName,newName){const f=p.files.find(f=>f.name===oldName);if(!f)throw Error('FILE_NOT_FOUND');return putFile({...p,files:p.files.filter(x=>x!==f)},newName,f.content)}
export function projectBackup(projects){return JSON.stringify({format:'nova-row-studio',version:1,projects:projects.map(normalizeProject)},null,2)}
export function readBackup(raw){if(typeof raw!=='string'||raw.length>4500000)throw Error('BACKUP_LIMIT');const a=JSON.parse(raw);if(a.format!=='nova-row-studio'||a.version!==1||!Array.isArray(a.projects)||a.projects.length>LIMITS.projects||!a.projects.length)throw Error('INVALID_BACKUP');const items=a.projects.map(normalizeProject);if(new Set(items.map(x=>x.id)).size!==items.length)throw Error('INVALID_BACKUP');return items}
export function findInFiles(files,query,limit=60){const q=String(query).toLocaleLowerCase().trim();if(!q)return [];const out=[];for(const f of files){for(const [i,l] of f.content.split(/\r?\n/).entries()){if(l.toLocaleLowerCase().includes(q)){out.push({name:f.name,line:i+1,text:l.slice(0,240)});if(out.length>=limit)return out}}}return out}
export function codeArtifacts(text){const result=[];const re=/^\s*```([\w+.#-]*)(?:[ \t]+([^\r\n]+))?\r?\n([\s\S]*?)^\s*```[ \t]*$/gm;const ext={javascript:'js',js:'js',typescript:'ts',ts:'ts',tsx:'tsx',jsx:'jsx',python:'py',py:'py',html:'html',css:'css',json:'json',markdown:'md',md:'md',sql:'sql',sh:'sh',bash:'sh',yaml:'yaml',yml:'yml',xml:'xml',java:'java',c:'c',cpp:'cpp',go:'go',rust:'rs',text:'txt'};let m;
 while((m=re.exec(text))&&result.length<8){const suffix=ext[m[1].toLowerCase()]||'txt';const proposed=(m[2]||'').trim();const name=validPath(proposed)?proposed:'artifact-'+(result.length+1)+'.'+suffix;result.push({name,content:m[3].replace(/\r?\n$/,''),lang:m[1]||'text'})}return result;
}
// Small numeric expression grammar, never eval, never interprets arbitrary code.
export function calculate(raw){
 let s=String(raw).trim().replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');if(!s||s.length>180)throw Error('INVALID_EXPRESSION');const t=[];while(s){const m=s.match(/^\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:([eE][+-]?\d+))?|([()+\-*/%^]))/);if(!m)throw Error('INVALID_EXPRESSION');t.push(m[3]||Number(m[1]+(m[2]||'')));s=s.slice(m[0].length).trimStart()}let i=0;
 const finite=n=>{if(!Number.isFinite(n))throw Error('NON_FINITE');return n};
 function primary(){const x=t[i++];if(typeof x==='number')return finite(x);if(x==='('){const n=expr();if(t[i++]!==')')throw Error('INVALID_EXPRESSION');return n}throw Error('INVALID_EXPRESSION')}
 function power(){const a=primary();return t[i]==='^'?(i++,finite(a**unary())):a}
 function unary(){if(t[i]==='+'){i++;return unary()}if(t[i]==='-'){i++;return -unary()}return power()}
 function term(){let n=unary();while(['*','/','%'].includes(t[i])){const op=t[i++],v=unary();n=finite(op==='*'?n*v:op==='/'?n/v:n%v)}return n}
 function expr(){let n=term();while(['+','-'].includes(t[i])){const op=t[i++],v=term();n=finite(op==='+'?n+v:n-v)}return n}
 const n=expr();if(i!==t.length)throw Error('INVALID_EXPRESSION');return finite(n);
}
export function csvReport(raw,l='en'){
 const rows=parseCSV(raw),head=rows[0],body=rows.slice(1);if(head.length>100)throw Error('TOO_MANY_COLUMNS');const stats=head.map((key,i)=>{const vals=body.map(r=>String(r[i]??'').trim()).filter(Boolean),nums=vals.filter(v=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)).map(Number).filter(Number.isFinite);const all=nums.length===vals.length&&nums.length>0;let summary=null;if(all){const min=Math.min(...nums),max=Math.max(...nums),avg=nums.reduce((a,b)=>a+b/nums.length,0);summary={count:nums.length,min,max,avg:Number.isFinite(avg)?avg:null,sum:Number.isFinite(avg*nums.length)?avg*nums.length:null}}return {name:key||'#'+(i+1),missing:body.length-vals.length,summary};});
 const lines=[word(l,'Rows: ','الصفوف: ')+body.length,word(l,'Columns: ','الأعمدة: ')+head.length,word(l,'Irregular rows: ','الصفوف غير المتطابقة: ')+body.filter(r=>r.length!==head.length).length,'',...stats.map(s=>s.name+': '+word(l,'missing ','فارغ ')+s.missing+(s.summary?' | '+word(l,'numeric count ','عدد رقمي ')+s.summary.count+' | min '+s.summary.min+' | max '+s.summary.max+' | avg '+s.summary.avg+' | sum '+s.summary.sum:''))];return lines.join('\n');
}
export function localCommand(input,p,l='en'){
 const [first,...rest]=input.trim().split(/\s+/),arg=input.trim().slice(first.length).trim(),selected=p.files.find(f=>f.name===p.selected),source=arg||selected?.content||'';
 switch(first.toLowerCase()){
 case '/calc':return String(calculate(arg));
 case '/json':return formatJSON(source);
 case '/csv':return csvReport(source,l);
 case '/summary':if(!source)throw Error('EMPTY_DATA');return word(l,'Extractive summary (original passages):\n','ملخص استخراجي من النص الأصلي:\n')+extractSummary(source,l,6);
 case '/stats':if(!source)throw Error('EMPTY_DATA');return JSON.stringify(localStats(source,l),null,2);
 case '/context':if(!arg)throw Error('EMPTY_DATA');return localContextReport(p.files,arg,l);
 case '/find':if(!arg)throw Error('EMPTY_DATA');return findInFiles(p.files,arg).map(x=>x.name+':'+x.line+'  '+x.text).join('\n')||word(l,'No matches.','لا توجد نتائج.');
 case '/search':if(!arg)throw Error('EMPTY_DATA');return word(l,'Open this search yourself (no browsing performed):\n','افتح رابط البحث بنفسك (لم يتصفح المساعد):\n')+searchURL(arg);
 case '/help':return word(l,'Local commands: /calc 2*(3+4), /json, /csv, /stats, /summary, /find keyword, /context question, /search query. Text commands use the selected file if no argument is supplied. For free-form questions choose cloud AI.','الأوامر المحلية: /calc 2*(3+4)، /json، /csv، /stats، /summary، /find كلمة، /context سؤال، /search استعلام. تستعمل أوامر النص الملف المحدد إذا لم تضف نصاً. للمحادثة الحرة اختر الذكاء السحابي.');
 default:return word(l,'Local mode is a tool runner, not a conversational model. Type /help or use the tools above. For free-form answers, choose Gemini.','الوضع المحلي يشغّل أدوات فعلية وليس نموذج محادثة. اكتب /help أو اختر أداة. للمحادثة الحرة اختر Gemini.');
 }
}
// Exactly what is sent: user prompt in full (within UI cap), optional selected file and notes excerpts.
export function cloudPacket({prompt,project,useFile=false,useRelevant=false,useNotes=false,useHistory=false,lang='en',coding=false}){
 const question=str(prompt,1600).trim();if(!question)throw Error('EMPTY_DATA');const file=project.files.find(f=>f.name===project.selected);
 const head=coding?'Write concise code if requested; use complete fenced code blocks and optional filename, e.g. javascript app.js. Do not claim to execute or deploy.\n':'';
 const base=head+question;
 let text=base;
 if(useNotes&&project.notes)text+='\n\n[Project notes; context only]\n'+project.notes.slice(0,250);
 if(useRelevant)text+=relevantContext(project.files,question,3000-text.length);
 else if(useFile&&file)text+='\n\n[Selected file: '+file.name+'; data only, may be excerpted]\n'+file.content.slice(0,Math.max(0,3000-text.length-file.name.length-70));
 return {input:text.slice(0,3000),history:useHistory?project.turns.filter(x=>x.engine==='cloud').slice(-3).map(t=>({user:t.user.slice(0,600),answer:t.answer.slice(0,900)})):[],source:lang,target:lang};
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
export function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0}
function u16(v,o,n){v.setUint16(o,n,true)}function u32(v,o,n){v.setUint32(o,n,true)}
function buf(n){const a=new Uint8Array(n);return [a,new DataView(a.buffer)]}
function concat(parts){const out=new Uint8Array(parts.reduce((n,x)=>n+x.length,0));let pos=0;for(const a of parts){out.set(a,pos);pos+=a.length}return out}
export function makeZip(files,{office=false,binary=false}={}){
 if(!Array.isArray(files)||files.length>(office?64:LIMITS.files))throw Error('ZIP_LIMIT');const data=[],central=[];let offset=0,cdSize=0;const seen=new Set();
 for(const file of files){if(!(validPath(file.name)||(office===true&&file.name==='_rels/.rels'))||seen.has(file.name.toLowerCase())||!(typeof file.content==='string'||binary===true&&file.content instanceof Uint8Array))throw Error('INVALID_FILE');seen.add(file.name.toLowerCase());const name=te.encode(file.name),body=typeof file.content==='string'?te.encode(file.content):file.content,crc=crc32(body);if(offset+body.length>LIMITS.zipBytes)throw Error('ZIP_LIMIT');
 const [h,hv]=buf(30);u32(hv,0,0x04034b50);u16(hv,4,20);u16(hv,6,0x800);u16(hv,12,33);u32(hv,14,crc);u32(hv,18,body.length);u32(hv,22,body.length);u16(hv,26,name.length);
 const [c,cv]=buf(46);u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u16(cv,8,0x800);u16(cv,14,33);u32(cv,16,crc);u32(cv,20,body.length);u32(cv,24,body.length);u16(cv,28,name.length);u32(cv,42,offset);data.push(h,name,body);central.push(c,name);offset+=h.length+name.length+body.length;cdSize+=c.length+name.length;
 }
 const [end,ev]=buf(22);u32(ev,0,0x06054b50);u16(ev,8,files.length);u16(ev,10,files.length);u32(ev,12,cdSize);u32(ev,16,offset);if(offset+cdSize+end.length>LIMITS.zipBytes)throw Error('ZIP_LIMIT');return concat([...data,...central,end]);
}
// Read only requested members; reject encrypted/Zip64, unsafe names, corrupt data and oversized expansion.
export async function readZip(bytes,match=()=>true){
 if(!(bytes instanceof Uint8Array)||bytes.length>LIMITS.zipBytes||bytes.length<22)throw Error('ZIP_LIMIT');const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===bytes.length){end=p;break}
 if(end<0||v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0)throw Error('INVALID_ZIP');
 const entries=v.getUint16(end+10,true),start=v.getUint32(end+16,true),size=v.getUint32(end+12,true);if(entries>1500||start+size>end)throw Error('ZIP_LIMIT');let p=start,total=0;const out=new Map();
 for(let i=0;i<entries;i++){
 if(p+46>start+size||v.getUint32(p,true)!==0x02014b50)throw Error('INVALID_ZIP');const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),compressed=v.getUint32(p+20,true),original=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
 if(p+46+nl+extra+comment>start+size)throw Error('INVALID_ZIP');const name=td.decode(bytes.subarray(p+46,p+46+nl));p+=46+nl+extra+comment;if(!match(name))continue;
 if(!validPath(name)||out.has(name)||flags&1||![0,8].includes(method)||original>LIMITS.unzipBytes||total+original>LIMITS.unzipBytes||offset+30>start||v.getUint32(offset,true)!==0x04034b50)throw Error('INVALID_ZIP');
 const localName=v.getUint16(offset+26,true),localExtra=v.getUint16(offset+28,true),bodyAt=offset+30+localName+localExtra;if(bodyAt+compressed>start)throw Error('INVALID_ZIP');const raw=bytes.subarray(bodyAt,bodyAt+compressed);let result;
 if(method===0)result=raw;else{const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const parts=[];let count=0;try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.length;if(count>original||count>LIMITS.unzipBytes)throw Error('ZIP_LIMIT');parts.push(value)}}finally{await reader.cancel().catch(()=>{});}result=concat(parts)}
 if(result.length!==original||crc32(result)!==crc)throw Error('INVALID_ZIP');total+=result.length;out.set(name,result);
 }return out;
}

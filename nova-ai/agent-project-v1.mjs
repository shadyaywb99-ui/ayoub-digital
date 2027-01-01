import {readZip,LIMITS,validPath} from './studio-core.mjs';
import {retrieveProject,localContextReport} from './project-retrieval.mjs';
const utf=new TextDecoder('utf-8',{fatal:true});
const PROJECT_INPUT_BYTES=12*1024*1024,MAX_DIFF_LINES=500;
export const PROJECT_LIMITS=Object.freeze({files:16,fileChars:120000,totalChars:350000});
const TEXT=/\.(?:txt|md|markdown|csv|tsv|json|jsonl|xml|html?|js|mjs|cjs|jsx|ts|tsx|py|css|scss|sql|java|kt|go|rs|c|h|cpp|hpp|cs|php|rb|sh|yaml|yml|toml|ini|cfg|vue|svelte|graphql|rst|log)$/i;
const OFFICE=/\.(?:docx|xlsx|pptx|odt|odp)$/i;
const excluded=/^(?:node_modules|vendor|dist|build|coverage|__pycache__|\.git|\.env(?:\..*)?|secrets?(?:\..*)?|credentials?(?:\..*)?|service[-_]?account(?:\..*)?|id_(?:rsa|ed25519)|package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i;
export function isProjectTextPath(path){
 return validPath(path)&&!path.split('/').some(s=>excluded.test(s))&&(TEXT.test(path)||/(?:^|\/)(?:README|LICENSE|Makefile|Dockerfile)$/i.test(path));
}
export function normalizeProjectFiles(files){
 if(!Array.isArray(files)||files.length>PROJECT_LIMITS.files)throw Error('PROJECT_LIMIT');
 const names=new Set();let total=0;
 return files.map(f=>{
  if(!f||!isProjectTextPath(f.name)||typeof f.content!=='string'||f.content.length>PROJECT_LIMITS.fileChars||/[\x00]/.test(f.content)||names.has(f.name.toLowerCase()))throw Error('PROJECT_FILE_INVALID');
  names.add(f.name.toLowerCase());total+=f.content.length;if(total>PROJECT_LIMITS.totalChars)throw Error('PROJECT_LIMIT');
  return {name:f.name,content:f.content};
 });
}
export async function readProjectArchive(bytes){
 let count=0;
 const parts=await readZip(bytes,k=>{
  if(k.startsWith('/')||k.includes('\\')||k.split('/').includes('..')||/[\x00-\x1f]/.test(k))throw Error('PROJECT_FILE_INVALID');
  if(!isProjectTextPath(k))return false;
  if(++count>PROJECT_LIMITS.files)throw Error('PROJECT_LIMIT');
  return true;
 });
 const files=[...parts].map(([name,value])=>({name,content:utf.decode(value)}));
 if(!files.length)throw Error('PROJECT_EMPTY');
 return normalizeProjectFiles(files);
}
export async function readProjectUploads(list,{lang='en',readOffice}={}){
 const incoming=Array.from(list||[]);
 if(!incoming.length||incoming.length>PROJECT_LIMITS.files||incoming.reduce((sum,f)=>sum+f.size,0)>PROJECT_INPUT_BYTES)throw Error('PROJECT_LIMIT');
 let result=[];
 for(const f of incoming){
  if(typeof f.name!=='string'||!validPath(f.name)||f.name.includes('/')||excluded.test(f.name))throw Error('PROJECT_FILE_INVALID');
  const bytes=new Uint8Array(await f.arrayBuffer());
  if(/\.zip$/i.test(f.name)){
   result.push(...await readProjectArchive(bytes));
  }else if(OFFICE.test(f.name)){
   if(bytes.length>LIMITS.zipBytes||typeof readOffice!=='function')throw Error('PROJECT_FILE_INVALID');
   const entries=await readOffice(f.name,bytes,lang);
   result.push(...entries.map(e=>({name:f.name+'/'+e.name,content:e.content})));
  }else{
   if(!isProjectTextPath(f.name)||bytes.length>262144)throw Error('PROJECT_FILE_INVALID');
   result.push({name:f.name,content:utf.decode(bytes)});
  }
  result=normalizeProjectFiles(result);
 }
 return result;
}
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
export function projectLookup(files,goal,lang='en'){
 const safe=normalizeProjectFiles(files);if(!safe.length)throw Error('PROJECT_EMPTY');
 const hits=retrieveProject(safe,goal);
 const text=localContextReport(safe,goal,lang);
 return {text,file:{name:'nova-project-evidence.md',type:'text/markdown',content:text},hits:hits.map(({name,line,text})=>({name,line,text}))};
}
// Static signals only; not a compiler or vulnerability scan. Never executes code.
export function projectAudit(files,lang='en'){
 const safe=normalizeProjectFiles(files);if(!safe.length)throw Error('PROJECT_EMPTY');
 const available=new Set(safe.map(f=>f.name)),signals=[];let totalLines=0,unresolved=0,markers=0;
 function resolve(from,spec){
  const seg=from.split('/').slice(0,-1);
  for(const p of spec.split('/')){if(!p||p==='.')continue;if(p==='..'){if(!seg.length)return null;seg.pop()}else seg.push(p)}
  const base=seg.join('/');if(!base)return null;
  const exts=['.js','.mjs','.cjs','.ts','.tsx','.jsx','.json','.css','.vue','.svelte','.html'];
  return [base,...exts.map(e=>base+e),...exts.map(e=>base+'/index'+e)].find(p=>available.has(p))||null;
 }
 const list=safe.map(f=>{
  const lines=f.content.split(/\r?\n/);totalLines+=lines.length;
  for(let i=0;i<lines.length;i++){
   const line=lines[i];if(/\b(?:TODO|FIXME|HACK)\b/i.test(line)){markers++;if(signals.length<80)signals.push('['+f.name+':L'+(i+1)+'] TODO/FIXME/HACK')}
   if(!/\.(?:js|mjs|cjs|jsx|ts|tsx|vue|svelte)$/i.test(f.name))continue;
   const re=/(?:\b(?:import|export)\s+(?:[^;'"]*?\s+from\s*)?|\b(?:import|require)\s*\(\s*)['"](\.{1,2}\/[^'"\s]+)['"]/g;
   for(const hit of line.matchAll(re)){
    const spec=hit[1];if(!resolve(f.name,spec)){unresolved++;if(signals.length<80)signals.push('['+f.name+':L'+(i+1)+'] '+tr(lang,'Relative import not in attached files','استيراد نسبي غير موجود ضمن المرفقات')+': '+spec.slice(0,120))}
   }
  }
  return '- '+f.name+' · '+lines.length+' '+tr(lang,'lines','سطر');
 });
 const text=[tr(lang,'Static project inventory — no files executed. Findings are heuristic; missing references may simply be outside the attached set.','جرد ثابت للمشروع — لم تُشغّل الملفات. الملاحظات احتمالية؛ قد تكون المراجع الناقصة خارج الملفات المرفقة.'),tr(lang,'Files: ','الملفات: ')+safe.length+' · '+tr(lang,'Lines: ','الأسطر: ')+totalLines,tr(lang,'TODO markers: ','علامات TODO: ')+markers+' · '+tr(lang,'Relative imports not attached: ','استيرادات نسبية غير مرفقة: ')+unresolved,'',...list,'',...signals,...(markers+unresolved>signals.length?[tr(lang,'Additional matches omitted (80 displayed).','ملاحظات إضافية لم تُعرض (حد العرض 80).')]:[])].join('\n');
 return {text,file:{name:'nova-project-audit.md',type:'text/markdown',content:text}};
}
export function compareProjectFiles(files,lang='en'){
 const safe=normalizeProjectFiles(files);if(safe.length!==2)throw Error('PROJECT_COMPARE_TWO');
 const [a,b]=safe,al=a.content.replace(/\r\n/g,'\n').split('\n'),bl=b.content.replace(/\r\n/g,'\n').split('\n');
 if(al.length>MAX_DIFF_LINES||bl.length>MAX_DIFF_LINES)throw Error('PROJECT_COMPARE_LIMIT');
 const n=al.length,m=bl.length,cols=m+1,dp=new Uint16Array((n+1)*cols);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i*cols+j]=al[i]===bl[j]?1+dp[(i+1)*cols+j+1]:Math.max(dp[(i+1)*cols+j],dp[i*cols+j+1]);
 let i=0,j=0,added=0,removed=0;const rows=[];
 while(i<n||j<m){
  if(i<n&&j<m&&al[i]===bl[j]){rows.push('  '+al[i]);i++;j++}
  else if(i<n&&(j===m||dp[(i+1)*cols+j]>=dp[i*cols+j+1])){rows.push('- '+al[i++]);removed++}
  else {rows.push('+ '+bl[j++]);added++}
 }
 const header=tr(lang,'Line comparison (first attachment → second attachment). Not an apply-ready patch.','مقارنة أسطر (المرفق الأول ← المرفق الثاني). ليست رقعة قابلة للتطبيق آلياً.');
 const summary=tr(lang,'Added: ','إضافات: ')+added+' · '+tr(lang,'Removed: ','حذف: ')+removed;
 const content=['--- '+a.name,'+++ '+b.name,...rows].join('\n');if(content.length>120000)throw Error('PROJECT_COMPARE_LIMIT');
 return {text:header+'\n'+summary+'\n\n'+content.slice(0,12000)+(content.length>12000?'\n…':''),file:{name:'nova-project-comparison.txt',type:'text/plain',content:header+'\n'+summary+'\n'+content},added,removed};
}

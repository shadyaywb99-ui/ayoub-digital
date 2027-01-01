import {validChartPng} from './agent-chart-raster-v1.mjs?v=72.1';
import {codeArtifacts,makeZip,LIMITS,validPath} from './studio-core.mjs?v=56.1';
import {exportRun} from './agent-engine.mjs?v=72.1';
import {makeDocx} from './document-export.mjs';

const binaryTypes=new Map([['xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],['pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation'],['docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],['pdf','application/pdf'],['png','image/png']]);
const extensions=new Set(['txt','md','csv','tsv','json','html','css','js','mjs','ts','jsx','tsx','py','sql','xml','yaml','yml','sh','java','c','cpp','go','rs']);
// Export only existing output, never fetch or execute code, and never trust model-proposed paths.
export function resultFiles(result){
 if(!result?.result)return [];
 const value=result.result,items=[];
 // A failed JavaScript run has useful evidence even if it has no successful
 // output. Preserve only the explicitly typed, bounded report, not arbitrary
 // failed artifacts.
 const report=value.executionReport;
 if(result.tool==='js-run'&&['done','failed','cancelled'].includes(result.status)&&report?.name==='nova-execution-results.json'&&report.type==='application/json'&&typeof report.content==='string'&&report.content.length<=LIMITS.fileChars)items.push({name:report.name,content:report.content,type:report.type});
 if(result.status!=='done')return items.map((item,i)=>({name:'output-'+(i+1)+'-'+item.name,content:item.content,type:item.type}));

 const provided=[...(value.file?[value.file]:[]),...(Array.isArray(value.files)?value.files.slice(0,4):[])];
 for(const file of provided){
  if(!validPath(file?.name))continue;
  const name=file.name.split('/').pop(),ext=name.split('.').pop().toLowerCase();
  if(typeof file.content==='string'&&extensions.has(ext)&&file.content.length<=LIMITS.fileChars)items.push({name,content:file.content});
  if(file.content instanceof Uint8Array&&binaryTypes.get(ext)===file.type&&file.content.length<=LIMITS.zipBytes&&(ext!=='png'||validChartPng(file.content)))items.push({name,content:file.content,type:file.type});
 }
 if(result.tool==='ai'&&typeof value.text==='string'){
  for(const item of codeArtifacts(value.text.slice(0,LIMITS.fileChars))){
   const name=item.name.split('/').pop(),ext=name.split('.').pop().toLowerCase();
   if(extensions.has(ext)&&item.content.length<=LIMITS.fileChars)items.push({name,content:item.content});
  }
 }
 return items.map((item,i)=>({name:'output-'+(i+1)+'-'+item.name,content:item.content,type:item.type}));
}
// Text output candidates for the project import preview. Keep the relative
// paths inside one generated run/step namespace (unlike flattened ZIP names).
// Import validation is performed by prepareProjectImport, not by model text.
export function projectOutputFiles(results){
 if(!Array.isArray(results)||results.length>5)return [];
 const items=[];
 for(const [i,result] of results.entries()){
  const value=result?.result,prefix='step-'+(i+1)+'/';if(!value)continue;
  if(result.tool==='js-run'&&value.executionReport?.name==='nova-execution-results.json'&&value.executionReport.type==='application/json'&&typeof value.executionReport.content==='string'&&['done','failed','cancelled'].includes(result.status))items.push({name:prefix+value.executionReport.name,content:value.executionReport.content});
  if(result.status!=='done')continue;
  if(value.file&&typeof value.file.name==='string'&&typeof value.file.content==='string')items.push({name:prefix+value.file.name,content:value.file.content});
  if(result.tool==='ai'&&!value.patch&&typeof value.text==='string'){
   for(const file of codeArtifacts(value.text.slice(0,LIMITS.fileChars)))items.push({name:prefix+file.name,content:file.content});
  }
 }
 return items;
}
export function archiveRun(run,lang='en'){
 if(!Array.isArray(run?.results)||run.results.length>5)throw Error('INVALID_RUN');
 const files=[{name:'report.md',content:exportRun(run,lang)}];
 for(const [i,result] of run.results.entries())for(const file of resultFiles(result)){
  if(files.length>=LIMITS.files)throw Error('FILE_LIMIT');
  const name='step-'+(i+1)+'/'+file.name;if(!validPath(name))throw Error('INVALID_PATH');
  files.push({name,content:file.content});
 }
 return makeZip(files,{binary:true});
}
export function wordRun(run,lang='en'){return makeDocx('NOVA ROW Agent',exportRun(run,lang),lang);}

// A code project needs its relative paths (imports, styles and tests) intact.
// This is an archive of generated source only, not a build or execution.
export function codeProjectFiles(results){
 if(!Array.isArray(results)||results.length>5)return [];
 const items=[];const seen=new Set();let chars=0;
 for(const r of results){
  if(r?.tool!=='ai'||r.status!=='done'||r.result?.patch||typeof r.result?.text!=='string')continue;
  for(const f of codeArtifacts(r.result.text.slice(0,LIMITS.fileChars))){
   const ext=f.name.split('.').pop().toLowerCase();
   if(!validPath(f.name)||!extensions.has(ext)||seen.has(f.name.toLowerCase())||f.content.length>LIMITS.fileChars)return [];
   // Reject path/file conflicts and reserved Windows path segments.
   const key=f.name.toLowerCase();
   if(f.name.split('/').some(s=>/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)||/[<>"|?*]/.test(s))||[...seen].some(s=>s.startsWith(key+'/')||key.startsWith(s+'/')))return [];
   chars+=f.content.length;seen.add(key);items.push({name:f.name,content:f.content});
   if(items.length>LIMITS.files||chars>LIMITS.projectChars)return [];
  }
 }
 return items.length>=2?items:[];
}
export function archiveCodeProject(results){
 const files=codeProjectFiles(results);if(!files.length)throw Error('INVALID_PROJECT');
 return makeZip(files);
}

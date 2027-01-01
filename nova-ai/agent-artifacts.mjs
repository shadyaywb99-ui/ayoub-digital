import {codeArtifacts,makeZip,LIMITS,validPath} from './studio-core.mjs?v=56.1';
import {exportRun} from './agent-engine.mjs?v=61.1';
import {makeDocx} from './document-export.mjs';

const binaryTypes=new Map([['xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],['pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation'],['docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],['pdf','application/pdf']]);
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

 if(value.file&&typeof value.file.content==='string'&&validPath(value.file.name)){
  const name=value.file.name.split('/').pop();if(extensions.has(name.split('.').pop().toLowerCase())&&value.file.content.length<=LIMITS.fileChars)items.push({name,content:value.file.content});
 }
 if(value.file?.content instanceof Uint8Array&&validPath(value.file.name)){const name=value.file.name.split('/').pop(),ext=name.split('.').pop().toLowerCase();if(binaryTypes.get(ext)===value.file.type&&value.file.content.length<=LIMITS.zipBytes)items.push({name,content:value.file.content,type:value.file.type})}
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

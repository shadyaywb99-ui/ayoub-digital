import {codeArtifacts,makeZip,LIMITS,validPath} from './studio-core.mjs';
import {exportRun} from './agent-engine.mjs?v=55.1';
import {makeDocx} from './document-export.mjs';

const extensions=new Set(['txt','md','csv','tsv','json','html','css','js','mjs','ts','jsx','tsx','py','sql','xml','yaml','yml','sh','java','c','cpp','go','rs']);
// Export only existing output, never fetch or execute code, and never trust model-proposed paths.
export function resultFiles(result){
 if(result?.status!=='done'||!result.result)return [];
 const value=result.result,items=[];
 if(value.file&&typeof value.file.content==='string'&&validPath(value.file.name)){
  const name=value.file.name.split('/').pop();if(extensions.has(name.split('.').pop().toLowerCase())&&value.file.content.length<=LIMITS.fileChars)items.push({name,content:value.file.content});
 }
 if(result.tool==='ai'&&typeof value.text==='string'){
  for(const item of codeArtifacts(value.text.slice(0,LIMITS.fileChars))){
   const name=item.name.split('/').pop(),ext=name.split('.').pop().toLowerCase();
   if(extensions.has(ext)&&item.content.length<=LIMITS.fileChars)items.push({name,content:item.content});
  }
 }
 return items.map((item,i)=>({name:'output-'+(i+1)+'-'+item.name,content:item.content}));
}
export function archiveRun(run,lang='en'){
 if(!Array.isArray(run?.results)||run.results.length>5)throw Error('INVALID_RUN');
 const files=[{name:'report.md',content:exportRun(run,lang)}];
 for(const [i,result] of run.results.entries())for(const file of resultFiles(result)){
  if(files.length>=LIMITS.files)throw Error('FILE_LIMIT');
  const name='step-'+(i+1)+'/'+file.name;if(!validPath(name))throw Error('INVALID_PATH');
  files.push({name,content:file.content});
 }
 return makeZip(files);
}
export function wordRun(run,lang='en'){return makeDocx('NOVA ROW Agent',exportRun(run,lang),lang);}

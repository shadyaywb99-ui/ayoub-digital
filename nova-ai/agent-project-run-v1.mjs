import {normalizeProjectFiles} from './agent-project-v1.mjs';
import {LAB_LIMITS,safeScriptJSON} from './code-worker-core.mjs';

const JS=/\.(?:js|cjs)$/i, JSON_FILE=/\.json$/i;
export const projectRunEntries=files=>normalizeProjectFiles(files).filter(f=>JS.test(f.name)).map(f=>f.name);

// This is a local CommonJS-style convenience loader, not a security boundary.
// The result is only source text; execute it in the existing reviewed opaque worker.
function runAttached(factories,entry){
 const cache=Object.create(null),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function resolve(from,spec){
  if(typeof spec!=='string'||!/^\.{1,2}\//.test(spec)||/[\\\x00-\x1f]/.test(spec))throw Error('Only attached relative modules are supported: '+String(spec));
  const parts=from.split('/').slice(0,-1);
  for(const p of spec.split('/')){
   if(p===''||p==='.')continue;
   if(p==='..'){if(!parts.length)throw Error('Module path escapes project: '+spec);parts.pop()}
   else parts.push(p);
  }
  const base=parts.join('/');
  if(!base)throw Error('Missing attached module: '+spec);
  const candidates=[base,base+'.js',base+'.cjs',base+'.json',base+'/index.js',base+'/index.cjs',base+'/index.json'];
  const hit=candidates.find(p=>own(factories,p));
  if(!hit)throw Error('Missing attached module: '+spec+' from '+from);
  return hit;
 }
 function load(path){
  if(own(cache,path))return cache[path].exports;
  const mod={exports:{}};cache[path]=mod;
  try{factories[path].call(mod.exports,mod,mod.exports,spec=>load(resolve(path,spec)),path,path.split('/').slice(0,-1).join('/'));return mod.exports}
  catch(e){delete cache[path];throw e}
 }
 return load(entry);
}

export function prepareProjectRun(files,entry){
 const safe=normalizeProjectFiles(files);
 if(!safe.some(f=>f.name===entry&&JS.test(f.name)))throw Error('PROJECT_RUN_ENTRY');
 const included=safe.filter(f=>JS.test(f.name)||JSON_FILE.test(f.name));
 // Include every supported attached source so the review is complete. Modules execute
 // only when required. Non-JS/JSON files are not included; no dependency downloads.
 const rows=included.map(f=>{
  const key=safeScriptJSON(f.name);
  if(JSON_FILE.test(f.name)){
   try{JSON.parse(f.content)}catch{throw Error('PROJECT_RUN_JSON')}
   return '['+key+']:function(module){module.exports=JSON.parse('+safeScriptJSON(f.content)+');}';
  }
  const content=f.content.replace(/^\uFEFF/,'').replace(/^#![^\r\n]*/,'');
  return '['+key+']:function(module,exports,require,__filename,__dirname){\n'+content+'\n}';
 });
 const source='// NOVA ROW: review all attached module source before running.\nreturn ('+runAttached.toString()+')({\n'+rows.join(',\n')+'\n},'+safeScriptJSON(entry)+');';
 if(source.length>LAB_LIMITS.code)throw Error('PROJECT_RUN_LIMIT');
 return {source,entry,included:included.map(f=>f.name),omitted:safe.filter(f=>!included.includes(f)).map(f=>f.name)};
}

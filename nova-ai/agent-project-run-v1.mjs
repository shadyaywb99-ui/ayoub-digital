import {normalizeProjectFiles} from './agent-project-v1.mjs';
import {LAB_LIMITS,safeScriptJSON} from './code-worker-core.mjs';

const JS=/\.(?:js|cjs)$/i, JSON_FILE=/\.json$/i;
export const MAX_SUITE_ENTRIES=8;
export const projectRunEntries=files=>normalizeProjectFiles(files).filter(f=>JS.test(f.name)).map(f=>f.name);
// Recognize conventional test filenames/directories without running arbitrary source.
export const projectTestEntries=files=>projectRunEntries(files).filter(name=>/(?:^|\/)(?:test|tests|__tests__|spec|specs)\//i.test(name)||/(?:^|[/.])(?:test|spec)\.(?:js|cjs)$/i.test(name));


// This is a local CommonJS-style convenience loader, not a security boundary.
// The result is only source text; execute it in the existing reviewed opaque worker.
function runAttached(factories,entry,testForFile){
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
  try{factories[path].call(mod.exports,mod,mod.exports,spec=>load(resolve(path,spec)),path,path.split('/').slice(0,-1).join('/'),testForFile?testForFile(path):test);return mod.exports}
  catch(e){delete cache[path];throw e}
 }
 return load(entry);
}

// Each entry receives a fresh module cache. The existing worker supplies the
// actual test callbacks and assertions. Failures are registered as diagnostics,
// not counted as successful tests; other entries can still be attempted.
async function runSuite(factories,entries,runOne,testFn){
 const loaded=[];
 for(const entry of entries){
  const pending=[];let registered=0;
  const label=path=>path.length>58?'…'+path.slice(-57):path;
  const register=path=>(name,fn)=>{
   registered++;
   const promise=testFn(label(path)+' :: '+String(name).slice(0,39),fn);
   pending.push(promise);return promise;
  };
  try{
   runOne(factories,entry,register);
   if(!registered)register(entry)('no tests registered',()=>{throw Error('Entry must call test(name, callback)')});
   loaded.push(entry);
  }catch(error){register(entry)('entry loading failed',()=>{throw error})}
  await Promise.all(pending);
 }
 return {attempted:entries,loaded};
}
function buildProjectRun(files,entries,suite){
 const safe=normalizeProjectFiles(files);
 const valid=safe.filter(f=>JS.test(f.name)).map(f=>f.name);
 if(!Array.isArray(entries)||!entries.length||entries.length>MAX_SUITE_ENTRIES||new Set(entries).size!==entries.length||entries.some(entry=>!valid.includes(entry)))throw Error('PROJECT_RUN_ENTRY');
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
  return '['+key+']:function(module,exports,require,__filename,__dirname,test){\n'+content+'\n}';
 });
 const factorySource='{\n'+rows.join(',\n')+'\n}';
 const source='// NOVA ROW: review all attached module source before running.\n'+(suite?'return await ('+runSuite.toString()+')('+factorySource+','+safeScriptJSON(entries)+',('+runAttached.toString()+'),test);':'return ('+runAttached.toString()+')('+factorySource+','+safeScriptJSON(entries[0])+');');
 if(source.length>LAB_LIMITS.code)throw Error('PROJECT_RUN_LIMIT');
 return {source,entry:suite?null:entries[0],entries:[...entries],included:included.map(f=>f.name),omitted:safe.filter(f=>!included.includes(f)).map(f=>f.name)};
}
export function prepareProjectRun(files,entry){return buildProjectRun(files,[entry],false)}
export function prepareProjectSuite(files){
 const entries=projectTestEntries(files);
 if(entries.length>MAX_SUITE_ENTRIES)throw Error('PROJECT_SUITE_LIMIT');
 if(!entries.length)throw Error('PROJECT_SUITE_EMPTY');
 return buildProjectRun(files,entries,true);
}

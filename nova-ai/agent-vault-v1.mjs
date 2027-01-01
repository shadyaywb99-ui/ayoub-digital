import {validChartPng} from './agent-chart-raster-v1.mjs?v=72.1';
// Device-only, bounded storage of explicit OUTPUT artifacts, not attachments,
// tokens or project memory. Session retention is independent of disk opt-in.
export const VAULT_KEY='nova-agent-output-vault-v1';
const MAX_DISK=1400000,MAX_SESSION=12*1024*1024,MAX_FILES=20,MAX_TURNS=48,MAX_FILE=6*1024*1024;
const binaryTypes={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',pdf:'application/pdf',png:'image/png'};
const textTypes=new Set('txt md csv tsv json html css js mjs ts jsx tsx py sql xml yaml yml sh java c cpp go rs'.split(' '));
const validId=s=>typeof s==='string'&&s.length>0&&s.length<=80;
function normalizeFile(f){
 if(!f||typeof f.name!=='string'||f.name.length>150||/[\/\\:\x00-\x1f\x7f]/u.test(f.name)||f.name.startsWith('.')||!f.name.trim())return null;
 const ext=f.name.split('.').pop().toLowerCase();
 if(typeof f.content==='string'&&textTypes.has(ext)&&f.content.length<=120000)return {name:f.name,content:f.content,html:ext==='html'};
 if(f.content instanceof Uint8Array&&Object.hasOwn(binaryTypes,ext)&&f.type===binaryTypes[ext]&&f.content.byteLength<=MAX_FILE&&(ext!=='png'||validChartPng(f.content)))return {name:f.name,type:f.type,content:f.content.slice(),html:false};
 return null;
}
const size=f=>typeof f.content==='string'?new TextEncoder().encode(f.content).length:f.content.byteLength;
function encode(file){
 if(typeof file.content==='string')return {name:file.name,text:file.content};
 let s='';for(let i=0;i<file.content.length;i+=8192)s+=String.fromCharCode(...file.content.subarray(i,i+8192));
 return {name:file.name,type:file.type,base64:btoa(s)};
}
function decode(f){
 if(!f||typeof f!=='object')return null;
 if(typeof f.text==='string')return normalizeFile({name:f.name,content:f.text});
 if(typeof f.base64!=='string'||f.base64.length>MAX_DISK)return null;
 try{return normalizeFile({name:f.name,type:f.type,content:Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0))})}catch{return null}
}
function normalizeRecord(r){
 if(!r||!validId(r.thread)||!validId(r.turn)||!Array.isArray(r.files))return null;
 const files=r.files.slice(0,MAX_FILES).map(normalizeFile).filter(Boolean);
 if(!files.length)return null;
 return {thread:r.thread,turn:r.turn,files};
}
const same=(a,b)=>a.thread===b.thread&&a.turn===b.turn;
function trim(records,limit){
 const out=[];let total=0;
 for(const r of records){const n=r.files.reduce((sum,f)=>sum+size(f),0);if(total+n>limit||out.some(x=>same(x,r)))continue;out.push(r);total+=n;if(out.length>=MAX_TURNS)break}return out;
}
export function loadVault(raw){
 if(typeof raw!=='string'||raw.length>MAX_DISK)return [];
 try{const parsed=JSON.parse(raw);if(!Array.isArray(parsed))return [];
  return trim(parsed.slice(0,MAX_TURNS).map(r=>normalizeRecord({thread:r?.thread,turn:r?.turn,files:Array.isArray(r?.files)?r.files.slice(0,MAX_FILES).map(decode).filter(Boolean):[]})).filter(Boolean),MAX_SESSION);
 }catch{return []}
}
export function createOutputVault({read=()=>null,write=()=>false,erase=()=>false}={}){
 let disk=loadVault(read()),session=[];
 function remember(thread,turn,files){
  const r=normalizeRecord({thread,turn,files});if(!r)return false;
  session=trim([r,...session.filter(x=>!same(x,r))],MAX_SESSION);
  return session.some(x=>same(x,r));
 }
 function get(thread,turn){const r=[...session,...disk].find(x=>x.thread===thread&&x.turn===turn);return r?r.files.map(normalizeFile):[]}
 // Persist only artifacts from chats explicitly saved by the user. Reclaim
 // stale entries and retain newer complete turns rather than partial files.
 function persist(threads,threadId){
  const allowed=new Set(threads.flatMap(t=>t.turns.map(turn=>JSON.stringify([t.id,turn.id]))));
  const key=r=>JSON.stringify([r.thread,r.turn]);
  const candidates=[...session.filter(r=>r.thread===threadId),...disk].filter(r=>allowed.has(key(r)));
  const selected=[],encoded=[];let skipped=0;
  for(const r of candidates){
   if(selected.some(x=>same(x,r)))continue;
   if(r.files.reduce((n,f)=>n+size(f),0)>MAX_DISK){skipped++;continue}
   const item={thread:r.thread,turn:r.turn,files:r.files.map(encode)};
   if(JSON.stringify([...encoded,item]).length>MAX_DISK||selected.length>=MAX_TURNS){skipped++;continue}
   selected.push(r);encoded.push(item);
  }
  if(!write(JSON.stringify(encoded)))return {ok:false,skipped};
  disk=selected;return {ok:true,skipped};
 }
 function clearSaved(){if(!erase())return false;disk=[];return true}
 function clear(){session=[];return clearSaved()}
 return {remember,get,persist,clearSaved,clear};
}

// Device-local conversation history. Raw attachments, authentication, and
// project notes are never persisted here; outputs may themselves contain user data.
export const THREAD_LIMIT=12,TURN_LIMIT=8;
const clip=(v,n)=>typeof v==='string'?v.slice(0,n):'';
export function newThread(id){return {id:String(id).slice(0,80),title:'',turns:[]}}
export function snapshotTurn(run){
 if(!run?.finished||typeof run.goal!=='string'||!run.goal.trim()||!Array.isArray(run.results))return null;
 return {id:clip(run.turnId,80),goal:clip(run.goal,1600),results:run.results.filter(r=>r&&['done','failed','cancelled'].includes(r.status)).slice(0,5).map(r=>({tool:clip(r.tool,80),status:r.status,text:clip(r.result?.text||r.error,4000)}))};
}
export function normalizeThread(v){
 if(!v||typeof v.id!=='string'||!v.id||!Array.isArray(v.turns))return null;
 const turns=v.turns.filter(t=>t&&typeof t.id==='string'&&t.id&&typeof t.goal==='string'&&t.goal.trim()&&Array.isArray(t.results)).slice(-TURN_LIMIT).map(t=>({id:clip(t.id,80),goal:clip(t.goal,1600),results:t.results.filter(r=>r&&['done','failed','cancelled'].includes(r.status)).slice(0,5).map(r=>({tool:clip(r.tool,80),status:r.status,text:clip(r.text,4000)}))}));
 return {id:clip(v.id,80),title:clip(v.title,90)||clip(turns[0]?.goal,90),turns};
}
export function addTurn(thread,run){
 const t=normalizeThread(thread),turn=snapshotTurn(run);
 if(!t||!turn||!turn.id)return t||thread;
 const turns=t.turns.filter(x=>x.id!==turn.id);
 return {...t,title:t.title||clip(turn.goal,90),turns:[...turns,turn].slice(-TURN_LIMIT)};
}
export function listThreads(value){
 if(!Array.isArray(value))return [];
 const seen=new Set(),out=[];
 for(const raw of value){const t=normalizeThread(raw);if(!t?.turns.length||seen.has(t.id))continue;seen.add(t.id);out.push(t);if(out.length>=THREAD_LIMIT)break}
 return out;
}
export function upsertThread(value,thread){
 const t=normalizeThread(thread);if(!t?.turns.length)return listThreads(value);
 return [t,...listThreads(value).filter(x=>x.id!==t.id)].slice(0,THREAD_LIMIT);
}
// An explicitly consented cloud request receives only recent goal/output excerpts.
export function threadExcerpt(thread){
 const turns=normalizeThread(thread)?.turns||[];
 return turns.slice(-3).map(t=>t.goal.slice(0,180)+'\n'+t.results.slice(-2).map(r=>r.tool+' ['+r.status+']: '+r.text.slice(0,180)).join('\n')).join('\n---\n').slice(-650);
}

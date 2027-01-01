import {retrievalTerms} from './project-retrieval.mjs';
// Device-local conversation history. Raw attachments, authentication, and
// project notes are never persisted here; outputs may themselves contain user data.
export const THREAD_LIMIT=12,TURN_LIMIT=24;
const MAX_THREAD_CHARS=160000;
const clip=(v,n)=>typeof v==='string'?v.slice(0,n):'';
export function newThread(id){return {id:String(id).slice(0,80),title:'',turns:[]}}
export function snapshotTurn(run){
 if(!run?.finished||typeof run.goal!=='string'||!run.goal.trim()||!Array.isArray(run.results))return null;
 if(run.memoryCommand===true)return {id:clip(run.turnId,80),goal:run.lang==='ar'?'إدارة التفضيلات المحفوظة':'Manage saved preferences',results:[{tool:'device-memory',status:run.results[0]?.status==='failed'?'failed':'done',text:run.lang==='ar'?'تمت معالجة أمر الذاكرة؛ لا يُحفظ نص التفضيل في سجل المحادثة.':'Memory command processed; preference text is not retained in the chat log.'}]};
 return {id:clip(run.turnId,80),goal:clip(run.goal,1600),results:run.results.filter(r=>r&&['done','failed','cancelled'].includes(r.status)).slice(0,5).map(r=>({tool:clip(r.tool,80),status:r.status,text:clip(r.result?.text||r.error,4000)}))};
}
function boundedTurns(turns){
 const kept=[];let chars=0;for(let i=turns.length-1;i>=0;i--){const size=JSON.stringify(turns[i]).length;if(chars+size>MAX_THREAD_CHARS)break;kept.unshift(turns[i]);chars+=size}return kept;
}
export function normalizeThread(v){
 if(!v||typeof v.id!=='string'||!v.id||!Array.isArray(v.turns))return null;
 const turns=v.turns.filter(t=>t&&typeof t.id==='string'&&t.id&&typeof t.goal==='string'&&t.goal.trim()&&Array.isArray(t.results)).slice(-TURN_LIMIT).map(t=>({id:clip(t.id,80),goal:clip(t.goal,1600),results:t.results.filter(r=>r&&['done','failed','cancelled'].includes(r.status)).slice(0,5).map(r=>({tool:clip(r.tool,80),status:r.status,text:clip(r.text,4000)}))}));
 return {id:clip(v.id,80),title:clip(v.title,90)||clip(turns[0]?.goal,90),turns:boundedTurns(turns)};
}
export function addTurn(thread,run){
 const t=normalizeThread(thread),turn=snapshotTurn(run);
 if(!t||!turn||!turn.id)return t||thread;
 const turns=t.turns.filter(x=>x.id!==turn.id);
 return {...t,title:t.title||clip(turn.goal,90),turns:boundedTurns([...turns,turn].slice(-TURN_LIMIT))};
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
// Consented cloud requests include the latest turns and one older relevant turn,
// never other chats or raw attachments.
function matchCount(text,terms){
 if(!terms.length)return 0;const hits=new Set();for(const m of String(text||'').matchAll(/[\p{L}\p{M}\p{N}]+/gu)){const token=retrievalTerms(m[0])[0];if(token&&terms.includes(token))hits.add(token)}return hits.size;
}
function relevantSnippet(text,terms,limit){
 const value=String(text||'');if(value.length<=limit)return value;
 let at=-1;for(const match of value.matchAll(/[\p{L}\p{M}\p{N}]+/gu)){const token=retrievalTerms(match[0])[0];if(terms.includes(token)){at=match.index;break}}
 const start=at<0?0:Math.max(0,at-45);return (start?'…':'')+value.slice(start,start+limit-2)+(start+limit-2<value.length?'…':'');
}
function bestResult(turn,terms){
 const done=turn.results.filter(r=>r.status==='done');
 return done.map((r,index)=>({r,index,score:matchCount(r.text,terms)})).sort((a,b)=>b.score-a.score||(b.r.tool==='ai')-(a.r.tool==='ai')||b.index-a.index)[0]?.r||turn.results.at(-1);
}
export function threadExcerpt(thread,goal=''){
 const turns=(normalizeThread(thread)?.turns||[]).filter(t=>!t.results.some(r=>r.tool==='device-memory'));
 const terms=retrievalTerms(goal),recent=turns.slice(-2),older=terms.length?turns.slice(0,-2).map((t,index)=>({t,index,score:matchCount(t.goal,terms)*2+Math.max(0,...t.results.map(r=>matchCount(r.text,terms)))})).filter(x=>x.score).sort((a,b)=>b.score-a.score||b.index-a.index)[0]?.t:null;
 const picks=older?[older,...recent]:turns.slice(-3);const n=picks.length||1, per=Math.floor((650-(n-1)*5)/n);
 return picks.map(t=>{const done=bestResult(t,terms);const question=relevantSnippet(t.goal,terms,Math.min(150,Math.floor(per*.42)));const label=done?'\n'+done.tool+' ['+done.status+']: ':'';return question+label+relevantSnippet(done?.text,terms,Math.max(20,per-question.length-label.length))}).join('\n---\n').slice(0,650);
}

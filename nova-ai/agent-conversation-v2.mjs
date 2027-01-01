// Pick a real user-facing result instead of showing the internal tool trace first.
const finished=r=>r&&['done','failed','cancelled'].includes(r.status);
export function primaryResultIndex(results){
 const rows=Array.isArray(results)?results:[];
 let i=rows.findLastIndex(r=>r?.tool==='ai'&&r.status==='done');if(i>=0)return i;
 i=rows.findLastIndex(r=>r?.status==='done'&&!['inspect','checklist','search','codecheck'].includes(r.tool));if(i>=0)return i;
 i=rows.findLastIndex(r=>r?.status==='failed');if(i>=0)return i;
 return rows.findLastIndex(finished);
}
export function enterSends(e){
 return e?.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229;
}
export function canDictate(win){return typeof (win?.SpeechRecognition||win?.webkitSpeechRecognition)==='function'}
export function canSpeak(win){return !!win?.speechSynthesis&&typeof win?.SpeechSynthesisUtterance==='function'}

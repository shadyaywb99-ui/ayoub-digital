// Explicit, device-local preferences. No model or implicit collection.
import {retrievalTerms} from './project-retrieval.mjs';
export const MEMORY_KEY='nova-agent-user-preferences-v1', MAX_NOTES=16, MAX_NOTE=300;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const key=s=>String(s??'').trim().normalize('NFC').toLowerCase();
const privatePattern=/(?:\b(?:password|passphrase|api[ _-]?key|secret[ _-]?key|access[ _-]?token|private[ _-]?key|bearer token|credit card|cvv|recovery phrase)\b|(?:كلمة\s*(?:المرور|السر)|رمز\s*التحقق|مفتاح\s*(?:سري|api)|بطاقة\s*ائتمان)|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,})\b)/iu;
export function normalizePreferences(raw){
 if(!Array.isArray(raw))return [];
 const seen=new Set(),out=[];for(const value of raw){if(typeof value!=='string')continue;const note=value.trim();if(!note||note.length>MAX_NOTE||privatePattern.test(note)||seen.has(key(note)))continue;seen.add(key(note));out.push(note);if(out.length>=MAX_NOTES)break}return out;
}
export function memoryCommand(raw){
 const g=String(raw??'').trim();if(!g||g.length>1600)return null;
 const polite=g.replace(/^(?:(?:please|لو سمحت|من فضلك|بدي منك)\s+)+/iu,'');
 const q=polite.replace(/[?؟.!،]+\s*$/u,'').trim();
 if(/^(?:what (?:do you remember|have you saved)(?: about me)?|show (?:my |your )?(?:saved )?memor(?:y|ies)|list (?:my )?(?:saved )?(?:memory|memories|preferences)|شو (?:بتتذكر|بتذكر|بتتذكّر|ذاكر) عني|ماذا تتذكر عني|(?:اعرض|أظهر|ورجيني) (?:ذاكرتك|الذاكرة|تفضيلاتي|ملاحظاتي المحفوظة))$/iu.test(q))return {action:'list'};
 if(/^(?:forget all (?:my |saved )?(?:memory|memories|preferences)|clear (?:my |saved )?(?:memory|memories|preferences)|(?:امسح|احذف|أنس|انس|انسى|إنسى) (?:كل |جميع )?(?:ذكرياتك|الذكريات|ذاكرتك|الذاكرة|تفضيلاتي|تفضيلاتي المحفوظة))$/iu.test(q))return {action:'clear'};
 const del=polite.match(/^(?:forget\s+(?:that\s+|this\s*:\s*|memory\s*:\s*)|(?:انس(?:ى|َ)?|انسى|إنسى|احذف من ذاكرتك)\s+(?:(?:أن|ان|أني|اني)\s+|[:：]\s*)?)([\s\S]+)$/iu);
 if(del)return {action:'forget',note:del[1].trim()};
 const add=polite.match(/^(?:remember\s+(?:that\s+|this\s*:\s*|my preference\s*:\s*)|save (?:this )?(?:to|in) (?:your |my )?memory\s*:\s*|(?:تذكّر|تذكر|خلي بذاكرتك|احفظ (?:في|بـ?|ب) ?ذاكرتك)\s*(?:(?:بأن|بان|أنني|انني|أني|اني|إني|أن|ان)\s+|[:：]\s*))([\s\S]+)$/iu);
 return add?{action:'save',note:add[1].trim()}:null;
}
export function changePreferences(raw,command,lang='en'){
 const notes=normalizePreferences(raw);const answer=(text,changed=false,next=notes,ok=true)=>({text,changed,next,ok});
 const local=tr(lang,' Saved on this browser only. Cloud replies may use selected notes only with your task consent.',' الحفظ على هذا المتصفح فقط. يمكن استخدام مقتطفات منها في الرد السحابي بموافقتك على المهمة.');
 if(command?.action==='list')return answer(notes.length?tr(lang,'Your saved preferences:','تفضيلاتك المحفوظة:')+'\n'+notes.map((n,i)=>(i+1)+'. '+n).join('\n')+'\n'+local:tr(lang,'No saved preferences. Say “Remember that …” to add one.','لا توجد تفضيلات محفوظة. قل «تذكّر أن …» لإضافة تفضيل.'));
 if(command?.action==='clear')return answer(tr(lang,'Saved preferences cleared. Project notes and chat history are separate.','تم مسح التفضيلات المحفوظة. ملاحظات المشروع وسجل المحادثات منفصلان.'),notes.length>0,[]);
 const note=typeof command?.note==='string'?command.note.trim():'';
 if(command?.action==='forget'){
  const next=notes.filter(x=>key(x)!==key(note));return next.length===notes.length?answer(tr(lang,'No exact matching saved note. Ask what I remember to view the exact text.','لم أجد ملاحظة مطابقة حرفياً. اسألني ماذا أتذكر عنك لتعرض النص.'),false,notes,false):answer(tr(lang,'Removed that saved preference.','حذفت التفضيل المحفوظ.'),true,next);
 }
 if(command?.action!=='save'||!note||note.length>MAX_NOTE||privatePattern.test(note))return answer(tr(lang,'Not saved. Use a short preference (up to 300 characters); never store credentials or secrets.','لم تُحفظ الملاحظة. استخدم تفضيلاً قصيراً (حتى 300 حرف) ولا تحفظ كلمات المرور أو الأسرار.'),false,notes,false);
 if(notes.some(x=>key(x)===key(note)))return answer(tr(lang,'That preference is already saved.','هذا التفضيل محفوظ بالفعل.')+local);
 if(notes.length>=MAX_NOTES)return answer(tr(lang,'Memory is full (16 notes). Remove an existing note first.','الذاكرة ممتلئة (16 ملاحظة). احذف ملاحظة موجودة أولاً.'),false,notes,false);
 return answer(tr(lang,'Remembered your preference.','تذكّرت تفضيلك.')+local,true,[note,...notes]);
}
// Prefer relevant notes; use latest remaining preferences within a strict character budget.
export function preferenceExcerpt(raw,goal,budget=400){
 const notes=normalizePreferences(raw),terms=retrievalTerms(goal),scores=notes.map((note,index)=>{const set=new Set(retrievalTerms(note));return {note,index,score:terms.filter(t=>set.has(t)).length}}).sort((a,b)=>b.score-a.score||a.index-b.index);
 let result='';for(const {note} of scores){const row=(result?'\n':'')+'- '+note;if(result.length+row.length<=budget)result+=row}return result;
}

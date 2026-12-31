import {UI_LANGS} from './hub-i18n-v4.mjs';
const keys='nav early title intro shareTitle shareIntro shareLabel copyLink tool chooseTool chat translate write files study plan other rating chooseRating rating5 rating4 rating3 rating2 rating1 comment placeholder privacy prepare preview sendNote send copyFeedback copied manual draftReady invalid'.split(' ');
const rows={
 en:['Feedback','Early access','Help shape NOVA ROW AI.','Try a tool, tell us how useful it was and suggest one improvement. Your feedback helps us prioritize what we build next.','Share the free pilot','Invite someone who would find it useful.','Product link','Copy link','What did you try?','Choose a tool','AI companion','Translation','Writing & email','Files & images','Study','Ideas & planning','Other / first visit','How useful was it?','Choose a rating','5 — Very useful','4 — Useful','3 — Okay','2 — Needs work','1 — Not useful yet','What worked, or what should improve? (optional)','Tell us in your own words…','Do not include passwords, personal information or confidential documents. Preparing feedback does not send it.','Prepare feedback email','Review your feedback','Your email app opens when you choose Send via email. You decide whether to send. You can also copy the draft.','Send via email','Copy feedback','Copied.','Select and copy the text manually.','Draft prepared. Nothing has been sent.','Choose a tool and rating.'],
 ar:['شاركنا رأيك','وصول مبكر','ساعدنا في تطوير NOVA ROW AI.','جرّب أداة، وقيّم فائدتها واقترح تحسيناً. رأيك يساعدنا في تحديد أولويات التطوير القادمة.','شارك النسخة المجانية','ادعُ شخصاً قد يستفيد من الأدوات.','رابط المنتج','نسخ الرابط','ما الأداة التي جرّبتها؟','اختر أداة','الرفيق الذكي','الترجمة','الكتابة والبريد','الملفات والصور','الدراسة','الأفكار والتخطيط','أخرى / أول زيارة','ما مدى فائدتها؟','اختر تقييماً','5 — مفيدة جداً','4 — مفيدة','3 — مقبولة','2 — تحتاج تحسيناً','1 — غير مفيدة بعد','ما الذي نجح، وما الذي يجب تحسينه؟ (اختياري)','احكِ لنا بكلماتك…','لا تدرج كلمات مرور أو معلومات شخصية أو مستندات سرية. تجهيز الملاحظات لا يرسلها.','جهّز رسالة الملاحظات','راجع ملاحظاتك','عند اختيار الإرسال بالبريد سيُفتح تطبيق بريدك، وأنت تقرر إرسال الرسالة. يمكنك أيضاً نسخ المسودة.','الإرسال بالبريد','نسخ الملاحظات','تم النسخ.','حدد النص وانسخه يدوياً.','المسودة جاهزة. لم يتم إرسال شيء.','اختر الأداة والتقييم.'],
 de:['Feedback','Frühzugang','Gestalte NOVA ROW AI mit.','Teste ein Werkzeug, bewerte seinen Nutzen und schlage eine Verbesserung vor. Dein Feedback hilft uns, die nächsten Entwicklungen zu priorisieren.','Kostenlosen Piloten teilen','Lade jemanden ein, der davon profitieren könnte.','Produktlink','Link kopieren','Was hast du getestet?','Werkzeug wählen','KI-Assistent','Übersetzen','Schreiben & E-Mail','Dateien & Bilder','Lernen','Ideen & Planung','Sonstiges / erster Besuch','Wie nützlich war es?','Bewertung wählen','5 — Sehr nützlich','4 — Nützlich','3 — In Ordnung','2 — Verbesserungsbedarf','1 — Noch nicht nützlich','Was hat funktioniert, was sollten wir verbessern? (optional)','Beschreibe es in deinen eigenen Worten…','Gib keine Passwörter, personenbezogenen Daten oder vertraulichen Dokumente ein. Beim Vorbereiten wird nichts gesendet.','Feedback-E-Mail vorbereiten','Feedback überprüfen','Wenn du Per E-Mail senden wählst, öffnet sich dein E-Mail-Programm. Du entscheidest, ob du sendest. Du kannst den Entwurf auch kopieren.','Per E-Mail senden','Feedback kopieren','Kopiert.','Text markieren und manuell kopieren.','Entwurf vorbereitet. Es wurde nichts gesendet.','Wähle ein Werkzeug und eine Bewertung.']
};
export const betaLabels=locale=>Object.fromEntries(keys.map((k,i)=>[k,(rows[locale]||rows.en)[i]]));
const topics=new Set(['chat','translate','write','files','study','plan','other']);
const validRatings=new Set(['1','2','3','4','5']);
const CONTACT='shadyaywb99@gmail.com';
export function productShareURL(language){const lang=UI_LANGS.includes(language)?language:'en';return `https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/product.html?lang=${lang}`;}
export function feedbackDraft({tool,rating,comment='',language='en'}){
 const rank=String(rating);if(!topics.has(tool)||!validRatings.has(rank))return null;
 const lang=UI_LANGS.includes(language)?language:'en';const notes=String(comment).trim().slice(0,600);
 const subject='NOVA ROW AI | Beta feedback';
 const body=`NOVA ROW AI beta feedback\nTool: ${tool}\nRating: ${rank}/5\nWorkspace language: ${lang}\n\nComment:\n${notes||'(No comment)'}`;
 return {subject,body,mailto:`mailto:${CONTACT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`};
}
function initialize(){
 const $=id=>document.getElementById(id);if(!$('betaForm'))return;
 const locale=()=>document.documentElement.lang||'en';const lang=()=>{const v=new URL(location.href).searchParams.get('lang')||locale();return UI_LANGS.includes(v)?v:locale()};
 const label=key=>betaLabels(locale())[key]||key;
 function hideDraft(){ $('betaPreview').hidden=true;$('betaDraft').value='';$('sendFeedback').removeAttribute('href');$('betaStatus').textContent='';}
 function render(){for(const el of document.querySelectorAll('[data-beta]'))el.textContent=label(el.dataset.beta);for(const el of document.querySelectorAll('[data-beta-placeholder]'))el.placeholder=label(el.dataset.betaPlaceholder);$('shareUrl').value=productShareURL(lang());$('shareStatus').textContent='';hideDraft();}
 async function copy(el,status){try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(el.value);status.textContent=label('copied')}catch{el.focus();el.select();status.textContent=label('manual')}}
 $('copyShare').addEventListener('click',()=>copy($('shareUrl'),$('shareStatus')));
 $('copyFeedback').addEventListener('click',()=>copy($('betaDraft'),$('betaStatus')));
 $('betaForm').addEventListener('input',hideDraft);$('betaForm').addEventListener('change',hideDraft);
 $('betaForm').addEventListener('submit',e=>{e.preventDefault();const draft=feedbackDraft({tool:$('betaTool').value,rating:$('betaRating').value,comment:$('betaComment').value,language:lang()});if(!draft){$('betaStatus').textContent=label('invalid');return;}$('betaDraft').value=`To: ${CONTACT}\nSubject: ${draft.subject}\n\n${draft.body}`;$('sendFeedback').href=draft.mailto;$('betaPreview').hidden=false;$('betaStatus').textContent=label('draftReady');$('betaDraft').focus();});
 $('lang')?.addEventListener('change',render);render();
}
if(typeof document!=='undefined')initialize();

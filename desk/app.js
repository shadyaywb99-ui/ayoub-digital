import {predict,dateKey,due} from './intent.js';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let preference;
try{preference=localStorage.getItem('nova.desk.language')}catch{}
const requested=params.get('lang')||preference;
const lang=['ar','en','de'].includes(requested)?requested:'ar';
try{localStorage.setItem('nova.desk.language',lang)}catch{}
const t=(...values)=>values[['ar','en','de'].indexOf(lang)];
const labels={
 title:t('من أول طلب إلى التسليم','From enquiry to delivery','Von der Anfrage zur Lieferung'),
 intro:t('سجّل الفرص، صنّفها وراجع متابعة اليوم. من قائمة المتصفح اختر إضافة إلى الشاشة الرئيسية.','Log enquiries, classify them and check today’s follow-ups. Use Add to Home Screen in your browser.','Anfragen einordnen und fällige Aufgaben prüfen. Im Browser zum Startbildschirm hinzufügen.'),
 active:t('مفتوحة','Open','Offen'),due:t('حان موعدها','Due now','Fällig'),done:t('تم التسليم','Delivered','Geliefert'),
 add:t('فرصة جديدة','New enquiry','Neue Anfrage'),name:t('رمز المشروع','Project alias','Projektkürzel'),
 brief:t('ما المطلوب؟','What is needed?','Was wird benötigt?'),
 infer:t('اقترح التصنيف محلياً','Suggest category locally','Lokal einordnen'),
 type:t('التصنيف القابل للتعديل','Category · editable','Kategorie · änderbar'),
 date:t('موعد المتابعة','Follow-up date','Wiedervorlage'),save:t('حفظ','Save','Speichern'),
 privacy:t('البيانات محلية لهذا المتصفح، وقد تضيع عند مسحها. لا تدخل معلومات حساسة. التصنيف تجريبي يعتمد على مقارنة النص بأمثلة قصيرة.','Stored only in this browser. Clearing site data removes records. Avoid sensitive data. The experimental classifier compares text with short examples.','Nur in diesem Browser gespeichert. Beim Löschen der Websitedaten gehen Einträge verloren. Keine sensiblen Daten eingeben. Die Zuordnung vergleicht kurze Textbeispiele.'),
 queue:t('المتابعة','Follow-ups','Aufgaben'),backup:t('تصدير JSON','Export JSON','JSON exportieren'),
 plan:t('تحتاج نسخة لفريقك؟','Need a team edition?','Eine Lösung fürs Team?'),
 terms:t('التجربة المحلية مجانية. اطلب عرض اشتراك شهري مخصص لإعداد لوحة فريقك وصيانتها أو لخدمة تصنيف الطلبات. نحدّد السعر والنطاق وطريقة الدفع كتابةً قبل التفعيل. لا خصم تلقائي.','The local app is free. Request a monthly plan for a custom team dashboard and maintenance or enquiry classification. Scope, price and payment method are agreed in writing before activation. No automatic charge.','Die lokale App ist kostenlos. Monatliches Angebot für ein angepasstes Team-Dashboard mit Wartung oder die Anfrageklassifizierung anfordern. Umfang, Preis und Zahlung vor Aktivierung schriftlich vereinbaren. Keine automatische Abbuchung.'),
 quote:t('عرض NOVA Desk','Quote for NOVA Desk','Angebot für NOVA Desk'),ai:t('عرض NOVA Intent','Quote for NOVA Intent','Angebot für NOVA Intent'),
 review:t('تقييم بعد التسليم','Post-delivery feedback','Feedback zur Lieferung'),
 rule:t('لعملاء NOVA ROW. يفتح النموذج مسودة بريد. نطابق المرسل ومرجع التسليم مع سجل المشروع قبل اعتماد التقييم.','For NOVA ROW clients. Opens an email draft. We verify the sender and delivery reference against project records before accepting feedback.','Für NOVA ROW Kunden. Öffnet einen E-Mail-Entwurf. Absender und Referenz werden mit dem ausgelieferten Projekt abgeglichen.'),
 ref:t('مرجع التسليم','Delivery reference','Lieferreferenz'),rating:t('التقييم من 5','Rating out of 5','Bewertung von 5'),comment:t('ما الذي تغيّر بعد التسليم؟','What changed after delivery?','Was hat sich seit der Lieferung geändert?'),
 consent:t('أسمح بنشر نص تقييمي دون اسمي.','I permit publication of my feedback without my name.','Mein Feedback darf ohne meinen Namen veröffentlicht werden.'),
 draft:t('فتح مسودة البريد','Open email draft','E-Mail-Entwurf öffnen')
};
document.documentElement.lang=lang;
document.documentElement.dir=lang==='ar'?'rtl':'ltr';
$('lang').value=lang;
$('lang').onchange=()=>{params.set('lang',$('lang').value);location.search=params.toString()};
const home='../'+(lang==='ar'?'':lang+'-')+'index.html';
$('home').href=home;
const src=['instagram','github','whatsapp','facebook','referral','agency','qr','dar','de','eu','uk','linkedin','email','partner'].includes(params.get('src'))?params.get('src'):'desk';
$('quote').href=home+'?src='+src+'&service=2&product=desk#contact';
$('ai').href=home+'?src='+src+'&service=6&product=intent#contact';
document.querySelectorAll('[data-t]').forEach(n=>n.textContent=labels[n.dataset.t]);
const types=t(['أخرى','موقع','فيديو','ذكاء اصطناعي','اختبار برمجيات'],['Other','Website','Video','AI','Software QA'],['Sonstiges','Website','Video','KI','Softwaretest']);
const stages=t(['جديدة','عرض','تنفيذ','تم التسليم','مغلقة'],['New','Quoted','In progress','Delivered','Closed'],['Neu','Angebot','In Arbeit','Geliefert','Geschlossen']);
const options=(node,list)=>list.forEach((v,i)=>node.add(new Option(v,i)));
options($('type'),types);
options($('filter'),[t('الكل','All','Alle'),labels.due,labels.done]);
$('filter').ariaLabel=labels.queue;
$('date').value=dateKey();
const key='nova.desk.v1';
let items=[],locked=false;
const warning=t('تعذّر حفظ البيانات. تحقق من التخزين.','Storage unavailable. Changes were not saved.','Speichern fehlgeschlagen. Speicher prüfen.');
try{
 items=JSON.parse(localStorage.getItem(key)||'[]');
 if(!Array.isArray(items)||!items.every(x=>x&&typeof x.name==='string'&&typeof x.brief==='string'&&typeof x.date==='string'&&types[x.type]&&stages[x.stage]))throw Error();
}catch{items=[];locked=true;$('notice').textContent=warning}
function save(next){
 try{if(locked)throw Error();localStorage.setItem(key,JSON.stringify(next))}
 catch{$('notice').textContent=warning;render();return false}
 items=next;$('notice').textContent='';render();return true;
}
function element(tag,text){const node=document.createElement(tag);node.textContent=text;return node}
function render(){
 $('active').textContent=items.filter(x=>x.stage<3).length;
 $('due').textContent=items.filter(x=>due(x)).length;
 $('done').textContent=items.filter(x=>x.stage===3).length;
 $('list').replaceChildren();
 for(const x of [...items].sort((a,b)=>a.date.localeCompare(b.date))){
  if(($('filter').value==='1'&&!due(x))||($('filter').value==='2'&&x.stage!==3))continue;
  const el=element('article',''),stage=element('select',''),date=element('input','');
  const update=patch=>save(items.map(row=>row===x?{...row,...patch}:row));
  options(stage,stages);stage.value=x.stage;stage.ariaLabel=x.name+' '+labels.queue;
  stage.onchange=()=>update({stage:Number(stage.value)});
  date.type='date';date.value=x.date;date.ariaLabel=x.name+' '+labels.date;
  date.onchange=()=>date.value?update({date:date.value}):render();
  el.append(element('h3',x.name+' · '+types[x.type]),element('p',x.brief),stage);
  if(x.stage<3)el.append(date);
  if(due(x)){const badge=element('p',labels.due);badge.className='late';el.append(badge)}
  const remove=element('button',t('حذف','Delete','Löschen'));
  remove.className='light';remove.onclick=()=>{if(confirm(remove.textContent+' '+x.name+'?'))save(items.filter(row=>row!==x))};
  if(x.stage!==4){
   const prompt=element('button',t('مسودة المتابعة','Follow-up draft','Entwurf'));
   const draft=element('textarea','');draft.hidden=true;draft.readOnly=true;draft.rows=5;draft.style.width='100%';draft.ariaLabel=prompt.textContent;
   prompt.onclick=()=>{
    const text=t(['هل يناسبكم تحديد نطاق الطلب والموعد؟','هل لديكم تعديلات على العرض؟','ما ملاحظاتكم على النسخة الحالية؟','هل استلمتم المشروع؟ نرحب بتقييمكم مع مرجع التسليم.'],['Can we confirm scope and timing?','Any changes to the quote?','Any feedback on the current version?','Did you receive the project? Please include the delivery reference in your feedback.'],['Können wir Umfang und Termin klären?','Änderungen am Angebot?','Feedback zur aktuellen Version?','Ist die Lieferung angekommen? Bitte die Referenz beim Feedback angeben.']);
    draft.value=x.name+' — '+text[x.stage];draft.hidden=false;draft.select();
   };
   el.append(prompt,draft);
  }
  el.append(remove);$('list').append(el);
 }
 if(!$('list').children.length)$('list').append(element('p',t('لا توجد سجلات لهذا العرض.','No entries in this view.','Keine Einträge in dieser Ansicht.')));
}
$('infer').onclick=()=>{
 const n=predict($('brief').value);
 $('type').value=n;
 $('suggestion').textContent=n?types[n]:t('اختر التصنيف يدوياً','Select a category manually','Bitte manuell wählen');
};
$('lead').onsubmit=e=>{
 e.preventDefault();
 const name=$('name').value.trim(),brief=$('brief').value.trim();
 if(!name||!brief)return;
 $('filter').value='0';
 if(save([...items,{name,brief,type:Number($('type').value),date:$('date').value,stage:0}])){
  e.target.reset();$('suggestion').textContent='';$('date').value=dateKey();
 }
};
$('filter').onchange=render;
$('backup').onclick=()=>{
 const a=element('a','');a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
 a.download='nova-desk-'+dateKey()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('feedback').onsubmit=e=>{
 e.preventDefault();
 if(!$('ref').value.trim()||!$('comment').value.trim())return;
 const body=['Reference: '+$('ref').value,'Rating: '+$('rating').value+'/5','Anonymous publication: '+($('consent').checked?'YES':'NO'),'---',$('comment').value].join('\n');
 $('message').textContent=body;
 location.href='mailto:shadyaywb99@gmail.com?subject=NOVA%20ROW%20delivery%20feedback&body='+encodeURIComponent(body);
};
render();
if(location.hash==='#review')$('review').scrollIntoView();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{$('notice').textContent=t('الوضع دون اتصال غير متاح','Offline mode unavailable','Offline-Modus nicht verfügbar')});

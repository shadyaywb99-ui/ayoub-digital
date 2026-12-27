(()=>{
 const lang=document.documentElement.lang;
 const intro=document.getElementById('company-intro');
 if(!intro)return;
 const copy={
 ar:['ماذا تريد أن ينجز زبونك؟','اختر هدفاً وجرّب النموذج ببيانات توضيحية.','جرّب النموذج','جهّز طلباً','راجع العيّنة',
 ['العقارات','من تصفّح العقار إلى الاستفسار','صفِّ العروض ثم شارك رابط عقار محدد.','أريد كتالوجاً عقارياً. عدد العقارات التقريبي … وفلاتر البحث المطلوبة …'],
 ['المطاعم','من القائمة إلى طلب واضح','اختر طبقاً وعدّل الكمية وراجع الإجمالي.','أريد قائمة طلبات. عدد الفروع … وطريقة استلام الطلب …'],
 ['العيادات','اختيار موعد للزيارة','جرّب اختيار موعد باستخدام بيانات وهمية فقط.','أريد نظام مواعيد. عدد التخصصات … وآلية تأكيد الحجز …'],
 ['المخزون','تتبّع الطلب والمخزون','استكشف حركة الطلبات والكميات المتبقية.','أريد لوحة لإدارة الطلبات. مصادر الطلبات … وعدد المنتجات …'],
 ['الذكاء الاصطناعي','هل يفهم المساعد لهجة الزبون؟','راجع ست حالات سورية بأمثلة مصطنعة. عيّنة التقييم بالإنكليزية والعربية.','أريد اختبار مساعد عربي. اللهجات … وأكثر المهام حساسية للأخطاء …']],
 en:['What should your customer be able to do?','Choose a goal and explore a working example with sample data.','Try the demo','Start a brief','Review the sample',
 ['Property','From browsing to a specific enquiry','Filter listings and share a link to one property.','I need a property catalogue. Approximate listing count … Search filters …'],
 ['Restaurants','Turn a menu into an order','Choose a dish, change the quantity and check the total.','I need a menu and ordering flow. Locations … Order channel …'],
 ['Clinics','Choose a visit time','Try selecting an appointment using fictional details only.','I need appointment booking. Specialties … Confirmation process …'],
 ['Inventory','Track orders and stock','Explore order activity and remaining quantities.','I need an order dashboard. Order sources … Product count …'],
 ['AI evaluation','Does your assistant understand the customer?','Inspect six synthetic Syrian Arabic test cases with English review notes.','I need an Arabic assistant evaluated. Dialects … Tasks where mistakes matter most …']],
 de:['Was möchten Ihre Kunden erledigen?','Wählen Sie ein Ziel und testen Sie ein Beispiel mit Musterdaten.','Demo testen','Anfrage vorbereiten','Beispiele ansehen',
 ['Immobilien','Vom Inserat zur konkreten Anfrage','Filtern Sie Angebote und teilen Sie den Link zu einem Objekt. Demo auf Arabisch und Englisch.','Ich brauche einen Immobilienkatalog. Anzahl der Objekte … Suchfilter …'],
 ['Gastronomie','Von der Speisekarte zur Bestellung','Gericht wählen, Menge ändern und Summe prüfen.','Ich brauche ein Bestellsystem. Standorte … Bestellkanal …'],
 ['Praxen','Einen Termin auswählen','Testen Sie die Terminwahl nur mit erfundenen Daten.','Ich brauche eine Terminbuchung. Fachgebiete … Terminbestätigung …'],
 ['Lager','Bestellungen und Bestand prüfen','Sehen Sie sich Bestellabläufe und Restmengen an.','Ich brauche eine Bestellübersicht. Bestellkanäle … Produktanzahl …'],
 ['KI-Tests','Versteht Ihr Assistent syrisches Arabisch?','Sechs fiktive Testfälle auf Arabisch mit englischen Erläuterungen.','Ich möchte einen arabischen Assistenten testen. Dialekte … Kritische Aufgaben …']]
 }[lang];
 const prefix=lang==='ar'?'':lang+'-';
 const targets=['https://shadyaywb99-ui.github.io/dar-apartments/',prefix+'demo.html#Restaurant',prefix+'demo.html#Clinic',prefix+'flow.html#flow','https://github.com/shadyaywb99-ui/ayoub-digital/blob/main/docs/syrian-arabic-evaluation.md'];
 const services=[1,9,10,2,6];
 const section=document.createElement('section');
 section.id='project-picker';
 section.setAttribute('aria-labelledby','picker-title');
 section.innerHTML='<h2 id="picker-title"></h2><p></p><div class="nr-choices"></div><div class="nr-example"><div aria-live="polite"><h3></h3><span></span></div><div class="nr-links"><a></a><button type="button"></button></div></div>';
 const find=s=>section.querySelector(s);
 find('h2').textContent=copy[0];
 find('p').textContent=copy[1];
 const link=find('a'), start=find('button'), choices=find('.nr-choices');
 start.textContent=copy[3];
 let active=0,previous='';
 function show(i){
  active=i;
  Array.from(choices.children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
  find('h3').textContent=copy[i+5][1];
  find('span').textContent=copy[i+5][2];
  link.textContent=copy[i===4?4:2]+' ↗';
  link.href=targets[i];
 }
 services.forEach((v,i)=>{
  const b=document.createElement('button');
  b.type='button';
  b.textContent=copy[i+5][0];
  b.onclick=()=>show(i);
  choices.append(b);
 });
 start.onclick=()=>{
  const form=document.querySelector('#contact form'),field=form.querySelector('textarea');
  const select=form.querySelector('select');
  if(!field.value.trim()||field.value===previous){
   previous=copy[active+5][3];
   field.value=previous;
  }
  select.selectedIndex=services[active];
  select.dispatchEvent(new Event('input',{bubbles:true}));
  field.focus();
 };
 show(0);
 intro.after(section);
 const explore=intro.querySelector('a[href="#featured-rpms"]');
 if(explore){
  explore.href='#project-picker';
  explore.textContent={ar:'جرّب أعمالنا',en:'Try our work',de:'Demos ansehen'}[lang];
 }
})();

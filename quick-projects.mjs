// Build an enquiry on-device; the customer chooses whether to share it.
const labels = {
  "fix": {
    "en": "One website fix",
    "ar": "إصلاح مشكلة بالموقع"
  },
  "landing": {
    "en": "Business landing page",
    "ar": "صفحة تجارية"
  },
  "automation": {
    "en": "Enquiry automation",
    "ar": "أتمتة الاستفسارات"
  },
  "desk": {
    "en": "NOVA Desk setup",
    "ar": "إعداد NOVA Desk"
  },
  "care": {
    "en": "Monthly website care",
    "ar": "صيانة شهرية"
  },
  "faq": {
    "en": "AI FAQ pilot",
    "ar": "تجربة مساعد ذكي"
  }
};
const language = lang => lang === 'ar' ? 'ar' : 'en';
export function buildQuickProjectDraft({lang='en',service,website='',details=''}) {
  const locale=language(lang);
  if (!Object.hasOwn(labels,service)) throw new Error('Choose a service.');
  const brief=String(details).trim().slice(0,800);
  if (!brief) throw new Error('Describe the project.');
  let url=String(website).trim().slice(0,300);
  if (url) {
    const parsed=new URL(url);
    if (!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password) throw new Error('Use a public http(s) URL.');
    // Strip query strings and fragments to avoid passing tracking parameters or access tokens.
    parsed.search=''; parsed.hash=''; url=parsed.href;
  }
  const title=labels[service][locale];
  const subject=locale==='ar'?'NOVA ROW — طلب مشروع صغير: '+title:'NOVA ROW — Quick project request: '+title;
  const lines=locale==='ar'
    ? ['مرحباً NOVA ROW،','الخدمة: '+title,'الرابط العام: '+(url||'لا يوجد'),'المطلوب: '+brief,'يرجى إرسال عرض مكتوب يوضح النطاق والسعر والمدة.']
    : ['Hello NOVA ROW,','Service: '+title,'Public website: '+(url||'Not applicable'),'Brief: '+brief,'Please reply with a written scope, quote and estimated timeline.'];
  const message=lines.join('\n');
  return {
    subject,message,
    email:'mailto:shadyaywb99@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message),
    whatsapp:'https://wa.me/963936898717?text='+encodeURIComponent(message)
  };
}

function init() {
  const section=document.querySelector('#brief');
  if (!section) return;
  const form=section.querySelector('form');
  const service=form.elements.service;
  const website=form.elements.website;
  const details=form.elements.details;
  const output=section.querySelector('#brief-output');
  const preview=section.querySelector('#brief-preview');
  const status=section.querySelector('#brief-status');
  const email=section.querySelector('#brief-email');
  const whatsapp=section.querySelector('#brief-whatsapp');
  const copy=section.querySelector('#brief-copy');
  const locale=language(document.documentElement.lang);
  const local=(en,ar)=>locale==='ar'?ar:en;
  let draft=null;
  function reset() { draft=null; output.hidden=true; email.removeAttribute('href'); whatsapp.removeAttribute('href'); status.textContent=''; }
  section.hidden=false;
  for (const link of document.querySelectorAll('a[data-quick-service]')) {
    if (!Object.hasOwn(labels,link.dataset.quickService)) continue;
    link.addEventListener('click',event=>{
      if (event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0) return;
      event.preventDefault();
      service.value=link.dataset.quickService;
      reset();
      section.scrollIntoView({block:'start',behavior:'auto'});
      service.focus({preventScroll:true});
    });
  }
  form.addEventListener('input',reset);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    try {
      draft=buildQuickProjectDraft({lang:locale,service:service.value,website:website.value,details:details.value});
      preview.value=draft.message; email.href=draft.email; whatsapp.href=draft.whatsapp;
      output.hidden=false; status.textContent=local('Message ready. Nothing has been sent yet.','الرسالة جاهزة. لم يتم إرسال أي شيء بعد.');
      preview.focus();
    } catch {
      reset();
      status.textContent=local('Please choose a service, describe your request and use a public http or https URL if you include one.','اختر خدمة واكتب وصف الطلب، واستخدم رابطاً عاماً يبدأ بـ http أو https إن توفر.');
    }
  });
  copy.addEventListener('click',async()=>{
    if(!draft)return;
    try {
      await navigator.clipboard.writeText(draft.message);
      status.textContent=local('Copied. You can paste it into your preferred messaging app.','تم النسخ. يمكنك لصق الرسالة في تطبيق التواصل الذي تفضّله.');
    } catch {
      preview.focus(); preview.select();
      status.textContent=local('Select and copy the message manually.','انسخ نص الرسالة المحدد يدوياً.');
    }
  });
}
if(typeof document!=='undefined')init();

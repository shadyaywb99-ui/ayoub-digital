const q=s=>document.querySelector(s),params=new URLSearchParams(location.search);
const lang=document.documentElement.lang;
const companyApi='https://ayoub-digital-private.onrender.com/api/public/leads';
const page=location.pathname.split('/').pop()||'index.html';
const src=['whatsapp','github','agency','qr','dar','facebook','instagram','de','eu','uk','referral','desk','linkedin','email','partner'].includes(params.get('src'))?params.get('src'):'web';
const file=(code,name)=>code==='ar'?name:code+'-'+name;
for(const a of document.querySelectorAll('[data-desk]')){
 const u=new URL(a.href);
 if(src!=='web')u.searchParams.set('src',src);
 a.href=u.href;
}
if(['de','en','ar'].includes(params.get('lang'))&&params.get('lang')!==lang){
 const to=file(params.get('lang'),page.replace(/^(de|en)-/,''));
 params.delete('lang');location.replace(to+'?'+params+location.hash)
}
const select=q('select');
const demoServices=Object.freeze({POS:8,Restaurant:9,Clinic:10});
const serviceParam=params.get('service');
const demoParam=params.get('demo');
const launchPackage=params.get('package');
const launchPackages=Object.freeze({starter:{ar:'الباقة الاقتصادية (ابتداءً من 150 دولار)',en:'Starter package (from USD 150)',de:'Basis-Paket (ab 150 USD)'},professional:{ar:'الباقة الاحترافية (ابتداءً من 350 دولار)',en:'Professional package (from USD 350)',de:'Professional-Paket (ab 350 USD)'},advanced:{ar:'الباقة المتقدمة (ابتداءً من 650 دولار)',en:'Advanced package (from USD 650)',de:'Erweitertes Paket (ab 650 USD)'}});
if(select){
 const index=Object.hasOwn(demoServices,demoParam)?demoServices[demoParam]:serviceParam!==null&&/^\d{1,2}$/.test(serviceParam)?Number(serviceParam):-1;
 if(index>=0&&index<select.options.length)select.selectedIndex=index;
}
for(const a of document.querySelectorAll('a[data-local]')){
 const u=new URL(a.href);
 if(a.hreflang){u.hash=location.hash;if(select)u.searchParams.set('service',select.selectedIndex);
 if(Object.hasOwn(launchPackages,launchPackage))u.searchParams.set('package',launchPackage);
 const plan=params.get('plan');if(plan!==null)u.searchParams.set('plan',plan.split(',').filter(v=>/^[0-5]$/.test(v)).join(','));
}
 if(src!=='web')u.searchParams.set('src',src);
 a.href=u.href
}
const change=q('#change');
if(change)change.onclick=()=>{
 const img=q('.screen img'),label=q('#place');
 [img.src,img.dataset.next]=[img.dataset.next,img.src];
 [label.textContent,label.dataset.next]=[label.dataset.next,label.textContent];
 img.alt=label.textContent;
 q('#step').textContent=img.src.includes('yasmin')?'02 / 02':'01 / 02'
};
function buildRequest(subject,name,request,fields) {
 return [subject,name,request,...fields.filter(field=>field.value.trim()).map(field=>field.label+": "+field.value.trim())].join("\r\n");
}
const form=q('form');
if(form){
 const status=q('#status'),details=q('#draft'),bodyText=q('pre');
 const contactLabels={ar:{email:'البريد الإلكتروني',phone:'رقم واتساب'},en:{email:'Email address',phone:'WhatsApp number'},de:{email:'E-Mail-Adresse',phone:'WhatsApp-Nummer'}}[lang];
 const contactFields=document.createElement('div');
 contactFields.className='request-fields';
 for(const [name,label,type] of [['email',contactLabels.email,'email'],['phone',contactLabels.phone,'tel']]){
  const wrapper=document.createElement('label');
  const input=document.createElement('input');
  input.type=type;input.name=name;input.dataset.label=label;input.maxLength=name==='phone'?80:160;
  input.autocomplete=name==='email'?'email':'tel';input.dir='auto';
  wrapper.append(label,input);contactFields.append(wrapper)
 }
 const consentLabel={ar:'أوافق على حفظ بياناتي والرد عبر WhatsApp أو البريد.',en:'I agree to save my details and receive a reply by WhatsApp or email.',de:'Ich stimme der Speicherung meiner Angaben und einer Antwort per WhatsApp oder E-Mail zu.'}[lang];
 const consent=document.createElement('label');
 const consentInput=document.createElement('input');
 consentInput.type='checkbox';consentInput.name='consent';consentInput.id='company-consent';
 consent.append(consentInput,document.createTextNode(' '+consentLabel));
 const actions=form.querySelector(':scope > .actions');
 const direct=document.createElement('button');
 direct.value='direct';
 direct.textContent={ar:'إرسال الطلب مباشرة',en:'Submit enquiry',de:'Anfrage senden'}[lang];
 actions.querySelector('[value=preview]').after(direct);
 consentInput.style.cssText='width:20px;height:20px;vertical-align:middle;accent-color:#b4ed64';
 if(actions){actions.before(contactFields);actions.before(consent)}
 status.setAttribute('role','status');
 let pendingId;
 function rememberRequest(id){
  pendingId=id;
  try{
   if(id)sessionStorage.setItem('ayoub-request-id',id);
   else sessionStorage.removeItem('ayoub-request-id');
  }catch{} // Storage may be disabled. Retain the retry key in memory.
 }
 try{pendingId=sessionStorage.getItem('ayoub-request-id')}catch{}
 form.oninput=()=>{details.hidden=true;status.textContent='';rememberRequest(null)};
 for(const a of document.querySelectorAll('[data-choice]'))a.onclick=()=>{select.selectedIndex=Number(a.dataset.choice);form.oninput()};
 form.onsubmit=async e=>{
 e.preventDefault();
 const name=form.querySelector('input[required]').value.trim(),request=form.querySelector('textarea').value.trim();
 if(!name||!request){status.textContent=form.dataset.missing;return}
 const subject='NOVA ROW ['+src+' / '+lang+'] '+select.value;
 const fields=Array.from(form.querySelectorAll('[data-label]'),el=>({label:el.dataset.label,value:el.value}));
 const body=buildRequest(subject,name,request,fields),mail='shadyaywb99@gmail.com';
 bodyText.textContent=body;details.hidden=false;
 const mode=e.submitter?.value||'preview';
 const sendModes=new Set(['direct']);
 const email=form.querySelector('[name="email"]').value.trim(),phone=form.querySelector('[name="phone"]').value.trim();
 if(sendModes.has(mode)&&!email&&!phone){status.textContent={ar:'أدخل بريدك أو رقم واتساب للرد عليك.',en:'Add your email or WhatsApp number so we can reply.',de:'Bitte E-Mail oder WhatsApp-Nummer für die Antwort angeben.'}[lang];return}
 if(sendModes.has(mode)&&!consentInput.checked){status.textContent={ar:'وافق على حفظ بياناتك والرد عليك قبل الإرسال.',en:'Consent to saving your details and replying before sending.',de:'Bitte stimmen Sie der Speicherung und Antwort zu.'}[lang];return}
 if(sendModes.has(mode)){
  if(direct.disabled)return;
  const requestId=pendingId||crypto.randomUUID();
  rememberRequest(requestId);
  direct.disabled=true;
  status.textContent={ar:'جارٍ الإرسال…',en:'Sending…',de:'Wird gesendet…'}[lang];
  const slow=setTimeout(()=>{
   if(pendingId===requestId)status.textContent={ar:'لسّا عم ننتظر تأكيد الاستلام. خلي الصفحة مفتوحة وما تعيد الإرسال.',en:'Still waiting for confirmation. Keep this page open without resending.',de:'Wir warten auf die Bestätigung. Bitte die Seite offen lassen und nicht erneut senden.'}[lang];
  },8000);
  try{
   const response=await fetch(companyApi,{method:'POST',signal:AbortSignal.timeout(60000),headers:{'Content-Type':'application/json'},body:JSON.stringify({
    customer:{name,company:'',email,phone,source:src,consent:'1'},
    service:select.value,
    priority:'normal',
    brief:request,
    budget:form.querySelector('[name="budget"]').value.trim(),
    timeline:form.querySelector('[name="timeframe"]').value.trim(),
    idempotency:requestId
   })});
   if(!response.ok)throw Error('request');
   const result=await response.json();
   if(!result.lead_id)throw Error('missing receipt');
   if(pendingId===requestId){
    status.textContent={ar:'استلمنا طلبك رقم ',en:'Enquiry received · ',de:'Anfrage eingegangen · '}[lang]+result.lead_id;
    if(typeof result.portal_url==='string'){
     try{
      const portal=new URL(result.portal_url);
      if(portal.origin===new URL(companyApi).origin&&portal.pathname==='/client'&&!portal.search&&/^#[A-Za-z0-9_-]{43}$/.test(portal.hash)){
       const link=document.createElement('a');
       link.href=portal.href;link.target='_blank';link.rel='noopener noreferrer';
       link.textContent={ar:'افتح بوابة مشروعك الخاصة',en:'Open your private project portal',de:'Privates Projektportal öffnen'}[lang];
       status.append(document.createTextNode(' · '),link);
      }
     }catch{}
    }
   }
  }catch{
   if(pendingId!==requestId)return;
   details.open=true;
   status.textContent={ar:'تعذّر تأكيد الاستلام. أعد المحاولة أو ',en:'Receipt not confirmed. Retry or ',de:'Eingang unbestätigt. Bitte erneut versuchen oder ' }[lang];
   const fallback=document.createElement('a');
   fallback.href='https://wa.me/963936898717?text='+encodeURIComponent(body);
   fallback.target='_blank';fallback.rel='noopener noreferrer';
   fallback.textContent={ar:'افتح مسودة واتساب',en:'open a WhatsApp draft',de:'WhatsApp-Entwurf öffnen'}[lang];
   status.append(fallback);
  }finally{clearTimeout(slow);direct.disabled=false}
  return
 }
 if(mode==='preview'){details.open=true;status.textContent=form.dataset.ready;return}
 if(mode==='copy'){details.open=true;try{await navigator.clipboard.writeText(body);status.textContent=form.dataset.copied}catch{status.textContent=details.querySelector('summary').textContent}}
 else if(mode==='mail')location.href='mailto:'+mail+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 else window.open(mode==='gmail'?'https://mail.google.com/mail/?'+new URLSearchParams({view:'cm',fs:'1',to:mail,su:subject,body}):'https://wa.me/963936898717?text='+encodeURIComponent(body),'_blank','noopener,noreferrer')
 }
}

if(form){
 const copy=({ar:['أرغب في','النشاط','اللغات المطلوبة','الموعد المفضّل'],en:['Interested in','Business','Languages','Target date'],de:['Interesse an','Branche','Sprachen','Wunschtermin']})[lang];
 const field=q('textarea');
 let generated='';
 const product=params.get('product');
 if((product==='desk'||product==='intent')&&!field.value.trim()){
  select.selectedIndex=product==='desk'?2:6;
  const plan=product==='desk'?'NOVA Desk':'NOVA Intent';
  generated=plan+' — '+{ar:'أرغب بعرض اشتراك شهري. حجم الفريق … عدد الطلبات شهرياً … البلد …',en:'Please quote a monthly plan. Team size … Enquiries per month … Country …',de:'Bitte um ein monatliches Angebot. Teamgröße … Anfragen pro Monat … Land …'}[lang];
  field.value=generated;
 }
 function suggest(name){
 if(!field.value.trim()||field.value===generated){
 generated=copy[0]+' '+name+'\n'+copy.slice(1).map(s=>s+' …').join('\n');
 field.value=generated
 }
 form.oninput()
 }
 const demo=params.get('demo');
 if(Object.hasOwn(demoServices,demo))suggest(select.value);
 if(Object.hasOwn(launchPackages,launchPackage)&&select.selectedIndex===3&&!field.value.trim())suggest(launchPackages[launchPackage][lang]||launchPackages[launchPackage].en);
 const planOptions={"ar":["واجهة للموبايل","أكثر من لغة","لوحة إدارة","بحث وفلاتر","نموذج تواصل","استضافة وصيانة"],"en":["Mobile layout","Multiple languages","Admin dashboard","Search and filters","Contact form","Hosting and maintenance"],"de":["Mobiles Layout","Mehrere Sprachen","Verwaltungsoberfläche","Suche und Filter","Kontaktformular","Hosting und Wartung"]};
 if(params.has('plan')&&!field.value.trim()){
  const selected=[...new Set((params.get('plan')||'').split(',').filter(v=>/^[0-5]$/.test(v)))];
  const labels=planOptions[lang]||planOptions.en;
  field.value=[select.value,...selected.map(v=>labels[Number(v)])].join('\n');
 }
 document.querySelectorAll('[data-guide]').forEach(b=>b.onclick=()=>{
 select.selectedIndex=+b.dataset.guide;suggest(select.value);q('#advisor').open=false;field.focus()
 });
 select.addEventListener('change',()=>{if(field.value===generated&&generated)suggest(select.value)});
}

// The static site keeps its existing contact options until a portal is deployed.
const shareButton=q('[data-share-url]');
if(shareButton)shareButton.onclick=async()=>{
 const status=q('#share-status'),link=q('#share-link');
 try{await navigator.clipboard.writeText(shareButton.dataset.shareUrl);status.textContent=shareButton.dataset.shareOk;link.hidden=true}
 catch{link.hidden=false;link.focus();link.select();status.textContent=shareButton.dataset.shareFail}
};

(()=>{'use strict';
const base='https://umhlcozhqlyabaippsvq.supabase.co',key="sb_publishable_FdZbQiLoBY1CERGs-vcQ5A_jo5KdMSv";
const q=id=>document.getElementById(id),root=q('portal'),states=Object.fromEntries(root.dataset.states.split('|').map(v=>v.split(':')));
let session=null,staff=false,selected=null,rows=[],busy=false;
const notice=t=>{q('notice').textContent=t};
const query=(table,params)=>'/rest/v1/'+table+'?'+new URLSearchParams(params);
const workspace=window.createPortalWorkspace({
 root, api, query, item, action, load, detail, base, key, afterWrite,
 getSession:()=>session, isStaff:()=>staff, getId:()=>selected,
 login:async data=>{
  if(!data?.access_token)throw Error('Missing session');
  session=data;
  try{await load();q('login').hidden=true;q('account').hidden=false}
  catch(error){reset();throw error}
 }
});
async function api(path,{method='GET',body,token=session?.access_token,prefer}={}){
 const headers={apikey:key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(prefer)headers.Prefer=prefer;
 const res=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit'});
 if(!res.ok)throw Object.assign(Error('Request failed'),{status:res.status});
 // PostgREST can return 201 with an empty body for return=minimal.
 if(res.status===204 || prefer==='return=minimal')return null;
 const text=await res.text();
 return text.trim()?JSON.parse(text):null;
}
function reset(){workspace.reset();session=null;staff=false;selected=null;rows=[];q('account').hidden=true;q('login').hidden=false;q('detail').hidden=true;q('staff').hidden=true;q('staff-update').hidden=true;q('requests').replaceChildren();q('messages').replaceChildren();q('detail-title').textContent='';q('detail-brief').textContent='';q('detail-status').textContent='';q('new-request').reset();q('message').reset();q('staff-update').reset();q('login').reset()}
async function action(fn){
 if(busy)return;
 busy=true;
 const controls=[...root.querySelectorAll('button:not(:disabled)')];
 controls.forEach(b=>b.disabled=true);
 notice('');
 try{
  const result=await fn();
  notice(typeof result==='string'?result:root.dataset.done);
  }catch(err){
  const limit={ar:'وصلت إلى حد الطلبات المسموح. حاول مرة أخرى لاحقاً أو تواصل معنا.',en:'Request limit reached. Try later or contact us.',de:'Anfragelimit erreicht. Bitte später erneut versuchen oder Kontakt aufnehmen.'};
  notice(err?.status===429?limit[document.documentElement.lang]:root.dataset.error)
 }
 finally{busy=false;controls.forEach(b=>b.disabled=false)}
}

function item(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node}
async function afterWrite(refresh){
 try{await refresh()}
 catch{
  return {ar:'تم الحفظ. حدّث العرض دون إعادة إرسال الطلب.',en:'Saved. Refresh the view without resubmitting.',de:'Gespeichert. Ansicht aktualisieren, nicht erneut senden.'}[document.documentElement.lang];
 }
}
async function load(){
 const roles=await api(query('portal_staff',{select:'user_id',user_id:'eq.'+session.user.id,limit:'1'}));staff=roles.some(r=>r.user_id===session?.user?.id);q('staff').hidden=!staff;
 rows=await api(query('portal_requests',{select:'id,customer_name,service,brief,status,progress,created_at',order:'created_at.desc',limit:'100'}));
 q('requests').replaceChildren();if(!rows.length)q('requests').append(item('p',root.dataset.empty));
 for(const r of rows){const b=item('button',r.customer_name+' · '+r.service+' · '+(states[r.status]||r.status)+' · '+r.progress+'%','portal-request');b.type='button';b.onclick=()=>action(async()=>{await detail(r.id);q('detail').scrollIntoView({block:'start'})});q('requests').append(b)}
 workspace.account();
 if(selected&&rows.some(r=>r.id===selected))await detail(selected);else{selected=null;q('detail').hidden=true}
}
async function detail(id){const r=rows.find(x=>x.id===id);if(!r)return;const messages=await api(query('portal_messages',{select:'id,body,created_at,author_id',request_id:'eq.'+id,order:'created_at.asc',limit:'200'}));selected=id;q('detail-title').textContent=r.service;q('detail-brief').textContent=r.brief;q('detail-status').textContent=(states[r.status]||r.status)+' · '+r.progress+'%';q('staff-update').hidden=!staff;q('staff-update').elements.status.value=r.status;q('staff-update').elements.progress.value=r.progress;q('messages').replaceChildren();for(const m of messages){const n=item('article',new Date(m.created_at).toLocaleString(document.documentElement.lang)+'\n'+m.body,'portal-message');q('messages').append(n)}q('detail').hidden=false;await workspace.show(id)}
q('login').onsubmit=e=>{e.preventDefault();action(async()=>{const f=e.currentTarget,body={email:f.elements.email.value.trim(),password:f.elements.password.value};try{session=await api('/auth/v1/token?grant_type=password',{method:'POST',body,token:null});if(!session?.access_token||!session.user?.email_confirmed_at)throw Error('Verified email required');f.reset();await load();q('login').hidden=true;q('account').hidden=false}catch(err){reset();throw err}})};
q('logout').onclick=()=>action(async()=>{const token=session?.access_token;reset();if(token)await api('/auth/v1/logout',{method:'POST',token})});
q('refresh').onclick=()=>action(load);
q('new-request').onsubmit=e=>{e.preventDefault();action(async()=>{const f=e.currentTarget;await api('/rest/v1/portal_requests',{method:'POST',body:Object.fromEntries(new FormData(f)),prefer:'return=minimal'});f.reset();return afterWrite(load)})};
q('message').onsubmit=e=>{e.preventDefault();action(async()=>{if(!selected)return;const f=e.currentTarget;await api('/rest/v1/portal_messages',{method:'POST',body:{request_id:selected,body:f.elements.body.value.trim()},prefer:'return=minimal'});f.reset();return afterWrite(()=>detail(selected))})};
q('staff-update').onsubmit=e=>{e.preventDefault();action(async()=>{if(!staff||!selected)return;const f=e.currentTarget;const result=await api(query('portal_requests',{id:'eq.'+selected,select:'id'}),{method:'PATCH',body:{status:f.elements.status.value,progress:Number(f.elements.progress.value)},prefer:'return=representation'});if(result.length!==1)throw Error('Update denied');return afterWrite(load)})};
window.addEventListener('pagehide',reset);
if(window.location){
 const t=(ar,en,de)=>({ar,en,de})[document.documentElement.lang]||en;
 const login=q('login');
 const open=window.AYOUB_PUBLIC_PORTAL===true;
 if(open){
  q('access-help').textContent=t('لإنشاء حساب أو تسجيل الدخول، أدخل بريدك الإلكتروني واطلب رابط الدخول. أكّد بريدك من الرسالة. لا تحتاج إلى كلمة مرور.','To register or sign in, enter your email and request a link. Confirm your address from the message. No password is required.','Zum Registrieren oder Anmelden E-Mail-Adresse eingeben und Link anfordern. Bestätigen Sie Ihre Adresse in der E-Mail. Ein Passwort ist nicht erforderlich.');
 }
 const link=item('button',open?t('إنشاء حساب أو الدخول عبر البريد','Register or sign in by email','Per E-Mail registrieren oder anmelden'):t('أرسل رابط دخول لبريدي','Email me a login link','Anmeldelink per E-Mail senden'));
 link.type='button';
 link.onclick=()=> {
  const field=login.elements.email;
  if(!field.reportValidity())return;
  action(async()=>{
   await api('/auth/v1/otp',{method:'POST',token:null,body:{email:field.value.trim(),create_user:open}});
   return t('تحقق من بريدك الإلكتروني وافتح رابط الدخول. إذا لم تصل الرسالة، تحقق من البريد غير المرغوب فيه.','Check your email and open the sign-in link. If it does not arrive, check spam.','Öffnen Sie den Anmeldelink in Ihrem E-Mail-Postfach. Prüfen Sie auch den Spamordner.');
  });
 };
 if(open)login.elements.email.closest('label').after(link);else login.append(link);
 const hash=new URLSearchParams(window.location.hash.slice(1));
 if(hash.has('access_token')||hash.has('error')||hash.has('refresh_token')){
  window.history.replaceState(null,'',window.location.pathname);
  action(async()=>{
   const token=hash.get('access_token');
   if(!token||hash.has('error')||!['magiclink','signup','invite','email'].includes(hash.get('type')))throw Error('Invalid link');
   const user=await api('/auth/v1/user',{token});
   if(!user?.email_confirmed_at||!user.email||user.is_anonymous)throw Error('Not verified');
   if(!window.confirm(t('تسجيل الدخول باسم','Sign in as','Anmelden als')+' '+user.email+'?'))return '';
   session={access_token:token,user};
   try{await load();login.reset();login.hidden=true;q('account').hidden=false}
   catch(error){reset();throw error}
  });
 }
}
})();

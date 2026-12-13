// The server enforces access through RLS. UI gates only control what is shown.
window.createPortalWorkspace=function(ctx){
 const {root,api,query,item,action,detail,base,key,getSession,isStaff,getId}=ctx;
 const lang=document.documentElement.lang;
 const t=(ar,en,de)=>({ar,en,de})[lang];
 const get=id=>document.getElementById(id);
 const node=(tag,parent,text='')=>{
  const el=item(tag,text);
  parent.append(el);
  return el;
 };
 const panel=(parent,title)=>{
  const el=node('section',parent);
  el.className='portal-panel';
  node('h3',el,title);
  return el;
 };
 const button=(p,title,fn)=>{
  const b=node('button',p,title);b.type='button';
  b.onclick=()=>action(fn);
  return b;
 };
 const form=(p,title,fn)=>{
  const el=node('form',p);
  el.className='dark portal-form';
  node('h4',el,title);
  el.onsubmit=e=>{
   e.preventDefault();
   const values=Object.fromEntries(new FormData(el));
   return action(()=>fn(values,el));
  };
  return el;
 };
 const field=(p,name,label,type='text',max=100,required=true)=>{
  const wrapper=node('label',p,label);
  const el=node(['textarea','select'].includes(type)?type:'input',wrapper);
  if(el.tagName==='INPUT')el.type=type;
  if(el.tagName==='SELECT')for(const [v,s] of Object.entries(max))el.add(new Option(s,v));
  else if(type==='text'||type==='textarea'){el.maxLength=max;el.dir='auto';if(required)el.pattern='.*\\S.*'}
  el.name=name;el.required=required;return el;
 };
 const submit=(p,label=t('حفظ','Save','Speichern'))=>node('button',p,label);
 const insert=(table,body)=>api('/rest/v1/'+table,{method:'POST',body,prefer:'return=minimal'});
 const read=(table,params)=>api(query(table,{select:'*',...params}));
 const reload=()=>ctx.afterWrite?ctx.afterWrite(()=>detail(getId())):detail(getId());
 const kinds={quote:t('عرض سعر','Quote','Angebot'),contract:t('عقد','Contract','Vertrag'),invoice:t('فاتورة','Invoice','Rechnung'),delivery:t('تسليم','Delivery','Lieferung')};
 const answers={accept:t('قبول العرض','Accept quote','Angebot annehmen'),decline:t('رفض العرض','Decline quote','Angebot ablehnen')};
 const ticketStates={open:t('مفتوح','Open','Offen'),review:t('قيد المراجعة','In review','In Prüfung'),resolved:t('تم الحل','Resolved','Erledigt')};
 const profile=panel(get('account'),t('حسابي','My profile','Mein Profil'));
 const extra=node('div',get('detail'));
 const filesUrl='/storage/v1/object/';
 const bucket='ayoub-deliveries';
 const storage=async(path,method='GET',body)=>{
  const token=getSession()?.access_token;
  if(!token)throw Error('Missing session');
  const headers={apikey:key,Authorization:'Bearer '+token};
  if(body)headers['Content-Type']=body.type||'application/json';
  const res=await fetch(base+filesUrl+path,{method,headers,body,credentials:'omit',cache:'no-store'});
  if(!res.ok||token!==getSession()?.access_token)throw Error('File request failed');
  return res;
 };
 function account(){
  profile.hidden=false;
  profile.replaceChildren();
  const user=getSession()?.user;
  if(!user)return;
  node('strong',profile,user.email);
  const edit=form(profile,t('الاسم المعروض','Display name','Anzeigename'),async({display_name})=>{
   const updated=await api('/auth/v1/user',{method:'PUT',body:{data:{display_name:display_name.trim()}}});
   getSession().user=updated;
   account();
  });
  const name=field(edit,'display_name',t('الاسم','Name','Name'));
  name.value=user.user_metadata?.display_name||'';
  if(!get('new-request').elements.customer_name.value)get('new-request').elements.customer_name.value=name.value;
  submit(edit);
 }
 function documents(parent,rows,choices){
  const area=panel(parent,t('المستندات','Documents','Dokumente'));
  if(!rows.length)node('p',area,root.dataset.empty);
  for(const d of rows){
   const el=node('article',area);
   node('strong',el,kinds[d.kind]+' · '+d.reference);
   if(d.amount!==null)node('b',el,new Intl.NumberFormat(lang,{style:'currency',currency:d.currency}).format(d.amount));
   node('p',el,d.body);
   if(d.kind!=='quote')continue;
   const choice=choices.find(c=>c.document_id===d.id);
   if(choice)node('small',el,answers[choice.decision]+' · '+new Date(choice.created_at).toLocaleDateString(lang));
   else if(!isStaff())for(const [decision,label] of Object.entries(answers)){
    button(el,label,async()=>{
     if(!window.confirm(label+' · '+d.reference+'? '+t('لا يمكن تغيير الاختيار من البوابة.','This choice cannot be changed in the portal.','Diese Auswahl kann im Portal nicht geändert werden.')))return '';
     await insert('portal_decisions',{document_id:d.id,decision});return reload()
    })
   }
  }
  if(!isStaff())return;
  const f=form(area,t('إرسال مستند للعميل','Issue a document','Dokument freigeben'),async v=>{
   if(['quote','invoice'].includes(v.kind)&&!v.amount)throw Error('Amount required');
   if(!window.confirm(t('تأكيد إتاحة المستند للعميل؟','Release this document to the client?','Dokument für Kunden freigeben?')))return '';
   await insert('portal_documents',{...v,request_id:getId(),amount:v.amount||null,currency:v.amount?v.currency:null});return reload();
  });
  field(f,'kind',t('النوع','Type','Typ'),'select',kinds);
  field(f,'reference',t('مرجع فريد','Unique reference','Referenz'),'text',90);
  field(f,'body',t('التفاصيل والشروط','Scope and terms','Umfang und Bedingungen'),'textarea',6000);
  const amount=field(f,'amount',t('القيمة للعرض أو الفاتورة','Quote or invoice amount','Betrag für Angebot oder Rechnung'),'number',0,false);
  amount.step='0.01';amount.min='0';
  field(f,'currency',t('العملة','Currency','Währung'),'select',Object.fromEntries(['USD','EUR','GBP','SAR','AED','QAR','KWD','SYP'].map(s=>[s,s])));
  submit(f,t('مشاركة','Share','Freigeben'))
 }
 function support(parent,tickets){
  const area=panel(parent,t('الدعم الفني','Support','Support'));
  if(!isStaff()){
   const f=form(area,t('فتح تذكرة','Open ticket','Ticket eröffnen'),async({body})=>{
    if(!body.trim())throw Error('Empty ticket');
    await insert('portal_tickets',{body:body.trim(),request_id:getId()});return reload()
   });
   field(f,'body',t('وصف المشكلة','Issue','Problem'),'textarea',2000);submit(f)
  }
  for(const ticket of tickets){
   const el=node('article',area);
   node('strong',el,ticketStates[ticket.state]+' · '+new Date(ticket.created_at).toLocaleDateString(lang));
   node('p',el,ticket.body);
   if(!isStaff()){if(ticket.reply)node('blockquote',el,ticket.reply);continue}
   const f=form(el,t('تحديث التذكرة','Update ticket','Ticket bearbeiten'),async body=>{
    const changed=await api(query('portal_tickets',{id:'eq.'+ticket.id,select:'id'}),{method:'PATCH',body,prefer:'return=representation'});
    if(changed.length!==1)throw Error('Not saved');
    return reload()
   });
   field(f,'state',t('الحالة','Status','Status'),'select',ticketStates).value=ticket.state;
   field(f,'reply',t('الرد','Response','Antwort'),'textarea',2000).value=ticket.reply;submit(f);
  }
 }
 async function files(parent,id){
  const area=panel(parent,t('ملفات التسليم','Delivery files','Dateien'));
  const listed=await storage('list/'+bucket,'POST',JSON.stringify({prefix:id+'/',limit:100,sortBy:{column:'created_at',order:'desc'}}));
  const objects=await listed.json();
  if(!objects.length)node('p',area,root.dataset.empty);
  for(const o of objects){
   if(!/^[a-zA-Z0-9._-]+\.(pdf|jpg|png)$/.test(o.name))continue;
   const stamp=Number(o.name.split('.')[0]);
   const title=/^\d{13}\./.test(o.name)?t('?????','Download','Herunterladen')+' ? '+o.name.split('.').pop().toUpperCase()+' ? '+new Date(stamp).toLocaleString(lang):o.name;
   button(area,title,async()=>{
    const r=await storage('authenticated/'+bucket+'/'+id+'/'+encodeURIComponent(o.name));
    const a=document.createElement('a');
    a.href=URL.createObjectURL(await r.blob());a.download=o.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   })
  }
  if(!isStaff())return;
  const f=form(area,t('تسليم ملف','Deliver file','Datei bereitstellen'),async({file})=>{
   const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[file.type];
   if(!ext||file.size>5242880||!file.size)throw Error('Unsupported file');
   if(!window.confirm(t('مشاركة الملف مع العميل؟','Share file with this client?','Datei mit Kunden teilen?')))return '';
   await storage(bucket+'/'+id+'/'+Date.now()+'.'+ext,'POST',file);return reload();
  });
  field(f,'file','PDF, PNG, JPG · 5 MB','file').accept='application/pdf,image/png,image/jpeg';submit(f)
 }
 async function show(id){
  extra.replaceChildren();
  const filter={request_id:'eq.'+id,order:'created_at.desc',limit:'100'};
  const [docs,tickets]=await Promise.all([read('portal_documents',filter),read('portal_tickets',filter)]);
  const choices=docs.length?await read('portal_decisions',{document_id:'in.('+docs.map(d=>d.id).join(',')+')'}):[];
  if(getId()!==id||!getSession())return;
  documents(extra,docs,choices);support(extra,tickets);
  try{await files(extra,id)}catch{node('p',extra,t('تعذر تحميل الملفات.','Files unavailable.','Dateien nicht verfügbar.'))}
 }
 return {account,show,reset(){extra.replaceChildren();profile.replaceChildren()}};
};

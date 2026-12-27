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
 const stages={todo:t('جديدة','To do','Offen'),active:t('قيد التنفيذ','In progress','In Arbeit'),review:t('للمراجعة','In review','Prüfung'),approved:t('معتمدة','Approved','Freigegeben')};
 async function tasks(parent,id){
  const uid=getSession().user.id;
  const rows=await read('portal_tasks',{...(id?{request_id:'eq.'+id}:{assignee:'eq.'+uid}),order:'due.asc.nullslast,created_at.desc'});
  if(!parent.isConnected||getSession()?.user.id!==uid)return;
  parent.replaceChildren();
  if(!rows.length)node('p',parent,t('لا توجد مهام','No tasks','Keine Aufgaben'));
  for(const row of rows){
   const box=panel(parent,row.title);
   node('p',box,[row.request_id.slice(0,8),stages[row.state],row.due,id?row.assignee:''].filter(Boolean).join(' · '));
   if(row.note)node('p',box,row.note);
   if(row.state==='approved'&&!isStaff())continue;
   const update=form(box,t('تحديث المهمة','Update task','Aufgabe ändern'),async v=>{
    const changed=await api(query('portal_tasks',{id:'eq.'+row.id,state:'eq.'+row.state,select:'id'}),{method:'PATCH',body:{state:v.state,note:v.note.trim()},prefer:'return=representation'});
    if(!changed?.length)throw Error('Refresh tasks');
    await tasks(parent,id);
   });
   const {approved,...open}=stages;
   field(update,'state',t('الحالة','Status','Status'),'select',isStaff()?stages:open).value=row.state;
   field(update,'note',t('آخر تحديث للفريق','Latest team note','Letzte Teamnotiz'),'textarea',1500,false).value=row.note;
   submit(update);
  }
 }
 function projectTools(id){
  if(isStaff()){
   const area=panel(extra,t('التنفيذ وضبط الجودة','Tasks and quality review','Aufgaben und Prüfung'));
   const list=node('div',area);
   const create=form(area,t('إسناد مهمة داخلية','Assign internal task','Aufgabe zuweisen'),async v=>{
    if(!window.confirm(t('تأكد من معرّف المبرمج قبل مشاركة المهمة','Verify the developer ID before sharing','Entwickler-ID vor Freigabe prüfen')+' '+v.assignee))return;
    await insert('portal_tasks',{request_id:id,assignee:v.assignee.trim(),title:v.title.trim(),due:v.due||null});
    create.reset();await tasks(list,id);
   });
   field(create,'assignee',t('معرّف حساب المبرمج','Developer account ID','Entwickler-ID'),'text',36).pattern='[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}';
   field(create,'title',t('المطلوب ومعيار القبول','Task and acceptance criteria','Aufgabe und Abnahmekriterien'),'textarea',500);
   field(create,'due',t('الموعد','Due date','Termin'),'date',10,false);
   submit(create);submit(form(area,'',()=>tasks(list,id)),t('عرض المهام','Show tasks','Aufgaben anzeigen'));
  }
  const area=panel(extra,t('ملفات المتطلبات','Requirement files','Projektanforderungen'));
  const list=node('div',area);
  const refresh=async()=>{
   const r=await storage('list/nova-briefs','POST',JSON.stringify({prefix:id+'/',limit:100,sortBy:{column:'name',order:'desc'}}));
   const entries=await r.json();list.replaceChildren();
   if(!entries.length)node('p',list,t('لا توجد ملفات','No files','Keine Dateien'));
   for(const entry of entries){
    if(!/^\d{13}\.(pdf|jpg|png)$/.test(entry.name))continue;
    button(list,new Date(Number(entry.name.split('.')[0])).toLocaleString(lang)+' · '+entry.name.split('.')[1],async()=>{
     const blob=await (await storage('authenticated/nova-briefs/'+id+'/'+entry.name)).blob();
     const a=document.createElement('a');a.download=entry.name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
   }
  };
  if(!isStaff()){
   const upload=form(area,'PDF / PNG / JPG · 5 MB',async({briefFile})=>{
    const ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[briefFile.type];
    if(!ext||!briefFile.size||briefFile.size>5242880)throw Error('Invalid file');
    await storage('nova-briefs/'+id+'/'+Date.now()+'.'+ext,'POST',briefFile);upload.reset();await refresh();
   });
   field(upload,'briefFile',t('ملف المتطلبات','Requirements','Anforderungen'),'file').accept='application/pdf,image/jpeg,image/png';
   submit(upload,t('رفع الملف','Upload','Hochladen'));
  }
  submit(form(area,'',refresh),t('عرض الملفات','List files','Dateien anzeigen'));
 }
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
  if(user.id){
   const mine=panel(profile,t('مهامي كمبرمج','Developer tasks','Entwickleraufgaben'));
   node('p',mine,t('معرّف حسابي','My account ID','Meine Konto-ID')+' · '+user.id);
   const list=node('div',mine);
   submit(form(mine,'',()=>tasks(list)),t('عرض مهامي','My tasks','Meine Aufgaben'));
  }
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
   if(v.kind==='invoice'&&(!(Number(v.amount)>0)||rows.some(d=>d.kind==='invoice')))throw Error('One positive final invoice required');
   if(!window.confirm(t('تأكيد إتاحة المستند للعميل؟','Release this document to the client?','Dokument für Kunden freigeben?')))return '';
   await insert('portal_documents',{...v,request_id:getId(),amount:v.amount||null,currency:v.amount?v.currency:null});return reload();
  });
  field(f,'kind',t('النوع','Type','Typ'),'select',Object.fromEntries(Object.entries(kinds).filter(([kind])=>kind!=='invoice'||!rows.some(d=>d.kind==='invoice'))));
  field(f,'reference',t('مرجع فريد','Unique reference','Referenz'),'text',90);
  field(f,'body',t('التفاصيل والشروط','Scope and terms','Umfang und Bedingungen'),'textarea',6000);
  const amount=field(f,'amount',t('القيمة للعرض أو الفاتورة','Quote or invoice amount','Betrag für Angebot oder Rechnung'),'number',0,false);
  amount.step='0.01';amount.min='0';
  field(f,'currency',t('العملة','Currency','Währung'),'select',Object.fromEntries(['USD','EUR','GBP','SAR','AED','QAR','KWD','SYP'].map(s=>[s,s])));
  submit(f,t('مشاركة','Share','Freigeben'))
 }
 function payment(parent,invoice,confirmed,owner){
  const area=panel(parent,t('الدفع والتسليم','Payment and delivery','Zahlung und Lieferung'));
  if(!invoice){node('p',area,t('بانتظار الفاتورة النهائية. التسليم مقفل.','Awaiting final invoice. Delivery is locked.','Schlussrechnung ausstehend. Lieferung gesperrt.'));return;}
  const amount=new Intl.NumberFormat(lang,{style:'currency',currency:invoice.currency}).format(invoice.amount);
  node('strong',area,invoice.reference+' · '+amount);
  node('p',area,confirmed?t('تم تأكيد استلام الحوالة.','Bank transfer confirmed.','Banküberweisung bestätigt.'):t('بانتظار تأكيد استلام الحوالة من الإدارة. إرسال إيصال لا يفتح التسليم.','Awaiting confirmation of the bank transfer by the owner. A receipt does not unlock delivery.','Bestätigung des Zahlungseingangs durch den Inhaber ausstehend. Ein Beleg gibt die Lieferung nicht frei.'));
  if(!owner||confirmed)return;
  const f=form(area,t('تأكيد وصول الحوالة إلى الحساب','Confirm funds received in bank account','Zahlungseingang auf dem Bankkonto bestätigen'),async v=>{
   if(Number(v.received_amount)!==Number(invoice.amount)||v.currency!==invoice.currency||!v.transfer_reference.trim())throw Error('Transfer does not match invoice');
   if(!window.confirm(t('هل تحققت من وصول كامل المبلغ إلى حسابك البنكي؟ هذا التأكيد يفتح التسليم ولا يمكن التراجع عنه من البوابة.','Have you verified the full amount in your bank account? This unlocks delivery and cannot be undone in the portal.','Haben Sie den vollständigen Eingang auf Ihrem Bankkonto geprüft? Dies gibt die Lieferung frei und kann im Portal nicht rückgängig gemacht werden.')+' '+amount))return '';
   await insert('portal_payment_confirmations',{request_id:getId(),invoice_id:invoice.id,received_amount:v.received_amount,currency:v.currency,transfer_reference:v.transfer_reference.trim()});
   return reload();
  });
  const a=field(f,'received_amount',t('المبلغ المستلم فعلياً','Actual amount received','Tatsächlich erhaltener Betrag'),'number');a.min='0.01';a.step='0.01';
  field(f,'currency',t('عملة الحوالة','Transfer currency','Überweisungswährung'),'select',Object.fromEntries(['USD','EUR','GBP','SAR','AED','QAR','KWD','SYP'].map(s=>[s,s]))).value=invoice.currency;
  field(f,'transfer_reference',t('مرجع الحركة البنكية (خاص)','Bank transaction reference (private)','Banktransaktionsreferenz (privat)'),'text',120);
  submit(f,t('تأكيد الاستلام وفتح التسليم','Confirm receipt and unlock delivery','Eingang bestätigen und Lieferung freigeben'));
 }
 function operations(parent,jobs,events,drafts){
  const area=panel(parent,t('متابعة التشغيل الخاصة بالمالك','Owner operations','Inhaber-Betrieb'));
  const stageNames={intake:t('استقبال','Intake','Annahme'),scope:t('متطلبات','Scope','Umfang'),quote:t('تسعير','Quote','Angebot'),contract:t('اتفاق','Contract','Vertrag'),planning:t('تخطيط','Planning','Planung'),build:t('تنفيذ','Build','Umsetzung'),testing:t('اختبار','Testing','Test'),security:t('أمان','Security','Sicherheit'),documentation:t('توثيق','Documentation','Dokumentation'),delivery:t('تسليم','Delivery','Lieferung'),support:t('دعم','Support','Support')};
  const stateNames={waiting_for_worker:t('بانتظار تشغيل المحرك الذكي','Waiting for agent runtime','Warten auf Assistenzsystem'),queued:t('في الانتظار','Queued','Warteschlange'),running:t('قيد المعالجة','Running','In Arbeit'),blocked:t('متوقف للمراجعة','Blocked for review','Prüfung erforderlich'),completed:t('مكتمل','Completed','Abgeschlossen'),failed:t('تعذر التنفيذ','Failed','Fehlgeschlagen')};
  const eventNames={request_received:t('طلب جديد','New request','Neue Anfrage'),payment_confirmed:t('تأكيد الحوالة','Payment confirmed','Zahlung bestätigt'),worker_blocked:t('توقف المعالجة','Processing blocked','Verarbeitung blockiert'),quality_passed:t('اجتاز فحص الجودة','Quality passed','Qualität geprüft'),delivery_ready:t('جاهز للتسليم','Ready for delivery','Lieferbereit'),delivered:t('تم التسليم','Delivered','Geliefert')};
  if(!jobs.length)node('p',area,t('طلب قديم، لم يُدرج تلقائياً.','Existing request; not automatically queued.','Bestehende Anfrage; nicht automatisch eingeplant.'));
  for(const j of jobs)node('strong',area,stageNames[j.stage]+' · '+stateNames[j.state]);
  for(const e of events)node('p',area,eventNames[e.kind]+' · '+new Date(e.created_at).toLocaleString(lang));
  for(const d of drafts){
   node('h4',area,t('مسودة الاستقبال الداخلية — لم تعتمد','Internal intake draft — not approved','Interner Entwurf — nicht freigegeben'));
   node('p',area,d.summary);
   node('strong',area,t('المتطلبات الواردة','Stated requirements','Genannte Anforderungen'));
   const requirements=node('ul',area);for(const v of d.requirements||[])if(typeof v==='string')node('li',requirements,v);
   node('strong',area,t('أسئلة التوضيح','Clarifying questions','Rückfragen'));
   const questions=node('ul',area);for(const v of d.clarifications||[])if(typeof v==='string')node('li',questions,v);
   node('p',area,d.scope_notes);
  }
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
  const f=form(area,t('تجهيز ملف للتسليم بعد الدفع','Stage file for delivery after payment','Datei für Lieferung nach Zahlung bereitstellen'),async({file})=>{
   const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[file.type];
   if(!ext||file.size>5242880||!file.size)throw Error('Unsupported file');
   if(!window.confirm(t('تجهيز الملف؟ لن يتمكن العميل من تنزيله قبل تأكيد الدفع.','Stage this file? The client cannot download it before payment is confirmed.','Datei bereitstellen? Der Kunde kann sie erst nach Zahlungsbestätigung herunterladen.')))return '';
   await storage(bucket+'/'+id+'/'+Date.now()+'.'+ext,'POST',file);return reload();
  });
  field(f,'file','PDF, PNG, JPG · 5 MB','file').accept='application/pdf,image/png,image/jpeg';submit(f)
 }
 async function show(id){
  extra.replaceChildren();
  const filter={request_id:'eq.'+id,order:'created_at.desc',limit:'100'};
  const [docs,tickets,confirmations,owners]=await Promise.all([read('portal_documents',filter),read('portal_tickets',filter),read('portal_payment_confirmations',{select:'request_id,invoice_id,confirmed_at',request_id:'eq.'+id}),isStaff()?read('portal_payment_owners',{select:'user_id'}):Promise.resolve([])]);
  const choices=docs.length?await read('portal_decisions',{document_id:'in.('+docs.map(d=>d.id).join(',')+')'}):[];
  if(getId()!==id||!getSession())return;
  const invoice=docs.find(d=>d.kind==='invoice');
  const confirmed=!!invoice&&confirmations.some(c=>c.invoice_id===invoice.id&&c.request_id===id);
  const owner=isStaff()&&owners.some(o=>o.user_id===getSession()?.user?.id);
  documents(extra,docs,choices);payment(extra,invoice,confirmed,owner);support(extra,tickets);
  if(owner){
   try{
    const [jobs,events,drafts]=await Promise.all([read('portal_agent_jobs',{request_id:'eq.'+id,select:'stage,state,updated_at'}),read('portal_owner_events',{request_id:'eq.'+id,select:'kind,created_at',order:'created_at.desc',limit:'30'}),read('portal_agent_intake_drafts',{request_id:'eq.'+id,select:'language,summary,requirements,clarifications,scope_notes'})]);
    if(getId()!==id||!getSession())return;
    operations(extra,jobs,events,drafts);
   }catch{node('p',extra,t('تعذر تحميل حالة التشغيل.','Operations unavailable.','Betriebsstatus nicht verfügbar.'))}
  }
  projectTools(id);
  if(!isStaff()&&!confirmed)return;
  try{await files(extra,id)}catch{node('p',extra,t('تعذر تحميل الملفات.','Files unavailable.','Dateien nicht verfügbar.'))}
 }
 return {account,show,reset(){extra.replaceChildren();profile.replaceChildren()}};
};

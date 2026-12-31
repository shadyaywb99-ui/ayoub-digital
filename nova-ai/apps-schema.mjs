export const APP_TYPES=Object.freeze(['text','textarea','number','date','select','checkbox']);
const trim=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function validateSpec(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('INVALID_SPEC');
 const title=trim(raw.title,80),description=trim(raw.description,240),layout=raw.layout==='board'?'board':'table';
 if(!title||!Array.isArray(raw.fields)||raw.fields.length<1||raw.fields.length>10)throw Error('INVALID_SPEC');
 const ids=new Set(),fields=raw.fields.map(f=>{
 if(!f||typeof f!=='object'||!APP_TYPES.includes(f.type)||typeof f.id!=='string'||!/^[a-z][a-z0-9_]{0,23}$/.test(f.id)||['constructor','prototype'].includes(f.id)||ids.has(f.id))throw Error('INVALID_FIELD');
 ids.add(f.id);const label=trim(f.label,48);if(!label)throw Error('INVALID_FIELD');
 const out={id:f.id,label,type:f.type,required:f.required===true};
 if(f.type==='select'){if(!Array.isArray(f.options)||f.options.length<2||f.options.length>8)throw Error('INVALID_OPTIONS');out.options=f.options.map(x=>trim(x,40));if(out.options.some(x=>!x)||new Set(out.options).size!==out.options.length)throw Error('INVALID_OPTIONS');}
 return out;
 });
 let group=typeof raw.group==='string'&&fields.some(f=>f.id===raw.group&&f.type==='select')?raw.group:'';
 if(layout==='board'&&!group)throw Error('BOARD_NEEDS_SELECT');
 return {title,description,layout,group,fields};
}
export function normalizeRecords(spec,raw){
 if(!Array.isArray(raw)||raw.length>500)throw Error('INVALID_RECORDS');
 const ids=new Set(),out=[];
 for(const record of raw){
  if(!record||typeof record.id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(record.id)||ids.has(record.id)||!record.values||typeof record.values!=='object'||Array.isArray(record.values))throw Error('INVALID_RECORD');
  ids.add(record.id);const values={};
  for(const field of spec.fields){
   let value=Object.prototype.hasOwnProperty.call(record.values,field.id)?record.values[field.id]:null;
   if(field.type==='checkbox'){if(value!==null&&typeof value!=='boolean')throw Error('INVALID_VALUE');value=value===true;}
   else if(value===null||value===''){value='';}
   else if(field.type==='number'){if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e12)throw Error('INVALID_VALUE');}
   else if(field.type==='date'){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw Error('INVALID_VALUE');}
   else if(field.type==='select'){if(typeof value!=='string'||!field.options.includes(value))throw Error('INVALID_VALUE');}
   else {if(typeof value!=='string'||value.length>(field.type==='textarea'?1500:240))throw Error('INVALID_VALUE');}
   if(field.required&&(value===''||field.type==='checkbox'&&!value))throw Error('REQUIRED_VALUE');values[field.id]=value;
  }
  out.push({id:record.id,values});
 }
 return out;
}
export function parseCloudSpec(text){
 const raw=String(text).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');if(raw.length>12000)throw Error('INVALID_SPEC');return validateSpec(JSON.parse(raw));
}
export function promptSpec(goal,lang){
 const s=typeof goal==='string'?goal.trim().slice(0,900):'';if(!s)throw Error('EMPTY_GOAL');
 return 'Return ONLY compact JSON for a generic local CRUD app, no code, no markdown. Match this schema: {"title":"App","description":"Purpose","layout":"table","group":"","fields":[{"id":"name","label":"Name","type":"text","required":true},{"id":"status","label":"Status","type":"select","options":["New","Done"]}]} . Use 2-6 fields, type text,textarea,number,date,select,checkbox. Unique lowercase ASCII ids. A board layout requires group equal to a select field id. No external actions, no data, no credentials. Labels and title in '+(lang==='ar'?'Arabic':'English')+'. User goal: '+JSON.stringify(s);
}
export function templateSpec(id,lang='en'){
 const a=lang==='ar',t=(en,ar)=>a?ar:en,field=(id,label,type='text',required=false,options)=>({id,label,type,required,...options?{options}:{}});
 const state=(id='status',opts=[t('New','جديد'),t('In progress','قيد العمل'),t('Done','مكتمل')])=>field(id,t('Status','الحالة'),'select',true,opts);
 let spec;
 switch(id){
 case 'clients':spec={title:t('Client workspace','إدارة العملاء'),description:t('Manage leads and follow up on real projects.','نظّم العملاء المحتملين ومتابعة المشاريع.'),layout:'board',group:'status',fields:[field('client',t('Client','العميل'),'text',true),field('service',t('Service','الخدمة')),state('status',[t('New','جديد'),t('Contacted','تم التواصل'),t('Proposal','عرض سعر'),t('Won','تم الاتفاق')]),field('value',t('Estimated value','القيمة المقدرة'),'number'),field('followup',t('Follow-up date','موعد المتابعة'),'date'),field('notes',t('Notes','ملاحظات'),'textarea')]};break;
 case 'inventory':spec={title:t('Inventory manager','إدارة المخزون'),description:t('Track items, quantity and unit cost.','تابع المنتجات والكميات وتكلفة الوحدة.'),layout:'table',group:'category',fields:[field('item',t('Item','المنتج'),'text',true),field('sku',t('SKU','الرمز')),field('category',t('Category','الفئة'),'select',true,[t('Supplies','مستلزمات'),t('Equipment','معدات'),t('Other','أخرى')]),field('quantity',t('Quantity','الكمية'),'number',true),field('cost',t('Unit cost','تكلفة الوحدة'),'number'),field('reorder',t('Needs reorder','يحتاج إعادة طلب'),'checkbox')]};break;
 case 'study':spec={title:t('Study organizer','منظم الدراسة'),description:t('Organize courses and revision deadlines.','نظّم المواد ومواعيد المراجعة.'),layout:'board',group:'status',fields:[field('topic',t('Topic','الموضوع'),'text',true),field('course',t('Course','المادة')),state(),field('date',t('Revision date','موعد المراجعة'),'date'),field('notes',t('Notes','ملاحظات'),'textarea')]};break;
 case 'feedback':spec={title:t('Feedback tracker','متابعة الملاحظات'),description:t('Record feedback and resolutions locally.','سجّل الملاحظات والحلول محلياً.'),layout:'table',group:'status',fields:[field('subject',t('Subject','الموضوع'),'text',true),field('feedback',t('Feedback','الملاحظة'),'textarea',true),field('rating',t('Rating (optional)','التقييم (اختياري)'),'number'),state(),field('date',t('Date','التاريخ'),'date')]};break;
 case 'tasks':spec={title:t('Task board','لوحة المهام'),description:t('Plan, track and finish tasks.','خطط للمهام وتابعها حتى الإنجاز.'),layout:'board',group:'status',fields:[field('task',t('Task','المهمة'),'text',true),state(),field('priority',t('Priority','الأولوية'),'select',true,[t('Low','منخفضة'),t('Normal','عادية'),t('High','عالية')]),field('due',t('Due date','الموعد'),'date'),field('done',t('Reviewed','تمت المراجعة'),'checkbox'),field('notes',t('Notes','ملاحظات'),'textarea')]};break;
 default:spec={title:t('My app','تطبيقي'),description:'',layout:'table',group:'',fields:[field('name',t('Name','الاسم'),'text',true)]};
 }return validateSpec(spec);
}
export function csvCell(value){
 const s=String(value??'');const safe=typeof value==='number'||typeof value==='boolean'?s:/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(s)?"'"+s:s;return '"'+safe.replace(/"/g,'""')+'"';
}
export function recordsCSV(spec,records){return [spec.fields.map(f=>csvCell(f.label)).join(','),...records.map(r=>spec.fields.map(f=>csvCell(r.values[f.id])).join(','))].join('\r\n')}
export function safeScriptJSON(value){return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}

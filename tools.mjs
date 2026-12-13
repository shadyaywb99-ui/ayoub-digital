export function invoiceTotals(items,discount,tax){
 const cents=n=>Math.round(Number(n)*100);
 if(!Array.isArray(items)||!items.length||items.length>30)throw Error('items');
 const lines=items.map(({qty,price})=>{if(!Number.isInteger(Number(qty))||Number(qty)<1||Number(qty)>10000||!Number.isFinite(Number(price))||Number(price)<0||Number(price)>100000000)throw Error('item');return Number(qty)*cents(price)});
 const subtotal=lines.reduce((a,b)=>a+b,0),d=cents(discount),rate=Number(tax);
 if(!Number.isSafeInteger(subtotal)||!Number.isFinite(d)||d<0||d>subtotal||!Number.isFinite(rate)||rate<0||rate>100)throw Error('discount or tax');
 const taxable=subtotal-d, taxCents=Math.round(taxable*rate/100),total=taxable+taxCents;
 if(!Number.isSafeInteger(total))throw Error('total');
 return {lines,subtotal,discount:d,tax:taxCents,total};
}
export function adText({product,audience,benefit,tone,cta}){
 const end=cta.trim()||'راسلنا لمعرفة التفاصيل.';
 if(tone==='professional')return ['إلى '+audience+'،','نقدم '+product+' بهدف تحقيق الفائدة التالية: '+benefit,end].join('\n\n');
 if(tone==='short')return [product+' — '+benefit,'مخصص لـ '+audience+'.',end].join('\n');
 return ['يا '+audience+'، هل تبحثون عن '+product+'؟','الفائدة: '+benefit,end].join('\n\n');
}
export function promptText({product,audience,benefit,tone,cta}){return 'اكتب ثلاث مسودات إعلان بالعربية اعتماداً على المعلومات التالية فقط. لا تخترع أسعاراً أو خصومات أو ضمانات. الأسلوب: '+tone+'؛ المنتج: '+product+'؛ الجمهور: '+audience+'؛ الفائدة: '+benefit+'؛ دعوة التواصل: '+cta+'. راجع وضوح النص واجعله مناسباً لفيسبوك.'}
if(typeof document!=='undefined'){
 const el=id=>document.getElementById(id);
 const formData=form=>Object.fromEntries(new FormData(form));
 const node=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
 const status=(id,t)=>{el(id).textContent=t};
 const ready=new Set();
 const cv=el('cv-form'),inv=el('invoice-form'),ad=el('ad-form');
 cv.addEventListener('submit',e=>{e.preventDefault();const d=formData(cv),p=el('cv-preview');p.replaceChildren(node('h3',d.name),node('p',d.title),node('p',d.contact));for(const [k,l] of [['summary','نبذة'],['experience','الخبرات'],['education','التعليم'],['skills','المهارات']])if(d[k].trim())p.append(node('hr',''),node('h3',l),node('p',d[k]));ready.add('cv-preview');status('cv-status','المعاينة جاهزة.')});
 const date=new Date();inv.elements.date.value=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 function addItem(){if(el('items').children.length>=30)return;const row=document.createElement('div');row.className='invoice-item';for(const [name,label,type,value,max] of [['item','البيان','text','',null],['qty','الكمية','number','1',10000],['price','سعر الوحدة','number','0',100000000]]){const l=node('label',label),i=document.createElement('input');i.name=name;i.type=type;i.value=value;i.required=true;if(type==='number'){i.min=name==='qty'?'1':'0';i.max=String(max);i.step=name==='qty'?'1':'0.01'}else i.maxLength=120;l.append(i);row.append(l)}const b=node('button','حذف البند');b.type='button';b.addEventListener('click',()=>{if(el('items').children.length>1){row.remove();ready.delete('invoice-preview');status('invoice-status','أعد حساب الفاتورة بعد التعديل.')}});row.append(b);el('items').append(row);ready.delete('invoice-preview')}
 addItem();el('add-item').addEventListener('click',addItem);
 inv.addEventListener('submit',e=>{e.preventDefault();const d=formData(inv);const items=[...el('items').children].map(r=>Object.fromEntries([...r.querySelectorAll('input')].map(i=>[i.name,i.value])));try{const t=invoiceTotals(items,d.discount,d.tax),p=el('invoice-preview'),money=c=>(c/100).toFixed(2)+' '+d.currency;p.replaceChildren(node('h3','فاتورة '+d.number),node('p',d.date),node('p','من: '+d.seller),node('p','إلى: '+(d.buyer||'—')));const table=document.createElement('table'),head=document.createElement('tr');for(const h of ['البيان','الكمية','السعر','الإجمالي'])head.append(node('th',h));table.append(head);items.forEach((v,i)=>{const tr=document.createElement('tr');for(const s of [v.item,v.qty,money(Math.round(Number(v.price)*100)),money(t.lines[i])])tr.append(node('td',s));table.append(tr)});p.append(table,node('p','المجموع: '+money(t.subtotal)),node('p','الخصم: '+money(t.discount)),node('p','الضريبة: '+money(t.tax)));const total=node('p','الإجمالي: '+money(t.total));total.className='amount';p.append(total);ready.add('invoice-preview');status('invoice-status','الفاتورة جاهزة للطباعة.')}catch{ready.delete('invoice-preview');status('invoice-status','تحقق من الكميات والأسعار والخصم والضريبة. الخصم لا يتجاوز المجموع.')}});
 for(const [f,id,s] of [[cv,'cv-preview','cv-status'],[inv,'invoice-preview','invoice-status']])f.addEventListener('input',()=>{ready.delete(id);status(s,'حدّث المعاينة بعد التعديل.')});
 document.querySelectorAll('[data-print]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.print,f=id==='cv-preview'?cv:inv;if(!ready.has(id)){if(!f.reportValidity())return;f.requestSubmit()}if(!ready.has(id))return;const sheet=el('print-sheet');sheet.replaceChildren(el(id).cloneNode(true));sheet.firstChild.removeAttribute('id');sheet.hidden=false;document.body.classList.add('printing');window.print();document.body.classList.remove('printing');sheet.hidden=true;sheet.replaceChildren()}));
 ad.addEventListener('submit',e=>{e.preventDefault();el('ad-preview').textContent=adText(formData(ad));ready.add('ad-preview');status('ad-status','المسودة جاهزة.')});ad.addEventListener('input',()=>ready.delete('ad-preview'));
 async function copy(value){try{await navigator.clipboard.writeText(value);status('ad-status','تم النسخ.')}catch{status('ad-status','تعذر النسخ تلقائياً؛ حدد النص في المعاينة وانسخه يدوياً.');el('ad-preview').textContent=value}}
 el('copy-ad').addEventListener('click',()=>{if(!ready.has('ad-preview')){if(!ad.reportValidity())return;ad.requestSubmit()}if(ready.has('ad-preview'))copy(el('ad-preview').textContent)});
 el('copy-prompt').addEventListener('click',()=>{if(ad.reportValidity())copy(promptText(formData(ad)))});
}
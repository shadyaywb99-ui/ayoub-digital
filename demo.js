(()=>{
const lab=document.querySelector('#lab'), L=JSON.parse(lab.dataset.labels), products=JSON.parse(lab.dataset.items);
const out=document.querySelector('#play'), tabs=[...document.querySelectorAll('#tabs a')];
const money=n=>new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'USD'}).format(n/100);
const cart=[{},{}],booked=[new Set([1,4]),new Set([2])];
let mode=0,table=1,day=0;
function draw(){
 const focus=document.activeElement?.dataset.op;
 if(mode<2){
 const data=products[mode],bag=cart[mode];let total=0;
 const lines=data.map(([n,c],i)=>{
 const k=bag[i]||0;total+=k*c;
 return k?`<div class="line"><strong>${n} × ${k}</strong><b>${money(k*c)}</b><div><button data-op="minus${i}" aria-label="${L[16]} ${n}">−</button><button data-op="plus${i}" aria-label="${L[0]} ${n}">+</button><button data-op="del${i}">${L[15]}</button></div></div>`:''
 }).join('');
 out.innerHTML=`<div class="tiles">${data.map(([n,c],i)=>`<button data-op="add${i}"><strong>${n}</strong><span>${money(c)}</span><small>＋ ${L[0]}</small></button>`).join('')}</div>
 <div id="ticket"><small>NOVA ROW / DEMO</small><h3>${mode?L[6]:L[7]}</h3>
 ${mode?`<label>${L[5]}<select id="table">${Array.from({length:10},(_,i)=>`<option ${i+1===table?'selected':''}>${i+1}</option>`).join('')}</select></label>`:''}
 ${lines||'<p>'+L[1]+'</p>'}<div class="row" aria-live="polite"><b>${L[2]}</b><b id="total" data-cents="${total}">${money(total)}</b></div>
 <button data-op="print" ${total?'':'disabled'}>${L[4]}</button></div>`;
 }else{
 out.innerHTML=`<div><label>${L[8]}<select id="day"><option value="0">${L[12]}</option><option value="1" ${day?'selected':''}>${L[13]}</option></select></label><p aria-live="polite">${L[11]} · ${booked[day].size} / 8</p></div><div class="tiles">${Array.from({length:8},(_,i)=>{
 const taken=booked[day].has(i);
 return `<button data-op="slot${i}" aria-pressed="${taken}"><strong dir="ltr">${String(9+Math.floor(i/2)).padStart(2,'0')}:${i%2?'30':'00'}</strong><span>${taken?L[10]:L[9]+' · '+L[14]}</span></button>`
 }).join('')}</div>`
 }
 if(focus)out.querySelector('[data-op="'+focus+'"]')?.focus({preventScroll:true})
}
function route(){
 mode=Math.max(0,tabs.findIndex(a=>a.hash===location.hash));
 tabs.forEach((a,i)=>a.setAttribute('aria-current',String(i===mode)));
 document.querySelector('#labTitle').textContent=tabs[mode].textContent;
 const b=document.querySelector('#brief'),u=new URL(b.href);u.searchParams.set('demo',tabs[mode].hash.slice(1));u.searchParams.set('service',String(8+mode));b.href=u.href;draw()
}
out.onclick=e=>{
 const op=e.target.closest('button')?.dataset.op;if(!op)return;
 if(op==='print')return window.print();
 const i=+op.slice(-1),kind=op.slice(0,-1);
 if(kind==='slot'){const b=booked[day];if(b.has(i))b.delete(i);else b.add(i)}
 else{const bag=cart[mode];bag[i]=kind==='del'?0:Math.min(99,Math.max(0,(bag[i]||0)+(kind==='minus'?-1:1)))}
 draw()
};
out.onchange=e=>{if(e.target.id==='table')table=+e.target.value;else if(e.target.id==='day'){day=+e.target.value;draw()}};
document.querySelector('#reset').onclick=()=>{if(mode===2){day=0;booked[0]=new Set([1,4]);booked[1]=new Set([2])}else{cart[mode]={};if(mode===1)table=1}draw()};
window.addEventListener('hashchange',route);route();
})();

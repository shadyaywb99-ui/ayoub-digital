(()=>{
const root=document.querySelector('.planner');
const summary=document.querySelector('#planner-summary');
const link=document.querySelector('#planner-quote');
const base=new URL(link.href);
function render(){
 const project=root.querySelector('input[name="project"]:checked');
 const features=[...root.querySelectorAll('input[name="feature"]:checked')];
 const label=input=>input.closest('label').querySelector('span').textContent;
 const text=[label(project),...features.map(label)].join('\n');
 summary.textContent=text;
 const url=new URL(base);url.searchParams.set('service',project.value);
 url.searchParams.set('plan',features.map(input=>input.value).join(','));
 const src=new URLSearchParams(location.search).get('src');
 if(['whatsapp','github','agency','qr','dar','facebook','de','eu','uk','referral'].includes(src))url.searchParams.set('src',src);
 link.href=url.href;
}
const source=new URLSearchParams(location.search).get('src');
if(['whatsapp','github','agency','qr','dar','facebook','de','eu','uk','referral'].includes(source)){
 for(const a of document.querySelectorAll('a[data-local]')){const u=new URL(a.href);u.searchParams.set('src',source);a.href=u.href}
}
root.addEventListener('change',render);render();
})();

/* Homepage is a local launchpad for the existing AI Hub. */
(()=>{
 const panel=document.querySelector('#nr-ai-panel'),input=document.querySelector('#nr-ai-draft'),launch=document.querySelector('#nr-ai-launch'),status=document.querySelector('#nr-ai-privacy');
 if(!panel||!input||!launch||!status)return;
 const items=[...panel.querySelectorAll('button[data-tool]')],allowed=['chat','translate','summary','write'];
 const defaultStatus=status.textContent,key='nova-row:homepage-draft:v1';
 let tool='chat';
 items.forEach(item=>item.addEventListener('click',()=>{
  if(!allowed.includes(item.dataset.tool))return;
  tool=item.dataset.tool;items.forEach(b=>b.setAttribute('aria-pressed',String(b===item)));
  status.textContent=defaultStatus;input.focus();
 }));
 function openHub(){
  const url=new URL('nova-ai/hub-v5.html',location.href);
  url.searchParams.set('lang',document.documentElement.lang);
  url.searchParams.set('tool',tool);
  const text=input.value.trim().slice(0,3000);
  try{
   sessionStorage.removeItem(key);
   if(text){sessionStorage.setItem(key,JSON.stringify({tool,text,expires:Date.now()+120000}));url.searchParams.set('handoff','1');}
  }catch{if(text){status.textContent=panel.dataset.error;return;}}
  location.assign(url.href);
 }
 launch.addEventListener('click',openHub);
 input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();openHub();}});
 input.addEventListener('input',()=>{status.textContent=defaultStatus;});
})();

/* Keep NOVA AI accessible beyond the first screen without obscuring the hero. */
(()=>{
 const companyHero=document.querySelector('.nr-company-hero');
 const dock=document.querySelector('#nr-ai-dock'),toggle=document.querySelector('#nr-ai-dock-toggle'),menu=document.querySelector('#nr-ai-dock-menu'),close=document.querySelector('#nr-ai-dock-close'),panel=document.querySelector('#nr-ai-panel');
 if(!dock||!toggle||!menu||!close||!panel)return;
 let heroVisible=false,open=false;
 function isEditing(){
  const target=document.activeElement;
  return window.matchMedia('(max-width: 600px)').matches&&target instanceof HTMLElement&&!dock.contains(target)&&(target.matches('input:not([type=button]):not([type=submit]), textarea, select, [contenteditable=true]'));
 }
 function setOpen(value,restore=false){
  open=value;
  menu.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(restore)toggle.focus({preventScroll:true});
 }
 function sync(){
  const focused=dock.contains(document.activeElement);
  if(isEditing()){
   setOpen(false);
   dock.hidden=true;
  }else if(heroVisible&&!open&&!focused){
   dock.hidden=true;
  }else{
   dock.hidden=false;
  }
 }
 function update(){
  const rect=panel.getBoundingClientRect();
  const visibleHeight=Math.max(0,Math.min(rect.bottom,window.innerHeight)-Math.max(rect.top,0));
  const hero=companyHero?.getBoundingClientRect();
  const companyVisible=hero&&hero.bottom>Math.min(window.innerHeight*0.35,220)&&hero.top<window.innerHeight;
  heroVisible=!!companyVisible||(rect.height>0&&visibleHeight>=Math.min(140,rect.height/3));
  sync();
 }
 toggle.addEventListener('click',()=>setOpen(!open));
 close.addEventListener('click',()=>{setOpen(false,true);sync();});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&open){const focused=dock.contains(document.activeElement);if(focused)event.preventDefault();setOpen(false,focused);sync();}
 });
 document.addEventListener('pointerdown',event=>{if(open&&!dock.contains(event.target)){setOpen(false);sync();}});
 document.addEventListener('focusin',sync);
 dock.addEventListener('focusout',()=>queueMicrotask(sync));
 window.addEventListener('resize',update,{passive:true});
 if(companyHero)window.addEventListener('scroll',update,{passive:true});
 if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(update,{threshold:[0,.1,.2,.3,.4,.5,.75,1]});
  observer.observe(panel);
  if(companyHero)observer.observe(companyHero);
  document.querySelector('.nr-ai-quick')?.addEventListener('toggle',update);
 }else{
  window.addEventListener('scroll',update,{passive:true});
 }
 window.addEventListener('pageshow',update);
 update();
})();


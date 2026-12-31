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

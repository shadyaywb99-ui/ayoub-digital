/* Progressive enhancement: links stay visible when scripting is unavailable. */
(()=>{
 const nav=document.querySelector('.nova-company-home .nr-topnav'),
       button=nav?.querySelector('.nr-mobile-toggle'),links=nav?.querySelector('#nr-main-links');
 if(!nav||!button||!links)return;
 const media=window.matchMedia('(max-width:720px)');
 const setOpen=(open,focus=false)=>{
  nav.classList.toggle('nr-mobile-open',open);
  button.setAttribute('aria-expanded',String(open));
  if(focus)button.focus({preventScroll:true});
 };
 function update(){
  button.hidden=!media.matches;nav.classList.toggle('nr-mobile-ready',media.matches);
  if(!media.matches)setOpen(false);
 }
 button.addEventListener('click',()=>setOpen(button.getAttribute('aria-expanded')!=='true'));
 links.addEventListener('click',e=>{if(media.matches&&e.target.closest('a'))setOpen(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&media.matches&&button.getAttribute('aria-expanded')==='true'){
  const more=links.querySelector('.nr-more[open]');if(more)return;
  setOpen(false,nav.contains(document.activeElement));
 }});
 if(media.addEventListener)media.addEventListener('change',update);else media.addListener(update);
 update();
})();

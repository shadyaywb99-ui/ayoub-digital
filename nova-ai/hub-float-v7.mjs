const rows={
 en:['Desktop','Move NOVA • drag or use arrow keys','Reset position','Your browser does not support always-on-top windows. You can still drag NOVA on this page.','The desktop window stays open only while this page remains open.','Desktop window could not open. Try again in a supported desktop browser.','Return to page'],
 ar:['سطح المكتب','حرّك نوفا بالسحب أو بأسهم لوحة المفاتيح','إرجاع','متصفحك لا يدعم النافذة العائمة على سطح المكتب. يمكنك تحريك نوفا داخل الصفحة.','تبقى نافذة سطح المكتب فوق البرامج ما دامت هذه الصفحة مفتوحة.','تعذر فتح نافذة سطح المكتب. جرّب متصفحاً مكتبياً داعماً.','العودة إلى الصفحة'],
 fr:['Bureau','Déplacer NOVA par glisser ou avec les flèches','Réinitialiser','Fenêtre toujours visible non prise en charge. Déplacez NOVA dans la page.','Gardez cette page ouverte pour conserver la fenêtre.','Impossible d’ouvrir la fenêtre flottante.','Retour à la page'],
 de:['Desktop','NOVA ziehen oder Pfeiltasten nutzen','Zurücksetzen','Schwebendes Desktopfenster nicht unterstützt. NOVA bleibt auf dieser Seite beweglich.','Diese Seite geöffnet lassen.','Desktopfenster konnte nicht geöffnet werden.','Zurück zur Seite'],
 es:['Escritorio','Arrastra NOVA o usa las flechas','Restablecer','Ventana flotante no compatible. Mueve NOVA en esta página.','Mantén esta página abierta.','No se pudo abrir la ventana.','Volver a la página'],
 tr:['Masaüstü','NOVA’yı sürükle veya ok tuşlarını kullan','Sıfırla','Üstte duran masaüstü penceresi desteklenmiyor. NOVA’yı sayfada taşı.','Bu sayfayı açık tut.','Pencere açılamadı.','Sayfaya dön'],
 pt:['Área de trabalho','Arraste NOVA ou use as setas','Redefinir','Janela flutuante não suportada. Mova NOVA nesta página.','Mantenha esta página aberta.','Não foi possível abrir a janela.','Voltar à página'],
 ru:['Рабочий стол','Перетащите NOVA или используйте стрелки','Сбросить','Плавающее окно не поддерживается. Перемещайте NOVA на странице.','Оставьте страницу открытой.','Не удалось открыть окно.','Вернуться к странице'],
 zh:['桌面','拖动 NOVA 或使用方向键','重置','此浏览器不支持桌面浮窗，仍可在页面内移动 NOVA。','请保持此页面打开。','无法打开浮窗。','返回页面'],
 ja:['デスクトップ','NOVA をドラッグまたは矢印キーで移動','リセット','デスクトップ浮動ウィンドウ非対応。ページ内で移動できます。','このページを開いたままにしてください。','ウィンドウを開けませんでした。','ページに戻る'],
 hi:['डेस्कटॉप','NOVA को खींचें या तीर कुंजियाँ दबाएँ','रीसेट','डेस्कटॉप फ़्लोटिंग विंडो उपलब्ध नहीं; NOVA को पेज पर ले जाएँ।','इस पेज को खुला रखें।','विंडो नहीं खुल सकी।','पेज पर लौटें'],
 id:['Desktop','Geser NOVA atau gunakan tombol panah','Reset','Jendela melayang desktop tidak didukung. Geser NOVA di halaman.','Biarkan halaman ini terbuka.','Jendela tidak dapat dibuka.','Kembali ke halaman']
};
export const floatLabels=locale=>{const [desktop,move,reset,unsupported,keepOpen,error,back]=rows[locale]||rows.en;return {desktop,move,reset,unsupported,keepOpen,error,back}};
export function clampDock(x,y,w,h,vw,vh,p=8){return {x:Math.max(p,Math.min(x,Math.max(p,vw-w-p))),y:Math.max(p,Math.min(y,Math.max(p,vh-h-p)))}}
export function setupFloatingCompanion({getState,send,cancel,dictate,speak,openCloud}){
 const home=document.getElementById('companionHome'),shell=document.getElementById('companionShell'),card=document.getElementById('companion'),move=document.getElementById('catMove'),desktop=document.getElementById('catDesktop'),reset=document.getElementById('catReset'),notice=document.getElementById('floatNotice');
 if(!home||!shell||!card||!move||!desktop||!reset||!notice||typeof window.addEventListener!=='function'||!document.body)return {sync(){}};
 let docked=false,forced=false,visible=true,pos=null,drag=null,ignoreClick=false,pip=null,pipElements=null;
 const label=()=>floatLabels(getState().lang);
 function showNotice(key){notice.textContent=label()[key]||'';notice.hidden=!key}
 function place(x,y){const r=shell.getBoundingClientRect();pos=clampDock(x,y,r.width,r.height,window.innerWidth,window.innerHeight);shell.style.left=pos.x+'px';shell.style.top=pos.y+'px'}
 function dock(x,y){if(!docked){const r=shell.getBoundingClientRect();document.body.append(shell);shell.classList.add('is-floating');docked=true;reset.hidden=false;const w=shell.getBoundingClientRect().width,h=shell.getBoundingClientRect().height;place(x??pos?.x??window.innerWidth-w-12,y??pos?.y??window.innerHeight-h-12)}else if(x!==undefined)place(x,y)}
 function undock(){if(!docked)return;home.append(shell);shell.classList.remove('is-floating');shell.style.removeProperty('left');shell.style.removeProperty('top');docked=false;reset.hidden=true}
 function sync(){
  const s=getState(),l=label();desktop.textContent=l.desktop;desktop.setAttribute('aria-label',l.desktop);move.title=l.move;move.setAttribute('aria-label',l.move);reset.textContent=l.reset;
  if(pip&&!pip.closed&&pipElements){const e=pipElements;e.win.document.documentElement.lang=s.lang;e.win.document.documentElement.dir=s.lang==='ar'?'rtl':'ltr';e.cat.dataset.state=s.catState;const stateText=e.cat.querySelector('#catState');if(stateText)stateText.textContent=s.catText;e.input.placeholder=s.T.ask;e.input.disabled=s.running;e.run.disabled=s.running;e.run.textContent=s.qwenReady?s.T.send:s.T.downloadSend+' · Qwen ~512 MB';e.instant.textContent=s.T.localMode;e.instant.disabled=s.running;e.cancel.textContent=s.T.cancel;e.cancel.hidden=!s.running;e.back.textContent=l.back;e.mic.textContent=s.T[s.listening?'stopMic':'mic']||'Dictate';e.mic.disabled=!s.voiceSupported||s.running;e.speak.textContent=s.T.readAnswer||'Read reply';e.speak.disabled=!s.lastAnswer;e.cloud.textContent='Gemini';e.cloud.disabled=s.running;e.log.textContent=s.lastAnswer||s.T.welcome;e.msg.textContent=s.message||l.keepOpen}
 }
 function start(e){if(e.button!==0||drag)return;const r=shell.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
 function moving(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<6)return;if(!drag.moved){drag.moved=true;forced=true;dock(drag.left,drag.top);shell.classList.add('is-dragging')}place(drag.left+dx,drag.top+dy);e.preventDefault()}
 function end(e){if(!drag||e.pointerId!==drag.id)return;if(drag.moved){ignoreClick=true;setTimeout(()=>ignoreClick=false,250)}drag=null;shell.classList.remove('is-dragging')}
 for(const el of [card,move])el.addEventListener('pointerdown',start);
 window.addEventListener('pointermove',moving,{passive:false});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
 card.addEventListener('click',e=>{if(ignoreClick){e.preventDefault();e.stopImmediatePropagation()}},true);
 move.addEventListener('click',()=>{if(ignoreClick)return;forced=true;dock();move.focus()});
 move.addEventListener('keydown',e=>{const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!v)return;e.preventDefault();forced=true;dock();const step=e.shiftKey?30:10;place(pos.x+v[0]*step,pos.y+v[1]*step)});
 reset.addEventListener('click',()=>{forced=false;pos=null;showNotice('');if(visible)undock();else {const r=shell.getBoundingClientRect();place(window.innerWidth-r.width-12,window.innerHeight-r.height-12)}});
 function observe(){const r=home.getBoundingClientRect(),now=r.bottom>5&&r.top<window.innerHeight-5;visible=now;if(forced)return;if(now)undock();else dock()}
 if(typeof IntersectionObserver==='function'){const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!forced){if(visible)undock();else dock()}},{threshold:0});observer.observe(home)}else window.addEventListener('scroll',observe,{passive:true});
 window.addEventListener('resize',()=>{if(docked&&pos)place(pos.x,pos.y);if(typeof IntersectionObserver!=='function')observe()});
 desktop.addEventListener('click',async()=>{
  if(pip&&!pip.closed){pip.focus();return}
  if(!('documentPictureInPicture' in window)||typeof window.documentPictureInPicture?.requestWindow!=='function'){forced=true;dock();showNotice('unsupported');return}
  try{
   pip=await window.documentPictureInPicture.requestWindow({width:350,height:480});const win=pip,doc=win.document;
   doc.title='NOVA · AI';doc.body.className='nova-pip';
   for(const link of document.querySelectorAll('link[rel="stylesheet"]')){const a=doc.createElement('link');a.rel='stylesheet';a.href=link.href;doc.head.append(a)}
   // Clone the companion for the always-on-top browser-controlled window.
   const cat=card.cloneNode(true);cat.removeAttribute('id');cat.setAttribute('tabindex','-1');cat.disabled=false;
   const head=doc.createElement('div');head.className='pip-cat-head';head.append(cat);
   const log=doc.createElement('div');log.className='pip-log';log.setAttribute('role','log');
   const input=doc.createElement('textarea');input.className='pip-text';input.maxLength=3000;input.setAttribute('aria-label',getState().T.ask);
   const actions=doc.createElement('div');actions.className='pip-actions';
   const button=(alt=false)=>{const b=doc.createElement('button');b.type='button';if(alt)b.className='alt';return b};
   const run=button(),instant=button(true),mic=button(true),speakBtn=button(true),cloud=button(true),stop=button(true),back=button(true),msg=doc.createElement('p');msg.className='pip-msg';msg.setAttribute('role','status');
   actions.append(run,instant,mic,speakBtn,cloud,stop,back);doc.body.append(head,log,input,actions,msg);
   pipElements={win,cat,log,input,run,instant,cancel:stop,back,mic,speak:speakBtn,cloud,msg};
   const submit=async local=>{const value=input.value.trim();if(!value||getState().running)return;const success=await send(value,local);if(success&&!win.closed)input.value='';sync()};
   run.addEventListener('click',()=>submit(false));instant.addEventListener('click',()=>submit(true));stop.addEventListener('click',cancel);mic.addEventListener('click',()=>dictate?.((text)=>{input.value=(input.value+' '+text).trim().slice(0,3000)}));speakBtn.addEventListener('click',()=>speak?.());cloud.addEventListener('click',()=>{const draft=input.value;if(openCloud?.(draft)!==false){win.close();window.focus()}});
   input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(getState().qwenReady)submit(false);else run.focus()}});
   back.addEventListener('click',()=>{win.close();window.focus();card.focus()});
   win.addEventListener('pagehide',()=>{pip=null;pipElements=null;showNotice('')},{once:true});showNotice('keepOpen');sync();input.focus();
  }catch{pip=null;pipElements=null;showNotice('error')}
 });
 sync();observe();return {sync};
}

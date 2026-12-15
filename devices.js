{
 const root=document.querySelector('.showroom')
 if(root) {
 const device=root.querySelector('.devices')
 const options=[...root.querySelectorAll('[data-img]')]
 const motion=root.querySelector('.motion')
 const caseNote=root.querySelector('.device-case-note')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const word=document.querySelector('.word')
 const rtl=document.documentElement.dir==='rtl'
 const lang=document.documentElement.lang.slice(0,2)
 const labels=({ar:['السابق','التالي','معرض الأنظمة','عرض'],en:['Previous','Next','System showcase','View'],de:['Zurück','Weiter','Systemübersicht','Ansicht']})[lang]||['Previous','Next','System showcase','Demo']
 let active=0, timer, startX, paused=reduced.matches, hovering=false, onscreen=true
 const controls=document.createElement('div')
 controls.className='device-controls'
 controls.setAttribute('role','group')
 controls.setAttribute('aria-label',labels[2])
 const previous=document.createElement('button'), next=document.createElement('button')
 previous.type=next.type='button'
 previous.textContent=(rtl?'→ ':'← ')+labels[0]
 next.textContent=labels[1]+(rtl?' ←':' →')
 const count=document.createElement('span')
 count.className='device-count'
 count.setAttribute('aria-live','off')
 controls.append(previous,count,next)
 root.append(controls)
 motion.type='button'
 options.forEach(b=>b.type='button')
 function schedule(){
   clearTimeout(timer)
   motion.textContent=paused?'▶':'Ⅱ'
   motion.setAttribute('aria-label',paused?motion.dataset.go:motion.dataset.stop)
   if(!paused&&!hovering&&onscreen&&!document.hidden)timer=setTimeout(()=>show(active+1),6500)
 }
 function show(index,manual=false){
   active=(index+options.length)%options.length
   const item=options[active]
   options.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)))
   word.textContent=item.textContent
   device.href='#'+item.dataset.ref
   device.setAttribute('aria-label',item.textContent)
   const extension=item.dataset.extension||'.jpg'
   device.querySelector('.notebook img').src=item.dataset.img+extension
   device.querySelector('.handset img').src=item.dataset.img+'-mobile'+extension
   if(caseNote){caseNote.textContent=item.dataset.caseNote||'';caseNote.hidden=!item.dataset.caseNote}
   count.setAttribute('aria-live',manual?'polite':'off')
   count.textContent=labels[3]+' '+(active+1)+' / '+options.length
   if(!reduced.matches&&device.animate){
     device.animate([{opacity:.55,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:350})
     word.animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:400})
   }
   schedule()
 }
 function manual(index){paused=true;show(index,true)}
 options.forEach((b,i)=>b.onclick=()=>manual(i))
 previous.onclick=()=>manual(active-1)
 next.onclick=()=>manual(active+1)
 motion.onclick=()=>{paused=!paused;schedule()}
 root.addEventListener('mouseenter',()=>{hovering=true;schedule()})
 root.addEventListener('mouseleave',()=>{hovering=false;schedule()})
 root.addEventListener('focusin',e=>{if(e.target!==motion){paused=true;schedule()}})
 root.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
   if(!e.target.matches('button,a'))return
   e.preventDefault()
   manual(e.key==='Home'?0:e.key==='End'?options.length-1:active+(e.key==='ArrowRight'?(rtl?-1:1):(rtl?1:-1)))
 })
 device.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true})
 device.addEventListener('touchcancel',()=>{startX=undefined})
 device.addEventListener('touchend',e=>{
   if(startX===undefined)return
   const dx=e.changedTouches[0].clientX-startX
   startX=undefined
   if(Math.abs(dx)>50){e.preventDefault();manual(active+Math.sign(dx)*(rtl?1:-1))}
 },{passive:false})
 document.addEventListener('visibilitychange',schedule)
 reduced.addEventListener('change',()=>{if(reduced.matches)paused=true;schedule()})
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting;schedule()},{threshold:.1}).observe(root)
 count.textContent=labels[3]+' 1 / '+options.length
 schedule()
 }
}

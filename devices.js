{
 const root=document.querySelector('.showroom')
 const device=root.querySelector('.devices')
 const options=[...root.querySelectorAll('[data-img]')]
 const motion=root.querySelector('.motion')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const word=document.querySelector('.word')
 let active=0, timer, startX, paused=reduced.matches, hovering=false
 function schedule(){
   clearTimeout(timer)
   motion.textContent=paused?'▶':'Ⅱ'
   motion.setAttribute('aria-label',paused?motion.dataset.go:motion.dataset.stop)
   if(!paused&&!hovering&&!document.hidden)timer=setTimeout(()=>show(active+1),6500)
 }
 function show(index){
   active=(index+options.length)%options.length
   const item=options[active]
   options.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)))
   word.textContent=item.textContent
   device.href='#'+item.dataset.ref
   device.setAttribute('aria-label',item.textContent)
   device.querySelector('.notebook img').src=item.dataset.img+'.jpg'
   device.querySelector('.handset img').src=item.dataset.img+'-mobile.jpg'
   if(!reduced.matches){
     device.animate([{opacity:.55,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:350})
     word.animate([{clipPath:'inset(0 '+(document.dir==='rtl'?'0 0 100%':'100% 0 0')+')'},{clipPath:'inset(0)'}],{duration:540})
   }
   schedule()
 }
 options.forEach((b,i)=>b.onclick=()=>{paused=true;show(i)})
 motion.onclick=()=>{paused=!paused;schedule()}
 device.onmouseenter=()=>{hovering=true;schedule()}
 device.onmouseleave=()=>{hovering=false;schedule()}
 device.onfocus=()=>{paused=true;schedule()}
 device.ontouchstart=e=>{startX=e.touches[0].clientX}
 device.ontouchend=e=>{
   const dx=e.changedTouches[0].clientX-startX
   if(Math.abs(dx)>50){e.preventDefault();paused=true;show(active+Math.sign(dx)*(document.dir==='rtl'?1:-1))}
 }
 document.addEventListener('visibilitychange',schedule)
 reduced.onchange=()=>{paused=reduced.matches;schedule()}
 schedule()
}

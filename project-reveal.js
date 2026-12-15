// Progressive enhancement: content stays visible without JavaScript or motion.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(!entry.isIntersecting)continue
     observer.unobserve(entry.target)
     if(motion.matches)continue
     for(const [selector,delay] of [['.pitch',0],['.showroom',100]]){
       const target=entry.target.querySelector(selector)
       if(target && typeof target.animate==='function'){
         target.animate([{opacity:.55,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:540,delay,easing:'ease-out',fill:'backwards'})
       }
     }
   }
 },{threshold:.12})
 document.querySelectorAll('.project-showcase').forEach(section=>observer.observe(section))
}

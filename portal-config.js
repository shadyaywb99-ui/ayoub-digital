// Enable only after successful external email and login acceptance checks.
window.AYOUB_PUBLIC_PORTAL = true;
if(window.AYOUB_PUBLIC_PORTAL){
 const lang=document.documentElement.lang;
 const path=({ar:'portal.html',en:'en-portal.html',de:'de-portal.html'})[lang];
 if(path)for(const link of document.querySelectorAll('[data-portal]')){
  link.href=path;
  link.hidden=false;
 }
}

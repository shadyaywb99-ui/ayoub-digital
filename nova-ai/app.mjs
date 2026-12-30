// Compatibility bridge for previously cached HTML. Keep it independent of the old DOM.
const p=new URLSearchParams(location.search);const lang=p.get('lang');const target=new URL('./global-v3.html',location.href);if(['ar','en','de','fr','es','tr'].includes(lang))target.searchParams.set('lang',lang);location.replace(target.href);

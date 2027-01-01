// Existing deep links (accounts, handoffs, translator language pairs and
// specialist controls) continue using the original multilingual workspace.
export function chatDestination(input,language='en'){
 const url=new URL(input),path=url.pathname.split('/').pop(),params=url.searchParams;
 const requested=params.get('lang')||String(language||'en').split('-')[0];
 const lang=requested==='ar'?'ar':requested==='en'?'en':null;
 const direct=path==='hub-v5.html'&&(params.get('tool')===null||params.get('tool')==='chat')&&!['legacy','account','handoff','starter','source','target'].some(key=>params.has(key))&&(!url.hash||url.hash==='#main');
 const index=(path===''||path==='index.html')&&!params.has('legacy')&&!url.hash;
 if((!direct&&!index)||!lang)return null;
 const next=new URL('agent.html',url);next.searchParams.set('lang',lang);return next.href;
}
// Importing this module for tests has no browser side effects.
if(typeof window!=='undefined'){
 const next=chatDestination(window.location.href,navigator.language);
 if(next)window.location.replace(next);
 else if(window.location.pathname.endsWith('/hub-v5.html'))import('./hub-v5.mjs?v=9.8');
 else if(/\/(?:index\.html)?$/.test(window.location.pathname))import('./app.mjs?v=3');
}

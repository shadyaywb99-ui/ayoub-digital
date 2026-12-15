const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const origin='http://127.0.0.1:4173';
const date='2026-01-15T00:00:00Z';
const localized=(ar,en,fr=en)=>({ar,en,fr});
const journal={id:'example-journal',title:localized('مجلة الأبحاث التجريبية','Sample Research Journal'),description:localized('بيانات لأغراض العرض فقط','Sample records for portfolio capture only'),status:'published'};
const user={id:'preview-only',role:'admin',name:'Sample Admin',email:'preview@example.invalid',createdAt:date};
const names=[['دراسة توثيق المواقع الأثرية','Archaeological site documentation'],['منهجيات فهرسة المصادر','Source cataloguing methods'],['دراسة الأرشيف الرقمي','Digital archive study'],['مراجعة الأدبيات التاريخية','Historical literature review']];
const articles=names.map(([ar,en],i)=>({id:'sample-'+i,journalId:journal.id,scholarId:'sample',status:['pre_screening','pending_assignment','under_review','published'][i],primaryLocale:'en',translations:[{locale:'ar',content:{title:ar,abstract:'بيانات افتراضية',keywords:[],bodyHtml:''}},{locale:'en',content:{title:en,abstract:'Sample data',keywords:[],bodyHtml:''}}],submittedAt:date,createdAt:date,updatedAt:date,publishedAt:date,assignments:[],feedback:[],timeline:[]}));
(async()=>{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{};await new Promise(r=>setTimeout(r,500));}
 await fs.mkdir('screens',{recursive:true});
 const browser=await chromium.launch({headless:true});
 try {
 for(const lang of ['ar','en']){
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:430,height:860}:{width:1440,height:900},deviceScaleFactor:1,locale:lang,reducedMotion:'reduce'});
   await context.addInitScript(({lang,mobile})=>{
     localStorage.setItem('dart_locale',lang);
     if(!mobile)localStorage.setItem('rpms_auth',JSON.stringify({userId:'preview-only',email:'preview@example.invalid',role:'admin',accessToken:'local-fixture-not-a-token',refreshToken:'local-fixture',accessTokenExpiresAtUtc:'2099-01-01T00:00:00Z',refreshTokenExpiresAtUtc:'2099-01-01T00:00:00Z'}));
   },{lang,mobile});
   await context.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.origin!==origin)return route.abort();
     if(!u.pathname.startsWith('/api/'))return route.continue();
     if(route.request().method()!=='GET')return route.abort();
     let body;
     if(u.pathname==='/api/account/me')body=user;
     else if(u.pathname==='/api/journals')body=[journal];
     else if(u.pathname==='/api/journals/example-journal/articles')body=articles;
     else if(u.pathname==='/api/notifications')body=[];
     else return route.fulfill({status:404,json:{error:'No fixture'}});
     return route.fulfill({status:200,json:body});
   });
   const page=await context.newPage();
   await page.goto(origin+(mobile?'/login':'/admin/dashboard'));
   if(mobile)await page.locator('input[type=password]').waitFor();
   else await page.getByText(lang==='ar'?names[0][0]:names[0][1],{exact:true}).waitFor();
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(500);
   const name=lang+'-rpms-real'+(mobile?'-mobile':'')+'.jpg';
   await page.screenshot({path:'screens/'+name,type:'jpeg',quality:90,animations:'disabled'});
   console.log('Captured original frontend with isolated fixtures: '+name);
   await context.close();
  }
 }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});

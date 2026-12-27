// Run with node scripts/check-picker-browser.mjs. Set CHROME to override the Windows default.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile,mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const chrome=process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
function exercise(){
 if(location.pathname.startsWith('/desk/')){
  const el=id=>document.getElementById(id);
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  check(document.documentElement.lang===new URLSearchParams(location.search).get('lang'),'language');
  check(document.documentElement.scrollWidth<=innerWidth+1,'width');
  if(location.search.includes('reload')){
   check(el('done').textContent==='1','persistence');
   return;
  }
  localStorage.removeItem('nova.desk.v1');
  el('name').value='Test <em>name</em>';
  el('brief').value='video editing';
  el('infer').click();
  check(el('type').value==='2','category');
  el('lead').requestSubmit();
  check(el('list').querySelectorAll('article').length===1&&!el('list').querySelector('em'),'render');
  check(el('due').textContent==='1','follow-up');
  const step=el('list').querySelector('select');
  step.value='3';step.dispatchEvent(new Event('change'));
  check(el('done').textContent==='1'&&el('due').textContent==='0','delivery');
  el('list').querySelector('button').click();
  check(!el('list').querySelector('textarea').hidden,'draft');
  check(!el('consent').checked&&el('feedback').checkValidity()===false,'review');
  check(el('quote').href.includes('product=desk')&&el('ai').href.includes('product=intent'),'quote');
  return;
 }
 if(location.search.includes('product=')){
  const desk=location.search.includes('product=desk');
  if(!document.querySelector('#contact textarea').value.includes(desk?'NOVA Desk':'NOVA Intent')||
    document.querySelector('#contact select').selectedIndex!==(desk?2:6))throw Error('product handoff');
  return;
 }
 const q=s=>document.querySelector(s), form=q('#contact form'),field=form.querySelector('textarea');
 const pick=q('#project-picker'),actions=pick.querySelectorAll('.nr-choices button');
 const check=(ok,label)=>{if(!ok)throw Error(label)};
 check(actions.length===5,'choices');
 const drafts=new Set();
 for(const [i,index] of [1,9,10,2,6].entries()){
  actions[i].click();
  check(actions[i].getAttribute('aria-pressed')==='true','pressed');
  check(pick.scrollWidth<=pick.clientWidth+1,'overflow');
  check(pick.querySelector('a').href.includes(['dar-apartments','demo.html#Restaurant','demo.html#Clinic','flow.html#flow','syrian-arabic'][i]),'destination');
  pick.querySelector('.nr-links button').click();
  check(form.querySelector('select').selectedIndex===index,'service');
  check(field.value.length>10&&field.value.length<450,'brief');
  drafts.add(field.value);
 }
 check(drafts.size===5,'stale brief');
 field.value='custom';
 actions[0].click();
 pick.querySelector('.nr-links button').click();
 check(field.value==='custom','edit lost');
}
const server=createServer(async(req,res)=>{
 try{
  const file=req.url.slice(1).split('?')[0];
  if(!/^(desk\/)?[a-zA-Z0-9-]+\.(html|css|js)$/.test(file)||file==='desk/sw.js')throw Error();
  const type=file.split('.').pop();
  let html=await readFile(new URL('../'+file,import.meta.url),'utf8');
  if(type==='html')html=html.replace('</head>','<script>addEventListener("load",()=>{try{('+exercise.toString()+')();document.body.dataset.testResult="passed"}catch(e){document.body.dataset.testResult=e.message}})</script></head>');
  res.writeHead(200,{'Content-Type':'text/'+(type==='js'?'javascript':type)+';charset=utf-8','Content-Security-Policy':"default-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'"});
  res.end(html);
 }catch{res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try{
 const profile=await mkdtemp(join(tmpdir(),'nova-browser-'));
 const runs=['','en-','de-'].flatMap(prefix=>[360,1280].map(width=>[prefix+'index.html',width]));
 for(const lang of ['ar','en','de']){
  const home=(lang==='ar'?'':lang+'-')+'index.html';
  runs.push([home+'?product=desk',360],[home+'?product=intent',1280]);
 }
 runs.push(['desk/index.html?lang=ar',360],['desk/index.html?lang=en&reload',1280],['desk/index.html?lang=de&reload',360]);
 for(const [path,width] of runs){
  const child=spawn(chrome,['--headless','--disable-background-networking','--no-first-run','--disable-gpu','--user-data-dir='+profile,'--window-size='+width+',900','--dump-dom','http://127.0.0.1:'+server.address().port+'/'+path],{windowsHide:true,timeout:25000});
  let output='',errors='';
  child.stdout.on('data',d=>output+=d);
  child.stderr.on('data',d=>errors+=d);
  await once(child,'close');
  const result=output.match(/<body[^>]*data-test-result="([^"]+)"/)?.[1];
  console.log(path,width,result||errors.slice(-300));
  assert.equal(result,'passed');
 }
}finally{server.close()}

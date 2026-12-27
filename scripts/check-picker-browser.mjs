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
 document.body.dataset.testResult='passed';
}
const server=createServer(async(req,res)=>{
 try{
  const file=req.url.slice(1).split('?')[0];
  if(!/^[a-zA-Z0-9-]+\.(html|css|js)$/.test(file))throw Error();
  const type=file.split('.').pop();
  let html=await readFile(new URL('../'+file,import.meta.url),'utf8');
  if(type==='html')html=html.replace('</head>','<script>addEventListener("load",()=>{try{('+exercise.toString()+')()}catch(e){document.body.dataset.testResult=e.message}})</script></head>');
  res.writeHead(200,{'Content-Type':'text/'+(type==='js'?'javascript':type)+';charset=utf-8','Content-Security-Policy':"default-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'"});
  res.end(html);
 }catch{res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try{
 const profile=await mkdtemp(join(tmpdir(),'nova-browser-'));
 for(const prefix of ['','en-','de-'])for(const width of [360,1280]){
  const child=spawn(chrome,['--headless','--disable-background-networking','--no-first-run','--disable-gpu','--user-data-dir='+profile,'--window-size='+width+',900','--dump-dom','http://127.0.0.1:'+server.address().port+'/'+prefix+'index.html'],{windowsHide:true,timeout:25000});
  let output='',errors='';
  child.stdout.on('data',d=>output+=d);
  child.stderr.on('data',d=>errors+=d);
  await once(child,'close');
  const result=output.match(/<body[^>]*data-test-result="([^"]+)"/)?.[1];
  console.log(prefix||'ar',width,result||errors.slice(-300));
  assert.equal(result,'passed');
 }
}finally{server.close()}

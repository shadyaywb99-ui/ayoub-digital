// Explicit, read-only retrieval of one user-approved public resource.
// No arbitrary hosts, authentication, cookies, redirect following or HTML execution.
const HOSTS=new Set(['en.wikipedia.org','ar.wikipedia.org']);
const MAX_BODY=1200000,MAX_SOURCE=18000,MAX_LINES=220;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
export function publicReadInput(goal){
 const s=String(goal??'').trim();
 const url=s.match(/https?:\/\/[^\s<>"'\u060c\u061b]+/iu)?.[0]?.replace(/[.,;!?،؛)\]]+$/u,'')||'';
 if(!url)return '';
 if(s===url||/^(?:(?:please|can you|could you|لو سمحت|من فضلك|بدي منك|بدي ياك)\s+)*(?:read|open|inspect|review|summari[sz]e|analy[sz]e|explain|check|اقرأ(?:لي)?|اقرا(?:لي)?|إقرأ(?:لي)?|افتح(?:لي)?|راجع(?:لي)?|افحص(?:لي)?|حلل(?:لي)?|لخص(?:لي)?|لخّص(?:لي)?|اشرح(?:لي)?|شوف(?:لي)?|ادخل)(?=[\s:،,-]|$)/iu.test(s))return url.slice(0,500);
 return '';
}
const safeSegment=s=>s&&s.length<=150&&!/[\\/\x00-\x1f\x7f?#:%]/u.test(s)&&s!=='.'&&s!=='..';
const encode=s=>encodeURIComponent(s);
export function parsePublicTarget(raw){
 const value=String(raw??'').trim();if(!value||value.length>500||/[\x00-\x20\x7f\\]/u.test(value))throw Error('UNSUPPORTED_PUBLIC_URL');
 // Reject encoded traversal, credentials and URL normalization of dot segments.
 if(/(?:\/|%2f)(?:\.|%2e){1,2}(?=\/|%2f|$|\?|#)/iu.test(value))throw Error('UNSUPPORTED_PUBLIC_URL');
 let u;try{u=new URL(value)}catch{throw Error('UNSUPPORTED_PUBLIC_URL')}
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('UNSUPPORTED_PUBLIC_URL');
 if(HOSTS.has(u.hostname)){
  if(u.hash)throw Error('UNSUPPORTED_PUBLIC_URL');
  const api=new URL('https://'+u.hostname+'/w/api.php');
  const params={action:'query',prop:'extracts|info',explaintext:'1',exsectionformat:'wiki',inprop:'url',redirects:'1',format:'json',formatversion:'2',origin:'*'};
  if(u.pathname==='/'&&[...u.searchParams.keys()].length===1&&/^\d{1,15}$/.test(u.searchParams.get('curid')||''))params.pageids=u.searchParams.get('curid');
  else if(u.pathname.startsWith('/wiki/')&&!u.search){
   let title;try{title=decodeURIComponent(u.pathname.slice(6))}catch{throw Error('UNSUPPORTED_PUBLIC_URL')}
   if(!title||title.length>220||/[\x00-\x1f\x7f]/u.test(title))throw Error('UNSUPPORTED_PUBLIC_URL');
   params.titles=title.replace(/_/g,' ');
  }else throw Error('UNSUPPORTED_PUBLIC_URL');
  api.search=new URLSearchParams(params);
  return {provider:'wiki',api:api.href,url:u.href,host:u.hostname};
 }
 if(u.hostname!=='github.com'||u.search)throw Error('UNSUPPORTED_PUBLIC_URL');
 let parts;try{parts=u.pathname.split('/').filter(Boolean).map(decodeURIComponent)}catch{throw Error('UNSUPPORTED_PUBLIC_URL')}
 const [owner,repo,kind,ref,...path]=parts;
 if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(owner||'')||!/^[-A-Za-z0-9_.]{1,100}$/.test(repo||'')||repo==='.'||repo==='..')throw Error('UNSUPPORTED_PUBLIC_URL');
 const base='https://api.github.com/repos/'+encode(owner)+'/'+encode(repo);
 const root='https://github.com/'+encode(owner)+'/'+encode(repo);
 if(parts.length===2&&!u.hash)return {provider:'github',kind:'readme',api:base+'/readme',url:root,owner,repo};
 if(kind!=='blob'||!ref||!safeSegment(ref)||!path.length||path.length>12||!path.every(safeSegment))throw Error('UNSUPPORTED_PUBLIC_URL');
 const relative=path.join('/');
 // Read text source only. Exclude credentials/config, private keys, binaries, lockfiles.
 if(path.some(x=>x.startsWith('.')||/^(?:secrets?|credentials?|private[-_]?key|id_rsa)(?:\.|$)/i.test(x))||!/(?:\.(?:md|txt|rst|js|mjs|cjs|ts|tsx|jsx|py|html?|css|scss|json|yaml|yml|xml|sql|java|kt|c|h|cpp|hpp|go|rs|rb|php|swift|sh|cs|dart|toml|vue|svelte)|^(?:README|LICENSE|Makefile))$/i.test(path.at(-1)))throw Error('UNSUPPORTED_PUBLIC_URL');
 let start=1,end=null;
 if(u.hash){const m=u.hash.match(/^#L(\d{1,6})(?:-L(\d{1,6}))?$/);if(!m)throw Error('UNSUPPORTED_PUBLIC_URL');start=Number(m[1]);end=Number(m[2]||m[1]);if(start<1||end<start||end-start>=MAX_LINES)throw Error('SOURCE_RANGE_LIMIT')}
 const api=new URL(base+'/contents/'+path.map(encode).join('/'));api.searchParams.set('ref',ref);
 return {provider:'github',kind:'blob',api:api.href,url:root+'/blob/'+encode(ref)+'/'+path.map(encode).join('/')+u.hash,owner,repo,path:relative,start,end};
}
export function supportedPublicURL(value){try{return parsePublicTarget(value).url}catch{return null}}
async function boundedJSON(response){
 if(!response.ok)throw Error('HTTP_'+response.status);if(!response.body)throw Error('EMPTY_RESPONSE');
 const reader=response.body.getReader(),pieces=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_BODY)throw Error('RESPONSE_LIMIT');pieces.push(value)}}finally{await reader.cancel().catch(()=>{})}
 const data=new Uint8Array(total);let offset=0;for(const p of pieces){data.set(p,offset);offset+=p.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
function excerpt(raw,start=1,end=null){
 if(typeof raw!=='string'||!raw.trim()||raw.includes('\u0000'))throw Error('NO_SOURCE_TEXT');
 const lines=raw.replace(/\r\n?/g,'\n').split('\n');if(start>lines.length)throw Error('SOURCE_RANGE_LIMIT');
 const selected=[];let n=0;const stop=Math.min(end??lines.length,start+MAX_LINES-1,lines.length);
 for(let i=start-1;i<stop;i++){
  const line=lines[i],label='[L'+(i+1)+'] ',remaining=MAX_SOURCE-n-label.length;
  if(remaining<=0)break;
  if(line.length>remaining){selected.push(label+line.slice(0,remaining)+' …');n=MAX_SOURCE;break}
  selected.push(label+line);n+=label.length+line.length+1;
 }
 if(!selected.length)throw Error('NO_SOURCE_TEXT');
 return {text:selected.join('\n'),start,end:start+selected.length-1,total:lines.length,limited:stop<lines.length||start>1||n>=MAX_SOURCE||selected.length<stop-start+1};
}
export async function readPublicSource(raw,lang='en',{signal,fetcher=fetch}={}){
 const target=parsePublicTarget(raw),timeout=AbortSignal.timeout(15000),combined=signal?AbortSignal.any([signal,timeout]):timeout;
 const data=await boundedJSON(await fetcher(target.api,{signal:combined,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'},cache:'no-store'}));if(combined.aborted)throw Error('CANCELLED');
 let source,title,url,scope;
 if(target.provider==='wiki'){
  const page=data?.query?.pages?.[0];if(!page||page.missing===true||!Number.isSafeInteger(page.pageid)||page.pageid<=0||typeof page.extract!=='string'||!clean(page.title,250))throw Error('NO_SOURCE_TEXT');
  title=clean(page.title,250);url='https://'+target.host+'/?curid='+page.pageid;source=excerpt(page.extract);
  scope=tr(lang,'Plain-text Wikipedia extract, not independent fact-checking. Formatting and some article elements are omitted. Attribution: Wikipedia contributors; respect the article license (CC BY-SA where applicable).','مقتطف نصّي من ويكيبيديا وليس تدقيقاً مستقلاً للحقائق. حُذفت بعض عناصر وتنسيقات المقال. النسبة: مساهمو ويكيبيديا؛ راعِ ترخيص المقال (CC BY-SA حيث ينطبق).');
 }else{
  if(data?.type!=='file'||data.encoding!=='base64'||!Number.isSafeInteger(data.size)||data.size<1||data.size>200000||typeof data.content!=='string'||data.content.length>300000||typeof data.path!=='string'||!data.path||target.kind==='blob'&&data.path!==target.path)throw Error('NO_SOURCE_TEXT');
  let decoded;try{const bytes=Uint8Array.from(atob(data.content.replace(/\s/g,'')),c=>c.charCodeAt(0));if(bytes.length!==data.size)throw Error();decoded=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error('NO_SOURCE_TEXT')}
  title=target.owner+'/'+target.repo+' · '+data.path.slice(0,200);url=target.url;source=excerpt(decoded,target.start??1,target.end??null);
  scope=tr(lang,'Actual public repository text; not executed, audited, or independently verified. Public access does not imply a license to reuse; check repository terms. Only simple single-segment Git refs are supported.','نص فعلي من مستودع عام؛ لم يُشغّل أو يُدقّق أو يُتحقق منه مستقلاً. الإتاحة العامة لا تعني الإذن بإعادة الاستخدام؛ تحقق من الترخيص. يدعم القارئ مراجع Git البسيطة فقط.');
 }
 const range=tr(lang,'Displayed lines '+source.start+'–'+source.end+' of '+source.total+(source.limited?' (limited excerpt).':' (available plain text).'),'الأسطر المعروضة '+source.start+'–'+source.end+' من '+source.total+(source.limited?' (مقتطف محدود).':' (النص المتاح).'));
 const attribution=[title,url,scope,range].join('\n');
 const text=attribution+'\n\n'+source.text;
 // Keep the file as plain text with numbered evidence, not executable code/markup.
 return {text,file:{name:'nova-public-reading.txt',type:'text/plain',content:text},links:[{label:title,url}],publicRead:{title,url,source:source.text,range,scope}};
}

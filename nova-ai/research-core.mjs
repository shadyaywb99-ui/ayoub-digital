export const WIKI_LANGS=Object.freeze({ar:'العربية',en:'English',de:'Deutsch',fr:'Français',es:'Español',tr:'Türkçe',pt:'Português',it:'Italiano',nl:'Nederlands',ru:'Русский',ja:'日本語',zh:'中文',hi:'हिन्दी',fa:'فارسی',uk:'Українська',id:'Bahasa Indonesia'});
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
const plain=(s,n)=>clean(typeof s==='string'?s.replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&nbsp;':' '})[x]).replace(/\s+/g,' '):'',n);
// Select the relevant public index, instead of treating every question as an academic search.
export function researchProviders(goal){
 const g=String(goal);
 if(/(?:github|git hub|غيت هب|جيت هب|مستودعات|repositories|repository|\brepos\b)/iu.test(g))return ['github'];
 if(/(?:\bjobs?\b|\bvacanc(?:y|ies)\b|\bjob openings\b|وظائف|وظيفة|وظيفه|فرص عمل|فرصة عمل|شغل عن بعد|عمل عن بعد|عمل اونلاين|عمل أونلاين)/iu.test(g))return ['jobs','hiring'];
 if(/(?:stack\s*overflow|ستاك أوفر فلو|ستاك اوفر فلو|\b(?:error|exception|bug|debug|troubleshoot)\b|خطأ برمجي|مشكلة برمجية|حل خطأ)/iu.test(g))return ['stack'];
 return ['wiki','crossref'];
}
export const providerName=p=>({wiki:'Wikipedia',crossref:'Crossref',github:'GitHub',jobs:'Arbeitnow',hiring:'Hacker News (Who is hiring?)',stack:'Stack Overflow'})[p]||p;

function jobTerms(query){
 let g=String(query??'').toLowerCase().normalize('NFKC');
 const map=[[/عن\s*بعد|ريموت|اونلاين|أونلاين/g,' remote '],[/برمج(?:ة|ه)|مبرمج(?:ين|ون)?|مطور(?:ين|ون)?|تطوير البرمجيات/g,' software developer '],[/واجهات(?: المواقع)?|فرونت اند/g,' frontend '],[/خلفي(?:ة|ه)|باك اند/g,' backend '],[/ذكاء اصطناعي|تعلم الآلة/g,' ai '],[/تصميم/g,' design '],[/ألمانيا|المانيا/g,' germany '],[/فرنسا/g,' france '],[/أوروبا|اوروبا/g,' europe ']];
 for(const [re,value] of map)g=g.replace(re,value);
 const remote=/\bremote\b/.test(g);
 const generic=new Set(['remote','jobs','job','work','opening','openings','vacancies','vacancy','opportunity','opportunities','find','search','research','for','me','in','on','a','an','the','of','europe','full','time','part','فرص','فرصة','عمل','وظائف','وظيفة','وظيفه','عن','في','لي','شغل','ابحث','دور','دورلي','ابحثلي','جيبلي','أحدث','احدث','منزل','الشركات','شركات']);
 const words=[...new Set((g.match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]*/gu)||[]).filter(w=>w.length>1&&!generic.has(w)))].slice(0,12);
 return {remote,words};
}
function normalizedJobs(data,query,lang){
 if(!Array.isArray(data?.data))throw Error('INVALID_RESPONSE');
 const {remote,words}=jobTerms(query),seen=new Set(),records=[];
 for(const x of data.data.slice(0,200)){
  const slug=clean(x?.slug,190),title=plain(x?.title,180),company=plain(x?.company_name,100),place=plain(x?.location,120);
  if(!/^[a-z0-9][a-z0-9-]{0,189}$/i.test(slug)||!title||!company||seen.has(slug)||remote&&x.remote!==true)continue;
  const tags=Array.isArray(x.tags)?x.tags.slice(0,12).map(t=>plain(t,50)).filter(Boolean):[];
  const hay=[title,company,place,...tags].join(' ').toLowerCase();
  const score=words.filter(w=>hay.includes(w)).length;
  if(words.length&&!score)continue;
  seen.add(slug);
  const ts=Number(x.created_at),date=Number.isFinite(ts)&&ts>0&&ts<4102444800?new Date(ts*1000).toISOString().slice(0,10):'';
  records.push({score,ts,record:{provider:'jobs',id:slug,title,url:'https://www.arbeitnow.com/view/'+slug,detail:[company,place,x.remote===true?(lang==='ar'?'عن بعد (تحقق من البلدان المسموحة)':'Remote (verify eligible countries)'):'',date].filter(Boolean).join(' · '),type:'job listing',authors:[],year:'',excerpt:tags.join(' · ')}});
 }
 return records.sort((a,b)=>b.score-a.score||(b.ts||0)-(a.ts||0)).slice(0,8).map(x=>x.record);
}


export function queryURL(provider,query,lang='en'){
 const q=clean(query,180);if(!q)throw Error('EMPTY_QUERY');
 if(provider==='wiki'){if(!Object.hasOwn(WIKI_LANGS,lang))throw Error('INVALID_LANGUAGE');const url=new URL('https://'+lang+'.wikipedia.org/w/api.php');url.search=new URLSearchParams({action:'query',list:'search',srsearch:q,srnamespace:'0',srlimit:'8',srprop:'timestamp|snippet',format:'json',formatversion:'2',origin:'*'});return url.href}
 if(provider==='github'){const url=new URL('https://api.github.com/search/repositories');url.search=new URLSearchParams({q:q+' is:public',per_page:'8'});return url.href}
 if(provider==='jobs')return 'https://www.arbeitnow.com/api/job-board-api';
 if(provider==='hiring'){const url=new URL('https://hn.algolia.com/api/v1/search_by_date');url.search=new URLSearchParams({query:'Ask HN: Who is hiring?',tags:'story,author_whoishiring',hitsPerPage:'5'});return url.href}
 if(provider==='stack'){const url=new URL('https://api.stackexchange.com/2.3/search/advanced');url.search=new URLSearchParams({site:'stackoverflow',q,sort:'relevance',order:'desc',pagesize:'8'});return url.href}
 if(provider==='crossref'){const url=new URL('https://api.crossref.org/works');url.search=new URLSearchParams({'query.bibliographic':q,rows:'8',select:'DOI,title,author,published,container-title,type,publisher,abstract'});return url.href}
 throw Error('INVALID_PROVIDER');
}
// The fixed community thread is found first, then its public comments are searched.
export function hiringThread(data){
 if(!Array.isArray(data?.hits))throw Error('INVALID_RESPONSE');
 const hit=data.hits.find(x=>/^Ask HN: Who is hiring\?/i.test(String(x?.title||''))&&/^\d+$/.test(String(x?.objectID))&&x.author==='whoishiring');
 if(!hit)return null;return String(hit.objectID);
}
export function hiringSearchURL(query,thread){
 if(!/^\d+$/.test(String(thread)))throw Error('INVALID_THREAD');
 const {remote,words}=jobTerms(query);
 const keywords=[...(remote?['remote']:[]),...words.filter(w=>/^[a-z0-9][a-z0-9+#.-]*$/i.test(w)).slice(0,2)].join(' ');
 if(!keywords&&words.length)throw Error('UNSUPPORTED_QUERY');
 const url=new URL('https://hn.algolia.com/api/v1/search');url.search=new URLSearchParams({query:keywords,tags:'comment,story_'+thread,hitsPerPage:'12'});return url.href;
}
export function normalizeResults(provider,data,lang='en',query=''){
 if(provider==='hiring'){
  if(!Array.isArray(data?.hits))throw Error('INVALID_RESPONSE');const out=[],seen=new Set(),{remote}=jobTerms(query);
  for(const x of data.hits.slice(0,12)){
   const id=String(x?.objectID||''),body=plain(x?.comment_text,1800).replace(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/ig,'[email]');
   if(!/^\d+$/.test(id)||seen.has(id)||body.length<25||/^(?:closed|filled|no longer accepting|position filled|applications closed)\b/i.test(body)||remote&&!/\bremote\b/i.test(body))continue;
   seen.add(id);const title=body.split(/\s*\|\s*/).slice(0,2).join(' · ').slice(0,145);const date=clean(x?.created_at,10);
   out.push({provider:'hiring',id,title,url:'https://news.ycombinator.com/item?id='+id,detail:date+' · '+(lang==='ar'?'إعلان مجتمعي غير متحقق':'Unverified community posting'),type:'community hiring post',authors:[],year:'',excerpt:body.slice(0,320)});
   if(out.length>=8)break;
  }return out;
 }

 if(provider==='jobs')return normalizedJobs(data,query,lang);
 if(provider==='stack'){if(!Array.isArray(data?.items))throw Error('INVALID_RESPONSE');const seen=new Set(),out=[];for(const x of data.items.slice(0,8)){const id=x?.question_id,title=plain(x?.title,220);if(!Number.isSafeInteger(id)||id<1||!title||seen.has(id))continue;seen.add(id);const tags=Array.isArray(x.tags)?x.tags.slice(0,8).map(t=>plain(t,40)).filter(Boolean).join(' · '):'';const count=Number.isSafeInteger(x.answer_count)&&x.answer_count>=0?x.answer_count:0;out.push({provider:'stack',id:String(id),title,url:'https://stackoverflow.com/questions/'+id,detail:count+' '+(lang==='ar'?'إجابات':'answers')+(x.is_answered===true?' · '+(lang==='ar'?'تمت الإجابة':'answered'):''),type:'public question',authors:[],year:'',excerpt:tags})}return out}
 if(provider==='wiki'){if(!Object.hasOwn(WIKI_LANGS,lang)||!Array.isArray(data?.query?.search))throw Error('INVALID_RESPONSE');return data.query.search.slice(0,8).filter(x=>Number.isSafeInteger(x?.pageid)&&x.pageid>0&&clean(x.title,200)).map(x=>({provider:'wiki',id:String(x.pageid),title:clean(x.title,200),url:'https://'+lang+'.wikipedia.org/?curid='+x.pageid,detail:clean(x.timestamp,10),type:'encyclopedia',authors:[],year:'',excerpt:plain(x.snippet,320)}));}
 if(provider==='github'){if(!Array.isArray(data?.items))throw Error('INVALID_RESPONSE');const out=[],seen=new Set();for(const x of data.items.slice(0,8)){const name=clean(x?.full_name,180);if(!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(name)||name.split('/')[1]==='.'||name.split('/')[1]==='..'||seen.has(name.toLowerCase())||x.private===true)continue;seen.add(name.toLowerCase());out.push({provider:'github',id:name,title:name,url:'https://github.com/'+name,detail:clean(x.language,60),type:'public repository',authors:[],year:'',excerpt:clean(x.description,320)});}return out}
 if(provider==='crossref'){if(!Array.isArray(data?.message?.items))throw Error('INVALID_RESPONSE');const out=[],ids=new Set();for(const x of data.message.items.slice(0,8)){const doi=clean(x?.DOI,200),title=clean(x?.title?.[0],250);if(!/^10\.\d{4,9}\/[^\s]+$/i.test(doi)||!title||ids.has(doi.toLowerCase()))continue;ids.add(doi.toLowerCase());const year=Number(x?.published?.['date-parts']?.[0]?.[0]);const authors=Array.isArray(x.author)?x.author.slice(0,6).map(a=>clean([clean(a?.given,60),clean(a?.family,60)].filter(Boolean).join(' '),120)).filter(Boolean):[];out.push({provider:'crossref',id:doi,title,url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),detail:clean(x?.['container-title']?.[0]||x?.publisher,160),type:clean(x?.type,60),authors,year:Number.isInteger(year)&&year>1000&&year<3000?String(year):'',excerpt:plain(x?.abstract,320)})}return out}
 throw Error('INVALID_PROVIDER')
}
async function boundedJSON(response){if(!response.ok)throw Error('HTTP_'+response.status);if(!response.body)throw Error('EMPTY_RESPONSE');const reader=response.body.getReader(),pieces=[];let bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1200000)throw Error('RESPONSE_LIMIT');pieces.push(value)}}finally{await reader.cancel().catch(()=>{})}const all=new Uint8Array(bytes);let pos=0;for(const p of pieces){all.set(p,pos);pos+=p.length}return JSON.parse(new TextDecoder().decode(all))}
export async function searchProvider(provider,query,lang,{signal,fetcher=fetch}={}){
 const timeout=AbortSignal.timeout(15000),combined=signal?AbortSignal.any([signal,timeout]):timeout;
 const get=async url=>boundedJSON(await fetcher(url,{signal:combined,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'},cache:'no-store'}));
 const data=await get(queryURL(provider,query,lang));
 if(provider==='hiring'){const thread=hiringThread(data);if(!thread)return [];return normalizeResults(provider,await get(hiringSearchURL(query,thread)),lang,query)}
 return normalizeResults(provider,data,lang,query);
}
export function evidenceText(results,lang='en'){return (lang==='ar'?'بيانات مصادر ومقتطفات أو أوصاف من واجهات عامة، وليست قراءة للنص الكامل. تحقق من المادة الأصلية قبل الاستشهاد أو اتخاذ قرار.':'Retrieved source metadata and available snippets/descriptions, not full-text reading. Verify the original material before citing or acting.')+'\n\n'+results.map((r,i)=>'['+(i+1)+'] '+r.title+'\n'+[r.authors?.join(', '),r.year,r.detail,r.type].filter(Boolean).join(' · ')+(r.excerpt?'\n'+r.excerpt:'')+'\n'+r.url).join('\n\n')}

// Only compact retrieved records are supplied to the model. Displayed links
// are generated locally from provider identifiers, never from model output.
export function researchEvidence(sources){
 return (Array.isArray(sources)?sources:[]).slice(0,5).map((r,i)=>'['+(i+1)+'] '+clean(r.title,105)+' | '+clean(r.url,150)+(r.excerpt?' | '+clean(r.excerpt,140):r.detail?' | '+clean(r.detail,75):'')).join('\n').slice(0,1250);
}

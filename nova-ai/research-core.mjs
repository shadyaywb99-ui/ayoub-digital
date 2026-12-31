export const WIKI_LANGS=Object.freeze({ar:'العربية',en:'English',de:'Deutsch',fr:'Français',es:'Español',tr:'Türkçe',pt:'Português',it:'Italiano',nl:'Nederlands',ru:'Русский',ja:'日本語',zh:'中文',hi:'हिन्दी',fa:'فارسی',uk:'Українська',id:'Bahasa Indonesia'});
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
export function queryURL(provider,query,lang='en'){
 const q=clean(query,180);if(!q)throw Error('EMPTY_QUERY');
 if(provider==='wiki'){if(!Object.hasOwn(WIKI_LANGS,lang))throw Error('INVALID_LANGUAGE');const url=new URL('https://'+lang+'.wikipedia.org/w/api.php');url.search=new URLSearchParams({action:'query',list:'search',srsearch:q,srnamespace:'0',srlimit:'8',srprop:'timestamp',format:'json',formatversion:'2',origin:'*'});return url.href}
 if(provider==='crossref'){const url=new URL('https://api.crossref.org/works');url.search=new URLSearchParams({'query.bibliographic':q,rows:'8',select:'DOI,title,author,published,container-title,type,publisher'});return url.href}
 throw Error('INVALID_PROVIDER');
}
export function normalizeResults(provider,data,lang='en'){
 if(provider==='wiki'){if(!Object.hasOwn(WIKI_LANGS,lang)||!Array.isArray(data?.query?.search))throw Error('INVALID_RESPONSE');return data.query.search.slice(0,8).filter(x=>Number.isSafeInteger(x?.pageid)&&x.pageid>0&&clean(x.title,200)).map(x=>({provider:'wiki',id:String(x.pageid),title:clean(x.title,200),url:'https://'+lang+'.wikipedia.org/?curid='+x.pageid,detail:clean(x.timestamp,10),type:'encyclopedia',authors:[],year:''}));}
 if(provider==='crossref'){if(!Array.isArray(data?.message?.items))throw Error('INVALID_RESPONSE');const out=[],ids=new Set();for(const x of data.message.items.slice(0,8)){const doi=clean(x?.DOI,200),title=clean(x?.title?.[0],250);if(!/^10\.\d{4,9}\/[^\s]+$/i.test(doi)||!title||ids.has(doi.toLowerCase()))continue;ids.add(doi.toLowerCase());const year=Number(x?.published?.['date-parts']?.[0]?.[0]);const authors=Array.isArray(x.author)?x.author.slice(0,6).map(a=>clean([clean(a?.given,60),clean(a?.family,60)].filter(Boolean).join(' '),120)).filter(Boolean):[];out.push({provider:'crossref',id:doi,title,url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),detail:clean(x?.['container-title']?.[0]||x?.publisher,160),type:clean(x?.type,60),authors,year:Number.isInteger(year)&&year>1000&&year<3000?String(year):''})}return out}
 throw Error('INVALID_PROVIDER')
}
async function boundedJSON(response){if(!response.ok)throw Error('HTTP_'+response.status);if(!response.body)throw Error('EMPTY_RESPONSE');const reader=response.body.getReader(),pieces=[];let bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1200000)throw Error('RESPONSE_LIMIT');pieces.push(value)}}finally{await reader.cancel().catch(()=>{})}const all=new Uint8Array(bytes);let pos=0;for(const p of pieces){all.set(p,pos);pos+=p.length}return JSON.parse(new TextDecoder().decode(all))}
export async function searchProvider(provider,query,lang,{signal,fetcher=fetch}={}){
 const timeout=AbortSignal.timeout(15000),combined=signal?AbortSignal.any([signal,timeout]):timeout;
 const r=await fetcher(queryURL(provider,query,lang),{signal:combined,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'},cache:'no-store'});
 return normalizeResults(provider,await boundedJSON(r),lang);
}
export function evidenceText(results,lang='en'){return (lang==='ar'?'بيانات مصادر مسترجعة من واجهات عامة، وليست قراءة للنص الكامل. تحقق من المادة الأصلية قبل الاستشهاد أو اتخاذ قرار.':'Retrieved source metadata, not full-text reading. Verify the original material before citing or acting.')+'\n\n'+results.map((r,i)=>'['+(i+1)+'] '+r.title+'\n'+[r.authors?.join(', '),r.year,r.detail,r.type].filter(Boolean).join(' · ')+'\n'+r.url).join('\n\n')}

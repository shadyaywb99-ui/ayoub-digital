import {LANGS} from './hub-core-v4.mjs';
// M2M100 model card supported languages; intersected with language choices already in the UI.
export const M2M_LANGS='af am ar ast az ba be bg bn br bs ca ceb cs cy da de el en es et fa ff fi fr fy ga gd gl gu ha he hi hr ht hu hy id ig ilo is it ja jv ka kk km kn ko lb lg ln lo lt lv mg mk ml mn mr ms my ne nl no ns oc or pa pl ps pt ro ru sd si sk sl so sq sr ss su sv sw ta th tl tn tr uk ur uz vi wo xh yi yo zh zu'.split(' ').filter(x=>LANGS.includes(x));
export const supportsM2M=(s,t)=>M2M_LANGS.includes(s)&&M2M_LANGS.includes(t);
let worker=null,ready=false,busy=false;
export const m2mReady=()=>ready;
export function stopM2M(){worker?.terminate();worker=null;ready=false;busy=false}
export async function translateM2M({input,source,target,approved,signal,onProgress=()=>{},onReady=()=>{}}){
 if(!supportsM2M(source,target)||!input.trim()||input.length>1500)throw Error('INVALID_TRANSLATION');if(source===target)return input;
 if(!ready&&!approved)throw Error('DOWNLOAD_NOT_APPROVED');if(busy||typeof Worker!=='function')throw Error('UNAVAILABLE');if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(!worker)worker=new Worker(new URL('./hub-m2m-worker-v5.mjs',import.meta.url),{type:'module'});
 const w=worker;busy=true;
 try{return await new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);w.removeEventListener('message',onMessage);w.removeEventListener('error',onError);signal?.removeEventListener('abort',onAbort)};
  const fail=err=>{finish();stopM2M();reject(err)};
  const send=()=>w.postMessage({type:'translate',input,source,target});
  const onMessage=({data})=>{if(data.type==='progress'){onProgress(data.value);return}if(data.type==='ready'){ready=true;onReady();send();return}if(data.type==='result'){finish();resolve(data.answer);return}if(data.type==='error')fail(Error('M2M_ERROR'))};
  const onAbort=()=>fail(new DOMException('Aborted','AbortError'));const onError=()=>fail(Error('M2M_ERROR'));const timer=setTimeout(()=>fail(Error('M2M_TIMEOUT')),300000);
  w.addEventListener('message',onMessage);w.addEventListener('error',onError);signal?.addEventListener('abort',onAbort,{once:true});
  if(ready)send();else w.postMessage({type:'load'});
 })}finally{busy=false}
}

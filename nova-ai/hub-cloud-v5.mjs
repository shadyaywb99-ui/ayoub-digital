// Supabase publishable key only. Never put a provider or service-role key here.
const BASE='https://uxadtwyqwnpelgggxeui.supabase.co';
const KEY="sb_publishable_0Mfom-K4MS66DvvP0sFAkw_Gyff0NpF";
const URL=BASE+'/functions/v1/nova-ai-hub';
const headers=(token='')=>({...{'apikey':KEY,'Content-Type':'application/json'},...(token?{Authorization:'Bearer '+token}:{})});
export async function cloudStatus(signal){try{const r=await fetch(URL,{method:'GET',headers:{apikey:KEY},signal:signal||AbortSignal.timeout(8000),cache:'no-store'});if(!r.ok)return {configured:false,reachable:false};const a=await r.json();if(typeof a?.configured!=='boolean')return {configured:false,reachable:false};return {...a,reachable:true}}catch{return {configured:false,reachable:false}}}
async function auth(path,body,token=''){const r=await fetch(BASE+'/auth/v1/'+path,{method:'POST',headers:headers(token),body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('AUTH_FAILED');return r.status===204?{}:await r.json();}
export function signIn(email,password){return auth('token?grant_type=password',{email,password});}
export function signUp(email,password){const dest='https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/hub-v5.html';return auth('signup?redirect_to='+encodeURIComponent(dest),{email,password});}
export function signOut(token){return auth('logout',{},token);}
export async function cloudGenerate({token,tool,source,target,input,history,signal,image=null,imageConsent=false}){if(!token)throw Error('AUTH_REQUIRED');if(!input.trim()||input.length>3000)throw Error('INVALID_INPUT');const r=await fetch(URL,{method:'POST',headers:headers(token),body:JSON.stringify({tool,source,target,input,history:history.slice(-3).map(t=>({user:t.user.slice(0,600),answer:t.answer.slice(0,900)})),...(image&&imageConsent?{image,imageConsent:true}:{})}),signal});const a=await r.json();if(!r.ok)throw Error(r.status===401?'AUTH_REQUIRED':a.error||'CLOUD_ERROR');if(typeof a.answer!=='string'||!a.answer.trim())throw Error('NO_RESULT');return a;}


export async function cloudAccount(token){const r=await fetch(URL,{method:"GET",headers:headers(token),cache:"no-store",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(r.status===401?"AUTH_REQUIRED":"ACCOUNT_ERROR");return (await r.json()).account;}
export async function proInterest(token,want){const r=await fetch(URL,{method:"POST",headers:headers(token),body:JSON.stringify({action:"pro_interest",want}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status===401?"AUTH_REQUIRED":"ACCOUNT_ERROR");return (await r.json()).account;}

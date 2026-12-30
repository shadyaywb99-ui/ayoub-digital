let engine=null,ready=false,busy=false;
export function isQwenReady(){return ready;}
export function stopQwen(){engine?.terminate();engine=null;ready=false;busy=false;}
export async function qwenGenerate({prompt,approved=false,signal,onProgress=()=>{},onReady=()=>{}}){
 if(!ready&&!approved)throw Error('DOWNLOAD_NOT_APPROVED');if(busy)throw Error('BUSY');if(signal?.aborted)throw new DOMException('Aborted','AbortError');if(typeof Worker!=='function')throw Error('WORKER_UNAVAILABLE');
 if(!engine)engine=new Worker(new URL('./hub-worker-v5.mjs',import.meta.url),{type:'module'});
 const w=engine;busy=true;
 try{return await new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);w.removeEventListener('message',onMessage);w.removeEventListener('error',onError);signal?.removeEventListener('abort',onAbort)};
  const fail=(err)=>{finish();stopQwen();reject(err)};
  const onAbort=()=>fail(new DOMException('Aborted','AbortError'));
  const onError=()=>fail(Error('QWEN_ERROR'));
  const onMessage=({data})=>{if(data.type==='progress'){onProgress(data.value);return}if(data.type==='ready'){ready=true;onReady();w.postMessage({type:'generate',prompt});return}if(data.type==='result'){finish();resolve(data.answer);return}if(data.type==='error')fail(Error('QWEN_ERROR'))};
  const timer=setTimeout(()=>fail(Error('QWEN_TIMEOUT')),300000);
  w.addEventListener('message',onMessage);w.addEventListener('error',onError);signal?.addEventListener('abort',onAbort,{once:true});
  if(ready)w.postMessage({type:'generate',prompt});else w.postMessage({type:'load'});
 })}finally{busy=false}
}
const languageName=(code,locale='en')=>{try{return new Intl.DisplayNames([locale],{type:'language',fallback:'code'}).of(code)||code}catch{return code}};
export function qwenPrompt({tool,source,target,input,history=[]}){
 const sourceName=languageName(source),targetName=languageName(target),nativeTarget=languageName(target,target);
 const goal={chat:'Answer the question briefly and helpfully.',write:'Write a clear polished draft. Preserve the supplied facts.',email:'Write a professional email with a subject, greeting and closing. Use placeholders for missing information.',summary:'Summarize the key ideas briefly in bullet points.',study:'Explain the topic simply, then give three practice questions and answers.',plan:'Create a practical short plan with steps and milestones.',ideas:'Give five distinct, practical ideas.'}[tool];
 if(tool==='translate')return 'Translate the following '+sourceName+' text into '+targetName+' ('+nativeTarget+'). Write ONLY the translation in '+targetName+'. Do not explain.\n\n'+input;
 if(target==='ar'&&tool!=='translate'){const goals={chat:'أجب عن السؤال مباشرة وباختصار وبالعربية.',write:'اكتب مسودة واضحة بالعربية دون اختلاق معلومات.',email:'اكتب رسالة بريد إلكتروني مهنية بالعربية مع موضوع وتحية وخاتمة.',summary:'لخص الأفكار الرئيسية بالعربية في نقاط.',study:'اشرح الموضوع ببساطة بالعربية ثم قدم ثلاثة أسئلة وإجابات.',plan:'أنشئ خطة عملية قصيرة باللغة العربية.',ideas:'اقترح خمس أفكار متنوعة وعملية بالعربية.'};const context=tool==='chat'?history.slice(-3).map(t=>'المستخدم: '+t.user.slice(0,600)+'\nنوفا: '+t.answer.slice(0,900)).join('\n'):'';return (goals[tool]||goals.chat)+'\nأجب باللغة العربية فقط. إذا لم تعرف الجواب فقل ذلك.\n'+(context?'سياق المحادثة:\n'+context+'\n':'')+'طلب المستخدم:\n'+input}
 const context=tool==='chat'?history.slice(-3).map(t=>'User: '+t.user.slice(0,600)+'\nAssistant: '+t.answer.slice(0,900)).join('\n'):'';
 return (goal||'Respond helpfully.')+' Answer in '+targetName+' ('+nativeTarget+'). Do not invent facts or make unsupported claims.\n'+(context?'Conversation:\n'+context+'\n':'')+'Request:\n'+input;
}
export function translationLooksLikeTarget(answer,target){
 const tests={en:/\p{Script=Latin}/u,fr:/\p{Script=Latin}/u,de:/\p{Script=Latin}/u,es:/\p{Script=Latin}/u,pt:/\p{Script=Latin}/u,tr:/\p{Script=Latin}/u,id:/\p{Script=Latin}/u,ar:/\p{Script=Arabic}/u,fa:/\p{Script=Arabic}/u,ur:/\p{Script=Arabic}/u,he:/\p{Script=Hebrew}/u,zh:/\p{Script=Han}/u,'zh-Hans':/\p{Script=Han}/u,'zh-Hant':/\p{Script=Han}/u,ja:/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,ko:/\p{Script=Hangul}/u,ru:/\p{Script=Cyrillic}/u,uk:/\p{Script=Cyrillic}/u,bg:/\p{Script=Cyrillic}/u,el:/\p{Script=Greek}/u,hi:/\p{Script=Devanagari}/u,bn:/\p{Script=Bengali}/u,th:/\p{Script=Thai}/u};
 // A script check is a minimum sanity check, not a proof of accurate translation.
 if(!tests[target])return true;const letters=Array.from(answer.matchAll(/\p{Letter}/gu),m=>m[0]);if(!letters.length)return true;return letters.filter(c=>tests[target].test(c)).length/letters.length>=0.25;
}

// Qwen2.5-0.5B Instruct (Apache-2.0) via a pinned ONNX conversion. Only model weights/runtime are downloaded.
// This isolated worker receives text only after user initiates a local generation.
const RUNTIME='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
const MODEL='onnx-community/Qwen2.5-0.5B-Instruct';
const REVISION='516c8d04add8a80c5228f32102b57953b8d421a9';
let generator,loading;
async function load(){
 if(generator)return generator;if(loading)return loading;
 loading=(async()=>{
  const {pipeline,env}=await import(RUNTIME);
  env.allowLocalModels=false;env.useBrowserCache=true;
  if(env.backends?.onnx?.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false}
  return await pipeline('text-generation',MODEL,{revision:REVISION,device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&Number.isFinite(p.progress)){postMessage({type:'progress',value:Math.max(0,Math.min(1,p.progress/100))})}else if(p.status==='done'){postMessage({type:'progress',value:1})}}});
 })();
 try{generator=await loading;return generator}finally{loading=null}
}
let active=false;
self.onmessage=async(e)=>{
 if(active)return;const data=e.data;if(!data||typeof data!=='object'||!['load','generate'].includes(data.type))return;
 active=true;try{
 const pipe=await load();
 if(data.type==='load'){postMessage({type:'ready'});return}
 if(typeof data.prompt!=='string'||!data.prompt.trim()||data.prompt.length>24000)throw Error('INVALID_INPUT');
 const result=await pipe([{role:'system',content:'You are NOVA ROW Assistant. Produce helpful text only. Be concise, avoid inventing facts, and clearly state uncertainty.'},{role:'user',content:data.prompt}],{max_new_tokens:256,do_sample:false,return_full_text:false});
 const output=result?.[0]?.generated_text;
 const answer=typeof output==='string'?output:Array.isArray(output)?output.filter(x=>x.role==='assistant').at(-1)?.content:'';
 if(typeof answer!=='string'||!answer.trim())throw Error('EMPTY_RESULT');
 postMessage({type:'result',answer:answer.slice(0,12000)});
 }catch{postMessage({type:'error'})}finally{active=false}
};

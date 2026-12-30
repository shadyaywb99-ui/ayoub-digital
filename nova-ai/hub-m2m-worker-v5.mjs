// MIT-licensed Meta M2M100 via pinned ONNX conversion. Local-only inference.
const MODEL='Xenova/m2m100_418M',REVISION='9c374f0b7aca709787cea97b047bfbbd1559d177';
let pipe,active=false;
async function load(){
 if(pipe)return pipe;
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
 env.allowLocalModels=false;env.useBrowserCache=true;if(env.backends?.onnx?.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false}
 pipe=await pipeline('translation',MODEL,{revision:REVISION,device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&Number.isFinite(p.progress))postMessage({type:'progress',value:Math.max(0,Math.min(1,p.progress/100))});else if(p.status==='done')postMessage({type:'progress',value:1})}});return pipe;
}
function chunks(text,source){let parts;try{parts=[...new Intl.Segmenter(source,{granularity:'sentence'}).segment(text)].map(x=>x.segment.trim()).filter(Boolean)}catch{parts=text.split(/\n+/gu).filter(Boolean)}const out=[];for(const p of parts){let s=p;while(s.length>320){let cut=s.lastIndexOf(' ',320);if(cut<80)cut=320;out.push(s.slice(0,cut));s=s.slice(cut).trim()}if(s)out.push(s)}return out}
self.onmessage=async({data})=>{if(active||!data||!['load','translate'].includes(data.type))return;active=true;try{const translator=await load();if(data.type==='load'){postMessage({type:'ready'});return}if(typeof data.input!=='string'||!data.input.trim()||data.input.length>1500||!/^\w{2,3}$/.test(data.source)||!/^\w{2,3}$/.test(data.target))throw Error('INVALID');
 const answers=[];for(const part of chunks(data.input,data.source)){const result=await translator(part,{src_lang:data.source,tgt_lang:data.target,max_new_tokens:256});const answer=result?.[0]?.translation_text;if(typeof answer!=='string'||!answer.trim())throw Error('EMPTY');answers.push(answer.trim())}
 postMessage({type:'result',answer:answers.join(' ')});
 }catch{postMessage({type:'error'})}finally{active=false}};

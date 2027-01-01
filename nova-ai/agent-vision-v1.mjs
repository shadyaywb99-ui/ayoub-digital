// The existing cloud endpoint accepts only reviewed, bounded JPEG payloads.
// Re-encode pixels in the browser so original metadata and filenames are never uploaded.
export async function cloudImagePayload(image,convert,signal){
 if(!image||typeof convert!=='function')throw Error('INVALID_IMAGE');
 for(const size of [1024,768,512,384]){
  if(signal?.aborted)throw Error('CANCELLED');
  const result=await convert(image,size,'image/jpeg');
  if(signal?.aborted)throw Error('CANCELLED');
  const bytes=result?.bytes;
  if(!(bytes instanceof Uint8Array)||result.type!=='image/jpeg'||bytes.length<12||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error('INVALID_IMAGE');
  if(bytes.length>615000)continue;
  let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  const data=btoa(raw);
  if(data.length<=820000)return {mime:'image/jpeg',data};
 }
 throw Error('IMAGE_LIMIT');
}

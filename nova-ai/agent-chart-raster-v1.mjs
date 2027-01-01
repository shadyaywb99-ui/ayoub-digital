// Render only already-validated numeric values. No network, external images,
// script execution or untrusted CSS is involved.
export const PNG_TYPE='image/png';
const signature=[137,80,78,71,13,10,26,10];
export function validChartPng(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>2*1024*1024||!signature.every((n,i)=>n===bytes[i]))return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(8)!==13||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')return false;
 const w=v.getUint32(16),h=v.getUint32(20);
 return w>0&&w<=1600&&h>0&&h<=1400;
}
export function chartPngURL(bytes){
 if(!validChartPng(bytes))return null;
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return 'data:image/png;base64,'+btoa(raw);
}
export function renderChartPng(data,lang='en',doc=globalThis.document){
 if(!doc?.createElement)return null;
 const canvas=doc.createElement('canvas'),w=1100,rowH=42,top=112,h=top+data.values.length*rowH+65;
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const rtl=lang==='ar',x0=295,x1=900,width=x1-x0,scale=n=>x0+(n-data.min)/data.span*width,zero=scale(0);
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#172c37';ctx.font='600 31px system-ui, sans-serif';ctx.textAlign=rtl?'right':'left';ctx.direction=rtl?'rtl':'ltr';ctx.textBaseline='middle';
 ctx.fillText(data.value+' · '+data.label,rtl?w-28:28,34,w-56);
 ctx.fillStyle='#627680';ctx.font='18px system-ui, sans-serif';ctx.fillText(rtl?'مخطط أعمدة · القيم كما وردت':'Horizontal bar chart · values as supplied',rtl?w-28:28,70,w-56);
 const text=(v,x,y,align,dir,maxWidth)=>{ctx.textAlign=align;ctx.direction=dir;ctx.fillText(String(v),x,y,maxWidth)};
 for(const [i,r] of data.values.entries()){
  const y=top+i*rowH,cy=y+12;
  ctx.fillStyle='#edf2f3';ctx.fillRect(x0,y,width,24);
  ctx.fillStyle=r.value<0?'#b34854':'#16766e';
  const position=scale(r.value);if(r.value!==0)ctx.fillRect(Math.min(zero,position),y,Math.abs(position-zero),24);
  ctx.fillStyle='#526d72';ctx.fillRect(Math.min(x1-1,Math.max(x0,zero)),y,1.5,24);
  ctx.fillStyle='#192e39';ctx.font='20px system-ui, sans-serif';text(r.label,275,cy,'right',rtl?'rtl':'ltr',245);
  ctx.font='600 20px system-ui, sans-serif';text(r.value,w-28,cy,'right','ltr',158);
 }
 ctx.fillStyle='#647780';ctx.font='17px system-ui, sans-serif';
 const bottom=top+data.values.length*rowH+2;
 text(data.min,x0,bottom,'left','ltr',180);
 if(data.max!==data.min)text(data.max,x1,bottom,'right','ltr',180);
 ctx.fillStyle='#647780';ctx.font='16px system-ui, sans-serif';text(rtl?'الأعمدة الموجبة والسالبة على مقياس واحد.':'Positive and negative bars use one shared scale.',rtl?w-28:28,h-18,rtl?'right':'left',rtl?'rtl':'ltr',w-56);
 const url=canvas.toDataURL('image/png');if(!url.startsWith('data:image/png;base64,'))return null;
 const body=url.slice(22);if(body.length>2800000)return null;
 const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
 return validChartPng(bytes)?{name:'nova-data-chart.png',type:PNG_TYPE,content:bytes}:null;
}

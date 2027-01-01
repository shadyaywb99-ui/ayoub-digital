// Search the full bounded attachment text locally; retain exact source coordinates.
const LIMIT=80000, MAX_HITS=6, WINDOW=320;
const norm=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ـ/g,'').toLowerCase();
const words=s=>Array.from(s.matchAll(/[\p{L}\p{M}\p{N}]+/gu),m=>({word:norm(m[0]),at:m.index,end:m.index+m[0].length}));
const root=s=>/^ال[\u0621-\u064a]{3,}$/u.test(s)?s.slice(2):s;
const stop=new Set('a an the and or to of in on for from with is are was were be this that it my your please can could would what which when where how why find show tell about me i we you as at by do does search look up inside within according based attached attachment document file text notes report contract extract say says said question answer read locate ask contains about about عن في من الى علي على مع او و هل ما ماذا كيف اين اي متى لماذا هذا هذه هال هو هي انا انت نحن ان كان يكون لي لك اريد اعطني ابحث اشرح ابحثلي دورلي دور فتش فتشلي استخرج طلعلي طلع لاقي اذكر وضح شو وين حسب وفق ضمن داخل ملف نص مستند وثيقة تقرير ملاحظات عقد مرفق مرفقة المرفق المرفقة محتوى الموجود موجود اجب جاوب قرر'.split(' ').map(root));
export function documentRequest(goal){
 const g=norm(String(goal??''));
 return /\b(?:in|inside|within|from|according to|based on)\s+(?:(?:the|this|my|your|attached|provided|uploaded)\s+)*(?:document|file|text|attachment|notes|report|contract)\b|\b(?:what|where|when|who|how)\b[^\n]{0,110}\b(?:attached|provided|uploaded)\s+(?:document|file|text|report|contract)\b/u.test(g)||/(?:^|\s)(?:في|من|ضمن|داخل|حسب|وفق)\s*(?:(?:هذا|هذه|هال)\s*)?(?:الملف|المستند|النص|الوثيقة|التقرير|العقد|المرفق|الملاحظات|ملف|مستند)(?=\s|[؟،:.,]|$)|(?:شو|ماذا|ما|وين|كيف|متي|اين)[^\n]{0,80}(?:الملف المرفق|النص المرفق|التقرير المرفق|المستند المرفق)/u.test(g);
}
function terms(goal){return [...new Set(words(String(goal??'').slice(0,1600)).map(x=>root(x.word)).filter(x=>x.length>=2&&!stop.has(x)))].slice(0,16)}
export function searchDocument(source,goal){
 if(typeof source!=='string'||!source.trim())throw Error('EMPTY_DATA');if(source.length>LIMIT)throw Error('DATA_LIMIT');
 const query=terms(goal), wanted=new Set(query), matches=[];
 if(!wanted.size)return {hits:[],terms:query,lines:source.split(/\r\n|\n|\r/).length};
 const lines=source.split(/\r\n|\n|\r/);
 for(let i=0;i<lines.length;i++){
  const line=lines[i], tokens=words(line).filter(t=>wanted.has(root(t.word)));if(!tokens.length)continue;
  // Score one window per line. A moving window prevents quadratic scans of long lines.
  let right=0,best=null,counts=new Map();
  for(let left=0;left<tokens.length;left++){
   const first=tokens[left];while(right<tokens.length&&(right===left||tokens[right].end-first.at<=WINDOW-60)){const key=root(tokens[right++].word);counts.set(key,(counts.get(key)||0)+1)}
   const score=counts.size*100+Math.min(right-left,20);
   if(!best||score>best.score)best={score,first:first.at,last:tokens[right-1].end,matched:[...counts.keys()]};
   const key=root(first.word),count=counts.get(key);if(count<=1)counts.delete(key);else counts.set(key,count-1);
  }
  let begin=Math.max(0,best.first-40),end=Math.min(line.length,Math.max(begin+WINDOW,best.last));if(end-begin>WINDOW)end=begin+WINDOW;
  // Avoid splitting surrogate pairs at window boundaries.
  if(begin>0&&/[\uDC00-\uDFFF]/.test(line[begin]))begin--;
  if(end<line.length&&/[\uDC00-\uDFFF]/.test(line[end]))end--;
  matches.push({line:i+1,start:begin+1,end,text:line.slice(begin,end),score:best.score,matched:best.matched});
 }
 matches.sort((a,b)=>b.score-a.score||a.line-b.line);
 return {hits:matches.slice(0,MAX_HITS),terms:query,lines:lines.length};
}
export function documentEvidence(raw,goal,lang='en'){
 const result=searchDocument(raw,goal),ar=lang==='ar';
 const heading=ar?'بحث محلي بالكلمات في النص المرفق؛ المقتطفات أصلية وليست إجابة مستنتجة. أرقام الأسطر حسب النص المستخرج.':'Local keyword search of attachment text; original excerpts, not inferred answers. Line numbers refer to extracted text.';
 const body=result.hits.length?result.hits.map(h=>`[D${h.line}] (${h.start}–${h.end}) ${h.text}`).join('\n\n'):(ar?'لا توجد مطابقة. جرّب كلمات محددة موجودة في النص.':'No matching excerpts. Try specific words present in the text.');
 const text=heading+'\n\n'+body;
 return {text,documentHits:result.hits.map(({line,start,end,text})=>({line,start,end,text})),file:{name:'nova-document-evidence.txt',type:'text/plain',content:text}};
}
// Limit the network payload to exact matching excerpts. The caller must obtain consent.
export function compactDocumentEvidence(hits){
 return (Array.isArray(hits)?hits:[]).slice(0,MAX_HITS).map(h=>`[D${h.line}] ${h.text}`).join('\n').slice(0,1750);
}

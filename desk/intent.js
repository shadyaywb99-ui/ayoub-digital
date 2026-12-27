// Character trigram nearest-neighbour classifier. Training examples are synthetic.
const samples=[
 ['بدي موقع لشركتي','متجر الكتروني','صفحة هبوط','تصميم موقع','web design','company website','landing page','website erstellen','onlineshop','firmenwebsite'],
 ['مونتاج ريلز','تعديل فيديو','تحرير فيديو','فيديو قصير','video editing','edit a reel','short video','videoschnitt','kurzvideo','video schneiden'],
 ['ذكاء اصطناعي','تقييم نموذج','اختبار مساعد','أتمتة الطلبات','chatbot','ai evaluation','automate orders','automation','ki testen','automatisierung'],
 ['اختبار تطبيق','اختبار الموقع','إصلاح خطأ','تصحيح أخطاء','test an app','software testing','bug fix','qa testing','software testen','fehler beheben']
];
function features(text){
 const s=' '+text.toLowerCase().normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
 return new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3)));
}
const train=samples.map(group=>group.map(features));
export function predict(text){
 const query=features(text);
 if(query.size<3)return 0;
 const scores=train.map((group,i)=>({label:i+1,score:Math.max(...group.map(example=>{
  const matches=[...example].filter(x=>query.has(x)).length;
  return matches/Math.sqrt(example.size*query.size);
 }))})).sort((a,b)=>b.score-a.score);
 // A mixed request needs a human choice even if the longer phrase scores higher.
 return scores[0].score>=0.39&&scores[0].score-scores[1].score>0.14?scores[0].label:0;
}
export function dateKey(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function due(item,today=dateKey()){return item.stage<3&&item.date<=today}

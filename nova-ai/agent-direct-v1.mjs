import {tableChatRequest} from './agent-table-chat-v1.mjs?v=76.1';
import {workflowSpec,workflowPlan,cloudEditSpec,codeDraftRequest} from './agent-pipeline-v1.mjs?v=75.1';
import {documentRequest} from './agent-document-search-v1.mjs?v=73.1';
import {publicReadInput} from './agent-public-reader-v1.mjs?v=71.1';
import {wantsChart} from './agent-chart-v1.mjs?v=75.1';
import {researchOutputFormats,searchTopic} from './agent-research-delivery-v1.mjs?v=69.1';
import {localPlan,selectMode,requestedFiles} from './agent-engine.mjs?v=76.1';

// Explicit public-search requests take precedence over subject words such as
// "website", "code" and "jobs", without treating file/project searches as web searches.
const researchLead=/^(?:(?:please|can you|could you|would you|i want you to|لو سمحت|من فضلك|بدي منك|بدي ياك|رجاءً?)\s+)*(?:(?:search|research|look up|find|browse)\b|(?:ابحث(?:\s*لي)?|إبحث(?:\s*لي)?|دور(?:\s*لي)?|دوّر(?:\s*لي)?|جيب\s*لي|لاق(?:ي|ي\s*لي|يلي)|طلّ?ع\s*لي|فتش(?:\s*لي)?|فتّش(?:\s*لي)?|اعمل بحث))(?=[\s:،,-]|$)[\s:،,-]*(.*)$/iu;
const modifiers=/^(?:(?:for me|for|online|the web|on the web|about|لي|عن|على|حول|بالإنترنت|بالانترنت|بالويب|في\s+الإنترنت|في\s+الانترنت|على\s+الويب)(?=[\s:،,-]|$)[\s:،,-]*)+/iu;
function target(goal){
 const match=String(goal??'').trim().match(researchLead);
 return match?match[1].replace(modifiers,'').trim():'';
}
export function publicQuery(goal){
 const read=publicReadInput(goal);if(read)return read;
 const raw=searchTopic(goal);
 let q=target(raw)||raw;
 if(/github|git hub|غيت هب|جيت هب/iu.test(q)){
  q=q.replace(/^(?:(?:github|git hub)\s+)?(?:repositories|repository|repos|projects)\s+(?:for|about|of)\s+/iu,'').replace(/\s+(?:on|in|from)\s+(?:github|git hub)\s*$/iu,'').replace(/^(?:مستودعات|مشاريع)\s+(?:على\s+)?(?:github|git hub|غيت هب|جيت هب)\s+(?:عن|حول|لـ?)\s*/iu,'').trim()||q;
 }
 q=q.replace(/^(?:stack\s*overflow|ستاك أوفر فلو|ستاك اوفر فلو)\s+(?:for|about|عن|حول)\s+/iu,'').trim()||q;
 return q.slice(0,180);
}
export function explicitResearch(goal){return !!target(goal)}
export function directTask(state,recipe=null){
 if(recipe)return {mode:state.mode,plan:[...recipe.plan]};
 const explicit=explicitResearch(state.goal);
 const selected=state.mode==='auto'?selectMode(state.goal,state.context,'auto'):state.mode;
 const reviseCode=/^(?:edit|rewrite|modify|improve|fix|revise|عدّل|عدل|غيّر|غير|حسّن|حسن|صلّح|صلح|طوّر|طور|أعد كتابة|اعد كتابة)(?=[\s:،,-]|$)/iu.test(String(state.goal).trim())&&selected==='coding';
 const semantic=/^(?:(?:please|بدي منك|بدي ياك|لو سمحت)\s+)*(?:explain|teach|tell me|what is|what are|how (?:do|can|does|to)|why|help me|write (?:an? )?(?:email|message|story|proposal)|draft (?:an? )?(?:email|message|proposal)|اشرح(?:\s*لي)?|فسر(?:\s*لي)?|فهمني|علمني|شو|كيف|ليش|لماذا|ما هو|ما هي|ساعدني|اكتب\s*(?:لي)?\s*(?:رسالة|إيميل|ايميل|قصة|عرض|رد))(?=[\s:،,-]|$)/iu.test(String(state.goal).trim());
 if(!state.projectPatch&&!state.image&&tableChatRequest(state.goal))return {mode:'data',plan:['table-chat']};
 if(state.projectPatch||state.projectFiles?.length)return {mode:selected,plan:localPlan({...state,mode:selected})};
 if(codeDraftRequest(state))return state.cloud?{mode:'coding',plan:['ai']}:{mode:'coding',plan:[],needsCloud:true};
 const editing=cloudEditSpec(state,requestedFiles(state.goal));if(editing)return state.cloud?{mode:'general',plan:['ai']}:{mode:'general',plan:[],needsCloud:true};
 const workflow=workflowSpec(state,requestedFiles(state.goal));if(workflow)return {mode:workflow.mode,plan:workflowPlan(workflow)};
 if(publicReadInput(state.goal))return {mode:'research',plan:['public-read',...(state.cloud?['ai']:[])]};
 if(!state.image&&documentRequest(state.goal)&&!requestedFiles(state.goal).length&&(state.context?.trim()||!researchOutputFormats(state.goal).length))return {mode:'analyze',plan:['document-search',...(state.cloud?['ai']:[])]};
 if(!explicit&&wantsChart(state.goal))return {mode:'data',plan:['chart']};
 // Preserve concrete conversion and file requests in other modes. Public
 // searches use actual retrieval, not just links, unless a file workflow was chosen.
 if(explicit||(!semantic&&selected==='research'&&!requestedFiles(state.goal).length)){
  const formats=researchOutputFormats(state.goal);return {mode:'research',plan:['public-research',...formats,...(state.cloud&&formats.length<4?['ai']:[])]};
 }
 // Image questions require actual visual input; metadata alone is not image understanding.
 if(state.image)return state.cloud?{mode:'general',plan:['ai']}:{mode:'general',plan:[],needsCloud:true};
 // Questions, explanations and custom text need generation, not static templates.
 if((semantic||reviseCode)&&!requestedFiles(state.goal).length)return state.cloud?{mode:'general',plan:['ai']}:{mode:'general',plan:[],needsCloud:true};
 // General conversation and new code questions need generation, not checklists.
 if(!state.cloud){
  const outputs=requestedFiles(state.goal),hasInput=!!state.context?.trim();
  const openEnded=selected==='general'&&!outputs.length&&!/\b(?:plan|checklist|organize|organise)\b|خطة|خطط|قائمة مهام|نظّم|نظم|رتّب|رتب/iu.test(state.goal);
  const generateCode=selected==='coding'&&!hasInput&&!/\b(?:run|execute|test)\b|شغّل|شغل|نفذ|نفّذ|اختبر/iu.test(state.goal);
  if(openEnded||generateCode||(outputs.length&&!hasInput))return {mode:selected,plan:[],needsCloud:true};
 }
 if(state.cloud&&!requestedFiles(state.goal).length&&
   (selected==='general'||(!state.context?.trim()&&['analyze','coding','website'].includes(selected))))
  return {mode:selected,plan:['ai']};
 return {mode:selected,plan:localPlan({...state,mode:selected})};
}

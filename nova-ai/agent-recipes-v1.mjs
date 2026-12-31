// Named, local-only workflow recipes; no arbitrary scripts, URLs, credentials or
// permission expansion. A recipe never bypasses per-run approvals.
export const RECIPE_LIMIT=10;
export function normalizeRecipe(value,tools){
 if(!value||typeof value.id!=='string'||!value.id.trim()||typeof value.name!=='string'||!value.name.trim()||value.name.trim().length>60||!Array.isArray(value.plan)||value.plan.length<1||value.plan.length>5||new Set(value.plan).size!==value.plan.length)return null;
 const allowed=new Set(tools.filter(x=>x!=='ai'));if(value.plan.some(x=>typeof x!=='string'||!allowed.has(x)))return null;
 return {id:value.id.slice(0,80),name:value.name.trim(),plan:[...value.plan]};
}
export function readRecipes(raw,tools){
 if(!Array.isArray(raw))return [];const seen=new Set(),out=[];
 for(const rec of raw){const item=normalizeRecipe(rec,tools);if(!item||seen.has(item.id))continue;seen.add(item.id);out.push(item);if(out.length>=RECIPE_LIMIT)break}
 return out;
}
export function addRecipe(raw,recipe,tools){
 const item=normalizeRecipe(recipe,tools);if(!item)throw Error('INVALID_RECIPE');
 const list=readRecipes(raw,tools);
 if(list.some(x=>x.id!==item.id&&x.name.toLocaleLowerCase()===item.name.toLocaleLowerCase()))throw Error('DUPLICATE_RECIPE');
 if(!list.some(x=>x.id===item.id)&&list.length>=RECIPE_LIMIT)throw Error('RECIPE_LIMIT');
 return [item,...list.filter(x=>x.id!==item.id)];
}

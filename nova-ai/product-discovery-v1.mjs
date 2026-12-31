import {UI_LANGS} from './hub-i18n-v4.mjs';
const BASE='https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/';
export const productPath=lang=>lang==='ar'?'product-ar.html':lang==='de'?'product-de.html':lang==='en'?'product.html':'product.html?lang='+encodeURIComponent(UI_LANGS.includes(lang)?lang:'en');
export const productURL=lang=>BASE+productPath(lang);
export const productMeta={en:{title:'NOVA ROW AI — Free multilingual AI tools',description:'Try NOVA ROW AI for writing, translation, summarizing and everyday tasks. Free local tools and optional account-based cloud AI.',locale:'en_US'},ar:{title:'NOVA ROW AI — أدوات الذكاء الاصطناعي والترجمة المجانية',description:'جرّب نوفا رو للذكاء الاصطناعي للترجمة والكتابة وتلخيص النصوص والدراسة. أدوات محلية مجانية وذكاء سحابي اختياري بحساب.',locale:'ar_AR'},de:{title:'NOVA ROW AI — Kostenlose mehrsprachige KI-Werkzeuge',description:'Teste NOVA ROW AI zum Schreiben, Übersetzen, Zusammenfassen und Lernen. Kostenlose lokale Werkzeuge und optionale Cloud-KI mit Konto.',locale:'de_DE'}};
export const STARTERS=Object.freeze(['summary','plan','text']);
export function starterURL(lang,tool){if(!STARTERS.includes(tool))return null;const locale=UI_LANGS.includes(lang)?lang:'en';return `hub-v5.html?lang=${locale}&tool=${tool}&starter=1#toolPanel`;}

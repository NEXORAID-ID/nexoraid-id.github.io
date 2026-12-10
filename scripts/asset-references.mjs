// Build inputs are repository-authored HTML/CSS, not arbitrary browser HTML.
export function htmlReferences(html){
 const result=[...html.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)].map(m=>m[1]??m[2]);
 for(const m of html.matchAll(/\b(?:srcset|imagesrcset)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)){
  const set=(m[1]??m[2]).trim();
  if(set.startsWith('data:'))throw Error('Data URI srcset is unsupported by the static asset verifier');
  for(const candidate of set.split(',')){const v=candidate.trim().split(/\s+/)[0];if(!v)throw Error('Empty srcset entry');result.push(v);}
 }
 return result;
}
export function cssReferences(css){
 const clean=css.replace(/\/\*[\s\S]*?\*\//g,'');
 return [...clean.matchAll(/\burl\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)|@import\s+(?:"([^"]+)"|'([^']+)')/gi)].map(m=>m.slice(1).find(x=>x!==undefined));
}

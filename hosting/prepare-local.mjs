// Build public files without hard-coded cloud dependencies. No production credentials.
import {execFileSync} from 'node:child_process';
import {copyFile,readdir,readFile,writeFile} from 'node:fs/promises';
const env={...process.env};delete env.SITE_URL;
execFileSync(process.execPath,['scripts/build.mjs'],{env,stdio:'inherit'});
for(const name of ['portal.html','portal.css','portal.mjs','portal-ui.mjs','portal-core.mjs','portal.webmanifest','portal-sw.js','portal-offline.html'])await copyFile('v4/'+name,'dist/'+name);
for(const name of await readdir('dist')){
 if(!/\.(html|js|mjs)$/.test(name))continue;
 const path='dist/'+name;let s=await readFile(path,'utf8');
 if(name==='live-catalog.js'){
  s=s.replace(/ const hosts=\[[^\n]+\];\n if\(!hosts\.includes\(location\.hostname\)\)[^\n]+\n/,'');
  s=s.replace("'https://nexoraid-v4.nexoraid.workers.dev/api/catalog'","'/api/catalog'");
 }
 s=s.replaceAll("new URL('https://nexoraid-v4.nexoraid.workers.dev/portal.html')","new URL('/portal.html',window.location.origin)");
 if(name==='catalog.js')s=s.replace("export const MARKETPLACE_ORIGIN='https://nexoraid-v4.nexoraid.workers.dev';","export const MARKETPLACE_ORIGIN=globalThis.location?.origin||'https://example.invalid';");
 s=s.replaceAll('https://nexoraid-v4.nexoraid.workers.dev/','/');
 // CSP can rely on same origin; retain other original policy directives.
 s=s.replaceAll(' https://nexoraid-v4.nexoraid.workers.dev','');
 await writeFile(path,s);
}
console.log('Local Node assets prepared');

import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sizes={A:19,B:24,C:33,D:35,E:48,F:25,G:24,H:49,I:30,J:40,K:46};
const expected=new Set(Object.entries(sizes).flatMap(([g,n])=>Array.from({length:n},(_,i)=>g+String(i+1).padStart(2,'0'))));
export function auditAcceptance(markdown){
 const rows=new Map(),errors=[];
 for(const line of markdown.split(/\r?\n/)){
  if(!/^\|\s*[A-K]\d{2}\s*\|/.test(line))continue;
  const match=line.match(/^\| ([A-K]\d{2}) \| (.+?) \| ([UCTLB]) \| (.+?) \|$/);
  if(!match){errors.push('malformed row: '+line.slice(0,12));continue;}
  const [,id,requirement,state,evidence]=match;
  if(!expected.has(id)||rows.has(id)){errors.push('unknown or duplicate ID: '+id);continue;}
  rows.set(id,{id,requirement,state,evidence});
  if(state!=='U'&&(!evidence.trim()||evidence.trim()==='—'))errors.push('missing evidence: '+id);
  if(state==='U'&&evidence.trim()!=='—')errors.push('unchecked row must not imply evidence: '+id);
 }
 for(const id of expected)if(!rows.has(id))errors.push('missing ID: '+id);
 const counts={U:0,C:0,T:0,L:0,B:0};
 for(const row of rows.values())counts[row.state]++;
 const summaries=[...markdown.matchAll(/Current first-pass traceability: (\d+) T, (\d+) B, (\d+) C, (\d+) U(?:, (\d+) L)?;/g)];
 const summary=summaries[0];
 if(summaries.length!==1||!summary||[counts.T,counts.B,counts.C,counts.U,counts.L].some((n,i)=>n!==Number(summary[i+1]??0)))errors.push('summary does not match item rows');
 if(counts.L>0&&/zero production accepted/i.test(markdown.split('\n').find(line=>line.includes('Current first-pass traceability:'))||''))errors.push('live acceptance contradicts summary');
 return {ok:errors.length===0,total:rows.size,counts,errors,unchecked:[...rows.values()].filter(x=>x.state==='U').map(x=>x.id),blockers:[...rows.values()].filter(x=>x.state==='B').map(x=>({id:x.id,requirement:x.requirement})),allLive:errors.length===0&&counts.L===expected.size};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=auditAcceptance(readFileSync(new URL('./MASTER-CHECKLIST-373.md',import.meta.url),'utf8'));
 console.log(JSON.stringify(report,null,2));
 if(!report.ok)process.exitCode=1;
 // A structurally valid register is not a release authorization.
}

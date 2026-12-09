import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sizes={A:19,B:24,C:33,D:35,E:48,F:25,G:24,H:49,I:30,J:40,K:46};
const expected=new Set(Object.entries(sizes).flatMap(([g,n])=>Array.from({length:n},(_,i)=>g+String(i+1).padStart(2,'0'))));
// Discovery hints only: a textual pointer is not proof that the file, SHA,
// run, or named test was independently verified, and never promotes a row.
export function traceabilityHints(rows){
 const source=/\b[\w.-]+(?:\/[\w.-]+)*\.(?:mjs|cjs|js|sql|py|ya?ml|json|md|sh|svg|html|css)\b/i;
 const commit=/\b(?=[a-f0-9]{7,40}\b)(?=[a-f0-9]*[a-f])[a-f0-9]{7,40}\b/i;
 const run=/\b\d{10,12}\b/;
 const namedTest=/(?:\b(?:tests?|spec)\/[^\s`;,]+\.(?:mjs|cjs|js|py)\b|#\d+|\btest(?: case| name)?\s*[:=])/i;
 const groups={};
 for(const row of rows){
  const g=groups[row.id[0]]??={total:0,related:0,live:0,blockers:0};
  g.total++;if(row.state==='T')g.related++;if(row.state==='L')g.live++;if(row.state==='B')g.blockers++;
 }
 const related=rows.filter(r=>r.state==='T'||r.state==='L');
 const missing={source:[],commit:[],run:[],test:[]};
 for(const r of related)for(const [k,regex] of Object.entries({source,commit,run,test:namedTest}))if(!regex.test(r.evidence))missing[k].push(r.id);
 return {scope:'textual_discovery_only',verifiedEvidence:false,groups,relatedOrLive:related.length,missing};
}
export function auditAcceptance(markdown){
 const rows=new Map(),errors=[];
 for(const line of markdown.split(/\r?\n/)){
  if(!/^\|\s*[A-Z]\d+\s*\|/i.test(line))continue;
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
 return {ok:errors.length===0,total:rows.size,counts,errors,traceability:traceabilityHints([...rows.values()]),unchecked:[...rows.values()].filter(x=>x.state==='U').map(x=>x.id),blockers:[...rows.values()].filter(x=>x.state==='B').map(x=>({id:x.id,requirement:x.requirement})),allLive:errors.length===0&&counts.L===expected.size};
}
// Explicit owner dispositions, never inferred from a green CI or missing data.
const deferredInvestor=new Set(['H43','K40']);
const waivedManual=new Set(['G23','K32','K38']);
export function activeReleaseScope(report){
 const list=report?.blockers;
 if(report?.ok!==true||report.total!==373||!Array.isArray(list)||list.length!==report.counts?.B||new Set(list.map(x=>x.id)).size!==list.length)return {ok:false,activeBlockers:null,activeReady:false};
 const deferred=list.filter(x=>deferredInvestor.has(x.id)),waived=list.filter(x=>waivedManual.has(x.id)),active=list.filter(x=>!deferredInvestor.has(x.id)&&!waivedManual.has(x.id));
 return {ok:true,activeScope:373-deferredInvestor.size,activeBlockers:active.length,activeBlockerIds:active.map(x=>x.id),deferred:deferred.map(x=>x.id),waived:waived.map(x=>x.id),strictAllLive:report.allLive===true,activeReady:active.length===0&&report.counts.U===0&&report.counts.C===0&&report.counts.T===0};
}
// Owner sequencing decision: distinguish real event validation from opening
// prerequisites. This is a disposition report, never an authorization to open.
const postLaunchEvents=new Set(['D22','H05','H08','K30','K35']);
const historicalReview=new Set(['K36','K37']);
export function openingScope(report){
 const scope=activeReleaseScope(report);
 if(!scope.ok)return {ok:false,openingAuthorized:false};
 const pending=scope.activeBlockerIds;
 const eventDependent=pending.filter(id=>postLaunchEvents.has(id));
 const retainedHistory=pending.filter(id=>historicalReview.has(id));
 const finalSignoff=pending.filter(id=>id==='K46');
 const technical=pending.filter(id=>!postLaunchEvents.has(id)&&!historicalReview.has(id)&&id!=='K46');
 return {ok:true,technicalPreOpening:technical,eventDependentValidation:eventDependent,
  historicalRetentionReview:retainedHistory,finalSignoff,waived:scope.waived,deferred:scope.deferred,
  uncheckedOrCandidate:report.counts.U+report.counts.C,strictActiveBlockers:scope.activeBlockers,
  strictAllLive:scope.strictAllLive,relatedEvidenceOnly:report.counts.T,
  prerequisites:['exact tested deployed pair','security and credential isolation','deployment governance','feature-to-source and test review','finance and ticket invariants','safe archive retention and transcript readiness','rollback and monitored opening'],
  openingAuthorized:false,reason:'Classification only; actual prerequisite evidence must be evaluated before opening.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=auditAcceptance(readFileSync(new URL('./MASTER-CHECKLIST-373.md',import.meta.url),'utf8'));
 console.log(JSON.stringify({...report,activeReleaseScope:activeReleaseScope(report),openingScope:openingScope(report)},null,2));
 if(!report.ok)process.exitCode=1;
 // A structurally valid register is not a release authorization.
}

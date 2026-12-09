import test from 'node:test';
import assert from 'node:assert/strict';
import {auditAcceptance} from '../v4/check-acceptance.mjs';
const sizes={A:19,B:24,C:33,D:35,E:48,F:25,G:24,H:49,I:30,J:40,K:46};
const rows=Object.entries(sizes).flatMap(([g,n])=>Array.from({length:n},(_,i)=>`| ${g}${String(i+1).padStart(2,'0')} | requirement | U | — |`));
const doc=(r=rows,summary='0 T, 0 B, 0 C, 373 U')=>'Current first-pass traceability: '+summary+'; zero production accepted.\n'+r.join('\n');
test('exact 373 unique rows are valid but not live acceptance',()=>{const a=auditAcceptance(doc());assert.equal(a.ok,true);assert.equal(a.total,373);assert.equal(a.allLive,false);assert.equal(a.counts.U,373);});
test('duplicate and missing IDs fail closed',()=>{const a=auditAcceptance(doc([...rows.slice(0,-1),rows[0]]));assert.equal(a.ok,false);assert.ok(a.errors.some(x=>x.includes('duplicate ID: A01')));assert.ok(a.errors.includes('missing ID: K46'));});
test('unknown IDs and malformed states fail closed',()=>{for(const line of ['| A20 | requirement | U | — |','| K46 | requirement | DONE | evidence |'])assert.equal(auditAcceptance(doc([...rows.slice(0,-1),line])).ok,false);});
test('related evidence does not count as live acceptance',()=>{const a=auditAcceptance(doc([rows[0].replace('U | —','T | isolated CI'),...rows.slice(1)],'1 T, 0 B, 0 C, 372 U'));assert.equal(a.ok,true);assert.equal(a.counts.T,1);assert.equal(a.allLive,false);});
test('missing evidence and invented summary fail closed',()=>{assert.equal(auditAcceptance(doc([rows[0].replace('U | —','B | —'),...rows.slice(1)],'0 T, 1 B, 0 C, 372 U')).ok,false);assert.equal(auditAcceptance(doc(rows,'373 T, 0 B, 0 C, 0 U')).ok,false);});
test('blockers remain individually listed; an unchecked note is not evidence',()=>{const a=auditAcceptance(doc([rows[0].replace('U | —','B | Owner approval pending'),...rows.slice(1)],'0 T, 1 B, 0 C, 372 U'));assert.equal(a.ok,true);assert.deepEqual(a.blockers,[{id:'A01',requirement:'requirement'}]);assert.equal(auditAcceptance(doc([rows[0].replace('—','assumed done'),...rows.slice(1)])).ok,false);});

import {readFileSync} from 'node:fs';
test('actual canonical register is structurally valid in CI',()=>{
 const report=auditAcceptance(readFileSync(new URL('../v4/MASTER-CHECKLIST-373.md',import.meta.url),'utf8'));
 assert.equal(report.ok,true,report.errors.join('; '));assert.equal(report.total,373);
});
test('live rows must be counted explicitly and cannot contradict zero production accepted',()=>{
 const live=[rows[0].replace('U | —','L | recorded acceptance'),...rows.slice(1)];
 assert.equal(auditAcceptance(doc(live,'0 T, 0 B, 0 C, 372 U')).ok,false);
 assert.equal(auditAcceptance(doc(live,'0 T, 0 B, 0 C, 372 U, 1 L')).ok,false);
 const valid=doc(live,'0 T, 0 B, 0 C, 372 U, 1 L').replace('zero production accepted.','one recorded acceptance.');
 assert.equal(auditAcceptance(valid).ok,true);assert.equal(auditAcceptance(valid).allLive,false);
});
test('duplicate summary cannot hide a conflicting count',()=>assert.equal(auditAcceptance(doc()+'\nCurrent first-pass traceability: 373 T, 0 B, 0 C, 0 U;').ok,false));

test('traceability discovery exposes missing pointers without promoting related evidence',()=>{
 const r=[rows[0].replace('U | —','T | v4/example.mjs; abc1234 / CI 47618555191: related result'),rows[1].replace('U | —','T | isolated CI'),...rows.slice(2)];
 const a=auditAcceptance(doc(r,'2 T, 0 B, 0 C, 371 U'));
 assert.equal(a.ok,true);assert.equal(a.allLive,false);assert.equal(a.traceability.verifiedEvidence,false);
 assert.deepEqual(a.traceability.missing.source,['A02']);assert.deepEqual(a.traceability.missing.commit,['A02']);assert.deepEqual(a.traceability.missing.run,['A02']);assert.deepEqual(a.traceability.missing.test,['A01','A02']);
 assert.deepEqual(a.traceability.groups.A,{total:19,related:2,live:0,blockers:0});
});
test('extraneous row IDs cannot be silently ignored',()=>{for(const bad of ['| Z01 | extra | U | — |','| A001 | extra | U | — |','| a01 | extra | U | — |'])assert.equal(auditAcceptance(doc()+'\n'+bad).ok,false);});

import {activeReleaseScope} from '../v4/check-acceptance.mjs';
test('owner dispositions separate deferred investor and accepted manual QRIS/music from unresolved rows without certifying full acceptance',()=>{
 const blocked=new Set(['H43','K40','K32','G23','K38','H08','K46']);
 const fixture=rows.map(line=>blocked.has(line.slice(2,5))?line.replace('U | —','B | recorded gap'):line.replace('U | —','T | related fixture'));
 const a=auditAcceptance(doc(fixture,'366 T, 7 B, 0 C, 0 U').replace('zero production accepted.','related evidence only.'));
 const scope=activeReleaseScope(a);assert.equal(scope.ok,true);assert.equal(scope.activeScope,371);assert.equal(scope.activeBlockers,2);assert.deepEqual(scope.activeBlockerIds,['H08','K46']);assert.equal(scope.waived.length,3);assert.equal(scope.deferred.length,2);assert.equal(scope.activeReady,false);assert.equal(scope.strictAllLive,false);
 assert.equal(activeReleaseScope({...a,ok:false}).ok,false);
});
test('zero unresolved blocker count never promotes related tests into release acceptance',()=>{
 const fixture=rows.map(line=>line.replace('U | —','T | related fixture'));
 const a=auditAcceptance(doc(fixture,'373 T, 0 B, 0 C, 0 U'));
 assert.equal(activeReleaseScope(a).activeBlockers,0);assert.equal(activeReleaseScope(a).activeReady,false);
});

import {openingScope} from '../v4/check-acceptance.mjs';
test('opening scope separates event-dependent and historical acceptance without changing the strict register',()=>{
 const blocked=new Set(['D22','H05','H08','I17','J33','K02','K03','K30','K35','K36','K37','K46','G23','K32','K38','H43','K40']);
 const fixture=rows.map(line=>line.replace('U | —',blocked.has(line.slice(2,5))?'B | recorded gap':'T | related fixture'));
 const report=auditAcceptance(doc(fixture,'356 T, 17 B, 0 C, 0 U'));
 const before=JSON.stringify(report),opening=openingScope(report);
 assert.equal(opening.ok,true);
 assert.deepEqual(opening.technicalPreOpening,['I17','J33','K02','K03']);
 assert.deepEqual(opening.eventDependentValidation,['D22','H05','H08','K30','K35']);
 assert.deepEqual(opening.historicalRetentionReview,['K36','K37']);
 assert.deepEqual(opening.finalSignoff,['K46']);
 assert.equal(opening.strictActiveBlockers,12);assert.equal(opening.openingAuthorized,false);
 assert.equal(JSON.stringify(report),before);
 assert.equal(openingScope({...report,ok:false}).openingAuthorized,false);
});
test('even a zero-blocker or all-live report cannot authorize opening by classification alone',()=>{
 const allT=rows.map(line=>line.replace('U | —','T | related fixture'));
 const report=auditAcceptance(doc(allT,'373 T, 0 B, 0 C, 0 U'));
 assert.equal(openingScope(report).openingAuthorized,false);
 assert.equal(openingScope(report).relatedEvidenceOnly,373);
});

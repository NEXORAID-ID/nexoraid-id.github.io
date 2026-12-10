import {PRESENCE_TTL,persistentPresenceSQL} from './worker-dispatch.mjs';
import {guildMembership,discordWorkerRole,explicitOwner} from './membership.mjs';
const snow=id=>typeof id==='string'&&/^\d{17,20}$/.test(id);
// December owner policy: every joki handoff uses 40% for the final worker.
// Non-joki handoff is an assignment only. Schema 32 removes the capped fulfillment fee; the historical handoff metadata remains 60 for non-joki.
export function handoffPercent(env,from,to,kind){
 if(!snow(from)||!snow(to)||from===to||explicitOwner(from,env)||explicitOwner(to,env))return null;
 return kind==='joki'?40:60;
}
export async function handoffOrder({db,env,user,order,body,time,clock=()=>time}){
 if(user.role!=='owner')return {status:403,error:'Khusus Owner.'};
 const target=body.worker_id,from=body.expected_worker_id,reason=typeof body.reason==='string'?body.reason.trim():'';
 if(!snow(target)||!snow(from)||target===from||target===user.id||explicitOwner(target,env)||reason.length<10||reason.length>300)return {status:400,error:'Penjoki asal, tujuan dan alasan 10–300 karakter wajib.'};
 if(order.assigned_to!==from||!['claimed','confirmed','processing'].includes(order.status)||order.payment_state!=='paid')return {status:409,error:'Order telah berubah, belum lunas atau tidak aktif.'};
 const percent=handoffPercent(env,from,target,order.invoice_kind);
 if(percent===null)return {status:503,error:'Identitas penjoki asal atau tujuan tidak valid.'};
 const verified=await guildMembership(env,target,env.DISCORD_MEMBERSHIP_FETCH||fetch);
 if(!discordWorkerRole(verified))return {status:verified.status===503?503:409,error:'Role Discord penjoki tujuan belum terverifikasi.'};
 const checkedAt=clock();if(!Number.isSafeInteger(checkedAt)||checkedAt<time)return {status:503,error:'Waktu verifikasi tidak valid.'};time=checkedAt;
 try{
  const insertion=db.prepare(`INSERT INTO order_worker_handoffs(order_id,from_worker,to_worker,actor_id,worker_percent,reason,previous_evidence,previous_evidence_at,created_at)
  SELECT o.id,?,?,?,?,?,(SELECT evidence FROM order_work WHERE order_id=o.id AND worker_id=?),(SELECT submitted_at FROM order_work WHERE order_id=o.id AND worker_id=?),?
  FROM orders o WHERE o.id=? AND o.assigned_to=?`).bind(from,target,user.id,percent,reason,from,from,time,order.id,from);
  // Keep the immutable schema-27 trigger's recent-presence check. Refresh only a verified,
  // explicitly persistent ON row, within the same transaction as the guarded handoff.
  const [, ,result]=await db.batch([
   db.prepare('UPDATE worker_presence SET updated_at=? WHERE worker_id=? AND available=1 AND updated_at<=? AND '+persistentPresenceSQL('worker_presence')).bind(time,target,time-PRESENCE_TTL),
   db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'worker:attendance:renew',?,? WHERE changes()=1").bind(target,target,time),
   insertion
  ]);
  return result.meta.changes===1?{status:200,worker_percent:percent}:{status:409,error:'Order telah berubah.'};
 }catch(e){
  if(/handoff_|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e.message)))return {status:409,error:'Pengalihan ditolak: penjoki sibuk, OFF, tidak memenuhi syarat, atau order berubah.'};
  throw e;
 }
}

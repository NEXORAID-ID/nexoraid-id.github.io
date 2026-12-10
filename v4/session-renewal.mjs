// Renew only a still-live worker session; never recreate a revoked token.
export const WORKER_SESSION_TTL=900;
export const SESSION_MAX_AGE=7*86400;
export async function renewWorkerSession(db,tokenHash,userId,verify,clock=()=>Math.floor(Date.now()/1000),management=false){
 const initial=clock();
 const row=await db.prepare('SELECT s.expires_at,m.created_at FROM sessions s JOIN session_metadata m ON m.token_hash=s.token_hash WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>?').bind(tokenHash,userId,initial).first();
 if(!row||!Number.isSafeInteger(row.created_at)||row.created_at<=0||row.created_at>initial)return {status:401};
 const cap=row.created_at+SESSION_MAX_AGE;
 if(cap<=initial||row.expires_at>cap)return {status:401};
 if(row.expires_at-initial>300)return {status:200,expires_at:row.expires_at,renewed:false};
 const verified=await verify();
 if(!verified)return {status:403};
 const t=clock(),expiry=Math.min(t+WORKER_SESSION_TTL,cap);
 if(expiry<=t)return {status:401};
 const result=await db.prepare("UPDATE sessions SET expires_at=MAX(expires_at,?) WHERE token_hash=? AND user_id=? AND expires_at>? AND expires_at<=? AND EXISTS(SELECT 1 FROM session_metadata m WHERE m.token_hash=sessions.token_hash AND m.created_at=?) AND EXISTS(SELECT 1 FROM users u WHERE u.id=sessions.user_id AND u.role='worker' AND EXISTS(SELECT 1 FROM users a WHERE a.id=u.id AND (EXISTS(SELECT 1 FROM management_grants g WHERE g.user_id=u.id))=?) AND NOT EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id)) RETURNING expires_at").bind(expiry,tokenHash,userId,t,cap,row.created_at,Number(management)).first();
 if(!result||!Number.isSafeInteger(result.expires_at)||result.expires_at<=t||result.expires_at>cap)return {status:401};
 return {status:200,expires_at:result.expires_at,renewed:true};
}

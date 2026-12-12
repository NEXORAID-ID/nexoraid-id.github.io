// Durable dashboard-to-bot command queue in the existing audit ledger.
// Requests are scoped to the exact order's canonical ticket, never user-supplied channel IDs.
// A claimed command is never automatically replayed: an uncertain Discord side effect
// requires owner review; the existing lifecycle recovery handles durable closure/delete intents.
const GUILD='1487728359482851348';
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const fail=(error,status=409)=>json({error},status);
const prefix='ticket:owner-command:';
const actions=['close','open','delete'];
const idOk=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const uuidOk=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const ticketOk=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const actionPattern="a.action LIKE 'ticket:owner-command:request:%'";
const resultGuard="NOT EXISTS(SELECT 1 FROM audit_events z WHERE z.target_id=CAST(a.id AS TEXT) AND z.action IN ('ticket:owner-command:done','ticket:owner-command:failed','ticket:owner-command:uncertain','ticket:owner-command:expired'))";
const claimedGuard="EXISTS(SELECT 1 FROM audit_events z WHERE z.target_id=CAST(a.id AS TEXT) AND z.action='ticket:owner-command:claimed')";
const linkJoin=" JOIN order_ticket_links l ON l.order_id=a.target_id JOIN orders o ON o.id=l.order_id AND o.customer_id=l.customer_id ";
const select="SELECT a.id,a.actor_id,a.action,a.target_id AS order_id,a.created_at,l.customer_id,l.channel_id,l.ticket_id,l.guild_id,CASE WHEN "+claimedGuard+" THEN 'processing' ELSE 'queued' END AS state FROM audit_events a"+linkJoin;
function decode(row){const parts=typeof row?.action==='string'?row.action.split(':'):[];if(parts.length!==6||parts.slice(0,3).join(':')!=='ticket:owner-command:request'||!ticketOk(row.ticket_id))return null;const action=parts[3],channel=parts[4],generation=parts[5];if(!actions.includes(action)||channel!==row.channel_id||row.guild_id!==GUILD||!idOk(row.actor_id)||!idOk(row.customer_id)||!idOk(channel)||generation!=='open'&&!uuidOk(generation)&&!(typeof generation==='string'&&generation.startsWith('open-')&&uuidOk(generation.slice(5))))return null;return {...row,action,generation};}
async function fence(db,l){return db.prepare('SELECT closure_id,closed_at FROM ticket_closure_fences WHERE guild_id=? AND customer_id=? AND channel_id=? AND ticket_id=?').bind(GUILD,l.customer_id,l.channel_id,l.ticket_id).first();}
async function generationFor(db,l,f){if(f)return f.closure_id;const a=await db.prepare("SELECT target_id FROM audit_events WHERE actor_id='system:ticket-lifecycle' AND action=? ORDER BY id DESC LIMIT 1").bind('ticket:lifecycle:'+GUILD+':'+l.customer_id+':'+l.channel_id+':'+l.ticket_id+':reopen').first();return a&&uuidOk(a.target_id)?'open-'+a.target_id:'open';}
// Re-evaluate the canonical ticket, fence and reopen generation within each write.
const reopenSQL="COALESCE((SELECT 'open-'||e.target_id FROM audit_events e WHERE e.actor_id='system:ticket-lifecycle' AND e.action='ticket:lifecycle:'||l.guild_id||':'||l.customer_id||':'||l.channel_id||':'||l.ticket_id||':reopen' ORDER BY e.id DESC LIMIT 1),'open')";
const liveLinkSQL="EXISTS(SELECT 1 FROM web_ticket_outbox q WHERE q.order_id=l.order_id AND q.channel_id=l.channel_id AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL AND length(q.message_id) BETWEEN 17 AND 20 AND q.message_id NOT GLOB '*[^0-9]*' AND NOT EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id)) AND NOT EXISTS(SELECT 1 FROM order_ticket_links x WHERE x.order_id<>l.order_id AND x.channel_id=l.channel_id AND (x.guild_id<>l.guild_id OR x.customer_id<>l.customer_id OR x.ticket_id<>l.ticket_id))";
const fenceMatch="f.guild_id=l.guild_id AND f.channel_id=l.channel_id AND f.customer_id=l.customer_id AND f.ticket_id=l.ticket_id";
function generationGuard(g){return g==='open'||g.startsWith('open-')?"NOT EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE "+fenceMatch+") AND "+reopenSQL+"=?":"EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE "+fenceMatch+" AND f.closure_id=? AND f.closed_at IS NULL)";}
async function latest(db,l){return db.prepare(select+" WHERE "+actionPattern+" AND "+resultGuard+" AND l.guild_id=? AND l.channel_id=? AND l.customer_id=? AND l.ticket_id=? AND (a.created_at>? OR "+claimedGuard+") ORDER BY a.id DESC LIMIT 1").bind(GUILD,l.channel_id,l.customer_id,l.ticket_id,Math.floor(Date.now()/1000)-300).first();}
export async function ownerTicketView(db,l){const f=await fence(db,l),q=await latest(db,l);const last=await db.prepare("SELECT z.action FROM audit_events a JOIN order_ticket_links l ON l.order_id=a.target_id JOIN audit_events z ON z.target_id=CAST(a.id AS TEXT) WHERE "+actionPattern+" AND l.guild_id=? AND l.channel_id=? AND l.customer_id=? AND l.ticket_id=? AND z.action IN ('ticket:owner-command:done','ticket:owner-command:failed','ticket:owner-command:uncertain','ticket:owner-command:expired') ORDER BY z.id DESC LIMIT 1").bind(GUILD,l.channel_id,l.customer_id,l.ticket_id).first();return {state:f?.closed_at!=null?'deleted':f?'closed':'open',pending:q?{id:q.id,state:q.state}:null,review:last?.action==='ticket:owner-command:uncertain'||last?.action==='ticket:owner-command:failed'||last?.action==='ticket:owner-command:expired'};}
export async function requestOwnerTicket({db,user,order,body,time=Math.floor(Date.now()/1000)}){
 if(user.role!=='owner')return fail('Khusus Owner.',403);
 if(!body||Object.keys(body).some(k=>k!=='action')||!actions.includes(body.action))return fail('Aksi tiket tidak valid.',400);
 const l=await db.prepare("SELECT l.* FROM order_ticket_links l JOIN web_ticket_outbox q ON q.order_id=l.order_id AND q.channel_id=l.channel_id AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL WHERE l.order_id=? AND l.customer_id=? AND l.guild_id=?").bind(order.id,order.customer_id,GUILD).first();
 if(!l||!idOk(l.channel_id)||!ticketOk(l.ticket_id))return fail('Tiket belum terverifikasi.');
 const f=await fence(db,l);if(f?.closed_at!=null||body.action==='close'&&f||body.action!=='close'&&!f)return fail('Status tiket berubah. Muat ulang.');
 const generation=await generationFor(db,l,f);
 const command=prefix+'request:'+body.action+':'+l.channel_id+':'+generation;
 // Recheck pending commands and the exact fence snapshot in the INSERT itself.
 const guard=generationGuard(generation);
 const result=await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,l.order_id,? FROM order_ticket_links l JOIN orders o ON o.id=l.order_id AND o.customer_id=l.customer_id WHERE l.order_id=? AND l.guild_id=? AND l.channel_id=? AND l.customer_id=? AND l.ticket_id=? AND "+liveLinkSQL+" AND "+guard+" AND NOT EXISTS(SELECT 1 FROM audit_events a JOIN order_ticket_links x ON x.order_id=a.target_id WHERE "+actionPattern+" AND "+resultGuard+" AND x.guild_id=l.guild_id AND x.channel_id=l.channel_id AND x.customer_id=l.customer_id AND x.ticket_id=l.ticket_id AND (a.created_at>? OR "+claimedGuard+"))").bind(user.id,command,time,order.id,GUILD,l.channel_id,l.customer_id,l.ticket_id,generation,time-300).run();
 return result.meta.changes===1?json({ok:true,queued:true},202):fail('Perintah lain masih diproses atau status tiket berubah.');
}
export async function machineOwnerCommands(db,b,time){
 if(b.action==='owner-ticket-commands'){
  // Mark abandoned claimed commands as uncertain, never silently replay.
  await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT 'system:ticket-owner-command','ticket:owner-command:uncertain',CAST(a.id AS TEXT),? FROM audit_events a WHERE "+actionPattern+" AND "+resultGuard+" AND EXISTS(SELECT 1 FROM audit_events z WHERE z.target_id=CAST(a.id AS TEXT) AND z.action='ticket:owner-command:claimed' AND z.created_at<?)").bind(time,time-600).run();
  await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT 'system:ticket-owner-command','ticket:owner-command:expired',CAST(a.id AS TEXT),? FROM audit_events a WHERE "+actionPattern+" AND "+resultGuard+" AND NOT "+claimedGuard+" AND a.created_at<=?").bind(time,time-300).run();
  const rows=(await db.prepare(select+" WHERE "+actionPattern+" AND "+resultGuard+" AND NOT "+claimedGuard+" AND a.created_at>? AND l.guild_id=? ORDER BY a.id LIMIT 50").bind(time-300,GUILD).all()).results;
  const commands=[];
  for(const row of rows){const decoded=decode(row);if(decoded){if(commands.length<5)commands.push(decoded);continue;}
   await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT 'system:ticket-owner-command','ticket:owner-command:failed',CAST(a.id AS TEXT),? FROM audit_events a WHERE a.id=? AND "+actionPattern+" AND "+resultGuard+" AND NOT "+claimedGuard).bind(time,row.id).run();}
  return json({ok:true,commands});
 }
 if(!Number.isSafeInteger(b.id)||b.id<1)return fail('ID perintah tidak valid.',400);
 const row=decode(await db.prepare(select+" WHERE a.id=? AND "+actionPattern+" AND "+resultGuard).bind(b.id).first()||{action:''});
 if(!row)return fail('Perintah tidak tersedia.');
 if(b.action==='owner-ticket-claim'){
  const f=await fence(db,row);if(f?.closed_at!=null||await generationFor(db,row,f)!==row.generation)return fail('Status tiket berubah.');
  const x=await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT 'system:ticket-owner-command','ticket:owner-command:claimed',CAST(a.id AS TEXT),? FROM audit_events a"+linkJoin+" WHERE a.id=? AND "+actionPattern+" AND "+resultGuard+" AND NOT "+claimedGuard+" AND a.created_at>? AND l.guild_id=? AND l.customer_id=? AND l.channel_id=? AND l.ticket_id=? AND "+liveLinkSQL+" AND "+generationGuard(row.generation)).bind(time,b.id,time-300,GUILD,row.customer_id,row.channel_id,row.ticket_id,row.generation).run();
  return x.meta.changes===1?json({ok:true,command:row}):fail('Perintah sudah diproses.');
 }
 if(b.action==='owner-ticket-result'&&['done','failed','uncertain'].includes(b.result)){
  const x=await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT 'system:ticket-owner-command',?,CAST(a.id AS TEXT),? FROM audit_events a WHERE a.id=? AND "+actionPattern+" AND "+resultGuard+" AND "+claimedGuard).bind(prefix+b.result,time,b.id).run();
  return x.meta.changes===1?json({ok:true}):fail('Hasil perintah sudah tercatat.');
 }
 return fail('Aksi perintah tidak valid.',400);
}

import {ownerTicketView,requestOwnerTicket} from './owner-ticket-commands.mjs';
import {guildMembership,discordWorkerRole,explicitOwner} from './membership.mjs';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
const err=(error,status)=>json({error},status);
// A worker contact is configured by the Owner only after worker consent.
// Never return the contact directory, only the currently assigned paid order's number.
export async function assignedWhatsAppContact({db,order,user,bot,configured,verifyWorker}){
 if(bot||order?.customer_id!==user?.id||!['claimed','confirmed','processing'].includes(order.status)||!/^\d{17,20}$/.test(order.assigned_to||'')||typeof configured!=='string'||configured.length>16000)return null;
 let map;try{map=JSON.parse(configured);}catch{return null;}
 if(!map||typeof map!=='object'||Array.isArray(map)||!Object.hasOwn(map,order.assigned_to))return null;
 const phone=map[order.assigned_to];if(typeof phone!=='string'||!/^62[1-9]\d{7,12}$/.test(phone))return null;
 // Only disclose the consented contact if current Discord worker authority is proven.
 if(typeof verifyWorker!=='function'||await verifyWorker(order.assigned_to)!==true)return null;
 // Recheck ownership, assignment and paid state after the upstream lookup.
 const allowed=await db.prepare("SELECT 1 AS ok FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=? AND o.customer_id=? AND o.assigned_to=? AND o.status IN ('claimed','confirmed','processing') AND f.state='paid' AND NOT EXISTS(SELECT 1 FROM account_suspensions s WHERE s.user_id=o.assigned_to)").bind(order.id,user.id,order.assigned_to).first();
 return allowed?.ok===1?phone:null;
}
export async function ticketLinks({p,m,user,env,bot,r,readBody}){
 const match=p.match(/^\/api\/orders\/([a-f0-9-]{36})\/ticket$/);
 if(!match)return null;
 const id=match[1],db=env.DB;
 const order=await db.prepare('SELECT id,customer_id,assigned_to,status FROM orders WHERE id=?').bind(id).first();
 if(!order)return err('Order tidak ditemukan.',404);
 const owns=order.customer_id===user.id;
 const allowed=owns||['owner','management'].includes(user.role)||user.role==='worker'&&order.assigned_to===user.id;
 if(!allowed||bot&&!owns&&!(user.role==='worker'&&order.assigned_to===user.id&&m==='GET'))return err('Order tidak ditemukan.',404);
 if(m==='GET'){
  const ticket=await db.prepare('SELECT guild_id,channel_id,ticket_id,linked_at FROM order_ticket_links WHERE order_id=? AND customer_id=? AND guild_id=?').bind(id,order.customer_id,'1487728359482851348').first();
  const delivery=await db.prepare('SELECT q.delivered_at,q.channel_id,q.message_id,q.attempts,EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id) AS duplicate_message FROM web_ticket_outbox q WHERE q.order_id=?').bind(id).first();
  const archived=ticket?await db.prepare('SELECT closed_at FROM ticket_closure_fences WHERE guild_id=? AND channel_id=? AND ticket_id=? AND customer_id=? AND closed_at IS NOT NULL').bind(ticket.guild_id,ticket.channel_id,ticket.ticket_id,order.customer_id).first():null;
  if(archived)return json({ticket:null,sync:'archived',can_link:false});
  const conflict=ticket?await db.prepare('SELECT 1 AS bad FROM order_ticket_links WHERE order_id<>? AND channel_id=? AND (guild_id<>? OR customer_id<>? OR ticket_id<>?) LIMIT 1').bind(id,ticket.channel_id,ticket.guild_id,order.customer_id,ticket.ticket_id).first():null;
  const sync=conflict||delivery?.duplicate_message===1?'needs_review':delivery?delivery.delivered_at&&/^\d{17,20}$/.test(delivery.message_id||'')&&/^\d{17,20}$/.test(delivery.channel_id||'')&&ticket?.channel_id===delivery.channel_id?'delivered':delivery.delivered_at?'needs_review':delivery.attempts>0?'retrying':'queued':'legacy';
  const contact=await assignedWhatsAppContact({db,order,user,bot,configured:env.WORKER_WHATSAPP_CONTACTS,verifyWorker:async id=>!explicitOwner(id,env)&&discordWorkerRole(await guildMembership(env,id,env.DISCORD_MEMBERSHIP_FETCH||fetch))});
  return json({ticket:sync==='delivered'||sync==='legacy'?ticket:null,sync,can_link:false,...(contact?{assigned_whatsapp:contact}:{}),...(user.role==='owner'&&ticket&&sync==='delivered'&&!bot?{owner_lifecycle:await ownerTicketView(db,{...ticket,customer_id:order.customer_id})}:{})});
 }
 if(m==='POST'&&!bot)return requestOwnerTicket({db,user,order,body:await readBody(r)});
 // All new links must be acknowledged through the machine lease endpoint.
 // Legacy records are read-only until owner reconciliation; actor credentials
 // cannot authorize arbitrary Discord channel IDs.
 return err('Pengaitan tiket hanya melalui antrean resmi NEXORAID.',403);
}

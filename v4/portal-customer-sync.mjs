import {customerTicketUrl,orderWhatsAppUrl} from './portal-core.mjs';
import {node} from './portal-ui.mjs';
const pn=(t)=>node('p',t);
export function revokeAssignedContact(box,id){
 const contact=box?.querySelector('[data-assigned-worker-contact]');
 if(!contact)return false;
 const official=orderWhatsAppUrl(id);
 if(official){contact.href=official;contact.textContent='WhatsApp tim NEXORAID';delete contact.dataset.assignedWorkerContact;}else contact.remove();
 delete box.dataset.ticketSnapshot;
 return true;
}
export function createCustomerSync({$,api,button,detail,state,fingerprint,applyOrders,applySummary}){
let contactEpoch=0;
const revokeVisibleContact=()=>{contactEpoch++;const id=state().detailId,box=$('orderDetail')?.querySelector('.ticket-handoff[data-order-id]');if(id&&box?.dataset.orderId===id)revokeAssignedContact(box,id);};
// Remove the private contact as soon as connectivity is lost, even if polling is paused.
if(typeof window!=='undefined'){window.addEventListener('offline',revokeVisibleContact);document.addEventListener('visibilitychange',()=>{if(document.hidden)revokeVisibleContact();});}
function renderCustomerTicket(box,linked,paying,id){
 if((navigator.onLine===false||document.hidden)&&linked?.assigned_whatsapp)linked={...linked,assigned_whatsapp:undefined};
 const url=customerTicketUrl(linked),signature=JSON.stringify([linked?.sync,url,paying,linked?.assigned_whatsapp]);if(box.dataset.ticketSnapshot===signature){box.querySelector('[data-ticket-poll-error]')?.remove();return;}
 box.dataset.ticketSnapshot=signature;
 const title=box.firstElementChild||node(paying?'summary':'h3','Lanjut melalui Discord');box.replaceChildren(title);
 if(url){const a=node('a','Buka tiket pribadi');a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(!paying)a.classList.add('primary','customer-shop-link');box.append(a);if(paying&&box.tagName==='DETAILS')box.open=true;}
 else{const a=node('a','Gabung Discord NEXORAID');a.href='https://discord.gg/sBUA95rnFN';a.target='_blank';a.rel='noopener noreferrer';box.append(pn(({archived:'Tiket diarsipkan. Riwayat tetap tersedia.',queued:'Pesanan tercatat; tiket menunggu proses bot.',retrying:'Bot sedang mencoba kembali. Pesanan tetap tersimpan.',needs_review:'Tiket perlu diperiksa tim. Pesanan tetap tersimpan.',unavailable:'Status tiket belum dapat diperiksa.'})[linked?.sync]||'Gabung Discord untuk mengakses tiket.'),a);if(linked?.sync!=='archived')button(box,'Periksa tiket kembali',()=>detail(id));}
 const wa=orderWhatsAppUrl(id,linked?.assigned_whatsapp);if(wa&&linked?.sync!=='archived'){const a=node('a',linked?.assigned_whatsapp?'WhatsApp penjoki yang ditugaskan':'WhatsApp tim NEXORAID');a.href=wa;a.target='_blank';a.rel='noopener noreferrer';if(linked?.assigned_whatsapp)a.dataset.assignedWorkerContact='true';box.append(pn('Tidak bisa menggunakan Discord? Hubungi melalui WhatsApp. Pembayaran dan status tetap melalui dashboard.'),a);}
 box.append(pn(paying?'Kirim bukti pembayaran melalui dashboard.':'Pantau status di dashboard; komunikasi melalui Discord atau WhatsApp.'));
}
let ticketPollBusy=false;
async function pollCustomerTicket(){
 const {sessionInvalid,detailId,detailSerial}=state();
 if(ticketPollBusy||sessionInvalid||document.hidden||navigator.onLine===false||!$('orderDialog').open||!detailId)return;
 const id=detailId,box=$('orderDetail').querySelector('.ticket-handoff[data-order-id]'),renderSerial=detailSerial,epoch=contactEpoch;
 if(!box||box.dataset.orderId!==id||$('orderDetail').dataset.orderMode!=='buyer')return;
 ticketPollBusy=true;
 try{const linked=await api('orders/'+id+'/ticket');if(state().detailId===id&&renderSerial===state().detailSerial&&box.isConnected&&!state().sessionInvalid)renderCustomerTicket(box,epoch===contactEpoch?linked:{...linked,assigned_whatsapp:undefined},box.tagName==='DETAILS',id);}catch{if(state().detailId===id&&renderSerial===state().detailSerial&&box.isConnected&&!state().sessionInvalid){
 // A failed refresh cannot establish that the current worker assignment or contact consent still holds.
 revokeAssignedContact(box,id);
 if(!box.querySelector('[data-ticket-poll-error]')){const notice=pn('Status tiket terbaru belum dapat diperiksa. Tautan yang ditampilkan adalah status terakhir untuk Discord; kontak penjoki memerlukan verifikasi terbaru.');notice.dataset.ticketPollError='true';notice.setAttribute('role','status');box.append(notice);}
 }}finally{ticketPollBusy=false;}
}

let listPollBusy=false,lastListPoll=0;
async function pollBuyerOrders(){
 const {sessionInvalid,customerMode,staffMode,orders,serial}=state();const query=()=>{const q=new URLSearchParams();if($('filter').value)q.set('status',$('filter').value);if($('orderSearch').value.trim())q.set('q',$('orderSearch').value.trim());return q.toString();};const selected=query();
 if(listPollBusy||sessionInvalid||!customerMode||document.hidden||navigator.onLine===false||$('orderLayout').hidden||$('orderDialog').open||$('orders').contains(document.activeElement)||Date.now()-lastListPoll<60000)return;
 listPollBusy=true;lastListPoll=Date.now();const captured=serial;
 try{const result=await api('orders'+(selected?'?'+selected:''));if(state().sessionInvalid||captured!==state().serial||$('orderDialog').open||$('orderLayout').hidden||query()!==selected||$('orders').contains(document.activeElement)||!Array.isArray(result.orders))return;
 const snapshot=rows=>JSON.stringify(rows.map(o=>[o.id,fingerprint(o),o.updated_at]));
 const first=orders.slice(0,50),changed=snapshot(result.orders)!==snapshot(first);if(changed&&orders.length>50){$('loadedCount').textContent=orders.length+' dimuat · daftar berubah, muat ulang untuk menyegarkan semua halaman';}else if(changed)applyOrders(result);else $('loadedCount').textContent=orders.length+' dimuat'+(orders.length>50?' · halaman awal diperiksa':result.next?' · masih ada halaman berikutnya':'');if(changed){const stats=await api('dashboard').catch(()=>null);if(stats&&captured===state().serial&&!state().sessionInvalid&&!$('orderLayout').hidden&&query()===selected)applySummary(stats);}
 }catch{if(!state().sessionInvalid&&captured===state().serial&&!$('orderLayout').hidden&&query()===selected)$('loadedCount').textContent='Status terakhir · muat ulang untuk mencoba lagi';}finally{listPollBusy=false;}
}

return {renderCustomerTicket,pollCustomerTicket,pollBuyerOrders};
}

export const eventLabel=(a,statuses)=>({'order:create':'Pesanan dibuat','order:auto_assign':'Penjoki dipilih otomatis','claim':'Diambil penjoki','order:assign':'Penjoki ditugaskan','order:handoff':'Penugasan penjoki dialihkan','invoice:quote':'Tagihan ditetapkan','invoice:quote_supplier_confirmed':'Tagihan pre-order: pemasok dikonfirmasi Owner','invoice:quote_owner_confirmed':'Tagihan dikonfirmasi Owner','invoice:auto_quote':'Tagihan otomatis dari harga pesanan','invoice:direct_checkout':'Tagihan checkout otomatis','ticket:link':'Tiket tersedia','payment:claim':'Pelanggan melaporkan pembayaran','payment:claim_rejected':'Laporan pembayaran ditolak','payment:verified':'Pembayaran diverifikasi','work:evidence':'Bukti pengerjaan dikirim','support:escalate':'Kasus bantuan dieskalasikan ke Owner','support:open':'Kasus bantuan dibuka','support:resolve':'Kasus bantuan ditangani','order:customer_cancel':'Dibatalkan pelanggan','refund:record':'Pengembalian dana dicatat','refund:completed':'Pengembalian dana setelah selesai','refund:partial_cancel':'Pengembalian pembayaran sebagian','refund:overpayment':'Pengembalian kelebihan pembayaran'})[a]||(a.startsWith('order:completed_by_ticket_delete:')||a.startsWith('order:done:discord:')?'Pesanan selesai':statuses[a.startsWith('status:')?a.split('->').at(-1).replace('status:',''):a]||a);
export function validOlderPage(rows,next,cursor){return Array.isArray(rows)&&rows.length<=100&&Number.isSafeInteger(cursor)&&cursor>0&&(next===null||next===undefined||Number.isSafeInteger(next)&&next>0&&next<cursor&&rows.length>0);}
export function timelineEvents(history,{node,pn,hn,wib,statuses,api,button,id}){
 const timeline=node('section','','timeline');timeline.append(hn('Riwayat pesanan & transaksi'));
 const list=node('div');timeline.append(list);
 const render=page=>{for(const e of page.events||[])list.append(pn(eventLabel(e.action,statuses)+' · '+wib(e.created_at*1000)));};
 render(history);if(!history.events?.length)list.append(pn('Belum ada riwayat yang tercatat.','empty'));
 const next=cursor=>{if(Number.isSafeInteger(cursor)&&cursor>0&&api&&button&&id){let busy=false,consumed=false;const control=button(list,'Riwayat sebelumnya',async()=>{if(busy||consumed||!list.isConnected)return;busy=true;try{const page=await api('workspace/orders/'+id+'/timeline?events_before='+cursor);if(!list.isConnected||consumed)return;if(!validOlderPage(page?.events,page?.events_next,cursor))throw Error('Halaman riwayat tidak valid.');consumed=true;control.remove();render(page);next(page.events_next);}finally{busy=false;}});}};
 next(history.events_next);
 for(const x of history.rejected_receipts||[])timeline.append(pn('Alasan penolakan: '+x.reason+' · '+wib(x.created_at*1000)));
 if(history.proof_reused)timeline.append(pn('Perhatian Owner: hash bukti sama dengan order lain. Periksa mutasi bank/QRIS sebelum memverifikasi.','overdue'));
 return timeline;
}
export function buyerHistory(history,ui){
 const {pn,money,wib}=ui,timeline=timelineEvents(history,ui);
 const dated=t=>wib(t*1000);
 if(history.receipt)timeline.append(pn('Laporan pembayaran: '+money(history.receipt.amount)+' · '+dated(history.receipt.submitted_at)+' (belum merupakan verifikasi dana)'));
 for(const x of history.verified_receipts||[])timeline.append(pn('Pembayaran terverifikasi: '+money(x.amount)+' · '+dated(x.created_at)));
 for(const x of history.receipt_refunds||[])timeline.append(pn((x.kind==='overpayment'?'Pengembalian kelebihan bayar: ':'Pengembalian pembayaran sebagian: ')+money(x.amount)+' · '+dated(x.created_at)));
 if(history.refund)timeline.append(pn('Total refund invoice tercatat: '+money(history.refund.amount)+' · '+dated(history.refund.created_at)));
 return timeline;
}

export function renderNotificationPage({host,d,before,node,pn,sn,smn,wib,button,detail,api,refresh}){
 const head=node('div','','notification-head'),list=node('div','','notification-list');
 head.append(pn(d.unread?d.unread+' belum dibaca':'Semua sudah dibaca'));
 if(before!==null)button(head,'Notifikasi terbaru',()=>refresh(null));
 else button(head,'Tandai semua dibaca',async()=>{if(d.unread>d.items.filter(x=>x.unread).length&&!confirm('Tandai seluruh notifikasi, termasuk yang belum ditampilkan, sebagai dibaca?'))return;await api('business/notifications/read',{last_id:d.latest});await refresh(null);}).disabled=!d.unread;
 host.replaceChildren(head,list);if(d.overdue)list.append(pn(d.overdue+' pesanan lewat tenggat','overdue'));if(!d.items.length)list.append(pn('Belum ada notifikasi.','empty'));
 for(const x of d.items){const row=node('div','','notification-row'+(x.unread?' unread':''));row.append(sn(x.label||'Pembaruan pesanan'),smn(wib(x.created_at*1000,{dateStyle:'medium',timeStyle:'short'})+(x.unread?' · Baru':'')));if(x.order_id)button(row,'Lihat pesanan',()=>detail(x.order_id));list.append(row);}
 if(d.next)button(host,'Notifikasi sebelumnya',()=>refresh(d.next));
}

export async function renderCalendar({$,api,pn,hn,sn,an,button,detail,deadlineLabel,statuses,catalogById,loading,finishLoading,showLoadError,current,isExpired,retry}){
 const host=$('calendarBody');if(!$('calendarMonth').value)$('calendarMonth').value=new Date(Date.now()+25200000).toISOString().slice(0,7);const month=$('calendarMonth').value;
 const valid=()=>current()&&$('calendarMonth').value===month&&!isExpired();
 if(!valid())return;
 loading(host);let lastDay='',expected='',busy=false;const seen=new Set();
 const read=async(after='')=>{
  if(busy||after!==expected||!valid())return;
  busy=true;try{
  let d;try{d=await api('collaboration/calendar?month='+encodeURIComponent(month)+(after?'&after='+encodeURIComponent(after):''));}
  catch(e){if(!valid())return;if(!after)showLoadError(host,retry);throw e;}
  if(!valid()||after!==expected)return;
  if(!Array.isArray(d?.items)||d.items.length>200||d.items.some(item=>!item||typeof item.id!=='string'||!Number.isSafeInteger(item.due_at)||item.due_at<=0)||d.next!=null&&(typeof d.next!=='string'||!d.items.length||d.next!==d.items.at(-1).due_at+':'+d.items.at(-1).id||d.next===after))throw Error('Halaman kalender tidak valid.');
  expected=d.next??null;
  if(!after){finishLoading(host);host.replaceChildren();if(!d.items.length)host.append(pn('Tidak ada tenggat pada bulan ini.'));}
  host.querySelector('[data-calendar-more]')?.remove();
  for(const item of d.items){if(seen.has(item.id))continue;seen.add(item.id);const day=new Date(item.due_at*1000+25200000).toISOString().slice(0,10);if(day!==lastDay){host.append(hn(new Date(item.due_at*1000).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long'}),'calendar-day'));lastDay=day;}const a=an();a.append(sn(catalogById.get(item.service_id)?.name||item.service_id),pn(deadlineLabel(item)+' · '+(statuses[item.status]||'Status tidak diketahui'),deadlineLabel(item).startsWith('Terlambat')?'overdue':'deadline'));button(a,'Detail & tindakan',()=>detail(item.id));host.append(a);}
  if(d.next){const more=an();more.dataset.calendarMore='true';button(more,'Tenggat berikutnya',()=>read(d.next));host.append(more);}
  }finally{busy=false;}
 };
 await read();
}
export async function loadOlderMessages({panel,messages,data,path,api,button,an,pn,smn,wib,user,buyerView}){
 const control=[...panel.querySelectorAll('button')].find(b=>b.textContent==='Pesan sebelumnya');
 if(!data.messages_next||!panel.isConnected)return;
 const cursor=data.messages_next,page=await api(path+'overview?messages_before='+cursor);
 if(!panel.isConnected||data.messages_next!==cursor)return;
 if(!validOlderPage(page?.messages,page?.messages_next,cursor))throw Error('Halaman pesan tidak valid.');
 const fragment=document.createDocumentFragment();
 for(const m of page.messages.filter(m=>!buyerView||m.visibility!=='internal')){const a=an();a.append(smn((m.visibility==='internal'?'Internal · ':'')+(m.actor_id===user.id?'Saya':m.actor_id)+' · '+wib(m.created_at*1000)),pn(m.message));fragment.append(a);}
 messages.prepend(fragment);data.messages_next=page.messages_next;if(!data.messages_next)control?.remove();
}

export function extendAssignable({assignment,form,result,id,api,button,pn}){
 let next=result.next,busy=false;const select=form.querySelector('select'),seen=new Set([...select.options].map(x=>x.value));
 const more=button(assignment,'Penjoki berikutnya',async()=>{if(busy||!next||!form.isConnected)return;const cursor=next;busy=true;try{const page=await api('orders/'+id+'/assignable?after='+encodeURIComponent(cursor));if(!form.isConnected||next!==cursor)return;if(!Array.isArray(page?.workers)||page.workers.some(w=>!w||typeof w.id!=='string'||typeof w.display_name!=='string')||page.next!=null&&(typeof page.next!=='string'||page.next===cursor||!page.workers.length))throw Error('Halaman penjoki tidak valid.');for(const w of page.workers){if(seen.has(w.id)||!/^\d{17,20}$/.test(w.id))continue;seen.add(w.id);const option=document.createElement('option');option.value=w.id;option.textContent=w.display_name+(w.available===0?' — Tidak tersedia':' — Tersedia');select.append(option);}next=page.next;more.hidden=!next;}finally{busy=false;}});
 assignment.append(pn('Daftar berdasarkan status database; role Discord dan kapasitas diverifikasi saat penugasan.'));
}

export async function renderSavedServices({favorites,api,fields,catalog,catalogById,sessionInvalid,button,pn,sn,an,rentalLabel,rentalBlocked,add}){
 const list=an(),valid=()=>!sessionInvalid()&&favorites.isConnected;let generation=0;
 const read=async(after=null)=>{
  const stamp=++generation,current=()=>valid()&&stamp===generation;
  try{
   const d=await api('customer/saved'+(after?'?after='+encodeURIComponent(after):''));
   if(!current())return;
   if(!Array.isArray(d.saved)||d.saved.length>50||d.saved.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))||d.next!=null&&(typeof d.next!=='string'||d.next!==d.saved.at(-1)||d.next===after))throw Error('Respons favorit tidak valid.');
   list.replaceChildren();if(after)button(list,'Favorit pertama',()=>read());
   if(!d.saved.length)list.append(pn('Belum ada layanan favorit.'));
   for(const id of d.saved){const s=catalogById.get(id),a=an();a.append(s?sn(s.name):pn(id+' · Tidak tersedia'),...(s?[pn(s.price)]:[]));if(s&&rentalLabel(s))a.append(pn(rentalLabel(s)));button(a,'Hapus favorit',async()=>{await api('customer/saved',{service_id:id,saved:false});if(valid())await read(after);});if(s&&s.orderable!==false&&!rentalBlocked(s))button(a,'Masukkan keranjang',()=>add(id));list.append(a);}
   if(d.next)button(list,'Favorit berikutnya',()=>read(d.next));
  }catch{if(current()){list.replaceChildren(pn('Favorit sementara tidak tersedia. Checkout tetap dapat digunakan.'));button(list,'Muat ulang favorit',()=>read(after));}}
 };
 if(!valid())return;
 fields(favorites,'Simpan favorit',[{key:'service_id',label:'Layanan favorit',options:catalog.map(s=>[s.id,s.name])}],async b=>{await api('customer/saved',{service_id:b.service_id,saved:true});if(valid())await read();});
 favorites.append(list);await read();
}

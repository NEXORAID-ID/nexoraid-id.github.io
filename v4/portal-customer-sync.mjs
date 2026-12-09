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
 if(listPollBusy||sessionInvalid||!customerMode||document.hidden||navigator.onLine===false||$('orderLayout').hidden||$('orderDialog').open||(!staffMode&&selected)||orders.length>50||$('orders').contains(document.activeElement)||Date.now()-lastListPoll<120000)return;
 listPollBusy=true;lastListPoll=Date.now();const captured=serial;
 try{const result=await api('orders'+(selected?'?'+selected:''));if(state().sessionInvalid||captured!==state().serial||$('orderDialog').open||$('orderLayout').hidden||query()!==selected||state().orders.length>50||$('orders').contains(document.activeElement)||!Array.isArray(result.orders))return;
 const snapshot=rows=>JSON.stringify(rows.map(o=>[o.id,fingerprint(o),o.updated_at]));
 const changed=snapshot(result.orders)!==snapshot(orders);if(changed)applyOrders(result);else $('loadedCount').textContent=orders.length+' dimuat'+(result.next?' · masih ada halaman berikutnya':'');if(changed){const stats=await api('dashboard').catch(()=>null);if(stats&&captured===state().serial&&!state().sessionInvalid&&!$('orderLayout').hidden)applySummary(stats);}
 }catch{if(!state().sessionInvalid&&captured===state().serial&&!$('orderLayout').hidden)$('loadedCount').textContent='Status terakhir · muat ulang untuk mencoba lagi';}finally{listPollBusy=false;}
}

return {renderCustomerTicket,pollCustomerTicket,pollBuyerOrders};
}

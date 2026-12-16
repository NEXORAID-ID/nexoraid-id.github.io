export const eventLabel=(a,statuses)=>({'order:create':'Pesanan dibuat','order:auto_assign':'Penjoki dipilih otomatis','claim':'Diambil penjoki','order:assign':'Penjoki ditugaskan','order:handoff':'Penugasan penjoki dialihkan','invoice:quote':'Tagihan ditetapkan','invoice:quote_supplier_confirmed':'Tagihan pre-order: pemasok dikonfirmasi Owner','invoice:quote_owner_confirmed':'Tagihan dikonfirmasi Owner','invoice:auto_quote':'Tagihan otomatis dari harga pesanan','invoice:direct_checkout':'Tagihan checkout otomatis','ticket:link':'Tiket tersedia','payment:claim':'Pelanggan melaporkan pembayaran','payment:claim_rejected':'Laporan pembayaran ditolak','payment:verified':'Pembayaran diverifikasi','work:evidence':'Bukti pengerjaan dikirim','support:escalate':'Kasus bantuan dieskalasikan ke Owner','support:open':'Kasus bantuan dibuka','support:resolve':'Kasus bantuan ditangani','order:customer_cancel':'Dibatalkan pelanggan','refund:record':'Pengembalian dana dicatat','refund:completed':'Pengembalian dana setelah selesai','refund:partial_cancel':'Pengembalian pembayaran sebagian','refund:overpayment':'Pengembalian kelebihan pembayaran'})[a]||(a.startsWith('order:completed_by_ticket_delete:')||a.startsWith('order:done:discord:')?'Pesanan selesai':statuses[a.startsWith('status:')?a.split('->').at(-1).replace('status:',''):a]||a);
export function validOlderPage(rows,next,cursor){return Array.isArray(rows)&&rows.length<=100&&Number.isSafeInteger(cursor)&&cursor>0&&(next===null||next===undefined||Number.isSafeInteger(next)&&next>0&&next<cursor&&rows.length>0);}
export function timelineEvents(history,{node,pn,hn,wib,statuses,api,button,id}){
 const timeline=node('section','','timeline');timeline.append(hn('Riwayat pesanan & transaksi'));
 const list=node('div');timeline.append(list);
 const render=page=>{for(const e of page.events||[])list.append(pn(eventLabel(e.action,statuses)+' · '+wib(e.created_at*1000)));};
 render(history);if(!history.events?.length)list.append(pn('Belum ada riwayat yang tercatat.','empty'));
 const next=cursor=>{if(Number.isSafeInteger(cursor)&&cursor>0&&api&&button&&id){let busy=false,consumed=false;const control=button(list,'Riwayat sebelumnya',async()=>{if(busy||consumed||!list.isConnected)return;busy=true;try{const page=await api('workspace/orders/'+id+'/timeline?events_before='+cursor);if(!list.isConnected||consumed)return;if(!validOlderPage(page?.events,page?.events_next,cursor)||!page.events.every((e,i,rows)=>e&&Number.isSafeInteger(e.id)&&e.id>0&&e.id<(i?rows[i-1].id:cursor)&&typeof e.action==='string'&&Number.isSafeInteger(e.created_at)&&e.created_at>=0&&e.created_at<=8640000000000)||page.events_next!=null&&page.events_next!==page.events.at(-1).id)throw Error('Halaman riwayat tidak valid.');const rendered=page.events.map(e=>pn(eventLabel(e.action,statuses)+' · '+wib(e.created_at*1000)));list.append(...rendered);consumed=true;control.remove();next(page.events_next);}finally{busy=false;}});}};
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

export async function loadOlderMessages({panel,messages,data,path,api,button,an,pn,smn,wib,user,buyerView}){
 const control=[...panel.querySelectorAll('button')].find(b=>b.textContent==='Pesan sebelumnya');
 if(!data.messages_next||!panel.isConnected)return;
 const cursor=data.messages_next,page=await api(path+'overview?messages_before='+cursor);
 if(!panel.isConnected||data.messages_next!==cursor)return;
 if(!validOlderPage(page?.messages,page?.messages_next,cursor)||!page.messages.every((m,i,rows)=>m&&Number.isSafeInteger(m.id)&&m.id>0&&m.id<cursor&&(!i||m.id>rows[i-1].id)&&typeof m.actor_id==='string'&&typeof m.message==='string'&&Number.isSafeInteger(m.created_at)&&m.created_at>=0&&m.created_at<=8640000000000)||page.messages_next!=null&&page.messages_next!==page.messages[0]?.id)throw Error('Halaman pesan tidak valid.');
 const fragment=document.createDocumentFragment();
 for(const m of page.messages.filter(m=>m.visibility==='shared'||!buyerView&&m.visibility==='internal')){const a=an();a.append(smn((m.visibility==='internal'?'Internal · ':'')+(m.actor_id===user.id?'Saya':m.actor_id)+' · '+wib(m.created_at*1000)),pn(m.message));fragment.append(a);}
 messages.prepend(fragment);data.messages_next=page.messages_next;if(!data.messages_next)control?.remove();
}


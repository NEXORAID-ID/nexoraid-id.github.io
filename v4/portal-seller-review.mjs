export function renderSellerReview({host,node,api,button,an,sn,pn,smn,statuses,roles,detail,team,sessionInvalid,sellerProgramEnabled=false}){
 const review=node('details','','timeline');review.append(node('summary','Review pendaftaran Join Seller'));
 const list=node('div','');review.append(list);let busy=false;
 async function read(after=''){
  if(busy)return;busy=true;
  try{
   const data=await api('team/seller-review'+(after?'?after='+encodeURIComponent(after):''));if(sessionInvalid())return;
   if(!after)list.replaceChildren();if(!data.items.length&&!after)list.append(pn('Belum ada pendaftaran tercatat.'));
   for(const item of data.items){
    const a=an();a.append(sn(item.display_name),pn((statuses[item.status]||item.status)+' · '+(item.payment_state==='paid'?'Lunas':'Belum lunas')+' · '+(roles[item.role]||item.role)+(item.suspended?' · Ditangguhkan':'')),smn('ID: '+item.user_id));
    button(a,'Periksa order',()=>detail(item.order_id,'staff'));
    if(item.role==='customer'&&item.status==='completed'&&item.payment_state==='paid'&&!item.suspended)button(a,'Setujui pendaftaran Seller',async()=>{
     if(!confirm('Pendaftaran sudah diperiksa, tidak direfund, dan role Seller Discord telah diberikan? Sesi pengguna akan dicabut.'))return;
     await api('team/seller-review/approve',{user_id:item.user_id,order_id:item.order_id,confirmed:true});await team();
    });
    if(sellerProgramEnabled&&['worker','seller'].includes(item.role)&&!item.suspended){
     button(a,'Periksa hak program Seller',async()=>{
      const d=await api('team/seller-program?user_id='+encodeURIComponent(item.user_id));
      if(sessionInvalid()||!a.isConnected)return;
      const box=an();box.append(pn(d.active?'Hak program aktif':'Hak program belum aktif'),smn('Role utama: '+(roles[d.role]||d.role)));
      button(box,d.active?'Cabut hak program Seller':'Aktifkan hak program Seller',async()=>{
       const reason=prompt('Referensi konfirmasi Owner (4–120 karakter; jangan masukkan lisensi atau data rahasia).');
       if(reason===null)return;
       if(!confirm('Ubah hak program Seller saja? Role Penjoki dan pesanan tidak berubah. Sesi target akan dicabut.'))return;
       await api('team/seller-program',{user_id:item.user_id,active:!d.active,expected_revision:d.revision,reference:reason,confirmed:true});await team();
      });a.append(box);
     });
    }
    list.append(a);
   }
   if(data.next)button(list,'Halaman berikutnya',()=>read(data.next));
  }finally{busy=false;}
 }
 button(review,'Muat pendaftaran',()=>read());host.append(review);
}

const ledgerLabels={manual_paid:'Payout eksternal tercatat',refund_reapproval:'Nominal refund berubah — ajukan ulang untuk persetujuan Owner',simulated_paid:'Simulasi pencairan tercatat',simulated_paid_hold:'Simulasi tercatat — perlu rekonsiliasi',held_unpaid:'Ditahan, belum dicairkan',pending:'Reservasi menunggu Owner',approved:'Reservasi disetujui, belum dicairkan',rejected:'Reservasi ditolak',unreserved:'Belum direservasi'};
export function renderSellerAccount({host,user,an,hn,pn,smn,button,api,money,statuses,sessionInvalid}){
const program=an();program.append(hn('Program Seller'));button(program,'Periksa hak Seller',async()=>{const d=await api('seller/program');if(sessionInvalid()||!program.isConnected)return;program.replaceChildren(hn('Program Seller'),pn(d.access.mode==='seller_worker'?'Seller + Penjoki':'Seller Only'),pn('Hak fasilitas mod menu: '+d.access.mod_menu_entitlement),smn('Hak fasilitas bukan bukti lisensi telah diserahkan. Komisi penjualan dan pencairan belum diaktifkan.'));});if(user.seller_attribution_enabled){const sales=an();sales.append(hn('Atribusi penjualan pribadi'));let cursor='',loading=false;async function readSales(){if(loading)return;loading=true;try{const d=await api('seller/attributions'+(cursor?'?before='+encodeURIComponent(cursor):''));if(sessionInvalid()||!sales.isConnected)return;if(!cursor)sales.replaceChildren(hn('Atribusi penjualan pribadi'),pn('Belum merupakan saldo penghasilan.'));for(const x of d.items)sales.append(pn(x.service_id+' · '+money(x.base_amount)+' · '+(x.rate_bps/100)+'% · '+(statuses[x.status]||x.status)+(x.refund_review?' · Perlu review refund':'')));if(!d.items.length&&!cursor)sales.append(pn('Belum ada atribusi.'));cursor=d.next||'';if(cursor)button(sales,'Halaman berikutnya',readSales);}finally{loading=false;}}button(sales,'Muat penjualan',readSales);host.append(sales);}host.append(program);
 if(user.seller_commission_review_enabled){
  const card=an();card.append(hn('Review komisi pribadi'),pn('Catatan review bukan saldo yang dapat dicairkan.'));
  const list=an();card.append(list);let cursor='',busy=false;
  const labels={ready_for_adjusted_review:'Siap review komisi setelah refund',reviewed_refund_adjusted:'Ditinjau dengan penyesuaian refund',eligibility_hold:'Menunggu kelayakan',ready_for_review:'Menunggu review Owner',reviewed_not_payable:'Ditinjau, belum payable'};
  async function load(reset=false){if(busy)return;busy=true;try{
   const d=await api('seller/commission-review'+(!reset&&cursor?'?after='+encodeURIComponent(cursor):''));
   if(sessionInvalid()||!card.isConnected)return;
   if(reset)list.replaceChildren();
   const old=list.querySelector('[data-seller-review-more]');if(old)old.remove();
   for(const x of d.items)list.append(pn(x.service_id+' · '+money(x.retained_commission)+' · '+(labels[x.review_state]||'Perlu review')));
   if(reset&&!d.items.length)list.append(pn('Belum ada catatan.'));
   cursor=d.next||'';if(cursor){const more=an();more.dataset.sellerReviewMore='true';button(more,'Berikutnya',()=>load());list.append(more);}
  }finally{busy=false;}}
  button(card,'Muat review komisi',()=>load(true));host.append(card);
 }
 if(user.seller_ledger_enabled){
  const panel=an();panel.append(hn('Ledger Seller — kandidat'),pn(user.seller_manual_payout_enabled?'Pencatatan payout eksternal; sistem tidak melakukan transfer bank.':'Bukan saldo produksi atau pencairan uang. Saldo kandidat dipisahkan dari simulasi transfer yang sudah tercatat.'));
  const body=an();panel.append(body);let cursor='',busy=false;
  async function read(reset=true){if(busy)return;busy=true;try{
   const d=await api('seller/ledger'+(!reset&&cursor?'?after='+encodeURIComponent(cursor):''));
   if(sessionInvalid()||!panel.isConnected)return;
   if(reset){body.replaceChildren(pn('Penjualan lunas dan selesai: '+d.sales.completed_paid_orders+' · '+money(d.sales.completed_paid_base)),pn('Jurnal kandidat: '+money(d.ledger.recorded_candidate)+' · Pengurangan refund: '+money(d.ledger.refund_reduction)+' · Komisi bersih: '+money(d.ledger.net_commission)),pn('Dapat diajukan: '+money(d.ledger.available_to_request)+' · Reservasi aktif: '+money(d.ledger.active_reservation)),pn(d.ledger.balance_mode==='manual_receipts'?'Payout eksternal: '+money(d.ledger.recorded_paid)+' · Kelebihan setelah refund: '+money(d.ledger.manual_reconciliation_exposure):'Ditahan belum cair: '+money(d.ledger.held_unpaid)+' · Simulasi cair: '+money(d.ledger.simulated_paid_clear)+' · Simulasi cair perlu rekonsiliasi: '+money(d.ledger.simulated_paid_held)));}
   body.querySelector('[data-ledger-more]')?.remove();
   for(const x of d.items){const row=an();row.append(pn(x.order_id+' · Komisi bersih '+money(x.net_commission)+' · Refund komisi '+money(x.refund_reduction)),pn(ledgerLabels[x.display_state]||'Perlu review'));
    if(!x.current_reserved&&x.payable_amount>0&&!x.consumed)button(row,'Ajukan reservasi kandidat',async()=>{if(!confirm(user.seller_manual_payout_enabled?'Ajukan payout untuk persetujuan Owner?':'Ajukan reservasi pengujian, bukan transfer uang?'))return;await api('seller/ledger',{order_id:x.order_id,confirmed:true});await read();});body.append(row);}
   cursor=d.next||'';if(cursor){const more=an();more.dataset.ledgerMore='true';button(more,'Berikutnya',()=>read(false));body.append(more);}
  }finally{busy=false;}}
  button(panel,'Muat statistik dan ledger',()=>read());if(user.seller_manual_payout_enabled)button(panel,'Lihat histori payout eksternal',async()=>{const d=await api('seller/payout-receipts');if(sessionInvalid()||!panel.isConnected)return;body.replaceChildren(pn('Payout tercatat: '+money(d.summary.recorded_paid)),pn('Kelebihan setelah refund: '+money(d.summary.reconciliation_exposure)),...d.items.map(x=>pn(x.order_id+' · '+money(x.amount))));});if(user.seller_transfer_simulation_enabled)button(panel,'Lihat histori simulasi pencairan',async()=>{const d=await api('seller/transfer-simulation');if(sessionInvalid()||!panel.isConnected)return;body.replaceChildren(pn('Simulasi tercatat: '+money(d.summary.simulated_paid)),pn('Perlu rekonsiliasi: '+money(d.summary.reconciliation_exposure)),...d.items.map(x=>pn(x.order_id+' · '+money(x.amount)+(x.reconciliation_required?' · Ditahan untuk rekonsiliasi':''))));if(d.next)body.append(pn('Histori ditampilkan hingga 50 entri; ringkasan mencakup seluruh entri.'));});host.append(panel);
 }

}

export function renderOwnerSellerLedger({host,api,fields,button,money,hn,pn,an,businessView,transferSimulationEnabled=false,manualPayoutEnabled=false}){
 const panel=an();panel.append(hn('Ledger & reservasi Seller — kandidat'),pn(manualPayoutEnabled?'Review dan reservasi; pembayaran hanya dicatat setelah transfer eksternal.':'Review dan reservasi terisolasi. Tidak ada transfer, saldo kas atau payout produksi.'));
 host.append(panel);
 if(manualPayoutEnabled){
  panel.append(pn('Pencatatan manual hanya untuk transfer eksternal yang sudah benar-benar dilakukan. Tidak mengirim uang atau memverifikasi bank secara otomatis.'));
  fields(panel,'Catat payout eksternal yang telah dibayar',[{key:'intent_id',label:'ID reservasi disetujui',max:36},{key:'amount',label:'Nominal aktual (Rp)',max:9},{key:'reference',label:'Referensi transfer unik',max:80},{key:'date',label:'Waktu transfer WIB (YYYY-MM-DD HH:mm:ss)',max:19}],async b=>{
   const date=String(b.date).trim();if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(date))throw Error('Waktu transfer WIB tidak valid.');const ms=Date.parse(date.replace(' ','T')+'+07:00');if(!Number.isFinite(ms)||new Date(ms+25200000).toISOString().slice(0,19).replace('T',' ')!==date)throw Error('Waktu transfer WIB tidak valid.');
   const amount=Number(b.amount);if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Nominal aktual tidak valid.');if(!confirm('Saya sudah memeriksa bukti transfer eksternal dan memastikan uang benar-benar diterima Seller. Catat pembayaran '+money(amount)+'? Sistem tidak akan mengirim uang.'))return;
   await api('team/seller-payout-receipts',{intent_id:b.intent_id,amount,reference:b.reference,transferred_at:ms/1000,confirmed_external_transfer:true});await businessView();});
  fields(panel,'Histori payout eksternal',[{key:'seller_id',label:'Discord ID Seller',max:20}],async b=>{const d=await api('team/seller-payout-receipts?seller_id='+encodeURIComponent(b.seller_id));panel.append(pn('Payout tercatat: '+money(d.summary.recorded_paid)),pn('Kelebihan setelah refund: '+money(d.summary.reconciliation_exposure)),...d.items.map(x=>pn(x.order_id+' · '+money(x.amount)+' · '+money(x.overpaid_amount)+' perlu rekonsiliasi')));});
 }
 if(transferSimulationEnabled||manualPayoutEnabled){
 const recon=an();panel.append(recon);fields(recon,'Rekonsiliasi laba (WIB)',[{key:'month',label:'Bulan YYYY-MM',max:7}],async b=>{const d=await api('team/seller-financial-reconciliation?month='+encodeURIComponent(b.month));const result=an();result.append(hn('Rekonsiliasi '+d.month),pn('Omzet settlement: '+money(d.gross)),pn('Bagian Owner sebelum resale: '+money(d.owner_share_before_resale)),pn('Modal tercatat: '+money(d.recorded_cost_basis)+' · Modal belum tercatat: '+d.missing_cost_count+' order'),pn('Modal dicatat setelah akhir periode: '+money(d.late_cost_amount)+' · '+d.late_cost_count+' settlement'),pn('Komisi resale dicatat setelah akhir periode: '+money(d.late_seller_journal_amount)+' · '+d.late_seller_journal_count+' settlement'),pn('Biaya operasional: '+money(d.operating_expenses)),pn('Refund selesai: '+money(d.completed_refund_cost)),pn('Komisi resale tercatat: '+money(d.seller_commission_recorded)+' · Pengurangan refund komisi: '+money(d.seller_commission_refund_reduction)),pn('Margin sebelum biaya yang belum tercatat: '+money(d.known_margin_before_unrecorded_costs)),pn((d.payout_mode==='manual'?'Payout eksternal tercatat: ':'Simulasi payout: ')+money(d.seller_payout_recorded)+' (kas, bukan biaya kedua)'),pn('Arus kas bersih: '+money(d.cash_net)),pn('Paparan refund setelah payout: '+money(d.current_transfer_reconciliation_exposure)),pn(d.requires_reconciliation?'Perlu rekonsiliasi: '+d.reconciliation_flags.join(', '):'Tidak ada flag internal pada snapshot ini.'),pn('Snapshot biaya terkini, bukan laporan historis terkunci, laba bersih tersertifikasi atau izin distribusi investor.'));recon.querySelector('[data-reconciliation-result]')?.remove();result.dataset.reconciliationResult='true';recon.append(result);});
 }
 if(transferSimulationEnabled){fields(panel,'Catat transfer sintetis (bukan uang asli)',[{key:'intent_id',label:'ID reservasi disetujui',max:36},{key:'reference',label:'Referensi transfer fixture',max:80}],async b=>{if(!confirm('Hanya database pengujian. Tidak ada transfer uang asli. Lanjutkan?'))return;await api('team/seller-transfer-simulation',{...b,confirmed:true,simulation_only:true});await businessView();});fields(panel,'Rekonsiliasi transfer simulasi',[{key:'seller_id',label:'Discord ID Seller',max:20}],async b=>{const d=await api('team/seller-transfer-simulation?seller_id='+encodeURIComponent(b.seller_id));panel.append(pn('Simulasi tercatat: '+money(d.summary.simulated_paid)),pn('Perlu rekonsiliasi: '+money(d.summary.reconciliation_exposure)),...d.items.map(x=>pn(x.order_id+' · '+money(x.amount)+(x.reconciliation_required?' · Perlu review':''))));});}
 fields(panel,'Catat jurnal kandidat',[{key:'order_id',label:'ID order yang sudah ditinjau',max:36},{key:'reference',label:'Referensi Owner',max:120}],async b=>{if(!confirm('Catat komisi kandidat saja?'))return;await api('team/seller-ledger',{...b,action:'record',confirmed:true});await businessView();});
 fields(panel,'Lihat ledger Seller',[{key:'seller_id',label:'Discord ID Seller',max:20}],async b=>{
  const area=an();panel.append(area);let cursor='',busy=false;
  async function read(reset=true){if(busy)return;busy=true;try{
   const d=await api('team/seller-ledger?seller_id='+encodeURIComponent(b.seller_id)+(!reset&&cursor?'&after='+encodeURIComponent(cursor):''));
   if(reset)area.replaceChildren(pn('Lunas dan selesai: '+d.sales.completed_paid_orders+' · '+money(d.sales.completed_paid_base)),pn('Tercatat: '+money(d.ledger.recorded_candidate)+' · Komisi bersih: '+money(d.ledger.net_commission)+' · Pengurangan refund: '+money(d.ledger.refund_reduction)+(d.ledger.balance_mode==='manual_receipts'?'':' · Ditahan belum cair: '+money(d.ledger.held_unpaid)+' · Reservasi belum cair: '+money(d.ledger.reserved_unpaid))),pn(d.ledger.balance_mode==='manual_receipts'?'Payout eksternal: '+money(d.ledger.recorded_paid)+' · Kelebihan setelah refund: '+money(d.ledger.manual_reconciliation_exposure):'Simulasi cair: '+money(d.ledger.simulated_paid_clear)+' · Perlu rekonsiliasi: '+money(d.ledger.simulated_paid_held)),pn('Dapat diajukan: '+money(d.ledger.available_to_request)+' · Reservasi aktif: '+money(d.ledger.active_reservation)));
   area.querySelector('[data-ledger-more]')?.remove();
   for(const x of d.items){const row=an();row.append(pn(x.order_id+' · Komisi bersih '+money(x.net_commission)+' · Refund komisi '+money(x.refund_reduction)),pn(ledgerLabels[x.display_state]||'Perlu review'));
    if(!x.consumed&&!x.simulated_transferred&&x.intent_state==='pending'){for(const action of (x.intent_amount!==x.payable_amount||!x.payable_amount?['rejected']:['approved','rejected']))button(row,action==='approved'?'Setujui reservasi':'Tolak reservasi',async()=>{const reference=prompt('Referensi keputusan Owner');if(reference===null)return;if(!confirm('Keputusan reservasi kandidat, tanpa transfer?'))return;await api('team/seller-ledger',{action,intent_id:x.intent_id,reference,confirmed:true});await read();});}area.append(row);}
   cursor=d.next||'';if(cursor){const more=an();more.dataset.ledgerMore='true';button(more,'Berikutnya',()=>read(false));area.append(more);}
  }finally{busy=false;}}await read();
 });
}

export function manualPayoutHistoryLabel(x,money){
 if(x.reconciliation_required===0)return 'Tercatat';
 if(x.reconciliation_required===1&&Number.isSafeInteger(x.overpaid_amount)&&x.overpaid_amount>0)return 'Kelebihan tercatat '+money(x.overpaid_amount)+' — perlu rekonsiliasi';
 return 'Perlu review fakta payout';
}
export function renderManualPayout({panel,api,fields,money,pn,businessView}){
 fields(panel,'Pratinjau pembagian investor 70/25/5',[{key:'capital_id',label:'ID modal investor',max:36},{key:'month',label:'Bulan YYYY-MM',max:7}],async b=>{
  const d=await api('business/investor-allocation-preview?capital_id='+encodeURIComponent(b.capital_id)+'&month='+encodeURIComponent(b.month));
  panel.querySelector('[data-investor-preview]')?.remove();
  const result=pn(d.allocation?'Estimasi belum disetujui: Owner '+money(d.allocation.owner_share)+' · Investor '+money(d.allocation.investor_share)+' · Pengembalian modal '+money(d.allocation.principal_return):'Pratinjau ditahan: '+d.flags.join(', '));
  result.dataset.investorPreview='true';panel.append(result);
 });
  panel.append(pn('Pencatatan manual hanya untuk transfer eksternal yang sudah benar-benar dilakukan. Tidak mengirim uang atau memverifikasi bank secara otomatis.'));
  fields(panel,'Catat payout eksternal yang telah dibayar',[{key:'intent_id',label:'ID reservasi disetujui',max:36},{key:'amount',label:'Nominal aktual (Rp)',max:9},{key:'reference',label:'Referensi transfer unik',max:80},{key:'date',label:'Waktu transfer WIB (YYYY-MM-DD HH:mm:ss)',max:19}],async b=>{
   const date=String(b.date).trim();if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(date))throw Error('Waktu transfer WIB tidak valid.');const ms=Date.parse(date.replace(' ','T')+'+07:00');if(!Number.isFinite(ms)||new Date(ms+25200000).toISOString().slice(0,19).replace('T',' ')!==date)throw Error('Waktu transfer WIB tidak valid.');
   const amount=Number(b.amount);if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Nominal aktual tidak valid.');if(!confirm('Saya sudah memeriksa bukti transfer eksternal dan memastikan uang benar-benar diterima Seller. Catat pembayaran '+money(amount)+'? Sistem tidak akan mengirim uang.'))return;
   await api('team/seller-payout-receipts',{intent_id:b.intent_id,amount,reference:b.reference,transferred_at:ms/1000,confirmed_external_transfer:true});await businessView();});
  fields(panel,'Histori payout eksternal',[{key:'seller_id',label:'Discord ID Seller',max:20}],async b=>{const d=await api('team/seller-payout-receipts?seller_id='+encodeURIComponent(b.seller_id));panel.append(pn('Payout tercatat: '+money(d.summary.recorded_paid)),pn('Kelebihan setelah refund: '+money(d.summary.reconciliation_exposure)),pn('Payout perlu review: '+d.summary.reconciliation_count),...d.items.map(x=>pn(x.order_id+' · '+money(x.amount)+' · '+manualPayoutHistoryLabel(x,money))));});
}

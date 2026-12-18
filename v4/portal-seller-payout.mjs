export function manualPayoutHistoryLabel(x,money){
 if(x.reconciliation_required===0)return 'Tercatat';
 if(x.reconciliation_required===1&&Number.isSafeInteger(x.overpaid_amount)&&x.overpaid_amount>0)return 'Kelebihan tercatat '+money(x.overpaid_amount)+' — perlu rekonsiliasi';
 return 'Perlu review fakta payout';
}
export async function renderPayoutHistory({host,api,path,money,pn,button,valid=()=>host.isConnected}){
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
 const cents=x=>Number.isSafeInteger(x)&&x>=0;
 const seen=new Set();let busy=false,expected='',last=null;
 const active=()=>host.isConnected!==false&&valid();
 const load=async(cursor='')=>{
  if(busy||cursor!==expected||!active())return;
  busy=true;
  try{
   const d=await api(path+(cursor?(path.includes('?')?'&':'?')+'after='+encodeURIComponent(cursor):''));
   if(!active()||cursor!==expected)return;
   const s=d?.summary,items=d?.items;
   if(!s||!cents(s.recorded_paid)||!cents(s.reconciliation_exposure)||!cents(s.reconciliation_count)||!Array.isArray(items)||items.length>50||!(d.next===null||uuid(d.next)&&items.length>0&&d.next===items.at(-1)?.intent_id&&d.next!==cursor))throw Error('Halaman payout tidak valid.');
   const pageIds=new Set();let previous=last;
   for(const x of items){
    if(!x||!uuid(x.intent_id)||!uuid(x.order_id)||!cents(x.amount)||x.amount===0||!cents(x.transferred_at)||x.transferred_at>8640000000000-25200||![0,1].includes(x.reconciliation_required)||!cents(x.overpaid_amount)||seen.has(x.intent_id)||pageIds.has(x.intent_id)||previous&&(x.transferred_at>previous.transferred_at||x.transferred_at===previous.transferred_at&&x.intent_id<=previous.intent_id))throw Error('Halaman payout tidak valid.');
    pageIds.add(x.intent_id);previous=x;
   }
   // Render into detached nodes before changing the current page or cursor.
   const rows=items.map(x=>pn(x.order_id+' · '+money(x.amount)+' · '+new Date(x.transferred_at*1000+25200000).toISOString().slice(0,16).replace('T',' ')+' WIB · '+manualPayoutHistoryLabel(x,money)));
   const summary=cursor?[]:[pn('Payout tercatat: '+money(s.recorded_paid)),pn('Kelebihan setelah refund: '+money(s.reconciliation_exposure)),pn('Payout perlu review: '+s.reconciliation_count)];
   let wrap;if(d.next){wrap=document.createElement('div');wrap.dataset.manualHistoryMore='true';button(wrap,'Payout sebelumnya',()=>load(d.next));}
   if(!cursor)host.replaceChildren(...summary);
   host.querySelector('[data-manual-history-more]')?.remove();host.append(...rows,...(wrap?[wrap]:[]));
   for(const id of pageIds)seen.add(id);last=previous;expected=d.next;
  }finally{busy=false;}
 };
 return load();
}
export function renderManualPayout({panel,api,fields,money,pn,businessView,button}){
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
  fields(panel,'Histori payout eksternal',[{key:'seller_id',label:'Discord ID Seller',max:20}],async b=>{panel.querySelector('[data-manual-history]')?.remove();const host=document.createElement('div');host.dataset.manualHistory='true';panel.append(host);await renderPayoutHistory({host,api,path:'team/seller-payout-receipts?seller_id='+encodeURIComponent(b.seller_id),money,pn,button});});
}

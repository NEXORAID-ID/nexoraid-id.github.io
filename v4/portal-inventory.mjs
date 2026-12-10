// Loaded only by the Owner business view after server-confirmed candidate activation.
export async function renderInventory({host,api,fields,node,services,refresh}){
 const section=node('section','');section.id='catalogInventory';section.append(node('h3','Inventory produk'),node('p','Stok habis pakai, termasuk jumlah yang sedang dipesan. Jangan gunakan untuk kapasitas joki atau rental. Hitung ulang sebelum menyimpan.'));host.append(section);
 let data;try{data=await api('business/catalog-inventory');}catch{section.append(node('p','Inventory belum dapat dimuat. Buka ulang panel bisnis.'));return;}
 const eligible=new Set(data.eligible),byId=new Map(data.items.map(x=>[x.service_id,x])),items=services.filter(s=>eligible.has(s.id));
 if(!items.length){section.append(node('p','Tidak ada SKU yang memenuhi syarat.'));return;}
 const form=fields(section,'Tetapkan stok aktual',[{key:'service_id',label:'SKU inventory',options:items.map(s=>[s.id,s.name+' ('+s.id+')'])},{key:'on_hand',label:'Jumlah aktual termasuk reservasi',type:'number',min:0,upper:1000000},{key:'reference',label:'Referensi penghitungan stok',max:120}],async b=>{
  if(!confirm('Stok ini telah dihitung ulang dan mencakup reservasi aktif?'))return;
  await api('business/catalog-inventory',{...b,expected_on_hand:byId.get(b.service_id)?.on_hand??null,expected_revision:byId.get(b.service_id)?.revision??0,confirmed:true});await refresh();
 });
 const details=node('p','');form.append(details);const e=form.elements,update=()=>{const item=byId.get(e.service_id.value);e.on_hand.value=item?.on_hand??'';e.reference.value='';details.textContent=item?'Stok '+item.on_hand+' · Reservasi '+item.reserved+' · Tersedia '+item.available:'Belum dilacak; masukkan jumlah aktual.';};e.service_id.onchange=update;update();
 for(const item of data.items){section.append(node('p',item.service_id+' · Stok '+item.on_hand+' · Reservasi '+item.reserved+' · Tersedia '+item.available));}
}

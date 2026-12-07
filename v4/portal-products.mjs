// Candidate UI: loaded only for a ready explicitly enabled registry.
export async function renderProducts({host,api,fields,node,button,hn,pn,money,refresh}){
 const area=node('section','');host.append(area);area.append(hn('Kelola produk baru'));
 let data;try{data=await api('business/products');}catch{area.append(pn('Registry belum dapat dimuat.'));button(area,'Coba lagi',refresh);return;}
 const fieldsFor=(p={})=>[{key:'name',label:'Nama produk',max:120,value:p.name},{key:'category',label:'Kategori',options:[['gaming','Gaming'],['software','Software'],['mobile','Mobile'],['accounts','Akun game']],value:p.category},{key:'description',label:'Deskripsi',type:'textarea',max:2000,value:p.description},{key:'unit_amount',label:'Harga (kosong = request)',type:'number',min:1,upper:999999499,required:false,value:p.unit_amount}];
 const save=async(action,product)=>{await api('business/products',{action,product});await refresh();};
 fields(area,'Tambah produk (draft)',[{key:'service_id',label:'SKU unik (custom-... / gta-custom-...)',max:100},{key:'kind',label:'Jenis',options:[['other','Non-joki'],['joki','GTA joki']]},...fieldsFor()],b=>save('create',{...b,unit_amount:b.unit_amount||null}));
 for(const p of data.items){const card=node('article','');area.append(card);card.append(hn(p.name),pn(p.service_id+' · '+p.state+' · '+(p.unit_amount===null?'Sesuai request':money(p.unit_amount))));
 const transition=action=>async()=>{if(confirm(action==='archive'?'Arsipkan produk? Riwayat tetap utuh.':action==='publish'?'Terbitkan produk ke katalog?':'Kembalikan produk ke draft?'))await save(action,{service_id:p.service_id,expected_revision:p.revision});};
 if(p.state==='archived'){button(card,'Pulihkan sebagai draft',transition('restore'));continue;}
 const form=fields(card,'Edit produk',fieldsFor(p),b=>save('edit',{...b,service_id:p.service_id,kind:p.kind,unit_amount:b.unit_amount||null,expected_revision:p.revision}));form.elements.category.value=p.category;
 if(p.state==='draft')button(card,'Terbitkan',transition('publish'));button(card,'Arsipkan',transition('archive'));
 }
}

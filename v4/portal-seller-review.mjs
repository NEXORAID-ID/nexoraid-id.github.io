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

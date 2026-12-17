import {parseStorefrontCart,storefrontView,orderHandoff,captureQueryHandoff,storeCartHandoff,clearCartHandoff} from './portal-core.mjs';
const loginMessages={account_suspended:'Akun ditangguhkan. Hubungi pemilik untuk mengaktifkan kembali.',invalid_client:'Konfigurasi aplikasi Discord tidak cocok. Hubungi pemilik (OAUTH-CLIENT).',invalid_grant:'Kode login tidak valid. Mulai login kembali.',invalid_state:'Sesi login kedaluwarsa. Masuk kembali.',access_denied:'Login dibatalkan.',invalid_request:'Permintaan OAuth tidak valid.',unauthorized_client:'Aplikasi belum mengizinkan login.',rate_limited:'Discord membatasi permintaan. Coba lagi nanti.',identity_error:'Identitas Discord tidak berhasil diverifikasi.',token_transport:'Koneksi pertukaran token Discord gagal.',identity_transport:'Koneksi verifikasi identitas gagal.',membership_unavailable:'Peran Discord belum dapat diverifikasi. Coba masuk kembali; jika berulang, hubungi pemilik.',worker_role_review:'Role berubah dengan order aktif. Hubungi Owner.',provider_error:'Layanan login Discord sementara gagal.'};
const params=new URLSearchParams(location.search),status=document.getElementById('status'),cartKey='nexo-storefront-handoff-v1';
let storage;try{storage=sessionStorage;}catch{}
try{captureQueryHandoff(sessionStorage,'nexo-order-handoff-v1',params,'order',orderHandoff);captureQueryHandoff(sessionStorage,'nexo-storefront-view-v1',params,'view',storefrontView);}catch{}
let handoffError='';
if(location.hash.startsWith('#cart=')){
 try{
  const incoming=parseStorefrontCart(decodeURIComponent(location.hash.slice(6)));
  if(!incoming)throw Error('invalid cart');
  if(!storeCartHandoff(storage,cartKey,incoming,params))throw Error('storage');
  try{history.replaceState(null,'',location.pathname+location.search);}catch{/* Keep the saved cart if history edits are blocked. */}
 }catch{clearCartHandoff(storage,cartKey);handoffError='Pilihan belanja tidak dapat disimpan. Kembali ke katalog atau gunakan keranjang portal.';}
}
const error=params.get('login_error');
if(status){
 status.textContent=handoffError||(error?(Object.hasOwn(loginMessages,error)?loginMessages[error]:'Login gagal. Coba lagi.'):'Masuk untuk mengakses dashboard.');
}
if(error){try{history.replaceState(null,'',location.pathname+location.hash);}catch{/* Login must remain accessible. */}}
// Store storefront handoff before enabling OAuth navigation for checkout/deep links.
const login=document.getElementById('login');if(login)login.hidden=false;
if(window.isSecureContext&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('/portal-sw.js',{scope:'/portal.html'}).catch(()=>{});
 const install=document.getElementById('installPortal');let pending;
 if(install){
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;install.hidden=false;});
  addEventListener('appinstalled',()=>{pending=null;install.hidden=true;});
  install.onclick=async()=>{if(!pending)return;const event=pending;pending=null;install.hidden=true;try{await event.prompt();await event.userChoice;}catch{}};
 }
}
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});

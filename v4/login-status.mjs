const origin='https://nexoraid-v4.nexoraid.workers.dev';
const body=document.body;
async function refresh(){
 const initial=body.dataset.loginState;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const response=await fetch(origin+'/api/login-status',{cache:'no-store',credentials:'omit',signal:controller.signal});
  if(!response.ok)throw Error('status unavailable');
  const value=await response.json();
  if(typeof value.maintenance!=='boolean'||typeof value.login_configured!=='boolean')throw Error('invalid status');
  body.dataset.loginState=value.maintenance?'maintenance':value.login_configured?'ready':'unavailable';
 }catch{body.dataset.loginState=initial==='maintenance'?'maintenance':'unavailable';}
 finally{clearTimeout(timeout);}
}
refresh();
window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});

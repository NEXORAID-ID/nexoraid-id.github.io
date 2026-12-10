const origin='https://nexoraid-v4.nexoraid.workers.dev';
const body=document.body;
function setState(state){document.getElementById('loginAvailability').hidden=state==='ready';document.getElementById('welcome').hidden=state!=='ready';body.dataset.loginState=state;}
let pending=false;
async function refresh(){
 if(pending||document.hidden||navigator.onLine===false)return;
 pending=true;
 const initial=body.dataset.loginState;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const response=await fetch(origin+'/api/login-status',{cache:'no-store',credentials:'omit',signal:controller.signal});
  if(!response.ok)throw Error('status unavailable');
  const value=await response.json();
  if(typeof value.maintenance!=='boolean'||typeof value.login_configured!=='boolean')throw Error('invalid status');
  setState(value.maintenance?'maintenance':value.login_configured?'ready':'unavailable');
 }catch{setState(initial==='maintenance'?'maintenance':'unavailable');}
 finally{clearTimeout(timeout);pending=false;}
}
refresh();
window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});

// A visible login page must recover when maintenance or a transient outage ends.
setInterval(refresh,30000);
window.addEventListener('online',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});

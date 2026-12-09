// Only fixed, anonymous best-effort signals; never capture exception content.
(()=> {
 if(location.origin!=='https://nexoraid-v4.nexoraid.workers.dev')return;
 const sent=new Set();
 function signal(kind){
  if(sent.has(kind)||navigator.onLine===false)return;
  sent.add(kind);
  try{fetch('/api/diagnostics/frontend-'+kind,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true}).catch(()=>{});}catch{}
 }
 window.addEventListener('error',event=>{
  if(event.target===window)signal('js');
  else if(event.target?.tagName==='SCRIPT'){
   try{if(new URL(event.target.src,location.origin).origin===location.origin)signal('script');}catch{}
  }
 },true);
 window.addEventListener('unhandledrejection',()=>signal('promise'));
})();

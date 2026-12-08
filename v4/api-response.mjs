// Additive metadata: preserve payloads, cookies, redirects and binary responses.
export async function serveApi(request,env,handler,report=details=>console.error('nexoraid_request_failed',details)){
 const requestId=crypto.randomUUID();
 let response;
 try{response=await handler(request,env);}catch{
  try{report({method:['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'].includes(request.method)?request.method:'OTHER',request_id:requestId});}catch{/* A diagnostic failure must not break the API response. */}
  response=Response.json({error:'Terjadi kesalahan layanan. Coba kembali.'},{status:500,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
 }
 const headers=new Headers(response.headers);
 headers.set('x-request-id',requestId);
 headers.set('x-api-version','4');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

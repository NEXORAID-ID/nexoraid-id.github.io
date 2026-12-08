export function isD1QuotaFailure(error){
 const message=typeof error?.message==='string'?error.message.slice(0,2048):'';
 return /(?:D1|account)[^\n]{0,300}(?:free tier daily row (?:read|write) limit|daily (?:rows? (?:read|written)|row (?:read|write)) limit)/i.test(message);
}
// Additive metadata: preserve payloads, cookies, redirects and binary responses.
export async function serveApi(request,env,handler,report=details=>console.error('nexoraid_request_failed',details)){
 const requestId=crypto.randomUUID();
 let response;
 try{response=await handler(request,env);}catch(error){
  const quota=isD1QuotaFailure(error);
  try{report({method:['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'].includes(request.method)?request.method:'OTHER',request_id:requestId,...(quota?{reason:'D1_DAILY_QUOTA_EXHAUSTED'}:{})});}catch{/* A diagnostic failure must not break the API response. */}
  response=Response.json(quota?{error:'Layanan database sementara mencapai batas penggunaan harian.',code:'D1_DAILY_QUOTA_EXHAUSTED'}:{error:'Terjadi kesalahan layanan. Coba kembali.'},{status:quota?503:500,headers:{...(quota?{'retry-after':String(Math.max(60,86400-Math.floor(Date.now()/1000)%86400))}:{}),'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
 }
 const headers=new Headers(response.headers);
 headers.set('x-request-id',requestId);
 headers.set('x-api-version','4');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

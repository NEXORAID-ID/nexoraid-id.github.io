const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const error=(message,status=400)=>json({error:message},status);
export async function cashLedger({p,m,user,env,r,readBody}){
 if(p!=='/api/workspace/cash-ledger')return null;
 if(user.role!=='owner')return error('Khusus owner.',403);
 const db=env.DB,t=Math.floor(Date.now()/1000);
 if(m==='POST'){
  const b=await readBody(r),ref=typeof b?.reference==='string'?b.reference.trim():'';
  if(b?.action==='close'){
   if(b.confirmed!==true||!Number.isSafeInteger(b.end_at)||b.end_at<1||b.end_at>=t||ref.length<4||ref.length>80)return error('Waktu tutup, referensi dan konfirmasi owner wajib.');
   const q=`INSERT INTO cash_period_closes(end_at,start_at,incoming,outgoing,closing_balance,movement_count,reference,actor_id,created_at)
   SELECT ?,s.start_at,
   (SELECT COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0) FROM cash_movements WHERE event_at>s.start_at AND event_at<=?),
   (SELECT COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) FROM cash_movements WHERE event_at>s.start_at AND event_at<=?),
   s.amount+(SELECT COALESCE(SUM(delta),0) FROM cash_movements WHERE event_at>s.effective_at AND event_at<=?),
   (SELECT COUNT(*) FROM cash_movements WHERE event_at>s.start_at AND event_at<=?),?,?,?
   FROM (SELECT amount,effective_at,COALESCE((SELECT MAX(end_at) FROM cash_period_closes),effective_at) AS start_at FROM cash_opening WHERE id=1) s WHERE s.start_at<?`;
   try{
    const [x]=await db.batch([db.prepare(q).bind(b.end_at,b.end_at,b.end_at,b.end_at,b.end_at,ref,user.id,t,b.end_at),db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'cash:close',?,? WHERE changes()=1").bind(user.id,String(b.end_at),t)]);
    return x.meta.changes?json({ok:true,end_at:b.end_at},201):error('Saldo awal atau periode tidak valid.',409);
   }catch(e){if(/cash_close_conflict|UNIQUE constraint failed/.test(String(e.message)))return error('Periode bentrok atau referensi transaksi perlu rekonsiliasi.',409);throw e;}
  }
  if(b?.action!==undefined&&b.action!=='opening')return error('Tindakan buku kas tidak dikenal.');
  if(b?.confirmed!==true||!Number.isSafeInteger(b.amount)||b.amount<0||b.amount>999999999999||!Number.isSafeInteger(b.effective_at)||b.effective_at<0||b.effective_at>t||ref.length<4||ref.length>80)return error('Saldo aktual, waktu efektif, referensi dan konfirmasi owner wajib.');
  const [result]=await db.batch([db.prepare('INSERT INTO cash_opening VALUES(1,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(b.amount,b.effective_at,ref,user.id,t),db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'cash:opening','cash-opening',? WHERE changes()=1").bind(user.id,t)]);
  return result.meta.changes?json({ok:true},201):error('Saldo awal sudah ditetapkan; koreksi memerlukan jurnal terpisah.',409);
 }
 if(m!=='GET')return error('Metode tidak diizinkan.',405);
 const params=r?.url?new URL(r.url).searchParams:new URLSearchParams(),page=params.get('page'),raw=params.get('offset');
 if([...params.keys()].some(k=>!['page','offset'].includes(k))||params.getAll('page').length>1||params.getAll('offset').length>1||raw!==null&&(page===null||!/^\d{1,7}$/.test(raw)||Number(raw)>1000000))return error('Cursor buku kas tidak valid.');
 if(page!==null){
  const offset=Number(raw??0),limit=page==='closed'?24:100;
  const queries={
   items:"SELECT id,kind,delta,reference,event_at FROM cash_movements WHERE event_at>COALESCE((SELECT effective_at FROM cash_opening WHERE id=1),0) ORDER BY event_at DESC,id DESC",
   duplicates:"SELECT trim(reference) AS reference,COUNT(*) AS count FROM cash_movements WHERE reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1 ORDER BY count DESC,reference",
   closed:"SELECT * FROM cash_period_closes ORDER BY end_at DESC"
  };
  if(!Object.hasOwn(queries,page))return error('Halaman buku kas tidak valid.');
  const rows=(await db.prepare(queries[page]+" LIMIT ? OFFSET ?").bind(limit+1,offset).all()).results;
  return json({page,items:rows.slice(0,limit),next:rows.length>limit?offset+limit:null});
 }
 // One SQLite statement gives every figure and reconciliation flag the same read snapshot.
 const row=await db.prepare(`WITH opening AS (SELECT amount,effective_at,reference FROM cash_opening WHERE id=1),
 scoped AS (SELECT id,kind,delta,reference,event_at FROM cash_movements WHERE event_at>COALESCE((SELECT effective_at FROM opening),0))
 SELECT (SELECT json_object('amount',amount,'effective_at',effective_at,'reference',reference) FROM opening) AS opening,
 COALESCE(SUM(CASE WHEN delta>0 THEN delta ELSE 0 END),0) AS incoming,
 COALESCE(SUM(CASE WHEN delta<0 THEN -delta ELSE 0 END),0) AS outgoing,
 COALESCE(SUM(delta),0) AS net,
 COUNT(*) AS movement_count,
 COUNT(CASE WHEN reference IS NULL OR length(trim(reference))<4 THEN 1 END) AS missing_reference_count,
 (SELECT json_group_array(json_object('id',id,'kind',kind,'delta',delta,'reference',reference,'event_at',event_at)) FROM (SELECT * FROM scoped ORDER BY event_at DESC,id DESC LIMIT 101)) AS items,
 (SELECT json_group_array(json_object('reference',reference,'count',count)) FROM (SELECT trim(reference) AS reference,COUNT(*) AS count FROM cash_movements WHERE reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1 ORDER BY count DESC,reference LIMIT 101)) AS duplicates,
 (SELECT COUNT(*) FROM (SELECT trim(reference) FROM cash_movements WHERE reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1)) AS duplicate_reference_count,
 (SELECT json_group_array(json_object('end_at',end_at,'start_at',start_at,'incoming',incoming,'outgoing',outgoing,'closing_balance',closing_balance,'movement_count',movement_count,'reference',reference,'actor_id',actor_id,'created_at',created_at)) FROM (SELECT * FROM cash_period_closes ORDER BY end_at DESC LIMIT 25)) AS closed_periods FROM scoped`).first();
 const {opening:rawOpening,items:rawItems,duplicates:rawDuplicates,closed_periods:rawClosed,...sums}=row;
 const opening=JSON.parse(rawOpening),items=JSON.parse(rawItems),duplicates=JSON.parse(rawDuplicates),closed=JSON.parse(rawClosed);
 return json({closed_periods:closed.slice(0,24),opening,...sums,estimated_balance:opening?opening.amount+sums.net:null,items:items.slice(0,100),duplicate_references:duplicates.slice(0,100),next:{items:items.length>100?100:null,duplicates:duplicates.length>100?100:null,closed:closed.length>24?24:null},requires_reconciliation:!opening||duplicates.length>0||sums.missing_reference_count>0});
}

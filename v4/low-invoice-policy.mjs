// SQL marker is created last by the FK-preserving schema candidate. Old schemas remain fail closed.
export const lowInvoiceReadySQL="EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='low_invoice_schema_v31')";
export async function lowInvoiceReady(db){
 try{return (await db.prepare("SELECT "+lowInvoiceReadySQL+" AS ready").first())?.ready===1;}catch{return false;}
}

// Candidate pure calculation only. No accrual, permission or payout side effects.
// An average of 5% is not a default rate. Supply an explicitly approved SKU rate.
export const SELLER_REFERENCE_RATE_BPS=500;
export function quoteSellerSalesCommission({kind,sellingPrice,approvedRateBps}={}){
 if(!['product','non_joki'].includes(kind))return null;
 if(!Number.isSafeInteger(sellingPrice)||sellingPrice<0||sellingPrice>999999999)return null;
 if(!Number.isSafeInteger(approvedRateBps)||approvedRateBps<0||approvedRateBps>10000)return null;
 const numerator=BigInt(sellingPrice)*BigInt(approvedRateBps);
 // Do not invent rounding policy for fractional rupiah.
 if(numerator%10000n!==0n)return null;
 return {sellingPrice,approvedRateBps,commission:Number(numerator/10000n)};
}

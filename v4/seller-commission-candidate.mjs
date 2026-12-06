// Candidate pure calculation only. No accrual, permission or payout side effects.
// Owner approved default 5%; per-SKU override is supplied by the trusted rate resolver.
export const SELLER_DEFAULT_RATE_BPS=500;
export function quoteSellerSalesCommission({kind,sellingPrice,approvedRateBps=SELLER_DEFAULT_RATE_BPS}={}){
 if(!['product','non_joki'].includes(kind))return null;
 if(!Number.isSafeInteger(sellingPrice)||sellingPrice<0||sellingPrice>999999999)return null;
 if(!Number.isSafeInteger(approvedRateBps)||approvedRateBps<0||approvedRateBps>10000)return null;
 const numerator=BigInt(sellingPrice)*BigInt(approvedRateBps);
 // Do not invent rounding policy for fractional rupiah.
 if(numerator%10000n!==0n)return null;
 return {sellingPrice,approvedRateBps,commission:Number(numerator/10000n)};
}

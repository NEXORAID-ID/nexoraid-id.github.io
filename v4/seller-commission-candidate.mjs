// Candidate pure calculation only. No accrual, permission or payout side effects.
// Owner approved default 5%; per-SKU override is supplied by the trusted rate resolver.
export const SELLER_DEFAULT_RATE_BPS=500;
export function quoteSellerSalesCommission({kind,sellingPrice,approvedRateBps=SELLER_DEFAULT_RATE_BPS}={}){
 if(!['product','non_joki'].includes(kind))return null;
 if(!Number.isSafeInteger(sellingPrice)||sellingPrice<0||sellingPrice>999999999)return null;
 if(!Number.isSafeInteger(approvedRateBps)||approvedRateBps<0||approvedRateBps>10000)return null;
 const numerator=BigInt(sellingPrice)*BigInt(approvedRateBps);
 // Owner approved nearest rupiah; positive half-rupiah rounds up.
 return {sellingPrice,approvedRateBps,commission:Number((numerator+5000n)/10000n)};
}

// Recompute retained entitlement from cumulative principal refund, never round each refund independently.
export function sellerRefundCommission({sellingPrice,approvedRateBps=SELLER_DEFAULT_RATE_BPS,cumulativeRefund}={}){
 const original=quoteSellerSalesCommission({kind:'product',sellingPrice,approvedRateBps});
 if(!original||!Number.isSafeInteger(cumulativeRefund)||cumulativeRefund<0||cumulativeRefund>999999999)return null;
 const retainedPrincipal=Math.max(0,sellingPrice-cumulativeRefund);
 const retained=quoteSellerSalesCommission({kind:'product',sellingPrice:retainedPrincipal,approvedRateBps}).commission;
 return {original:original.commission,retainedPrincipal,retained,reduction:original.commission-retained};
}

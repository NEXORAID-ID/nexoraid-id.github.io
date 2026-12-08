// Canonical package prices for 10+ runs already include the full-ten supplement.
export function mabarWorkerBonus(id,quantity=1){
 const m=typeof id==='string'&&id.match(/^gta-heist-mabar-(1|5|10|20|30|40|50|80|100|120|150)$/);
 if(!m||!Number.isSafeInteger(quantity)||quantity<1||quantity>99)return 0;
 return Math.floor(Number(m[1])*quantity/10)*5000;
}
export function mabarQuantityExtra(id,quantity=1){
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>99)return 0;
 return mabarWorkerBonus(id,quantity)-mabarWorkerBonus(id,1)*quantity;
}
export function mabarSettlement({invoice,checkoutFee,bonus,workerPercent=60}){
 if(![invoice,checkoutFee,bonus].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999)||![0,500].includes(checkoutFee)||![40,60].includes(workerPercent)||invoice<=checkoutFee+bonus)throw new RangeError('Invalid settlement');
 const base=invoice-checkoutFee-bonus;
 const worker=bonus+Math.floor(base*workerPercent/100);
 return {gross:invoice,worker_share:worker,owner_share:invoice-worker,base,mabar_bonus:bonus,service_fee:checkoutFee};
}

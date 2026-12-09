export {mabarWorkerBonus,mabarQuantityExtra} from '../../catalog.js';
export function mabarSettlement({invoice,checkoutFee,bonus,workerPercent=60}){
 if(![invoice,checkoutFee,bonus].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999)||![0,500].includes(checkoutFee)||![40,60].includes(workerPercent)||invoice<=checkoutFee+bonus)throw new RangeError('Invalid settlement');
 const base=invoice-checkoutFee-bonus;
 const worker=bonus+Math.round(base*workerPercent/100);
 return {gross:invoice,worker_share:worker,owner_share:invoice-worker,base,mabar_bonus:bonus,service_fee:checkoutFee};
}

export async function mabarPolicyReady(db){try{return (await db.prepare("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='mabar_bonus_policy_v35') AS installed").first())?.installed===1;}catch{return false;}}

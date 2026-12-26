// Preview/reference only. All financial postings use PostgreSQL NUMERIC.
const valid=(...xs)=>xs.every(x=>Number.isFinite(x));
const nonnegative=(...xs)=>valid(...xs)&&xs.every(x=>x>=0);
const positive=(...xs)=>valid(...xs)&&xs.every(x=>x>0);
const safeRatio=(n,d)=>valid(n,d)&&d>0?n/d:null;
const integerCount=(...xs)=>nonnegative(...xs)&&xs.every(Number.isSafeInteger);
export const roundPondLiters=(diameter,depth)=>positive(diameter,depth)?Math.PI*(diameter/2)**2*depth*1000:null;
export const rectangularPondLiters=(l,w,h)=>positive(l,w,h)?l*w*h*1000:null;
export const abw=(g,n)=>positive(g,n)&&Number.isSafeInteger(n)?g/n:null;
export const population=({stocked=0,inbound=0,outbound=0,mortality=0,harvest=0,adjustment=0})=>{
 if(!integerCount(stocked,inbound,outbound,mortality,harvest)||!Number.isSafeInteger(adjustment))return null;
 const n=stocked+inbound-outbound-mortality-harvest+adjustment;
 return Number.isSafeInteger(n)&&n>=0?n:null;
};
export const biomass=(n,g)=>integerCount(n)&&positive(g)?n*g/1000:null;
export const sr=({alive,harvested=0,externalOut=0,stocked,externalIn=0})=>integerCount(alive,harvested,externalOut,stocked,externalIn)&&stocked+externalIn>0?100*(alive+harvested+externalOut)/(stocked+externalIn):null;
export const fcr=({feed,start,end,harvest=0,inbound=0,outbound=0})=>nonnegative(feed,start,end,harvest,inbound,outbound)?safeRatio(feed,end+harvest+outbound-start-inbound):null;
export const adg=(start,end,days)=>positive(start,end,days)?(end-start)/days:null;
export const sgr=(start,end,days)=>positive(start,end,days)?100*Math.log(end/start)/days:null;
export const feedingDaily=(kg,rate)=>nonnegative(kg,rate)?kg*rate/100:null;
export const sizePerKg=g=>positive(g)?1000/g:null;
export const projectHarvest=(n,survival,targetSize)=>integerCount(n)&&nonnegative(survival)&&survival<=100&&positive(targetSize)?n*survival/100/targetSize:null;
export const hpp=(cost,kg)=>nonnegative(cost)&&positive(kg)?cost/kg:null;
export const margin=(profit,revenue)=>valid(profit,revenue)&&revenue>0?100*profit/revenue:null;
export const roi=(profit,cost)=>valid(profit,cost)&&cost>0?100*profit/cost:null;
// Inventory demo uses integer cents and integer micro-units; BigInt exact arithmetic.
const divRound=(n,d)=>(n+d/2n)/d;
export function issueMWA(qtyMicro,valueCents,issueMicro){
 if(typeof qtyMicro!=='bigint'||typeof valueCents!=='bigint'||typeof issueMicro!=='bigint'||qtyMicro<=0n||valueCents<0n||issueMicro<=0n||issueMicro>qtyMicro)throw new RangeError('INVALID_STOCK');
 const cost=issueMicro===qtyMicro?valueCents:divRound(valueCents*issueMicro,qtyMicro);
 return {remainingQty:qtyMicro-issueMicro,remainingValue:valueCents-cost,cost};
}
export function allocateCents(total,weights){
 if(typeof total!=='bigint'||total<0n||!Array.isArray(weights)||weights.length===0||weights.some(x=>typeof x!=='bigint'||x<0n))throw new RangeError('INVALID_ALLOCATION');
 const sum=weights.reduce((a,b)=>a+b,0n);
 if(sum===0n)throw new RangeError('ZERO_WEIGHT');
 // Largest-remainder apportionment prevents negative allocations, exact sum, stable index ties.
 const result=weights.map(w=>total*w/sum);
 let remainder=total-result.reduce((a,b)=>a+b,0n);
 const sort=weights.map((w,i)=>({i,r:total*w%sum})).sort((a,b)=>a.r===b.r?a.i-b.i:a.r>b.r?-1:1);
 for (let k=0;remainder>0n;k++,remainder--) result[sort[k].i]++;
 return result;
}

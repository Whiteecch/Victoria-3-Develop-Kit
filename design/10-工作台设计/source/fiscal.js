// Estimate a weekly treasury flow without changing market prices or building profit.
// Tax collection represents the covered share, so households retain uncollected tax.
function calculateFiscal(s,result){
 const tax=s.tax||{};
 const fraction=v=>Number.isFinite(v)?Math.min(100,Math.max(0,v))/100:1;
 const collection=fraction(tax.collection),payout=fraction(tax.payout);
 const law=fiscalConfig.laws.find(x=>x.id===tax.law);
 const rates={income:0,dividend:0,land:0,poll:0,consumption:0,...law?.levels[(tax.level??3)-1]};
 const taxed=new Set(tax.goods||[]),landPayers=new Set(fiscalConfig.landPayers);
 const buildings=new Map(),goods=new Map();
 const totals={workers:0,peasants:0,payers:0,wages:0,dividends:0,income:0,dividend:0,land:0,poll:0};
 for(const [id,b] of result.buildings){
  const entry=result.entries.get(id);
  const workers=b.workers,wages=b.wages;
  // Only distributable positive operating profit enters household income.
  // Losses and retained profits are not household wages or negative dividends.
  const dividends=Math.max(0,b.profit??0)*payout;
  let positions=0,agricultural=0,enslaved=0;
  for(const r of entry?.definition?.rows||[]){
   if(r.role!=='岗位'||!(r.q>0))continue;
   positions+=r.q;
   if(landPayers.has(r.g))agricultural+=r.q;
   if(r.g==='pop_types:slaves')enslaved+=r.q
  }
  // Each occupation is staffed in proportion to its share of the recipe's jobs.
  const peasants=positions?workers*agricultural/positions:0;
  const payers=positions?workers*Math.max(0,positions-agricultural-enslaved)/positions:workers;
  const income=wages*rates.income*collection,dividend=dividends*rates.dividend*collection;
  const poll=payers*rates.poll*collection/52,land=peasants*rates.land*collection/52;
  const row={workers,peasants,payers,wages,dividends,income,dividend,poll,land,total:income+dividend+poll+land};
  buildings.set(id,row);
  for(const key in totals)totals[key]+=row[key]
 }
 // Keep even zero-demand goods so another wealth level can price its own basket.
 // The buyer pays the market price plus this levy. Factories never pay it on inputs.
 let consumption=0;
 for(const [id,g] of result.goods){
  const rate=taxed.has(id)?rates.consumption*collection:0;
  const base=(g.price??0)*(g.household||0),amount=base*rate;
  goods.set(id,{base,rate,tax:amount});
  consumption+=amount
 }
 const direct=totals.income+totals.dividend+totals.poll+totals.land;
 const gross=totals.wages+totals.dividends;
 return {...totals,total:direct+consumption,direct,consumption,gross,disposable:gross-direct,
  rates,buildings,goods}
}

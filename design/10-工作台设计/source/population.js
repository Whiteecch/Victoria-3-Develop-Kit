// Approximate a weekly market basket using the merged wealth package and the
// current draft. NPops.POP_SIZE_PACKAGE = 10000, DEPENDENT_CONSUMPTION_RATIO
// = 0.5, WORKING_ADULT_RATIO_BASE = 0.25 in the local base game snapshot.
const basketAmount=n=>Number.isFinite(+n)?Math.max(0,+n):0;
const basketValue=(table,k)=>table instanceof Map?table.get(k):table?.[k];
function populationDemand(pop,wealth,workPct=25,supply=null,options={}){
 const people=Math.floor(basketAmount(pop));
 const workers=Math.floor(people*Math.min(100,basketAmount(workPct))/100);
 const packages=(workers+(people-workers)*0.5)/10000;
 const level=Math.min(99,Math.max(1,Math.round(basketAmount(wealth))));
 const orders=new Map(),groups=[];
 let budget=0,unassigned=0;
 // v.总量 is the vanilla total. Sum the individual lines to include mod and
 // user changes, including the added entertainment category.
 if(packages)for(const [need,amount] of get('buy_packages:wealth_'+level).budget||[]){
  const amountAtBase=packages*basketAmount(amount);
  if(!amountAtBase)continue;
  const group=populationNeed(need,amountAtBase,supply,options);
  groups.push(group);
  budget+=group.budget;
  unassigned+=group.unassigned;
  for(const {good,q} of group.items)if(q)orders.set(good,(orders.get(good)||0)+q)
 }
 return pricePopulation({workers,orders,budget,unassigned,groups,packages})
}

// Shares refer to the need's base-price budget. Only quantities have physical
// units. A higher retail price can shift shares and also raise actual spending.
function populationNeed(need,budget,supply,options){
 const preferenceRow=basketValue(options.preferences,need);
 const elasticity=basketAmount(options.elasticity??1);
 const items=(get(need).needs||[]).map(([good,weight,min,max])=>{
  const x={good,weight:basketAmount(weight??1),min:basketAmount(min),max:Math.min(1,basketAmount(max??1)),
   supply:basketAmount(basketValue(supply,good)),preference:basketAmount(basketValue(preferenceRow,good)??1),
   base:basketAmount(get(good).p),before:0,share:0,q:0};
  priceNeedItem(x,options.prices,options.taxRates);
  return x
 });
 const group={need,budget,items,unassigned:0};
 const rest=1-items.reduce((sum,x)=>sum+x.min,0);
 if(rest < -1e-12||items.some(x=>x.min>x.max)){
  group.unassigned=budget;
  return group
 }
 // Reference: relative weights alone subject to the same share constraints.
 // The elasticity term is a planning assumption, not a game-engine formula.
 for(const baseline of [true,false]){
  const pool=items.map(x=>{
   const relative=x.unitPrice>0&&x.base>0?x.base/x.unitPrice:1;
   const shift=(x.supply||1)*x.preference*Math.pow(relative,elasticity);
   return {item:x,share:x.min,cap:x.max,weight:baseline?x.weight:basketAmount(x.weight*shift),stocked:!baseline&&x.supply>0}
  });
  let left=rest;
  for(const stocked of [true,false]){
   if(left<=1e-12)break;
   left=allocateNeedShares(pool.filter(x=>x.stocked===stocked&&x.weight>0&&x.share<x.cap),left)
  }
  for(const {item,share} of pool)item[baseline?'before':'share']=share;
  if(!baseline&&left>1e-12)group.unassigned+=budget*left
 }
 for(const x of items){
  if(x.base)x.q=budget*x.share/x.base;
  else group.unassigned+=budget*x.share
 }
 return group
}

function priceNeedItem(x,prices,taxRates){
 const quote=basketValue(prices,x.good),levy=basketValue(taxRates,x.good);
 x.price=basketAmount(quote?.price??quote??x.base);
 x.rate=basketAmount(levy?.rate??levy);
 x.unitPrice=x.price*(1+x.rate)
}
// After the last price iteration, value the exact same orders at the clearing
// prices. Do not allocate new quantities after fiscal and market settlement.
function pricePopulation(pop,prices,taxRates){
 pop.spending=pop.tax=0;
 for(const group of pop.groups){
  group.spending=group.tax=0;
  for(const x of group.items){
   if(prices||taxRates)priceNeedItem(x,prices,taxRates);
   x.spending=x.q*x.price;
   x.tax=x.spending*x.rate;
   x.cost=x.spending+x.tax;
   group.spending+=x.spending;
   group.tax+=x.tax
  }
  group.cost=group.spending+group.tax;
  pop.spending+=group.spending;
  pop.tax+=group.tax
 }
 pop.cost=pop.spending+pop.tax;
 return pop
}

// Solve share = clamp(weight × scale, minimum, maximum) without favoring the
// first item. Each pass fixes at least one bound, or finishes the allocation.
function allocateNeedShares(pool,extra){
 if(!pool.length)return extra;
 let target=extra+pool.reduce((sum,x)=>sum+x.share,0);
 while(pool.length){
  const weights=pool.reduce((sum,x)=>sum+x.weight,0);
  let sum=0;
  for(const x of pool){
   x.raw=target*(x.weight/weights);
   x.next=Math.max(x.share,Math.min(x.cap,x.raw));
   sum+=x.next
  }
  if(Math.abs(sum-target)<=1e-12){
   for(const x of pool)x.share=x.next;
   return 0
  }
  const fixMin=sum>target;
  pool=pool.filter(x=>{
   if(fixMin?x.raw>x.share:x.raw<x.cap)return true;
   x.share=x.next;
   target-=x.share;
   return false
  })
 }
 return Math.max(0,target)
}

// A one-week affordability test at fixed supply, prices and household income.
// Reuse one retail cost per £1 of base budget for each need. A different wealth
// level changes the mix of needs, but does not itself reprice the market.
function calculateLiving(s,result){
 const fiscal=result.fiscal||{},prices=result.goods,taxRates=fiscal.goods;
 const options={prices,taxRates,preferences:s.preferences,elasticity:s.elasticity};
 const pop=result.pop?.groups?pricePopulation(result.pop,prices,taxRates):
  populationDemand(s.pop,s.wealth,s.workPct,result.supply,options);
 const current=s.wealth,income=Number.isFinite(fiscal.disposable)?fiscal.disposable:null;
 const living={current,income,affordable:null,cost:null,balance:null,ratio:null,pressure:'无法估算',
  lowerCost:null,nextCost:null,levels:[],reason:''};
 if(!pop.packages){
  living.reason='没有居民';
  return living
 }
 const costPerPound=new Map();
 for(const g of pop.groups)costPerPound.set(g.need,g.unassigned?null:g.cost/g.budget);
 function priceLevel(level){
  if(level===current)return pop.unassigned||!pop.budget?null:pop.cost;
  let total=0;
  for(const [need,amount] of get('buy_packages:wealth_'+level).budget||[]){
   if(!(amount>0))continue;
   if(!costPerPound.has(need)){
    const g=populationNeed(need,1,result.supply,options);
    costPerPound.set(need,g.unassigned?null:g.items.reduce((sum,x)=>sum+x.q*x.unitPrice,0))
   }
   const price=costPerPound.get(need);
   if(price==null)return null;
   total+=amount*price
  }
  return total>0?total*pop.packages:null
 }
 // Draft budgets can be non-monotonic. Test every level instead of inferring
 // that all levels above the first unaffordable one also exceed income.
 let highest=0,unknown=0;
 for(let level=1;level<=99;level++){
  const cost=priceLevel(level);
  living.levels.push({level,cost});
  if(cost==null)unknown=level;
  else if(income!=null&&cost<=income+1e-12*Math.max(1,cost))highest=level
 }
 const cost=living.cost=living.levels[current-1].cost;
 living.lowerCost=living.levels[current-2]?.cost??null;
 living.nextCost=living.levels[current]?.cost??null;
 if(cost==null)living.reason='当前消费包缺少有效预算、份额或基价';
 else if(income==null)living.reason='缺少可支配收入';
 else{
  if(unknown>highest)living.reason='更高财富档存在无法定价的消费包';
  else living.affordable=highest;
  living.balance=income-cost;
  living.ratio=cost>0?income/cost:null;
  // NPops.WEALTH_PROGRESS_ACCEPTABLE_DEFICIT / WANTED_BUFFER. This indicates
  // pressure only, not a predicted date or a promise of a full level change.
  living.pressure=income<cost*.98?'下降':income>cost*1.02?'上升':'持平'
 }
 return living
}

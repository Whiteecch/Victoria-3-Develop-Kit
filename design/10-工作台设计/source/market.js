// One national market, one week. See NEconomy in 03-原版/12-系统规则与计算.
// Price range ±75%, with either side reaching the limit at a 2:1 order ratio.
function marketQuote(basePrice,buy,sell){
 if(!Number.isFinite(basePrice))return null;
 if(basePrice<=0||buy===sell)return Math.max(0,basePrice);
 const side=Math.min(buy,sell);
 const gap=side>0?(buy-sell)/side:Math.sign(buy-sell);
 return Math.max(1,basePrice*(1+.75*Math.max(-1,Math.min(1,gap))))
}
function runMarket(lines,orders=new Map(),external=new Map(),options={}){
 const goods=new Map(),buildings=new Map(),unpriced=new Set();
 const total={jobs:0,workers:0,input:0,output:0,wages:0,profit:0};
 const nonnegative=v=>Number.isFinite(v)&&v>0?v:0;
 const add=(a,b)=>a==null||b==null?null:a+b;
 for(const g of byType('goods')){
  const p=get(g).p,trade=external.get(g);
  const base=Number.isFinite(p)&&p>=0?p:null;
  goods.set(g,{base,price:base,buy:0,sell:0,produced:0,consumed:0,household:nonnegative(orders.get(g)),
   external:Number.isFinite(trade)?trade:0,balance:0,shortage:0})
 }
 const plants=lines.map(({id,levels,rows,wage})=>{
  const b={jobs:0,workers:0,input:0,output:0,wages:0,profit:0,scale:0,shortage:0,flows:[]};
  const recipe=[];
  for(const r of rows){
   const q=nonnegative(r.final===undefined?r.q:r.final)*nonnegative(levels);
   if(!q)continue;
   if(r.role==='岗位'){b.jobs+=q;continue}
   if(!goods.has(r.g)||!['投入','产出'].includes(r.role))continue;
   recipe.push({market:goods.get(r.g),input:r.role==='投入',full:q});
   b.flows.push({g:r.g,role:r.role,q:0})
  }
  total.jobs+=b.jobs;
  buildings.set(id,b);
  return {b,recipe,wage:nonnegative(wage),staffing:levels>0?1:0}
 });
 // No hiring order bias. Missing inputs reduce throughput, not employment.
 const share=total.jobs&&options.workers!=null?Math.min(1,Math.max(0,options.workers)/total.jobs):1;
 for(const plant of plants){
  const b=plant.b;
  if(b.jobs)plant.staffing=share;
  b.scale=plant.staffing;
  b.workers=b.jobs*plant.staffing;
  b.wages=b.workers*plant.wage
 }
 function collect(){
  for(const a of goods.values())a.consumed=a.produced=0;
  for(const {b,recipe} of plants)for(const item of recipe){
   if(item.input)item.market.consumed+=item.full*b.scale;
   else item.market.produced+=item.full*b.scale
  }
  for(const a of goods.values()){
   a.buy=a.household+a.consumed+Math.max(0,-a.external);
   a.sell=a.produced+Math.max(0,a.external);
   a.balance=a.sell-a.buy;
   // Static approximation to a prolonged shortage, not the weekly penalty ramp.
   a.shortage=options.shortages&&a.buy>0?Math.max(0,.5-a.sell/a.buy):0
  }
 }
 collect();
 if(options.shortages){
  // Solve all bottlenecks together. Damping prevents feedback between suppliers
  // and consumers from flipping the result on each pass through a cycle.
  for(let pass=0;pass<96;pass++){
   let maxDelta=0;
   for(const {b,recipe,staffing} of plants){
    if(!staffing)continue;
    let worst=0;
    for(const item of recipe)if(item.input)worst=Math.max(worst,item.market.shortage);
    const delta=worst-b.shortage;
    maxDelta=Math.max(maxDelta,Math.abs(delta));
    b.shortage=Math.abs(delta)<1e-11?worst:b.shortage+delta*.5;
    b.scale=staffing*(1-b.shortage)
   }
   collect();
   if(maxDelta<1e-11)break
  }
 }
 for(const [g,a] of goods){
  if(options.dynamic!==false&&g!=='goods:gold')a.price=marketQuote(a.base,a.buy,a.sell);
  if(a.price==null&&(a.buy||a.sell))unpriced.add(g)
 }
 for(const {b,recipe} of plants){
  for(const [i,item] of recipe.entries()){
   const q=b.flows[i].q=item.full*b.scale;
   const amount=item.market.price==null&&q?null:q*item.market.price;
   if(item.input)b.input=add(b.input,amount);
   else b.output=add(b.output,amount)
  }
  b.profit=b.input==null||b.output==null?null:b.output-b.input-b.wages;
  for(const field of ['workers','wages','input','output','profit'])total[field]=add(total[field],b[field])
 }
 return {goods,buildings,total,unpriced:[...unpriced]}
}

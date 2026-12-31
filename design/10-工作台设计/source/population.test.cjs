/* Run node source/population.test.cjs after building the workbench. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const page=fs.readFileSync(path.join(__dirname,'..','工作台原型.html'),'utf8');
const payload=page.match(/id="dataset"[^>]*>([^<]+)<\/script>/)[1];
const [,db]=JSON.parse(zlib.gunzipSync(Buffer.from(payload,'base64')));
const draft={},get=k=>({...db[k],...draft[k]});
const script=fs.readFileSync(path.join(__dirname,'population.js'),'utf8');
const [demand,living]=new Function('get',script+';return [populationDemand,calculateLiving]')(get);
function close(a,b){
 assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' ≠ '+b)
}
const spend=(d,k)=>(d.orders.get(k)||0)*get(k).p;
const empty=demand(0,20);
assert.equal(empty.workers,0);assert.equal(empty.budget,0);assert.equal(empty.orders.size,0);
const typical=demand(10000,10);
assert.equal(typical.workers,2500);
close(typical.budget,356*0.625);
// The entertainment need also buys services. Its first minimum is 0.2.
close(spend(typical,'goods:services'),(23+0.8*0.1/5.1)*0.625);
close(demand(10000,1,0).budget,151/2);
close(demand(10000,1,100).budget,151);
close(demand(10000,20,100).budget,973);
const stocked=new Map([['goods:grain',5],['goods:wood',20],['goods:services',4]]);
const level1=demand(10000,1,100,stocked);
close(spend(level1,'goods:grain'),90*0.9);
close(spend(level1,'goods:water'),90*0.1);
close(spend(level1,'goods:wood'),15*0.5);
for(let level=1;level<=99;level++){
 for(const market of [null,new Map(),stocked]){
  const d=demand(1250000,level,28,market);
  assert.equal(d.workers,350000);
  assert.ok(d.budget>0);assert.equal(d.unassigned,0);
  let sum=0;
  for(const [k,q] of d.orders){
   assert.ok(q>0&&Number.isFinite(q)&&get(k).p>0);
   sum+=spend(d,k)
  }
  close(sum,d.budget);
  close(d.budget,d.cost);
  for(const group of d.groups){
   close(group.items.reduce((t,x)=>t+x.before,0),1);
   close(group.items.reduce((t,x)=>t+x.share,0),1);
   close(group.items.reduce((t,x)=>t+x.base*x.q,0),group.budget);
   for(const item of group.items){
    assert.ok(item.min<=item.share&&item.share<=item.max);
    if(!market?.size)close(item.before,item.share)
   }
  }
 }
}
const state={pop:10000,wealth:10,workPct:25};
const incomeTest=disposable=>living(state,{pop:typical,goods:new Map(),fiscal:{disposable}});
const stable=incomeTest(222.5);
assert.equal(stable.current,10);assert.equal(stable.affordable,10);
assert.equal(stable.pressure,'持平');close(stable.cost,222.5);
close(stable.balance,0);close(stable.ratio,1);assert.equal(stable.levels.length,99);
close(stable.nextCost,demand(10000,11).cost);
close(stable.lowerCost,demand(10000,9).cost);
assert.equal(incomeTest(222.5*0.98).pressure,'持平');
assert.equal(incomeTest(222.5*1.02).pressure,'持平');
assert.equal(incomeTest(222.5*0.97).pressure,'下降');
assert.equal(incomeTest(222.5*1.03).pressure,'上升');
assert.equal(incomeTest(-123).affordable,0);
assert.equal(incomeTest(1e10).affordable,99);
assert.equal(incomeTest(null).affordable,null);
assert.equal(living({...state,pop:0},{pop:empty,fiscal:{disposable:0}}).affordable,null);
// Reprice one shared good in multiple needs and apply sales tax exactly once.
const services='goods:services';
const beforeQty=typical.orders.get(services);
const prices=new Map([[services,{price:1.25*get(services).p}]]);
const taxRates=new Map([[services,{rate:0.2}]]);
const adjusted=living(state,{pop:typical,goods:prices,fiscal:{goods:taxRates,disposable:222.5}});
close(typical.orders.get(services),beforeQty);
close(typical.tax,beforeQty*get(services).p*1.25*0.2);
close(typical.cost,typical.budget+beforeQty*get(services).p*0.5);
close(adjusted.cost,typical.cost);close(adjusted.balance,222.5-adjusted.cost);
assert.equal(adjusted.pressure,'下降');
// Reusing group prices for other wealth levels must match rebuilding each basket.
const supply=new Map(),quotes=new Map(),levies=new Map();
for(const [i,k] of Object.keys(db).filter(k=>k.startsWith('goods:')).entries()){
 supply.set(k,i%7);
 quotes.set(k,{price:get(k).p*(0.25+i%7*0.25)});
 levies.set(k,{rate:i%3*0.1})
}
const opts={prices:quotes,taxRates:levies,elasticity:1.3};
const revised=level=>demand(10000,level,25,supply,opts);
const revisedLiving=living({...state,elasticity:opts.elasticity},{pop:revised(10),supply,goods:quotes,fiscal:{goods:levies,disposable:300}});
for(const row of revisedLiving.levels)close(row.cost,revised(row.level).cost);
// A draft can change later budgets non-monotonically.
draft['buy_packages:wealth_99']={budget:[['pop_needs:popneed_services',1]]};
assert.equal(incomeTest(2).affordable,99);
delete draft['buy_packages:wealth_99'];
const key='pop_needs:popneed_basic_food';
draft['buy_packages:wealth_1']={budget:[[key,100]]};
const grain='goods:grain',fish='goods:fish',meat='goods:meat';
draft[key]={needs:[[grain,1,0,1],[fish,1,0,1]]};
const basket=(options,supply)=>demand(10000,1,100,supply,options).groups[0];
const expensive={prices:new Map([[grain,1.75*get(grain).p],[fish,0.25*get(fish).p]])};
const tradeoff=basket(expensive);
close(tradeoff.items[0].before,0.5);close(tradeoff.items[0].share,0.125);
close(tradeoff.items[1].share,0.875);close(tradeoff.cost,43.75);
close(basket({...expensive,elasticity:0}).items[0].share,0.5);
const favored={preferences:{[key]:{[grain]:7}}};
close(basket({...expensive,...favored}).items[0].share,0.5);
close(basket(favored,new Map([[grain,1],[fish,7]])).items[0].share,0.5);
const taxShift=basket({taxRates:new Map([[grain,0.25]])});
close(taxShift.items[0].share,4/9);close(taxShift.tax,100/9);
close(taxShift.items[0].unitPrice,1.25*get(grain).p);
close(taxShift.cost,100+100/9);
const noChosen=basket({preferences:{[key]:{[grain]:0,[fish]:0}}});
close(noChosen.unassigned,100);assert.equal(noChosen.cost,0);
draft[key]={needs:[[grain,1,0,0.25],[fish,1,0.5,1],[meat,2,0,1]]};
const edited=()=>demand(10000,1,100);
close(spend(edited(),grain),50/3);close(spend(edited(),fish),50);close(spend(edited(),meat),100/3);
draft[grain]={p:1};
close(edited().orders.get(grain),50/3);
draft[grain]={p:0};
close(edited().unassigned,50/3);
assert.ok(!edited().orders.has(grain));
draft[key]={needs:[[fish,1,0,0.3],[meat,2,0,0.4]]};
close(edited().unassigned,30);
draft[key]={needs:[[fish,1,0.8,1],[meat,2,0.8,1]]};
close(edited().unassigned,100);assert.equal(edited().orders.size,0);
const incomplete=living({...state,wealth:1},{pop:edited(),fiscal:{disposable:300}});
assert.equal(incomplete.affordable,null);assert.equal(incomplete.pressure,'无法估算');
console.log('99 档财富、劳动力、消费替代与上下限、消费税重估、草稿联动和生活水平压力均通过。');

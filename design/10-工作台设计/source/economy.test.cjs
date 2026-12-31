/* Run node source/economy.test.cjs after building the offline workbench. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const read=file=>fs.readFileSync(path.resolve(__dirname,file),'utf8');
const data=read('../工作台原型.html').match(/id="dataset"[^>]*>([^<]+)<\/script>/)[1];
const dataset=JSON.parse(zlib.gunzipSync(Buffer.from(data,'base64')));
assert.ok(dataset.length>=7,'请先重建含财政和基础设施数据的工作台');
const {labResearch,labNewScenario,labCalculate,labValidate,economyDefaults,economySnapshot,
       get,tree,draft,rebuild,fiscalConfig}=new Function('dataset','location',[
 read('technology.js').split('Object.assign(P,')[0],
 read('production.js').split('function trialHtml')[0],
 read('population.js'),read('market.js'),read('fiscal.js'),read('infra.js'),read('economy.js'),read('scenario.js'),
 read('app.js').split('function notify(')[0],
 '[kinds,db,rel,baseTree,countryBuffs,fiscalConfig,infraConfig]=dataset',
 'normalizeBase();rebuild()',
 'return {labResearch,labNewScenario,labCalculate,labValidate,economyDefaults,economySnapshot,get,tree,draft,rebuild,fiscalConfig}'
].join(';\n'))(dataset,{pathname:'/'});
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' ≠ '+b);
const solve=s=>labCalculate(labValidate(s));
const line=(id,n=1,pm={})=>({id,n,pm});
const studied=(...ids)=>[...labResearch(ids)];
const tax=(law,goods=[],extra={})=>({...economyDefaults().tax,law:'laws:law_'+law+'_taxation',goods,...extra});
const grain='goods:grain',fish='goods:fish',food='pop_needs:popneed_basic_food';
const iron='buildings:building_iron_mine',rail='buildings:building_railway';
const group=(r,key)=>r.pop.groups.find(g=>g.need===key);
const item=(r,k)=>group(r,food).items.find(x=>x.good===k);
const basic={...labNewScenario(false),pop:100000,wealth:10,trade:{[grain]:40,[fish]:35}};

function audit(s){
 const snapshot=structuredClone(s);
 const result=solve(s);
 assert.deepEqual(s,snapshot);
 const {pop,goods,fiscal,living}=result;
 const expected=new Map();
 let budget=0,spending=0,consumption=0;
 for(const g of pop.groups){
  let base=0,cost=0,levy=0;
  for(const x of g.items){
   const market=goods.get(x.good),rate=fiscal.goods.get(x.good).rate;
   close(x.unitPrice,market.price*(1+rate));
   close(x.q*x.base,g.budget*x.share);
   assert.ok(x.share>=x.min-1e-8&&x.share<=x.max+1e-8);
   base+=x.base*x.q;
   cost+=x.q*market.price;
   levy+=x.q*market.price*rate;
   expected.set(x.good,(expected.get(x.good)||0)+x.q)
  }
  close(base+g.unassigned,g.budget);
  close(cost,g.spending);
  close(levy,g.tax);
  close(cost+levy,g.cost);
  budget+=base;spending+=cost;consumption+=levy
 }
 for(const [id,g] of goods){
  close(g.household,expected.get(id)||0);
  close(g.balance,g.produced+g.external-g.consumed-g.household);
  close(fiscal.goods.get(id).tax,g.household*g.price*fiscal.goods.get(id).rate)
 }
 close(pop.budget,budget+pop.unassigned);
 close(pop.spending,spending);
 close(result.spending,spending);
 close(pop.tax,consumption);
 close(pop.cost,spending+consumption);
 close(fiscal.consumption,consumption);
 close(fiscal.direct,fiscal.income+fiscal.dividend+fiscal.poll+fiscal.land);
 close(fiscal.direct,[...fiscal.buildings.values()].reduce((sum,b)=>sum+b.total,0));
 close(fiscal.total,fiscal.direct+consumption);
 close(fiscal.disposable,fiscal.gross-fiscal.direct);
 close(living.income,fiscal.disposable);
 if(s.pop&&pop.unassigned===0){
  close(living.cost,pop.cost);
  close(living.balance,fiscal.gross-fiscal.total-spending);
  assert.equal(living.levels.length,99);
  assert.equal(living.affordable,Math.max(0,...living.levels.filter(a=>a.cost!=null&&a.cost<=living.income+1e-8).map(a=>a.level)))
 }
 return result
}

// Identical supply, different prices: compare baseline, equilibrium and taxed
// purchases. A disabled price response must retain the same physical basket.
const fixed=audit({...basic,dynamic:false});
const market=audit(basic);
const taxed=audit({...basic,tax:tax('consumption_based',[grain])});
assert.ok(market.settled&&taxed.settled&&market.passes>1);
assert.ok(item(market,grain).unitPrice<item(market,fish).unitPrice);
assert.ok(item(market,grain).share>item(fixed,grain).share);
assert.ok(item(taxed,grain).share<item(market,grain).share);
assert.ok(item(taxed,fish).share>item(market,fish).share);
close(item(taxed,grain).rate,.25);
close(item(taxed,fish).rate,0);
close(item(audit({...basic,elasticity:0}),grain).share,item(fixed,grain).share);
const preferred=audit({...basic,preferences:{[food]:{[grain]:0}}});
close(item(preferred,grain).q,0);
close(item(preferred,fish).share,.9);
for(const wealth of [1,8,12,23,35,60,90,99]){
 audit({...basic,wealth,elasticity:3,tax:tax('land_based',[grain,'goods:services','goods:water'])})
}

// A policy's prerequisites must actually be researched. Queueing a goal does
// not activate its income tax or change the price paid by residents.
const demo=labNewScenario(),egalitarianism='technologies:egalitarianism';
const policy={...demo,tax:tax('proportional',[grain,'goods:services'])};
const locked=audit({...policy,queue:[egalitarianism]});
assert.ok(locked.taxLocks.includes(egalitarianism));
close(locked.fiscal.total,0);
close(item(locked,grain).rate,0);
const supported={...policy,techs:studied(...demo.techs,egalitarianism)};
const enacted=audit(supported);
assert.deepEqual(enacted.taxLocks,[]);
assert.ok(enacted.fiscal.dividend>0&&enacted.fiscal.consumption>0);
close(enacted.fiscal.income,enacted.total.wages*.2);
close(item(enacted,grain).rate,.25);
const half=audit({...supported,tax:{...policy.tax,collection:50,payout:50}});
close(half.fiscal.income,half.total.wages*.1);
close(half.fiscal.dividends,[...half.buildings.values()].reduce((sum,b)=>sum+Math.max(0,b.profit)*.5,0));
close(half.fiscal.dividend,half.fiscal.dividends*.05);
close(item(half,grain).rate,.125);
for(const law of fiscalConfig.laws){
 const r=audit({...demo,techs:studied(...demo.techs,...law.techs),tax:{...policy.tax,law:law.id}});
 assert.equal(r.taxLocks.length,0);
 close(r.fiscal.income,r.total.wages*law.levels[2].income);
 close(r.fiscal.dividend,r.fiscal.dividends*law.levels[2].dividend);
 close(r.fiscal.land,r.fiscal.peasants*law.levels[2].land/52);
 close(r.fiscal.poll,r.fiscal.payers*law.levels[2].poll/52)
}

// Two steam railways have 10 fixed and 50 employment-dependent infrastructure.
// Cut available labor in half, remove research, then impose missing inputs.
const steam='production_methods:pm_steam_trains';
const baseGroup=tree[rail].find(g=>tree[g].includes(steam));
const transit={...labNewScenario(false),dynamic:false,shortages:false,
 techs:studied('technologies:railways','technologies:steel_railway_cars','technologies:shaft_mining'),
 lines:[line(iron,10),line(rail,2,{[baseGroup]:steam})]};
const full=audit(transit);
const railRow=r=>r.infra.rows.find(x=>x.id===rail);
close(railRow(full).fixed,10);close(railRow(full).staffed,50);
close(full.infra.used,20);close(full.infra.balance,43);close(full.infra.access,1);
const scarce=audit({...transit,pop:full.total.jobs*2,workPct:25});
close(railRow(scarce).fixed,10);close(railRow(scarce).staffed,25);
close(scarce.infra.used,20);
const unresearched=audit({...transit,techs:studied('technologies:shaft_mining')});
close(railRow(unresearched).supply,0);
close(unresearched.infra.balance,-17);
close(unresearched.infra.access,3/20);
const shortage=audit({...transit,shortages:true});
close(shortage.buildings.get(rail).shortage,.5);
close(shortage.goods.get('goods:transportation').produced,full.goods.get('goods:transportation').produced*.5);
close(shortage.total.wages,full.total.wages);
assert.ok(shortage.fiscal.dividends<full.fiscal.dividends);
const zero=audit({...transit,pop:0});
close(zero.total.workers,0);close(zero.fiscal.total,0);
assert.equal(zero.living.affordable,null);

// Historical scenarios and baselines predate the new analysis fields.
const legacy=structuredClone(demo);
for(const key of [...Object.keys(economyDefaults()),'queue'])delete legacy[key];
legacy.baseline={totals:[null,0,0,0,0],profits:{},quotes:{}};
const imported=labValidate(legacy);
for(const [k,v] of Object.entries(economyDefaults()))assert.deepEqual(imported[k],v);
assert.deepEqual(imported.queue,[]);
assert.deepEqual(audit(imported).total,solve(demo).total);
const snapshot=economySnapshot(enacted);
const recorded={...supported,baseline:{...legacy.baseline,economy:snapshot}};
assert.deepEqual(economySnapshot(audit(JSON.parse(JSON.stringify(recorded)))),snapshot);
assert.deepEqual(draft,{});
for(const bad of [
 {infraBase:-1},{infraPct:-101},{infraPct:Infinity},{infraRegion:grain},
 {elasticity:-.1},{elasticity:3.01},{preferences:null},
 {preferences:{[food]:{[grain]:-1}}},{preferences:{[food]:{[iron]:1}}},{preferences:{[grain]:{[fish]:1}}},
 {tax:null},...[{level:0},{level:2.5},{level:6},{law:'laws:invalid'},{collection:101},{payout:-1},
 {goods:[iron]},{goods:[grain,grain]}].map(fields=>({tax:{...demo.tax,...fields}})),
 {baseline:{...legacy.baseline,economy:{...snapshot,shares:{[food]:{[grain]:1.5}}}}}
])assert.throws(()=>labValidate({...demo,...bad}),JSON.stringify(bad));
console.log('经济联动通过，覆盖替代消费、市场价格、五种税法与科技条件、居民收支、铁路基建、减产、旧方案和异常输入。');
// GDP is net of goods inputs, including negative amounts unless explicitly floored.
// Occupation totals must reconcile across buildings and the full national payroll.
function checkStats(s){
 const r=solve(s),g=r.stats,t=g.total;
 const sum=(rows,field)=>[...rows.values()].reduce((a,x)=>a+x[field],0);
 close(t.output,r.total.output*52);
 close(t.input,r.total.input*52);
 close(t.raw,(r.total.profit+r.total.wages)*52);
 close(t.gdp,t.raw-(s.floorGDP?g.losses:0));
 close(t.gdp,sum(g.plants,'gdp'));close(t.gdp,sum(g.sectors,'gdp'));
 if(s.pop)close(g.perCapita,t.gdp/s.pop);else assert.equal(g.perCapita,null);
 if(t.workers)close(g.productivity,t.gdp/t.workers);else assert.equal(g.productivity,null);
 assert.equal(g.roles.size,15);
 close(sum(g.roles,'jobs'),r.total.jobs);close(sum(g.roles,'workers'),r.total.workers);
 close(sum(g.roles,'wages'),r.total.wages);close(sum(g.classes,'wages'),t.wages);
 assert.equal(t.people+g.unemployed+g.dependents,s.pop);
 assert.equal(sum(g.roles,'people'),t.people);assert.equal(sum(g.classes,'people'),t.people);
 for(const role of g.roles.values()){
  assert.equal(sum(role.sites,'people'),role.people);
  assert.ok(Number.isInteger(role.people)&&role.people>=0&&role.people<=role.jobs)
 }
 return g
}
const stats=checkStats(demo);
assert.equal(stats.total.people,123000);
assert.equal(stats.roles.get('pop_types:laborers').people,105500);
assert.equal(stats.classes.get('中层').people,16000);
assert.equal(stats.unemployed,2000);
assert.equal(stats.dependents,375000);
assert.ok(stats.losses<0);
const floor=checkStats({...demo,floorGDP:true});
close(floor.total.gdp,stats.total.gdp-stats.losses);
const laborShort=checkStats({...demo,pop:40013,workPct:25});
assert.equal(laborShort.total.people,10003);
assert.equal(laborShort.unemployed,0);
checkStats({...demo,pop:0});
const chain={...labNewScenario(false),dynamic:false,shortages:false,techs:studied('technologies:steelworking'),lines:[line(iron,2),line('buildings:building_steel_mill')]};
const chainStats=checkStats(chain);
close(chainStats.total.gdp,103220);
close(chainStats.total.constant,chainStats.total.gdp);
close(chainStats.perCapita,.20644);
close(checkStats({...chain,wage:200}).total.gdp,chainStats.total.gdp);
close(checkStats({...chain,pop:1000000}).perCapita,.10322);
assert.throws(()=>labValidate({...demo,floorGDP:'yes'}));
console.log('GDP 核算与职业、阶层、工资汇总通过，含缺工、空人口、负值和产业链中间投入。');

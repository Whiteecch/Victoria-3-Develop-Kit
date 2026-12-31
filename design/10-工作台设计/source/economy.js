let fiscalConfig,infraConfig;
function economyDefaults(){
 return {infraBase:3,infraPct:0,infraRegion:'',elasticity:1,preferences:{},floorGDP:false,
  tax:{law:'laws:law_land_based_taxation',level:3,goods:[],collection:100,payout:100}}
}
function validateEconomy(s,{valid,check,real,whole,dict,list}){
 const tax=s.tax;
 check(typeof s.floorGDP==='boolean');
 check(dict(tax)&&(tax.law===''||fiscalConfig.laws.some(x=>x.id===tax.law))&&whole(tax.level,5)&&tax.level>0);
 check(real(tax.collection,0,100)&&real(tax.payout,0,100)&&list(tax.goods,k=>valid(k,'goods'))&&unique(tax.goods).length===tax.goods.length);
 check(real(s.infraBase,0,1e9)&&real(s.infraPct,-100,1e5)&&(s.infraRegion===''||valid(s.infraRegion,'state_regions')));
 check(real(s.elasticity,0,3)&&dict(s.preferences)&&Object.entries(s.preferences).every(([n,items])=>
  valid(n,'pop_needs')&&dict(items)&&Object.entries(items).every(([g,v])=>valid(g,'goods')&&(get(n).needs||[]).some(x=>x[0]===g)&&real(v,0,100))));
 if(s.baseline?.economy!=null){
  const b=s.baseline.economy;
  if(b.stats!=null){
   check(dict(b.stats)&&['gdp','perCapita','productivity','people'].every(k=>b.stats[k]===null||Number.isFinite(b.stats[k])));
   check(dict(b.stats.roles)&&Object.values(b.stats.roles).every(n=>whole(n,1e12)))
  }
  check(dict(b)&&[b.supply,b.used,b.tax,b.cost,b.wealth,b.affordable,b.balance].every(n=>n==null||Number.isFinite(n)));
  check(dict(b.shares)&&Object.values(b.shares).every(row=>dict(row)&&Object.values(row).every(v=>real(v,0,1.000001))))
 }
}
function economySnapshot(r){
 const a=r.stats;
 const stats={gdp:a.total.gdp,perCapita:a.perCapita,productivity:a.productivity,people:a.total.people,
  roles:Object.fromEntries([...a.roles].map(([k,row])=>[k,row.people]))};
 return {stats,supply:r.infra.supply,used:r.infra.used,tax:r.fiscal.total,cost:r.pop.cost,wealth:r.living.current,
  affordable:r.living.affordable,balance:r.living.balance,shares:Object.fromEntries(r.pop.groups.map(g=>
   [g.need,Object.fromEntries(g.items.map(x=>[x.good,x.share]))]))}
}
function settleMarket(s,lines,external,entries,tech,supply,staffed,workers){
 const law=fiscalConfig.laws.find(x=>x.id===s.tax?.law);
 const taxLocks=labMissing(law?[law.id]:[],tech);
 const taxRates=law&&!taxLocks.length&&s.tax.goods.length?calculateFiscal(s,{...staffed,entries}).goods:null;
 const marketOptions={workers,dynamic:s.dynamic,shortages:s.shortages};
 const prices=new Map([...staffed.goods].map(([g,a])=>[g,a.base]));
 const settings={preferences:s.preferences,elasticity:s.elasticity??1,prices,taxRates};
 // Only prices are relaxed. Each pass prices a complete, internally balanced
 // set of orders, so even a capped solve keeps group quantities and taxes aligned.
 let result,pop,passes=0,settled=false;
 const speed=new Map(),previous=new Map();
 while(passes<96){
  passes++;
  pop=populationDemand(s.pop,s.wealth,s.workPct,supply,settings);
  result=runMarket(lines,pop.orders,external,marketOptions);
  if(!s.dynamic||!settings.elasticity||!pop.orders.size){settled=true;break}
  const target=populationDemand(s.pop,s.wealth,s.workPct,supply,{...settings,prices:result.goods});
  const residual=Math.max(0,...pop.groups.map((group,i)=>Math.max(0,...group.items.map((x,j)=>Math.abs(x.share-target.groups[i].items[j].share)))));
  if(residual<1e-7){settled=true;break}
  for(const [g,a] of result.goods){
   if(!a.base||a.price==null)continue;
   const old=prices.get(g),delta=a.price-old;
   let step=speed.get(g)??.7;
   if(delta*previous.get(g)<0)step=Math.max(.065,step*.58);
   else step=Math.min(.82,step*1.05);
   previous.set(g,delta);speed.set(g,step);
   prices.set(g,old+step*delta)
  }
 }
 return {pop,result,passes,settled,taxLocks}
}
// Annualize the settled week's flows. Wages and dividends distribute value
// added and therefore should not be subtracted a second time.
function economyStatistics(s,r){
 const roles=new Map(),plants=new Map(),sectors=new Map(),classes=new Map();
 const sum=(a,b)=>a==null||b==null?null:a+b;
 const ratio=(n,d)=>n!=null&&d>0?n/d:null;
 for(const id of byType('pop_types')){
  const q=out(id).find(([role])=>role==='资质规则')?.[1];
  const layer=q?get(q).v?.['所属阶层']||'未分层':'未分层';
  roles.set(id,{id,layer,jobs:0,workers:0,wages:0,sites:[]})
 }
 const empty=()=>({jobs:0,workers:0,wages:0,input:0,output:0,raw:0,gdp:0,constant:0});
 const total=empty();
 let losses=0;
 for(const [id,entry] of r.entries){
  const a=entry.actual,group=out(id).find(([role])=>role==='所属建筑组')?.[1]||'';
  const input=a.input==null?null:52*a.input,output=a.output==null?null:52*a.output;
  const raw=input==null||output==null?null:output-input;
  const atBase=a.flows.reduce((acc,f)=>{
   const price=r.goods.get(f.g)?.base;
   return sum(acc,price==null?null:52*f.q*price*(f.role==='投入'?-1:1))
  },0);
  const count=v=>v==null?null:s.floorGDP?Math.max(0,v):v;
  const plant={id,group,levels:entry.levels,output,input,raw,gdp:count(raw),constant:count(atBase),
   jobs:a.jobs,workers:a.workers,wages:a.wages,occupations:[]};
  if(raw<0)losses+=raw;
  plants.set(id,plant);
  if(!sectors.has(group))sectors.set(group,{id:group,...empty(),sites:[]});
  const sector=sectors.get(group);
  sector.sites.push(id);
  for(const key of Object.keys(total)){
   sector[key]=sum(sector[key],plant[key]);total[key]=sum(total[key],plant[key])
  }
  for(const row of entry.definition.rows){
   if(row.role!=='岗位'||!(row.q>0)||!entry.levels)continue;
   const role=roles.get(row.g);
   if(!role)continue;
   const jobs=row.q*entry.levels;
   const workers=a.jobs?jobs*(a.workers/a.jobs):0;
   const wages=workers*Math.max(0,get(row.g).v?.['工资权重']??1)*s.wage/52;
   const site={id,role:row.g,jobs,workers,wages};
   role.sites.push(site);plant.occupations.push(site);
   role.jobs+=jobs;role.workers+=workers;role.wages+=wages
  }
 }
 // Reconcile integer headcounts in the UI using largest remainders. Keep the
 // underlying fractions for payroll, tax and productivity calculations.
 function apportion(rows,count){
  let left=count;
  for(const row of rows){row.people=Math.floor(row.workers);left-=row.people}
  const ranked=rows.slice().sort((a,b)=>(b.workers-b.people)-(a.workers-a.people));
  for(const row of ranked){if(left<=0)break;row.people++;left--}
 }
 total.people=Math.round(total.workers);
 apportion([...roles.values()],total.people);
 for(const role of roles.values()){
  apportion(role.sites,role.people);
  if(!classes.has(role.layer))classes.set(role.layer,{jobs:0,people:0,wages:0});
  const layer=classes.get(role.layer);
  layer.jobs+=role.jobs;layer.people+=role.people;layer.wages+=role.wages;
  role.share=ratio(role.people,total.people);
  role.salary=role.workers>0?role.wages*52/role.workers:null
 }
 return {roles,plants,sectors,classes,total,losses,perCapita:ratio(total.gdp,s.pop),
  productivity:ratio(total.gdp,total.workers),participation:ratio(total.people,r.pop.workers),
  unemployed:Math.max(0,r.pop.workers-total.people),dependents:s.pop-r.pop.workers}
}

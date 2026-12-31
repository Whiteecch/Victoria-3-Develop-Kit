// The test market reads live definitions but never mutates the editor's draft.
let countryBuffs=[];
const labBuilding=s=>'buildings:building_'+s;
function labResearch(keys){
 const unlocked=new Set();
 function add(k){
  if(!exists(k)||!isTech(k)||unlocked.has(k))return;
  unlocked.add(k);
  for(const p of get(k).parents||[])add(p)
 }
 keys.forEach(add);return unlocked
}
// Vic3database 8281a037, technology-engine.ts (85–95). This starting
// knowledge can be held in a scenario but cannot be researched directly.
const labGrantOnly=k=>k==='technologies:sericulture';
// Check eligibility and plan research with the same parent-first traversal.
// A missing prerequisite or a cycle cannot make a technology available.
function labResearchOrder(keys,known,allowed){
 const ready=new Set(known),seen=new Set(),result=[];
 function visit(k){
  if(ready.has(k))return true;
  if(seen.has(k)||!isTech(k)||!exists(k)||(allowed?!allowed.has(k):labGrantOnly(k)))return false;
  seen.add(k);
  if(!(get(k).parents||[]).every(visit))return false;
  ready.add(k);result.push(k);
  return true
 }
 for(const k of keys)visit(k);
 return result
}
function labKnown(keys){
 const selected=new Set(keys);
 return new Set(labResearchOrder(selected,[],selected))
}
function labQueue(keys,known=new Set()){
 return labResearchOrder(keys,known)
}
// Descendants can be in the queue even when some prerequisites have already
// been researched. Walk the full graph, then remove only the affected entries.
function labUnqueue(queue,id){
 const children=new Map();
 for(const k of byType(techType))for(const p of get(k).parents||[]){
  if(!children.has(p))children.set(p,[]);
  children.get(p).push(k)
 }
 const removed=new Set([id]);
 for(const k of removed)for(const child of children.get(k)||[])removed.add(child);
 return [...queue].filter(k=>!removed.has(k))
}
function labDrop(keys,id){
 return labUnqueue(keys,id)
}
function labNewScenario(example=true){
 const s={...economyDefaults(),pop:500000,wealth:10,workPct:25,wage:4,techs:[],queue:[],buffs:[],custom:[],limits:{},land:null,lines:[],trade:{},dynamic:true,shortages:true};
 if(!example)return s;
 const levels={iron_mine:4,coal_mine:3,steel_mill:2,tooling_workshop:2,logging_camp:3,wheat_farm:5,food_industry:1,livestock_ranch:1,cotton_plantation:1,textile_mill:1,furniture_manufactory:1};
 s.lines=Object.entries(levels).map(([id,n])=>({id:labBuilding(id),n,pm:{}}));
 s.techs=[...labResearch(byType(techType).filter(k=>get(k).era===1))];
 s.limits={[labBuilding('iron_mine')]:10,[labBuilding('coal_mine')]:8,[labBuilding('logging_camp')]:15};
 s.land=40;
 s.trade={'goods:steel':-105};
 return s
}
function labResourceKeys(){
 return unique(byType('state_regions').flatMap(k=>(get(k).land||[]).map(r=>r[0]))).filter(exists)
}
function labArable(b){
 return ['bg_agriculture','bg_plantations','bg_staple_crops','bg_ranching'].some(g=>(tree['building_groups:'+g]||[]).includes(b))
}
function labConfig(line){
 return (tree[line.id]||[]).map(g=>{
  const options=tree[g]||[],m=options.includes(line.pm[g])?line.pm[g]:options[0];
  return {g,m,options}
 })
}
function labMissing(ids,unlocked){
 return unique(ids.filter(Boolean).flatMap(k=>get(k).parents||[]).filter(p=>!unlocked.has(p)))
}
function labCalculate(s){
 const tech=labKnown(s.techs),numeric=[...tech].filter(k=>get(k).fx?.some(f=>productionEffect(f)));
 const buffs=s.buffs.map(id=>countryBuffs.find(x=>x.id===id)).filter(Boolean).concat(s.custom);
 const entries=new Map(),marketLines=[];
 let free=s.land??Infinity,requested=0,used=0;
 for(const line of s.lines){
  if(!exists(line.id))continue;
  const id=line.id,config=labConfig(line),methods=config.map(x=>x.m);
  const locks=labMissing([id,...methods],tech);
  const definition=combinedOutput(id,methods,numeric,buffs);
  const warnings=[...definition.warnings],arable=labArable(id);
  if(!methods.length)warnings.push('尚未配置生产方式');
  if(definition.rows.some(r=>r.final==null))warnings.push('配方有未填写的数量');
  const limit=s.limits[id]==null?Infinity:Math.max(0,Math.floor(s.limits[id]+definition.capacity));
  const levels=locks.length||warnings.length?0:Math.min(line.n,limit,arable?free:Infinity);
  if(arable){free-=levels;used+=levels;requested+=line.n}
  let positions=0,weighted=0;
  for(const r of definition.rows)if(r.role==='岗位'){
   positions+=r.q;weighted+=r.q*Math.max(0,get(r.g).v?.['工资权重']??1)
  }
  const wage=positions>0?weighted/positions*s.wage/52:0;
  const info={line,id,config,methods,locks,warnings,arable,limit,levels,definition,wage};
  entries.set(id,info);
  marketLines.push({id,levels,rows:definition.rows,wage})
 }
 const external=new Map(Object.entries(s.trade));
 const workers=Math.floor(s.pop*s.workPct/100);
 // Measure substitution availability once, then settle price-sensitive orders.
 const supply=new Map();
 const supplyPass=runMarket(marketLines,new Map(),external,{workers,dynamic:false,shortages:false});
 for(const [g,r] of supplyPass.goods)supply.set(g,Math.max(0,r.sell-r.buy*.5));
 const {pop,result,passes,settled,taxLocks}=settleMarket(s,marketLines,external,entries,tech,supply,supplyPass,workers);
 let spending=0;
 for(const [g,r] of result.goods){
  if(r.household>0&&r.price!=null)spending+=r.household*r.price;
  r.change=r.base&&r.price!=null?r.price/r.base-1:0;
  r.tight=r.buy>2*r.sell+1e-8
 }
 for(const [id,r] of entries){
  const a=result.buildings.get(id);
  r.actual=a;
  r.status=r.locks.length?'缺科技':r.warnings.length?'检查配方':!r.line.n?'停产':r.levels<r.line.n?'资源受限':a.jobs-a.workers>.0001?'缺工':a.shortage>1e-6?'缺原料':'';
 }
 const summary={...result,entries,tech,buffs,pop,spending,used,requested,supply,passes,settled,taxLocks};
 summary.fiscal=calculateFiscal(taxLocks.length?{...s,tax:{...s.tax,law:''}}:s,summary);
 summary.living=calculateLiving(s,summary);
 summary.infra=calculateInfrastructure(s,summary);
 summary.stats=economyStatistics(s,summary);
 return summary
}
// Reprice a hypothetical change without touching the saved scenario or its undo history.
function labPreviewMethod(s,result,id,group,method){
 const entry=result.entries.get(id);
 const config=entry.config.find(v=>v.g===group);
 if(!config?.options.includes(method)||method===config.m)return entry;
 const lines=s.lines.map(line=>line.id===id?{...line,pm:{...line.pm,[group]:method}}:line);
 const next=labCalculate({...s,lines});
 return {...next.entries.get(id),impact:{supply:next.infra.supply,used:next.infra.used,tax:next.fiscal.total,gdp:next.stats.total.gdp}}
}
// Data-only scenario files allow independent experiments without replacing the design draft.
function labValidate(s){
 const valid=(k,t)=>typeof k==='string'&&exists(k)&&type(k)===t;
 const check=ok=>{if(!ok)throw Error('测试方案包含无效数值或当前设定库没有的对象')};
 const real=(v,min=0,max=1e12)=>Number.isFinite(v)&&v>=min&&v<=max;
 const whole=(v,max=1e9)=>real(v,0,max)&&Number.isInteger(v);
 const dict=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const list=(v,fn)=>Array.isArray(v)&&v.every(fn);
 check(dict(s)&&whole(s.pop,1e12)&&whole(s.wealth,99)&&s.wealth>=1&&real(s.workPct,0,100)&&real(s.wage,0,1e7)&&typeof s.dynamic==='boolean'&&typeof s.shortages==='boolean');
 check(list(s.techs,k=>valid(k,techType))&&list(s.buffs,id=>countryBuffs.some(a=>a.id===id))&&s.buffs.length===new Set(s.buffs).size);
 check(s.queue===undefined||list(s.queue,k=>valid(k,techType)));
 const families=countryBuffs.filter(a=>s.buffs.includes(a.id)&&a.group).map(a=>a.group);
 check(families.length===new Set(families).size);
 check(list(s.custom,x=>dict(x)&&typeof x.name==='string'&&x.name.length<=90&&list(x.effects,f=>dict(f)&&real(f.value,-100,1e6)&&['tp','input','output'].includes(f.metric)&&(f.scope==='all'||valid(f.scope,'buildings')||valid(f.scope,'building_groups'))&&(f.metric==='tp'||valid(f.good,'goods')))));
 check(dict(s.limits)&&Object.entries(s.limits).every(([id,n])=>valid(id,'buildings')&&whole(n))&&(s.land===null||whole(s.land)));
 check(dict(s.trade)&&Object.entries(s.trade).every(([g,v])=>valid(g,'goods')&&real(v,-1e12)));
 if(s.baseline!=null){
  const {totals,profits,quotes}=s.baseline;
  const value=x=>x===null||Number.isFinite(x);
  check(list(totals,value)&&totals.length===5&&dict(profits)&&Object.values(profits).every(value));
  check(dict(quotes)&&Object.values(quotes).every(a=>list(a,value)&&a.length===3))
 }
 check(list(s.lines,l=>dict(l)&&valid(l.id,'buildings')&&whole(l.n)&&dict(l.pm)&&Object.entries(l.pm).every(([g,m])=>valid(g,'production_method_groups')&&valid(m,PTYPE)&&(tree[l.id]||[]).includes(g)&&(tree[g]||[]).includes(m)))&&s.lines.length===new Set(s.lines.map(x=>x.id)).size);
 const ready={queue:[],...economyDefaults(),...s};
 validateEconomy(ready,{valid,check,real,whole,dict,list});
 return ready
}

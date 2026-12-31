// Treat the planning market as one state. Coverage is a diagnostic, not a
// second market-price penalty. Consumption uses household orders only.
function calculateInfrastructure(s,result){
 const n=v=>Number.isFinite(v)?v:0;
 const fx=Object.create(null);
 const add=(key,value)=>{fx[key]=(fx[key]||0)+n(value)};
 const rows=[],buffLabels=[];
 for(const id of result.tech){
  for(const f of get(id).fx||[]){
   if(!f.key?.startsWith('state_infrastructure_'))continue;
   add(f.key,f.value/(f.unit==='%'?100:1))
  }
 }
 for(const key of new Set(s.buffs||[])){
  const item=infraConfig.buffs[key];
  if(!item)continue;
  for(const [field,v] of Object.entries(item.effects))add(field,v);
  buffLabels.push({id:key,label:item.label})
 }
 let used=0,buildings=0,unknownCount=0,estimatedCount=0;
 for(const [id,b] of result.entries){
  const group=out(id).find(([r])=>r==='所属建筑组')?.[1];
  const record=group?get(group):{};
  const levels=Math.max(0,n(b.levels)),staff=b.actual.jobs>0?Math.min(1,Math.max(0,b.actual.workers/b.actual.jobs)):1;
  const usageMult=group==='building_groups:bg_construction'?Math.max(0,1+n(fx.building_group_bg_construction_infrastructure_usage_mult)):1;
  const perLevel=Math.max(0,n(record.v?.['每级基础设施使用量']))*usageMult;
  const unknown=record.infraSource!=='mod'&&record.infraSource!=='reference'&&!perLevel;
  const row={id,group,levels,perLevel,used:levels*perLevel,supply:0,fixed:0,staffed:0,
    estimated:record.infraSource!=='mod',unknown,estimatedScale:false};
  for(const method of b.methods){
   if(!method||!levels)continue;
   const obj=get(method),v=obj.v||{};
   row.fixed+=n(v['每级固定基础设施'])*levels;
   row.staffed+=n(v['每级满员基础设施'])*levels*staff;
   if(obj.infraEstimatedScale&&staff<1)row.estimatedScale=true;
   // Both of the following are unscaled, so count each selected PM once.
   add('state_infrastructure_from_automobiles_consumption_add',v['每单位汽车消费提供的基础设施']);
   add('state_infrastructure_from_population_mult',n(v['人口基础设施修正（%）'])/100)
  }
  row.supply=row.fixed+row.staffed;
  if(row.unknown&&levels)unknownCount++;
  if((row.estimated||row.estimatedScale)&&levels)estimatedCount++;
  buildings+=row.supply;used+=row.used;rows.push(row)
 }
 const base=Math.max(0,n(s.infraBase??infraConfig.base));
 const region=s.infraRegion?get(s.infraRegion):null;
 const [terrain,terrainPct]=region?.infraTerrain||[0,0];
 const popRate=Math.max(0,n(fx.state_infrastructure_from_population_add)*(1+n(fx.state_infrastructure_from_population_mult)));
 const popCap=Math.max(0,n(fx.state_infrastructure_from_population_max_add)*(1+n(fx.state_infrastructure_from_population_max_mult)));
 const population=Math.min(popCap,popRate*Math.max(0,n(s.pop))/infraConfig.unit);
 const carRate=Math.max(0,n(fx.state_infrastructure_from_automobiles_consumption_add));
 const carOrders=Math.max(0,n(result.goods.get('goods:automobiles')?.household));
 const cars=carRate*carOrders;
 const multiplier=n(s.infraPct)+terrainPct+n(fx.state_infrastructure_mult)*100;
 const supply=Math.max(0,base+population+cars+buildings+terrain+n(fx.state_infrastructure_add))*Math.max(0,1+multiplier/100);
 const balance=supply-used;
 const access=used>0?Math.min(1,supply/used):1;
 return {supply,used,balance,access,base,population,popRate,popCap,cars,carOrders,carRate,buildings,multiplier,terrain,terrainPct,flatBonus:n(fx.state_infrastructure_add),rows,unknownCount,estimatedCount,buffLabels}
}

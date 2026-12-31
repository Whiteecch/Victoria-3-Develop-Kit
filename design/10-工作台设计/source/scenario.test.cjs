/* Run node source/scenario.test.cjs after building. No browser or network needed. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const read=file=>fs.readFileSync(path.resolve(__dirname,file),'utf8');
const data=read('../工作台原型.html').match(/id="dataset"[^>]*>([^<]+)<\/script>/)[1];
const dataset=JSON.parse(zlib.gunzipSync(Buffer.from(data,'base64')));
// Reuse the editor's initialization so tech requirements from the relationship
// index, draft edits, group inheritance and alternative recipes all reach lab.
const {labResearch,labKnown,labQueue,labDrop,labUnqueue,labNewScenario,labCalculate,labValidate,labResourceKeys,labBuilding,
       labPreviewMethod,pmDifference,pmActualRows,byType,get,tree,draft,countryBuffs,rebuild}=new Function('dataset','location',[
 read('technology.js').split('Object.assign(P,')[0],
 read('production.js').split('function trialHtml')[0],
 read('population.js'),read('market.js'),read('fiscal.js'),read('infra.js'),read('economy.js'),read('scenario.js'),
 read('method-picker.js').split('function pmCompare')[0],
 read('app.js').split('function notify(')[0],
 '[kinds,db,rel,baseTree,countryBuffs,fiscalConfig,infraConfig]=dataset',
 'normalizeBase();rebuild()',
 'return {labResearch,labKnown,labQueue,labDrop,labUnqueue,labNewScenario,labCalculate,labValidate,labResourceKeys,labBuilding,labPreviewMethod,pmDifference,pmActualRows,byType,get,tree,draft,countryBuffs,rebuild}'
].join(';\n'))(dataset,{pathname:'/'});
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' ≠ '+b);
const building=labBuilding,tech=s=>'technologies:'+s,method=s=>'production_methods:pm_'+s;
const mine=building('iron_mine'),steel=building('steel_mill'),wheat=building('wheat_farm'),ranch=building('livestock_ranch');
const line=(id,n=1,pm={})=>({id,n,pm});
const clean=(lines,opts={})=>({...labNewScenario(false),dynamic:false,shortages:false,lines,...opts});
const solve=s=>labCalculate(labValidate(s));
const studied=(...ids)=>[...labResearch(ids)];

assert.ok(countryBuffs?.length,'请先重建含国家加成数据的工作台');
assert.equal(new Set(countryBuffs.map(x=>x.id)).size,countryBuffs.length);
for(const bonus of countryBuffs){
 assert.ok(bonus.name&&bonus.effects.length,bonus.id);
 for(const fx of bonus.effects){
  assert.ok(Number.isFinite(fx.value),bonus.name);
  if(fx.scope!=='all')assert.ok(get(fx.scope).n,bonus.name);
  if(fx.metric!=='tp')assert.ok(get(fx.good).n,bonus.name);
 }
}
const example=labNewScenario();
const before=JSON.stringify(example);
const sample=solve(example);
assert.equal(JSON.stringify(example),before);
assert.equal(sample.entries.size,example.lines.length);
assert.ok(sample.entries.size>0);
for(const v of sample.entries.values()){
 assert.equal(v.locks.length,0,v.id);
 assert.equal(v.warnings.length,0,v.id);
 assert.equal(v.levels,v.line.n);
}
close(sample.total.profit,sample.total.output-sample.total.input-sample.total.wages);
close(sample.spending,[...sample.goods.values()].reduce((sum,a)=>sum+a.price*a.household,0));
assert.deepEqual(solve(JSON.parse(before)).total,sample.total);
assert.ok(!Object.keys(draft).length);
const without=solve(clean([line(mine),line(steel)]));
assert.equal(without.entries.get(mine).status,'缺科技');
assert.equal(without.entries.get(steel).status,'缺科技');
assert.equal(without.total.jobs,0);
assert.equal(without.goods.get('goods:iron').produced,0);
const casting=tech('continuous_casting'),mining=tech('shaft_mining');
const known=labResearch([casting,casting]);
assert.ok(known.has(tech('steelworking')));
assert.equal(known.size,labResearch([casting]).size);
for(const k of known)for(const parent of get(k).parents)assert.ok(known.has(parent));
// Importing a partial selection or planning a goal cannot grant its ancestors.
const legacy=clean([line(steel)],{techs:[casting]});
delete legacy.queue;
assert.deepEqual(labValidate(legacy).queue,[]);
assert.equal(solve(legacy).tech.size,0);
assert.equal(solve(legacy).entries.get(steel).status,'缺科技');
assert.deepEqual(legacy.techs,[casting]);
assert.equal(legacy.queue,undefined);
const steelworking=tech('steelworking'),other=tech('urbanization');
const initial=labKnown(studied(steelworking));
const plan=labQueue([casting,casting,other],initial);
assert.equal(plan.at(-2),casting);
assert.equal(plan.at(-1),other);
assert.deepEqual(labKnown([...known].reverse()),known);
assert.deepEqual(labKnown([steelworking,casting,other]),new Set([other]));
const scheduled=solve({...legacy,techs:[...initial],queue:plan});
assert.deepEqual(scheduled.tech,initial);
assert.ok(!scheduled.tech.has(casting));
close(scheduled.goods.get('goods:iron').consumed,40);
const progress=new Set(initial);
for(const k of plan){
 assert.ok(!progress.has(k));
 assert.ok(get(k).parents.every(p=>progress.has(p)),k);
 progress.add(k)
}
assert.deepEqual(progress,new Set([...known,other]));
const retracted=labDrop(progress,mining);
assert.ok(!retracted.includes(mining)&&!retracted.includes(steelworking)&&!retracted.includes(casting));
assert.ok(retracted.includes(other));
assert.deepEqual(new Set(retracted),labKnown(retracted));
assert.deepEqual(labUnqueue([other,casting],mining),[other]);
assert.deepEqual(labUnqueue(plan,casting),plan.filter(k=>k!==casting));
assert.ok(progress.has(casting)&&plan.includes(casting));
const allTechs=byType('technologies');
const complete=labQueue(allTechs,new Set());
assert.deepEqual(allTechs.filter(k=>!complete.includes(k)),[tech('sericulture')]);
assert.deepEqual(labKnown([...complete,tech('sericulture')]),new Set(allTechs));
assert.deepEqual(labQueue([tech('sericulture')]),[]);
const shaft=labQueue([mining]);
assert.deepEqual(new Set(shaft.slice(0,-1)),new Set([tech('enclosure'),tech('manufacturies')]));
assert.equal(shaft.at(-1),mining);
// A new prerequisite in the live draft invalidates the entire dependent path,
// even in a scenario with a previously valid recorded research history.
const recorded=clean([line(steel)],{techs:[...known]});
draft[mining]={parents:[...get(mining).parents,other]};
rebuild();
const edited=solve(recorded);
assert.ok([other,mining,steelworking,casting].every(k=>!edited.tech.has(k)));
assert.equal(edited.entries.get(steel).levels,0);
assert.ok(!recorded.techs.includes(other));
draft[mining]={parents:[casting]};
rebuild();
assert.ok(!labKnown(known).has(casting));
assert.ok(!labQueue([casting],new Set()).includes(casting));
delete draft[mining];rebuild();
const cast=solve(clean([line(steel)],{techs:studied(casting)}));
assert.equal(cast.entries.get(steel).levels,1);
close(cast.goods.get('goods:iron').consumed,38);
close(cast.goods.get('goods:steel').produced,65);
close(cast.total.input,2420);

// Hovering a production method prices an isolated scenario, preserving even the
// currently selected variant when the comparison is restricted or incompatible.
const power=building('power_plant'),automation='production_method_groups:pmg_automation_building_power_plant';
const gasGroup='production_method_groups:pmg_base_building_power_plant';
const upgraded=method('smart_grid_energy_management_power_plant');
const powerCase=clean([line(power,1,{[automation]:method('pressurized_systems_power_plant'),[gasGroup]:method('early_power_plant_3')})],{techs:allTechs});
const powerResult=solve(powerCase),oldPower=powerResult.entries.get(power);
const initialPower=JSON.stringify(powerCase);
const candidate=labPreviewMethod(powerCase,powerResult,power,automation,upgraded);
assert.equal(JSON.stringify(powerCase),initialPower);
const details=pmDifference(pmActualRows(oldPower),pmActualRows(candidate));
assert.equal(details.length,4);
close(details.find(x=>x.g==='pop_types:machinists').change,-100);
close(details.find(x=>x.g==='pop_types:engineers').change,-50);
close(candidate.actual.jobs-oldPower.actual.jobs,-150);
close(candidate.actual.input-oldPower.actual.input,156);
close(candidate.actual.profit-oldPower.actual.profit,-156+300*4/52);
assert.ok(labPreviewMethod(powerCase,powerResult,power,gasGroup,method('early_power_plant')).warnings.length);
const liveCase={...powerCase,dynamic:true,shortages:true};
const live=labPreviewMethod(liveCase,solve(liveCase),power,automation,upgraded);
const applied=structuredClone(liveCase);applied.lines[0].pm[automation]=upgraded;
assert.deepEqual(live.actual,solve(applied).entries.get(power).actual);
close(live.impact.gdp,solve(applied).stats.total.gdp);
assert.equal(JSON.stringify(powerCase),initialPower);

// The building is unlocked but the selected PM still has a separate gate.
const opt='production_method_groups:pmg_data_optimization_light_industry';
const optimized=line(mine,1,{[opt]:method('manual_data_optimization_light_industry')});
const corporate=tech('corporate_management');
const missing=solve(clean([optimized],{techs:studied(mining)})).entries.get(mine);
assert.ok(missing.locks.includes(corporate));
assert.equal(missing.levels,0);
const open=solve(clean([optimized],{techs:studied(mining,corporate)}));
close(open.entries.get(mine).definition.pmRate,7.5);
close(open.goods.get('goods:iron').produced,21.5);
close(open.goods.get('goods:tools').consumed,5.375);
assert.equal(open.total.jobs,5000);
const steam=tree[mine].find(x=>x.includes('steam_automation'));
const inconsistent=line(mine,1,{[steam]:method('hpgr_comminution')});
const blocked=solve(clean([inconsistent],{techs:byType('technologies')})).entries.get(mine);
assert.equal(blocked.status,'检查配方');
assert.equal(blocked.actual.output,0);

// Resource potential caps operating levels. Arable land is shared across rows.
assert.ok(labResourceKeys().includes(mine));
const limits=solve(clean([line(mine,4),line(wheat,3),line(ranch,5)],{
 techs:studied(mining,tech('enclosure')),limits:{[mine]:2},land:4
}));
assert.equal(limits.entries.get(mine).levels,2);
assert.equal(limits.entries.get(mine).status,'资源受限');
assert.equal(limits.entries.get(wheat).levels,3);
assert.equal(limits.entries.get(ranch).levels,1);
assert.equal(limits.used,4);
assert.equal(limits.requested,8);
const hydro=building('hydroelectric_power_plant');
const plant=clean([line(hydro,5)],{techs:studied(tech('electrical_generation')),limits:{[hydro]:1}});
const hydro0=solve(plant).entries.get(hydro);
const hydro2=solve({...plant,techs:studied(...plant.techs,tech('reinforced_concrete'))}).entries.get(hydro);
assert.equal(hydro2.levels,hydro0.levels+2);
close(hydro2.actual.output,hydro0.actual.output*3);

// Presets for a group and an individual commodity stack with tech and custom effects.
const effects=clean([line(mine),line(steel)],{
 techs:studied(mining,casting),buffs:['law_extraction_economy','ztr_ex_scrap_drive'],
 custom:[{name:'测试',effects:[
  {metric:'input',scope:steel,good:'goods:iron',value:-10},
  {metric:'output',scope:'building_groups:bg_mining',good:'goods:iron',value:20}
 ]}]
});
const changed=solve(effects);
close(changed.entries.get(mine).definition.bonusRate,10);
close(changed.entries.get(steel).definition.bonusRate,0);
close(changed.goods.get('goods:iron').produced,20*1.1*1.2);
close(changed.goods.get('goods:iron').consumed,40*(1-.05-.05-.1));
close(changed.goods.get('goods:coal').consumed,30);
close(changed.goods.get('goods:steel').produced,65);

// Half the jobs can be filled. Weight yearly wages by occupation and divide by 52.
const small=clean([line(mine,2)],{pop:20000,workPct:25,techs:studied(mining)});
const half=solve(small);
assert.equal(half.entries.get(mine).status,'缺工');
assert.equal(half.total.jobs,10000);
assert.equal(half.total.workers,5000);
close(half.total.wages,(4500*1+500*3)*small.wage/52);
close(half.goods.get('goods:iron').produced,20);
close(half.total.profit,810-200-half.total.wages);
const rich=solve({...small,wealth:30});
assert.ok(rich.pop.budget>half.pop.budget);
close(rich.spending+rich.pop.unassigned,rich.pop.budget);
const empty=solve({...small,pop:0});
assert.equal(empty.total.workers,0);
assert.equal(empty.total.profit,0);
assert.equal(empty.spending,0);

// Exports absorb surplus. Imports relieve a shortage and restore throughput.
const dynamic=clean([line(steel)],{techs:studied(tech('steelworking')),dynamic:true,shortages:true});
const starved=solve(dynamic);
assert.equal(starved.entries.get(steel).status,'缺原料');
assert.equal(starved.goods.get('goods:iron').tight,true);
const trade={'goods:iron':40,'goods:coal':30,'goods:steel':-65};
const supplied=solve({...dynamic,trade});
assert.equal(supplied.entries.get(steel).actual.shortage,0);
assert.equal(supplied.goods.get('goods:iron').tight,false);
close(supplied.goods.get('goods:steel').balance,0);
close(supplied.goods.get('goods:steel').price,50);
close(supplied.goods.get('goods:iron').price,40);
assert.ok(supplied.total.profit>starved.total.profit);
const more=solve({...dynamic,trade:{...trade,'goods:steel':-130}});
close(more.goods.get('goods:steel').change,.75);
close(more.total.profit-supplied.total.profit,65*50*.75);

// Design edits should propagate without changing the shared scenario.
draft['goods:iron']={p:42};
close(solve({...dynamic,trade}).total.input,supplied.total.input+80);
delete draft['goods:iron'];
draft[casting]={fx:get(casting).fx.map(x=>x.key==='goods_input_iron_mult'?{...x,value:-10}:x)};
rebuild();
close(solve(clean([line(steel)],{techs:studied(casting)})).goods.get('goods:iron').consumed,36);
delete draft[casting];rebuild();
assert.deepEqual(solve(example).total,sample.total);
for(const invalid of [
 {pop:-1},{wealth:0},{wage:-1},{land:1.5},{workPct:120},{limits:{[mine]:-1}},
 {trade:{'goods:iron':NaN}},{trade:{[steel]:20}},{techs:[mine]},{queue:[mine]},{queue:null},
 {queue:[tech('unknown_tech')]},{queue:'invalid'},
 {buffs:['law_basic_protection','law_active_restoration']},
 {buffs:['law_extraction_economy','law_extraction_economy']},
 {lines:[line(mine),line(mine)]},{lines:[line(mine,1.5)]},
 {lines:[line(wheat,1,optimized.pm)]},{lines:[line(mine,1,{[opt]:method('hpgr_comminution')})]},
 {custom:[{name:'错误商品',effects:[{metric:'input',scope:'all',good:mine,value:-5}]}]}
])assert.throws(()=>labValidate({...example,...invalid}));
console.log('数值测试区集成验证通过，覆盖科技前置、研究队列与撤回、旧方案、生产方式、资源和耕地、国家加成、人口与工资、贸易、市场价格、方案校验及草稿同步。');

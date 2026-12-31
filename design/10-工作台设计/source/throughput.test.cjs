/* Run "node source/throughput.test.cjs" after building. No network or browser dependency. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const page=fs.readFileSync(path.join(__dirname,'..','工作台原型.html'),'utf8');
const payload=page.match(/id="dataset"[^>]*>([^<]+)<\/script>/)[1];
const [,db,edges,tree]=JSON.parse(zlib.gunzipSync(Buffer.from(payload,'base64')));
const get=k=>db[k],flows=k=>get(k).f||[],name=k=>get(k).n,unique=a=>[...new Set(a)];
const refs=new Map();
for(const [key,role,id] of edges){
 if(!refs.has(key))refs.set(key,[]);
 refs.get(key).push([role,id]);
}
const out=k=>refs.get(k)||[];
const src=fs.readFileSync(path.join(__dirname,'production.js'),'utf8');
const {combinedOutput,buildingScenario,productionEffect,techOptions,trialFor}=new Function('tree','get','flows','name','unique','out',
  src.slice(0,src.indexOf('function trialHtml'))+';return {combinedOutput,buildingScenario,productionEffect,techOptions,trialFor}')(tree,get,flows,name,unique,out);
const iron='buildings:building_iron_mine',groups=tree[iron];
const opt=groups.find(k=>k.endsWith('pmg_data_optimization_light_industry'));
const ids=tree[opt];
const snap=[
 [0,200,810,610,5000],[7.5,279.5,870.75,591.25,5000],[20,434.4,984,549.6,5000],
 [45,609,1218,609,5000],[85,1036,1572.5,536.5,4950],[150,2075,2150,75,4900]
];
const round=x=>Math.round(x*1e6)/1e6;
const numbers=({rate,totals:t})=>[rate,t.投入,t.产出,t.diff,t.岗位].map(round);
assert.equal(ids.length,snap.length);
const combo=i=>{
 trialFor(iron).groups[opt]=ids[i];
 return buildingScenario(iron).map(t=>t.method);
};
for(let j=0;j<ids.length;j++){
 const sample=combinedOutput(iron,combo(j));
 assert.deepEqual(sample.warnings,[]);
 assert.deepEqual(numbers(sample),snap[j]);
}
const simulate=combo(1);
simulate[groups.findIndex(x=>x.includes('steam_automation'))]='production_methods:pm_hpgr_comminution';
assert.ok(combinedOutput(iron,simulate).warnings.length);
simulate[0]='production_methods:pm_heavy_machineries_building_iron_mine';
const result=combinedOutput(iron,simulate);
assert.deepEqual(result.warnings,[]);
assert.deepEqual(numbers(result),[22.5,2646,5157.25,2511.25,3400]);
const scopes={};
for(const [k,o] of Object.entries(db)){
 if(!k.startsWith('production_methods:')||o.tp==null)continue;
 scopes[o.tpScope]=(scopes[o.tpScope]||0)+1
}
assert.deepEqual(scopes,{building:56,state:5,country:2});
const local=(s,b)=>combinedOutput('buildings:building_'+b,['production_methods:pm_'+s]).rate;
assert.equal(local('air_mail','airport'),0);
assert.equal(local('default_building_big_ben','big_ben'),0);
assert.equal(local('quartz_glass','glassworks'),10);
assert.equal(local('quartz_glass','iron_mine'),0);
console.log('63 项范围、铁矿 6 档、组合加成、岗位与例外均通过。')
const techs=Object.keys(db).filter(k=>k.startsWith('technologies:'));
const b=id=>'buildings:building_'+id,t=id=>'technologies:'+id;
const defaults=id=>buildingScenario(b(id)).map(x=>x.method);
const sim=(id,selected,ms=defaults(id))=>combinedOutput(b(id),ms,selected.map(t));
const offers=id=>techOptions(b(id),sim(id,[]),techs);
const row=(r,good,role='投入')=>r.rows.find(x=>x.g==='goods:'+good&&x.role===role);
const count=techs.map(k=>db[k].fx.map(productionEffect).filter(x=>x&&['tp','input','output'].includes(x.metric)));
assert.equal(count.filter(x=>x.length).length,59);
assert.equal(count.flat().length,83);
const cast=sim('steel_mill',['continuous_casting']);
assert.deepEqual(cast.techEffects[0].active.map(x=>x.good),['goods:iron']);
assert.deepEqual(cast.techEffects[0].idle,[]);
assert.equal(row(cast,'iron').q,40);assert.equal(row(cast,'iron').final,38);
assert.equal(row(cast,'coal').final,30);
assert.deepEqual(numbers(cast),[0,2420,3265,845,cast.totals.岗位]);
assert.ok(!offers('iron_mine').some(e=>e.k===t('continuous_casting')));
const rolled=sim('iron_mine',['high_pressure_grinding_rolls','operating_systems','high_pressure_grinding_rolls','continuous_casting'],combo(1));
assert.deepEqual(numbers(rolled),[17.5,305.5,951.75,646.25,5000]);
assert.equal(row(rolled,'iron','产出').rate,0);
assert.equal(sim('water_plant',['high_pressure_grinding_rolls']).rate,5);
assert.equal(sim('rubber_plantation',['dubois_genetics_tech']).rate,0);
const wheat=sim('wheat_farm',['dubois_genetics_tech']);
assert.equal(wheat.rate,10);
const grain=row(wheat,'grain','产出');
assert.equal(round(grain.final),round(grain.q*1.10*1.05));
const hydro=sim('hydroelectric_power_plant',['reinforced_concrete','cabled_wire']);
assert.equal(hydro.rate,5);assert.equal(hydro.capacity,2);
const opera=sim('elgar_opera',['mass_entertainment']);
assert.deepEqual(numbers(opera),[-5,1501,1871.5,370.5,500]);
assert.equal(sim('iron_mine',['mass_entertainment'],combo(0)).rate,0);
const logIds=['dubois_nature_protection_tech','pneumatic_tools'];
const noHard=sim('logging_camp',logIds);
assert.equal(noHard.rate,10);
assert.equal(noHard.techEffects[1].active.length,0);
assert.deepEqual(noHard.techEffects[1].idle.map(x=>x.good),['goods:hardwood']);
const logs=defaults('logging_camp').map(k=>k.endsWith(':pm_no_hardwood')?'production_methods:pm_hardwood':k);
const hard=sim('logging_camp',logIds,logs);
assert.equal(hard.rate,10);
assert.equal(row(hard,'hardwood','产出').rate,35);
assert.equal(row(hard,'wood','产出').rate,0);
const buildings=Object.keys(db).filter(x=>x.startsWith('buildings:'));
const matched=new Set();
assert.equal(buildings.length,163);
for(const key of buildings){
 const ms=buildingScenario(key).map(x=>x.method);
 const before=combinedOutput(key,ms),after=combinedOutput(key,ms,techs);
 const eligible=techOptions(key,before,techs);
 assert.deepEqual(after.techEffects.filter(e=>e.active.length||e.idle.length).map(e=>e.k),eligible.map(e=>e.k));
 for(const {k,live,waiting,limits} of eligible){
  for(const fx of [...live,...waiting,...limits])matched.add(JSON.stringify([k,fx]));
 }
 assert.equal(before.totals.岗位,after.totals.岗位);
 for(const rec of after.rows)assert.ok(rec.final===null||Number.isFinite(rec.final));
}
for(const k of techs)for(const fx of db[k].fx.map(productionEffect).filter(Boolean)){
 const id=JSON.stringify([k,fx]);
 assert.ok(matched.has(id),'未匹配到任何建筑或可选配方的科技效果 '+id);
}
assert.equal(matched.size,83+14);
console.log('163 种建筑与 59 项科技、全局/建筑组/建筑/指定商品、复合效果、增减与停用均通过。')

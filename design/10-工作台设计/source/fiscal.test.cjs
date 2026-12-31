/* Run node source/fiscal.test.cjs. Reads the database in read-only mode. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const fiscalConfig=JSON.parse(execFileSync('python',['-B','-X','utf8','-c',`
from pathlib import Path
import json,sqlite3
from fiscal import prepare_fiscal
db=Path('../../07-结构化数据/设定库.sqlite3').resolve()
conn=sqlite3.connect(db.as_uri()+'?mode=ro',uri=True)
objects={k+':'+uid:{'n':name} for k,uid,name in conn.execute(
    "SELECT kind,id,name FROM entry WHERE kind IN ('goods','laws') AND layer IN ('原版','Tech & Res')"
)}
print(json.dumps(prepare_fiscal(conn,objects)))
`],{cwd:__dirname,encoding:'utf8'}));
const calculate=new Function('fiscalConfig',fs.readFileSync(path.join(__dirname,'fiscal.js'),'utf8')+
 ';return calculateFiscal')(fiscalConfig);
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' ≠ '+b);
const law=n=>'laws:law_'+n+'_taxation';
assert.equal(fiscalConfig.goods.length,92);
assert.deepEqual(fiscalConfig.landPayers,['pop_types:farmers','pop_types:peasants']);
const tables={
 consumption_based:{},land_based:{land:[.4,.55,.7,.85,1]},
 per_capita_based:{poll:[.4,.55,.7,.85,1],land:[.2,.275,.35,.425,.5],income:[.05,.075,.1,.125,.15]},
 proportional:{income:[.1,.15,.2,.25,.3],dividend:[.025,.05,.1,.15,.2]},
 graduated:{income:[.1,.125,.15,.175,.2],dividend:[.1,.15,.2,.25,.3]}
};
assert.equal(fiscalConfig.laws.length,5);
for(const [key,values] of Object.entries(tables)){
 const {levels}=fiscalConfig.laws.find(x=>x.id===law(key));
 assert.equal(levels.length,5);
 levels.forEach((r,i)=>{
  close(r.consumption,[.15,.2,.25,.3,.35][i]);
  for(const f of ['income','dividend','poll','land'])close(r[f],values[f]?.[i]??0)
 })
}
const item=(profession,q)=>({role:'岗位',g:'pop_types:'+profession,q});
const iron='goods:iron',grain='goods:grain',tea='goods:tea',sugar='goods:sugar';
const results={
 buildings:new Map([
  ['factory',{workers:520,wages:400,profit:200}],
  ['farm',{workers:260,wages:100,profit:-100}],
  ['closed',{workers:0,wages:0,profit:0}]
 ]),
 entries:new Map([
  ['factory',{definition:{rows:[item('machinists',1000)]}}],
  ['farm',{definition:{rows:[item('farmers',100),item('peasants',200),item('slaves',100),item('laborers',100)]}}],
  ['closed',{definition:{rows:[item('farmers',100)]}}]
 ]),
 goods:new Map([
  [iron,{household:0,consumed:100,price:80}],
  [grain,{household:40,consumed:700,price:25,base:20}],
  [tea,{household:10,price:50}],[sugar,{household:0,price:30}]
 ])
};
const state={tax:{law:law('proportional'),level:3,goods:[grain,sugar,iron],payout:50,collection:80}};
const snapshot=structuredClone({state,results,fiscalConfig});
const taxed=calculate(state,results);
assert.deepEqual({state,results,fiscalConfig},snapshot);
assert.equal(taxed.buildings.size,3);
close(taxed.gross,600);
close(taxed.income,80);
close(taxed.dividend,8);
close(taxed.buildings.get('factory').total,72);
close(taxed.buildings.get('farm').dividends,0);
close(taxed.goods.get(grain).base,1000);
close(taxed.goods.get(grain).tax,200);
close(taxed.goods.get(sugar).rate,.2);
close(taxed.goods.get(tea).rate,0);
close(taxed.goods.get(iron).tax,0);
close(taxed.consumption,200);
close(taxed.direct,88);
close(taxed.disposable,512);
close(taxed.total,288);
close(taxed.gross,taxed.disposable+taxed.direct);
const perCapita=calculate({tax:{law:law('per_capita_based'),level:3}},results);
close(perCapita.payers,572);
close(perCapita.peasants,156);
close(perCapita.poll,7.7);
close(perCapita.land,1.05);
close(perCapita.income,50);
close(perCapita.total,58.75);
close(perCapita.buildings.get('closed').total,0);
close(perCapita.goods.get(grain).rate,0);
for(const preset of fiscalConfig.laws)for(let level=1;level<=5;level++){
 const r=calculate({tax:{...state.tax,law:preset.id,level}},results);
 const direct=[...r.buildings.values()].reduce((n,b)=>n+b.total,0);
 const consumption=[...r.goods.values()].reduce((n,g)=>n+g.tax,0);
 close(r.total,direct+consumption);
 close(r.gross-r.total,r.disposable-r.consumption)
}
const off=calculate({},results);
close(off.total,0);close(off.gross,700);close(off.disposable,off.gross);
const noCoverage=calculate({tax:{...state.tax,collection:0,payout:0}},results);
close(noCoverage.total,0);close(noCoverage.disposable,500);close(noCoverage.goods.get(grain).rate,0);
console.log('财政测试通过，覆盖五种税制各五档、职业分税、亏损与分红、征收率、零需求商品、居民消费税和收支一致性。');

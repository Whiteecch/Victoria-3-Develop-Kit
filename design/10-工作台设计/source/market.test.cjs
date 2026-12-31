/* Run node source/market.test.cjs after building. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const page=fs.readFileSync(path.join(__dirname,'..','工作台原型.html'),'utf8');
const data=page.match(/id="dataset"[^>]*>([^<]+)<\/script>/)[1];
const [,db,,tree]=JSON.parse(zlib.gunzipSync(Buffer.from(data,'base64')));
const byType=t=>Object.keys(db).filter(k=>k.startsWith(t+':'));
const get=k=>db[k];
const script=fs.readFileSync(path.join(__dirname,'market.js'),'utf8');
const {marketQuote:quote,runMarket:run}=new Function('byType','get',
 script+';return {marketQuote,runMarket}')(byType,get);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8*Math.max(1,Math.abs(y)),x+' ≠ '+y);
const iron='goods:iron',steel='goods:steel',coal='goods:coal',gold='goods:gold';
const zero=new Map();
const week={workers:250,dynamic:true,shortages:false};
const row=(role,g,final)=>({role,g,q:999,final});
const plant=(id,supply,need,workers=100)=>({
 id,levels:1,wage:0.2,rows:[row('岗位','pop_types:laborers',workers),
  ...supply.map(([g,q])=>row('产出',g,q)),...need.map(([g,q])=>row('投入',g,q))]
});
assert.deepEqual([quote(40,0,0),quote(40,4,4),quote(40,1,0),quote(40,0,1),
 quote(40,15,10),quote(40,10,15),quote(40,6,15),quote(40,15,6),quote(40,.3,.2),
 quote(2,0,1),quote(null,5,7)].map(x=>x==null?x:Math.round(x)),[40,40,70,10,55,25,10,70,55,1,null]);
const empty=run([],zero,zero,week);
assert.equal(empty.goods.size,byType('goods').length);
assert.equal(empty.goods.size,92);
assert.equal(empty.total.profit,0);
assert.ok([...empty.goods.values()].every(a=>a.price===a.base&&a.base>0&&a.balance===0));

const mine={...plant('矿',[[iron,20]],[]),levels:2};
const mill=plant('厂',[[steel,25]],[[iron,40],[coal,5]],300);
const orders=new Map([[iron,5],[steel,15]]);
const external=new Map([[coal,5],[iron,5],[steel,-10],[gold,5]]);
const actual=run([mine,mill],orders,external,week);
assert.deepEqual(actual.goods.get(iron),{base:40,price:40,buy:25,sell:25,produced:20,
 consumed:20,household:5,external:5,balance:0,shortage:0});
assert.equal(actual.goods.get(gold).price,100);
assert.equal(actual.goods.get(steel).buy,25);
assert.equal(actual.goods.get(steel).balance,-12.5);
assert.equal(actual.goods.get(steel).price,87.5);
assert.equal(actual.goods.get(coal).price,7.5);
assert.equal(actual.total.jobs,500);
assert.equal(actual.total.workers,250);
assert.equal(actual.total.wages,50);
assert.equal(actual.buildings.get('厂').workers,150);
assert.equal(actual.buildings.get('厂').scale,.5);
assert.deepEqual(actual.buildings.get('矿').flows,[{g:iron,role:'产出',q:20}]);
assert.equal(actual.total.profit,12.5*87.5-2.5*7.5-50);
const base=run([mine,mill],orders,external,{...week,dynamic:false});
assert.equal(base.total.profit,12.5*50-2.5*30-50);
const noStaff=run([mine,mill],orders,zero,{...week,workers:0,shortages:true});
assert.equal(noStaff.total.profit,0);
assert.equal(noStaff.goods.get(iron).buy,5);
assert.equal(noStaff.goods.get(steel).produced,0);
const automatic=plant('自动',[[steel,3]],[],0);
assert.equal(run([automatic],zero,zero,{workers:0}).goods.get(steel).produced,3);

// A mill missing all coal loses half its throughput. With full staffing
// its wage bill stays the same. The 2:1 boundary itself carries no penalty.
const tight={workers:1e6,shortages:true,dynamic:false};
const short=run([mine,mill],zero,zero,tight);
const line=short.buildings.get('厂');
assert.equal(line.shortage,.5);
assert.equal(line.wages,60);
assert.equal(line.output,625);
assert.equal(line.input,875);
assert.equal(line.profit,-310);
assert.equal(short.goods.get(coal).shortage,.5);
assert.equal(short.goods.get(iron).balance,20);
const boundary=run([mine,mill],zero,new Map([[coal,2.5]]),tight);
assert.equal(boundary.buildings.get('厂').shortage,0);

// Coupled input shortages must settle to the same result in either order.
const a=plant('a',[[steel,8]],[[iron,16]]);
const b=plant('b',[[iron,5]],[[steel,24]]);
const c=plant('c',[[coal,9]],[[steel,2],[iron,4]]);
const forward=run([a,b,c],orders,zero,tight),reverse=run([c,b,a],orders,zero,tight);
for(const {id} of [a,b,c]){
 const item=forward.buildings.get(id),reversed=reverse.buildings.get(id);
 const gap=Math.max(...item.flows.filter(r=>r.role==='投入').map(r=>forward.goods.get(r.g).shortage));
 close(item.shortage,gap);
 close(item.scale,1-gap);
 close(item.profit,reversed.profit);
}
// Every building's default recipe, with quantities supplied by the existing
// production calculator. Check conservation of quantities, costs and revenue.
const production=fs.readFileSync(path.join(__dirname,'production.js'),'utf8');
const calc=new Function('tree','get','flows','out','name','unique',
 production.slice(0,production.indexOf('function trialHtml'))+
 ';return id=>combinedOutput(id,buildingScenario(id).map(x=>x.method))')(
 tree,get,k=>get(k).f||[],()=>[],k=>get(k).n,a=>[...new Set(a)]);
const lines=byType('buildings').map(id=>({id,levels:2,wage:.05,rows:calc(id).rows}));
const all=run(lines,orders,external,{...tight,dynamic:true});
assert.equal(all.buildings.size,163);
assert.deepEqual(all.unpriced,[]);
let sales=0,cost=0;
for(const g of all.goods.values()){
 sales+=g.produced*g.price;
 cost+=g.consumed*g.price;
}
close(all.total.input,cost);
close(all.total.output,sales);
close(all.total.profit,sales-cost-all.total.wages);
for(const entry of all.buildings.values()){
 const inputs=entry.flows.filter(x=>x.role==='投入');
 if(entry.workers||!entry.jobs)close(entry.shortage,Math.max(0,...inputs.map(r=>all.goods.get(r.g).shortage)));
}
db['goods:new']={};
const missing=run([plant('新增',[['goods:new',2]],[])],zero,zero,week);
assert.equal(missing.total.output,null);
assert.equal(missing.total.profit,null);
assert.deepEqual(missing.unpriced,['goods:new']);
console.log('市场测试通过，覆盖 92 种商品、163 种建筑、订单价格、用工、外部供需、循环短缺与盈亏。');

const lab=(()=>{

 let s,r,active='',good='goods:iron',tab='plants',filter='',kind='',sort='',rev=false,sideOpen=false;
 let before=[],after=[],saved=true,slot='',drawer=false;
 let selectedNeed='pop_needs:popneed_basic_food',report=null;
 const statsView={mode:'roles',filter:'all',role:'',sector:null};
 const $lab=$('lab'),tools=$('labTools');
 const keyName=()=>STORE+'.market';
 const fmt=(v,dp=2)=>v==null?'—':(+v.toFixed(dp)).toLocaleString('zh-CN',{maximumFractionDigits:dp});
 const cash=v=>v==null?'—':(v<-.004999?'−':'')+'£'+fmt(Math.abs(v));
 const sign=v=>v==null?'—':(v>.004999?'+':'')+fmt(v);
 const pct=v=>sign(v)+'%',cls=v=>v>1e-7?'positive':v< -1e-7?'negative':'';
 const tone=(v,txt)=>`<span class="${cls(v)}">${txt}</span>`;
 const button=(action,text,icon='',className='minor',attr='')=>`<button type="button" class="${className}" data-lab="${action}" ${attr}>${icon?ic(icon):''}${text}</button>`;
 const link=(action,id,text)=>`<button type="button" class="labLink" data-lab="${action}" data-id="${esc(id)}">${esc(text??name(id))}</button>`;
 const choices=(items,value)=>items.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('');
 const names=keys=>keys.map(k=>[k,name(k)]).sort((a,b)=>a[1].localeCompare(b[1],'zh'));
 const numInput=(field,title,v,min=0,max=1e9,step=1,attrs='')=>`<input type="number" aria-label="${esc(title)}" data-labnum="${field}" min="${min}" max="${max}" step="${step}" value="${v??''}" ${attrs}>`;
 const labelInput=(field,title,v,min,max,step,unit)=>`<label><span>${title}</span><div>${numInput(field,title,v,min,max,step)}<i>${unit}</i></div></label>`;
 const msg=txt=>`<p class="labHint">${esc(txt)}</p>`;
 const alert=txt=>`<div class="labWarn">${esc(txt)}</div>`;
 const amount=v=>Math.abs(v)<1e-9?'—':fmt(v);
 function load(){
  if(s)return;
  try{
   const a=localStorage.getItem(keyName());
   if(a){s=labValidate(JSON.parse(a));return}
  }catch{notify('现有测试方案与当前设定不兼容，暂用示例。原存档将在本次调整后更新。')}
  s=labNewScenario()
 }
 function persist(){
  try{localStorage.setItem(keyName(),JSON.stringify(s));saved=true}catch{saved=false;notify('未能自动保存，请导出测试方案')}
 }
 function change(fn,preserve=false){
  const prev=JSON.stringify(s);
  fn();
  if(JSON.stringify(s)!==prev){
   before.push(prev);if(before.length>60)before.shift();after=[];persist()
  }
  open(preserve)
 }
 function undo(redo=false){
  const a=redo?after:before,b=redo?before:after;
  if(!a.length)return;
  b.push(JSON.stringify(s));s=JSON.parse(a.pop());persist();open()
 }
 function key(e){
  if(e.target.matches('input,select,textarea')){
   if(e.key==='Enter')e.target.blur();
   if(e.key==='Escape'&&e.target.tagName==='INPUT'){
    if(e.target.id==='labSearch'){filter=e.target.value='';table()}
    else if(e.target.type==='number')e.target.value=e.target.defaultValue;
    e.target.blur()
   }
   return
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();($('labSearch')||$('needGroup')||$('labRight').querySelector('select'))?.focus();return}
  if((e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==='y')}
  if(e.key==='Escape'){sideOpen=drawer=false;layout()}
 }
 function header(preserve){
  if(preserve){
   tools.querySelector('[data-lab=undo]').disabled=!before.length;
   tools.querySelector('[data-lab=redo]').disabled=!after.length
  }else
  tools.innerHTML=button('help','计算口径','info')+button('undo','','undo','',`title="撤销测试操作" aria-label="撤销测试操作" ${before.length?'':'disabled'}`)+button('redo','','redo','',`title="重做测试操作" aria-label="重做测试操作" ${after.length?'':'disabled'}`)+`<i class="sep"></i>`+button('new','新建','plus','btn')+button('load','导入方案','open','btn')+button('save','导出方案','download','btn')+'<input type="file" id="labFile" accept=".json,.vix3test" hidden>';
  $('status').innerHTML=ic(saved?'saved':'info')+(saved?'测试方案 · 本机自动保存':'自动保存失败');
  $('statusR').textContent='单一市场 · 每周估算 · 不修改设定草稿'
 }
 function conditions(){
  const plan=labQueue(s.queue||[],r.tech);
  const cnt=Object.keys(s.limits).length+(s.land!=null);
  const group=(ico,title,action,count,content)=>`<section><h3>${ic(ico)}${title}<span class="spring"></span>${action?button(action,count+' '+ic('right')):''}</h3>${content}</section>`;
  const badge=(action,n,v)=>button(action,esc(n)+' '+ic('right'),'','labBadge',v);
  const buffList=s.buffs.map(id=>countryBuffs.find(x=>x.id===id)).filter(Boolean).concat(s.custom);
  const opts=(key,title)=>`<label class="labSwitch"><span>${title}</span><input type="checkbox" data-labcheck="${key}" ${s[key]?'checked':''}></label>`;
  return `<div class="labCondTitle"><b>测试条件</b><span class="spring"></span>${button('demo','载入示例','reset')}${button('settings','','x','minor labNarrow','aria-label="关闭条件"')}</div>`+
   group('people','人口与收入','',0,`<div class="labInputs">${labelInput('pop','总人口',s.pop,0,1e12,1,'人')}${labelInput('wealth','财富等级',s.wealth,1,99,1,'级')}${labelInput('workPct','劳动力比例',s.workPct,0,100,'any','%')}${labelInput('wage','基准年薪',s.wage,0,1e7,'any','£')}</div>
    <div class="labEmployment"><div class="spread">可用劳动力 <b>${fmt(r.pop.workers,0)}</b></div><div class="labTrack"><i style="width:${r.pop.workers?Math.min(100,r.total.workers/r.pop.workers*100):0}%"></i></div>
    <div class="spread"><span>已就业 ${fmt(r.total.workers,0)}</span>${r.total.jobs>r.pop.workers?tone(-1,'缺 '+fmt(r.total.jobs-r.pop.workers,0)):'闲置 '+fmt(r.pop.workers-r.total.workers,0)}</div></div>`)+
   group('flask','科技树','research',r.tech.size+' / '+byType(techType).length,`<div class="labBranch">${Object.keys(branches).map(v=>button('research',`${branches[v]} <b>${[...r.tech].filter(k=>get(k).branch===v).length}</b>`,'','',`data-id="${v}"`)).join('')}</div><div class="spread rtLaunch">${button('research','打开科技树','flask')}<small>${plan.length?'待研究 '+plan.length+' 项':'已解锁 '+r.tech.size+' 项'}</small></div>`)+
   group('shield','国家加成','buff',buffList.length+' 项',`<div class="labTokens">${buffList.map((v,i)=>badge(s.custom.includes(v)?'custom':'buff',v.name,`data-id="${s.custom.indexOf(v)}" title="${esc(v.effects.map(effectText).join('，'))}"`)).join('')}${button('buff','选择加成','plus')}${button('custom','自定义','settings')}</div>`)+
   group('map','资源潜力','resources',cnt+' 项',`<div class="labLines">${s.land!=null?`<span>可耕地</span><b>${fmt(r.used)} / ${fmt(s.land)}</b>`:''}${Object.entries(s.limits).filter(([k])=>r.entries.has(k)).map(([k,v])=>`${link('plant',k)}<b>${fmt(r.entries.get(k).levels)} / ${fmt(r.entries.get(k).limit)}</b>`).join('')}</div>${button('resources','调整上限或套用州数据','settings')}`)+
   group('settings','市场规则','',0,opts('dynamic','供需浮动价格')+opts('shortages','原料短缺减产')+button('trade',`外部订单 · ${Object.keys(s.trade).length} 项`,'switch'))+
   (r.pop.unassigned>.001?alert(`有 ${cash(r.pop.unassigned)} 的居民预算无法分配，请检查商品与份额。`):'')
 }
 function top(){
  const t=r.total;
  const pin=s.baseline?.totals;
  const values=[['产出收入',t.output],['原料支出',t.input],['工资支出',t.wages],['经营盈亏',t.profit],['未税消费',r.spending]];
  return `<div class="labKpis">${values.map(([k,v],i)=>`<div><div>${k} <small>/ 周</small></div><b class="${i===3?cls(v):''}" title="${cash(v)}">${cash(v)}</b>${pin?`<small>较基准 ${tone((i===1||i===2?-1:1)*(v-pin[i]),sign(v-pin[i]))}</small>`:''}</div>`).join('')}</div>`
 }
 function toolbar(){
  const pin=s.baseline;
  const tabs=economyTabLabels(r,fmt,cash).map(([id,label,ico,stat])=>button(id,`<div class="tabName">${ic(ico)}${label}</div><small class="${id==='infra'&&r.infra.balance<0?'negative':''}">${stat}</small>`,'',tab===id?'on':'',`aria-pressed="${tab===id}"`)).join('');
  const nav=`<div class="labTabs economicTabs">${tabs}</div>`;
  const settings=button('settings','条件','settings','minor labNarrow');
  const record=button('pin',pin?'取消基准':'记录基准','pin','minor');
  if(report){
   const [id,label,ico]=report.action;
   return nav+`<div class="labToolbar reportBar">${settings}<b>${report.title}</b><span class="spring"></span>${record}${button('policies','设置','settings','minor reportNarrow')}${button(id,label,ico,'btn primary')}</div>`
  }
  const plants=tab==='plants',list=plants?[['','全部建筑'],['loss','亏损'],['blocked','受限或待解锁']]:[['','有订单'],['all','全部商品'],['deficit','供不应求'],['extra','供过于求'],['short','严重短缺'],['trade','有外部订单']];
  return nav+`<div class="labToolbar">${settings}<div class="finder">${ic('search')}<input id="labSearch" type="search" aria-label="筛选测试条目" value="${esc(filter)}" placeholder="${plants?'搜索建筑、产出或原料':'搜索商品'}"></div><select id="labKind" aria-label="筛选状态">${choices(list,kind)}</select><small id="labCount"></small><span class="spring"></span>${record}${button(plants?'build':'trade',plants?'添加建筑':'外部订单',plants?'plus':'switch','btn primary')}</div>`
 }
 function layout(){
  $lab.classList.toggle('showLeft',sideOpen);$lab.classList.toggle('showRight',drawer)
 }
 // On blur, retain the element the pointer is moving to. Replacing the whole
 // panel between mousedown and click would swallow the next edit.
 function patchChildren(node,next){
  const kids=[...next.childNodes];
  for(const [i,n] of kids.entries()){
   const old=node.childNodes[i];
   if(!old){node.append(n);continue}
   if(old.isEqualNode(n))continue;
   if(old.nodeName!==n.nodeName||n.nodeType!==1){old.replaceWith(n);continue}
   for(const a of [...old.attributes])if(!n.hasAttribute(a.name)&&!(old.tagName==='DETAILS'&&a.name==='open'))old.removeAttribute(a.name);
   for(const a of n.attributes)if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
   if(old.matches('input[type="number"]'))old.value=n.value;
   patchChildren(old,n)
  }
  while(node.childNodes.length>kids.length)node.lastChild.remove()
 }
 function open(preserve=false){
  load();r=labCalculate(s);
  if(!r.pop.groups.some(g=>g.need===selectedNeed))selectedNeed=r.pop.groups[0]?.need||'pop_needs:popneed_basic_food';
  report=['infra','tax','living','stats'].includes(tab)?economicReport(s,r,tab,selectedNeed,{fmt,cash,pct,sign,cls,tone,button,link,choices,labelInput,section,panelTitle,line,msg,alert,statsView}):null;
  if(!r.entries.has(active))active=r.entries.keys().next().value||'';
  if(!r.goods.has(good))good=r.goods.keys().next().value||'';
  const scroll=['labLeft','labList','labRight'].map(k=>[$(k)?.scrollLeft||0,$(k)?.scrollTop||0]);
  const focusKey=tab==='stats'?statsView.mode+(statsView.mode==='roles'?statsView.role:statsView.sector):tab==='plants'?active:good;
  if(slot!==tab+focusKey)scroll[2]=[0,0];
  if(!slot.startsWith(tab))scroll[1]=[0,0];
  slot=tab+focusKey;
  header(preserve);
  const root=preserve?document.createElement('div'):$lab;
  root.innerHTML=`<div id="labLeft">${conditions()}</div><div id="labMain">${top()}${toolbar()}<div id="labList"></div><div id="labFoot"></div></div><div id="labRight">${report?report.side:tab==='plants'?plantPanel():goodPanel()}</div>`;
  table(root);
  if(preserve)patchChildren($lab,root);
  layout();
  ['labLeft','labList','labRight'].forEach((k,i)=>$(k).scrollTo(...scroll[i]))
 }


 const arrow=(field,title)=>`<th>${button('sort',title+(sort===field?(rev?' ↓':' ↑'):''),'','',`data-id="${field}"`)}</th>`;
 const stepper=(a)=>`<div class="labStep">${button('minus','−','','',`data-id="${esc(a.id)}" aria-label="减少${esc(name(a.id))}" ${a.line.n?'':'disabled'}`)}${numInput('levels',name(a.id)+'等级',a.line.n,0,1e9,1,`data-id="${esc(a.id)}"`)}${button('plus','+','','',`data-id="${esc(a.id)}" aria-label="增加${esc(name(a.id))}"`)}</div>`;
 const deltaBar=x=>`<div class="labDelta"><i><em style="width:${Math.min(Math.abs(x)*66.667,50)}%;${x<0?'right':'left'}:50%;background:${x>0?'#d78936':'#3d86dd'}"></em></i><span>${pct(100*x)}</span></div>`;
 function table(root=$lab){
  const $=id=>root.querySelector('#'+id);
  if(report){
   $('labList').innerHTML=report.html;$('labFoot').innerHTML=`<small>${esc(report.foot)}</small>`;
   return
  }
  const plants=tab==='plants',t=r.total;
  const cols=plants?[['title','建筑'],['n','等级'],['workers','就业'],['output','产出 £'],['input','投入 £'],['wages','工资 £'],['profit','盈亏 £']]:[['title','商品'],['produced','生产'],['consumed','生产消耗'],['household','居民需求'],['external','外部净供给'],['balance','供需差'],['price','市价 £'],['change','较基价']];
const arr=[];
  if(plants)for(const [id,a] of r.entries){
   const b=a.actual;
   if(kind==='loss'&&b.profit>=0||kind==='blocked'&&!a.status)continue;
   if(!searchable(id,filter)&&!a.definition.rows.some(v=>searchable(v.g,filter)))continue;
   arr.push({...b,id,n:a.line.n,title:name(id),a})
  }else for(const [id,g] of r.goods){
   if(!searchable(id,filter))continue;
   if(!kind&&!filter&&!g.buy&&!g.sell||kind==='deficit'&&g.balance>=-1e-7||kind==='extra'&&g.balance<=1e-7||kind==='short'&&!g.tight||kind==='trade'&&!g.external)continue;
   arr.push({...g,id,title:name(id)})
  }
  if(sort)arr.sort((a,b)=>(rev?-1:1)*(sort==='title'?a.title.localeCompare(b.title,'zh'):a[sort]-b[sort]));
  else if(!plants)arr.sort((a,b)=>Math.max(b.buy,b.sell)*b.base-Math.max(a.buy,a.sell)*a.base);
  const row=v=>{
   const id=v.id,action=plants?'plant':'good';
   return `<tr class="${(plants?active:good)===id?'selected':''}" data-select="${action}" data-id="${esc(id)}"><td>${link(action,id)}${plants&&v.a.status?`<small class="labStatus">${v.a.status}</small>`:!plants&&v.tight?'<small class="labStatus">短缺</small>':''}</td>`+(plants?`<td>${stepper(v.a)}</td><td>${fmt(v.workers,0)}</td><td>${fmt(v.output)}</td><td>${fmt(v.input)}</td><td>${fmt(v.wages)}</td><td class="${cls(v.profit)}"><b>${fmt(v.profit)}</b></td>`:
    `<td>${amount(v.produced)}</td><td>${amount(v.consumed)}</td><td>${amount(v.household)}</td><td>${v.external?sign(v.external):'—'}</td><td class="${cls(v.balance)}">${sign(v.balance)}</td><td><b>${fmt(v.price)}</b></td><td>${deltaBar(v.change)}</td>`)+`</tr>`
  };
  $('labCount').textContent=`${arr.length} 项 · 每周`;
  const sum=plants&&arr.length?`<tfoot><tr><td>${arr.length===r.entries.size?'全国合计':'筛选合计'}</td>${['n','workers','output','input','wages','profit'].map(k=>{const n=arr.reduce((x,y)=>x==null||y[k]==null?null:x+y[k],0);return `<td class="${k==='profit'?cls(n):''}">${fmt(n,k==='workers'?0:2)}</td>`}).join('')}</tr></tfoot>`:'';
  $('labList').innerHTML=`<table class="labTable ${plants?'operating':'prices'}"><thead><tr>${cols.map(c=>arrow(...c)).join('')}</tr></thead><tbody>${arr.map(row).join('')}</tbody>${sum}</table>`+(arr.length?'':`<div class="labEmpty">${!r.entries.size&&plants?'从添加建筑开始配置生产线':'没有匹配的条目'}${!r.entries.size&&plants?button('build','添加建筑','plus','btn'):''}</div>`);
  const all=[...r.goods.entries()],tight=all.filter(([g,a])=>a.tight);
 
  const result=plants?`${r.entries.size} 种建筑　${fmt([...r.entries.values()].reduce((sum,a)=>sum+a.levels,0))} 级可运行　${fmt(t.jobs,0)} 个岗位`: `${all.filter(([,a])=>a.balance< -1e-7).length} 种供不应求　${all.filter(([,a])=>a.balance>1e-7).length} 种供过于求`;
  const sample=all.filter(([,a])=>a.produced>0&&a.buy>0).sort((a,b)=>b[1].buy*b[1].price-a[1].buy*a[1].price).slice(0,5);
  $('labFoot').innerHTML=`<div class="spread"><small>${result}</small>${button('short',`严重短缺 ${tight.length} 种 ${ic('right')}`,'','minor '+(tight.length?'labOrange':''))}</div>`+(plants?`<div class="labTicker">${button('goods','市场价格','box')}${sample.map(([g,a])=>`<div>${link('good',g)} <b>${cash(a.price)}</b> <span class="${a.change>0?'labOrange':'quiet'}">${pct(100*a.change)}</span></div>`).join('')}</div>`:msg('供需差 = 本地生产 + 外部净供给 − 生产消耗 − 居民需求。点商品查看买卖单和价格。'))+
  (r.unpriced.length?alert('缺少商品基价，请在设定工作台补全。'):'')
 }
 const panelTitle=(icon,text,extra='')=>`<div class="labTitle">${ic(icon)}<b>${esc(text)}</b><span class="spring"></span>${extra}${button('close','','x','','aria-label="关闭明细"')}</div>`;
 const line=(left,right)=>`<div class="labPair"><span>${left}</span><b>${right}</b></div>`;
 const section=(title,html,extra='')=>`<section><h3>${title}<span class="spring"></span>${extra}</h3>${html}</section>`;
 function plantPanel(){
  const a=r.entries.get(active);
  if(!a)return panelTitle('plant','建筑明细')+msg('添加建筑后，可在这里调整各组生产方式。');
  const infra=r.infra.rows.find(x=>x.id===active),taxRow=r.fiscal.buildings.get(active);
  const b=a.actual,x=a.definition;
  const missing=a.locks.length?alert('尚未解锁 · '+a.locks.map(name).join('、'))+button('unlock','前往科技树','flask'):'';
  const cap=a.limit!==Infinity?line('资源或等级上限',`${fmt(a.limit)} 级`):'';
  const constraints=a.levels<a.line.n&&!a.locks.length&&!a.warnings.length?alert(`受资源潜力或可耕地限制，仅 ${fmt(a.levels)} 级可运行。`)+button('resources','调整资源','map'):'';
  const ops=a.config.map(({g,m,options})=>{
   const opt=options.map(id=>{
    const needs=labMissing([id],r.tech);
    const law=out(id).find(([role,k])=>role==='需法律'&&type(k)==='laws');
    return [id,name(id)+(law?' · '+name(law[1]):'')+(get(id).tp?' '+percent(get(id).tp):'')+(needs.length?' · 需'+needs.map(name).join('、'):'')]
   });
   return `<label><span>${esc(name(g))}</span><select data-method="${esc(g)}" aria-label="${esc(name(g))}生产方式" ${options.length?'':'disabled'}>${choices(opt,m)||'<option>未配置</option>'}</select></label>`
  }).join('');
  const impacts=[...x.applied.map(([id,v])=>line(esc(name(id)),pct(v))),...x.techEffects.filter(t=>t.active.length).map(z=>line(esc(name(z.k)),esc(z.active.map(effectText).join('，')))),...x.bonuses.map(([n,f])=>line(esc(n),esc(effectText(f))))].join('');
  const details=`<div class="labRecipe">${ops}</div>${missing}${a.warnings.map(alert).join('')}${constraints}
   <details class="labEffects"><summary>吞吐量 ${pct(x.rate)}　<small>方式 ${pct(x.pmRate)}　科技 ${pct(x.techRate)}　国家 ${pct(x.bonusRate)}</small></summary>${impacts||msg('当前组合无额外生产修正。')}</details>`;
  const flows=['产出','投入'].map(role=>b.flows.filter(f=>f.role===role).map(f=>{
   const price=r.goods.get(f.g)?.price;
   return `<div><span><i class="${role==='投入'?'in':'out'}">${role}</i>${link('good',f.g)}</span><span>${fmt(f.q)}</span><span>${fmt(price)}</span><b>${price==null?'—':fmt(price*f.q)}</b></div>`
  }).join('')).join('');
  const stats=r.stats.plants.get(active);
  const payroll=stats.occupations.map(o=>line(link('job',o.role),fmt(o.people,0)+' 人')).join('');
  const diff=b.profit-(s.baseline?.profits[active]??0);
  const profit=`${line('产出收入',cash(b.output))}${line('原料支出',cash(b.input))}<details><summary>工资支出 <b>${cash(b.wages)}</b></summary>${payroll}${line('人均周薪',cash(a.wage))}</details><div class="labProfit">${line('经营盈亏',tone(b.profit,cash(b.profit)))}${s.baseline?line('较基准变化 £',tone(diff,sign(diff))):''}</div>`;
  const loss=b.shortage>.00001?alert(`原料短缺使产量和用量降低 ${fmt(100*b.shortage)}%。短缺商品为`+b.flows.filter(f=>f.role==='投入'&&r.goods.get(f.g)?.shortage>1e-7).map(f=>name(f.g)).join('、')):'';
  return panelTitle('plant',name(active),button('remove','','trash','minor','title="移除建筑" aria-label="移除建筑"'))+
   `<section class="labRun"><div class="spread"><b>建筑等级</b>${stepper(a)}</div>${cap}${line(`就业 ${fmt(b.workers,0)} / ${fmt(b.jobs,0)}`,`开工率 ${fmt(b.scale*100*a.levels/(a.line.n||1),1)}%`)}${loss}</section>`+
   section('生产方式',details,button('resetPm','恢复首项','reset'))+
   section('每周投入产出',`<div class="labFlows"><div><span>商品</span><span>数量</span><span>市价 £</span><span>金额 £</span></div>${flows}</div>`+(!flows?msg('当前没有商品订单。'):'')+`<div class="labIncome">${profit}</div>`)+
   section('经济贡献',line(button('breakdown','年化 GDP 贡献','','minor','data-id="plants"'),cash(stats.gdp))+line(button('infra','基建使用 / 供给'),(infra.unknown?'待核':fmt(infra.used))+' / '+fmt(infra.supply))+line(button('tax','每周直接税'),cash(taxRow.total))+msg('直接税按本建筑的就业与分红来源统计。'))
 }
 function goodPanel(){
  const a=r.goods.get(good);
  if(!a)return '';
  const ref=s.baseline?.quotes[good];
  const taxed=r.fiscal.goods.get(good);
  const sources=r.pop.groups.flatMap(g=>g.items.filter(x=>x.good===good).map(x=>line(link('need',g.need),fmt(x.q)+' · '+fmt(x.share*100)+'%')));
  const flow=role=>[...r.entries.values()].flatMap(v=>v.actual.flows.filter(x=>x.role===role&&x.g===good&&x.q>0).map(x=>[v.id,x.q])).sort((u,v)=>v[1]-u[1]).map(([k,q])=>line(link('plant',k),fmt(q))).join('');
  const sellers=flow('产出')+(a.external>0?line('外部供给',fmt(a.external)):'');
  const buyers=flow('投入')+(a.household?line('居民消费',fmt(a.household)):'')+(a.external<0?line('外部需求',fmt(-a.external)):'');
  const order=(label,v)=>`<div class="labOrder">${line(label,fmt(v))}<div class="labTrack"><i style="width:${100*v/Math.max(a.buy,a.sell,1e-10)}%"></i></div></div>`;
  return panelTitle('box',name(good))+`<section><div class="labPrice"><strong>${cash(a.price)}</strong><span>${pct(100*a.change)}</span><small>基价 ${cash(a.base)}</small></div>${order('卖单',a.sell)}${order('买单',a.buy)}${line('供需差',tone(a.balance,sign(a.balance)))}
  ${a.tight?alert('卖单不足买单一半'+(a.shortage?'，相关生产线最多减产 '+fmt(a.shortage*100)+'%。':'。')):''}
  ${ref?msg('较基准 · 市价 £'+sign(a.price-ref[0])+'　产量 '+sign(a.produced-ref[1])+'　买单 '+sign(a.buy-ref[2])):''}
  ${msg(!s.dynamic?'浮动价格已关闭，按基价结算。':good==='goods:gold'?'黄金按固定基价结算。':'供需失衡幅度按较少一方的订单量计算，价格最多偏离基价 75%。')}</section>`+
  section('供应来源',sellers||msg('本周没有卖单。'),button('producer','添加生产建筑','plus'))+
  section('需求去向',buyers||msg('本周没有买单。'))+
  section('居民购买',line('含税单价',cash(a.price*(1+taxed.rate)))+line('消费税收入 / 周',cash(taxed.tax))+sources.join('')+(sources.length?msg('按需求组显示购买数量与组内预算份额。'):''),button('taxGoods','设置消费税'))+
  section('外部订单',`<div class="labInputs">${labelInput('net','每周净供给',a.external,-1e12,1e12,'any','')}</div>`+msg('正数增加卖单，负数增加买单。用于模拟进出口或未配置的外部市场。'))
 }


 function modal(title,html,fn,ok='应用'){
  ask(title,`<div class="labModal">${html}</div>`,fn,ok)
 }
 const searchBar=(title,groups=[],pick='')=>`<div class="line"><input type="search" id="lf" aria-label="${title}" placeholder="${title}">${groups.length?`<select id="lc" aria-label="分类筛选">${choices(groups,pick)}</select>`:''}</div>`;
 const selection='<div class="labChoices" id="lopts"></div>';
 const range=(k,v,attr)=>`<label class="labChoice"><input type="checkbox" ${attr}><span><b>${esc(k)}</b><small>${esc(v)}</small></span></label>`;
 function techChooser(branch='',targets=[],purpose='',onReady=null,resume=null){
  researchTree({known:r.tech,queue:s.queue,branch,targets,purpose,onCancel:resume,commit:(techs,queue,ready)=>{
   change(()=>{
    s.techs=techs;s.queue=queue;
    if(onReady&&ready)onReady()
   });
   if(!ready&&onReady){
    notify('已保存研究计划。尚未满足科技要求，原建筑与生产方式保持不变。');
    resume?.()
   }
  }})
 }
 function buffChooser(){
  const items=countryBuffs.concat(s.custom.map((x,i)=>({...x,id:'*'+i,source:'自定义'})));
  const selected=new Set([...s.buffs,...s.custom.map((x,i)=>'*'+i)]);
  modal('国家加成',searchBar('搜索名称、目标或商品',[['','全部来源'],...unique(items.map(x=>x.source)).map(k=>[k,k])])+`<div class="spread labBulk"><small id="lcount"></small><label><input type="checkbox" id="lOn">仅看已选</label>${button('clearAll','清空全部')}</div>`+selection+msg('采用已获得的生产修正。同组互斥项会相互替换，不校验事件时效、繁荣门槛或政治条件。取消自定义加成后会从此方案删除。'),()=>change(()=>{
   s.buffs=countryBuffs.filter(x=>selected.has(x.id)).map(x=>x.id);
   s.custom=s.custom.filter((x,i)=>selected.has('*'+i))
  }));
  function show(){
   const q=$('lf').value.trim().toLowerCase(),src=$('lc').value;
   const result=items.map(a=>{
    if(src&&src!==a.source||$('lOn').checked&&!selected.has(a.id))return '';
    const text=a.source+' · '+[...a.effects.map(effectText),infraConfig.buffs[a.id]?.label].filter(Boolean).join('，');
    if(!(a.name+text).toLowerCase().includes(q))return '';
    return range(a.name,text,`value="${esc(a.id)}" ${selected.has(a.id)?'checked':''}`)
   }).filter(Boolean);
   $('lopts').innerHTML=result.join('')||blank();
   $('lcount').textContent=`已选 ${selected.size} 项　显示 ${result.length} / ${items.length}`
  }
  $('lopts').onchange=e=>{
   const id=e.target.value,group=items.find(x=>x.id===id)?.group;
   if(e.target.checked){
    if(group)for(const x of items)if(x.group===group)selected.delete(x.id);
    selected.add(id)
   }else selected.delete(id);
   show()
  };
  $('lf').oninput=$('lc').onchange=$('lOn').onchange=show;
  $('form').querySelector('[data-lab="clearAll"]').onclick=()=>{selected.clear();show()};show()
 }
 const select=(id,title,opts)=>`<label class="field"><span>${title}</span><select id="${id}">${choices(opts)}</select></label>`;
 function custom(index){
  const entry=s.custom[index],effect=entry?.effects[0];
  modal('自定义国家加成',question('名称','lName',entry?.name||'')+select('lMetric','修正项目',[['tp','吞吐量'],['input','商品投入'],['output','商品产出']])+select('lScope','作用范围',[['all','全部建筑'],['building_groups','建筑组及子组'],['buildings','指定建筑']])+select('lTarget','目标',[])+select('lGood','商品',names(byType(GOODS)))+question('修正幅度（%）','lPct',effect?.value??5,'type="number" step="any" min="-100" max="1000000"')+msg('正数表示提高，负数表示降低。仅作用于本测试方案。'),()=>{
   const title=$('lName').value.trim(),metric=$('lMetric').value;
   if(!title)return '请填写加成名称';
   const f={metric,scope:$('lScope').value==='all'?'all':$('lTarget').value,value:+$('lPct').value};
   if(metric!=='tp')f.good=$('lGood').value;
   change(()=>{
    if(entry){entry.name=title;entry.effects[0]=f}
    else s.custom.push({name:title,effects:[f]})
   })
  },entry?'更新':'添加');
  function target(){
   const ty=$('lScope').value;
   $('lTarget').closest('label').hidden=ty==='all';
   $('lTarget').innerHTML=choices(names(byType(ty)),$('lTarget').value||effect?.scope);
   $('lGood').closest('label').hidden=$('lMetric').value==='tp'
  }
  if(effect){
   $('lScope').value=effect.scope==='all'?'all':type(effect.scope);
   $('lMetric').value=effect.metric;
   if(effect.good)$('lGood').value=effect.good
  }
  $('lScope').onchange=$('lMetric').onchange=target;target()
 }
 function resources(){
  const keys=unique([...labResourceKeys(),...Object.keys(s.limits),...s.lines.map(l=>l.id)]).sort((a,b)=>Number(!r.entries.has(a))-Number(!r.entries.has(b))||name(a).localeCompare(name(b),'zh'));
  modal('资源潜力与建筑上限',`<div class="line">${select('lRegion','按州套用',[['','请选择州'],...names(byType('state_regions').filter(k=>get(k).land?.length))])}${select('lPhase','资源阶段',[['0','开局潜力'],['1','全部阶段']])}${button('applyRegion','套用','map','btn')}</div>`+
   msg('填写可开发的建筑等级。留空表示不限，0 表示不可用。农场、牧场和种植园按列表原始顺序共享耕地。套用州数据会覆盖资源项，州内未列资源按 0 处理。')+
   `<div class="labLimits">${[['land','共享可耕地'],...keys.map(k=>[k,name(k)])].map(([k,n])=>`<label>${esc(n)}${numInput('cap',n,k==='land'?s.land:s.limits[k],0,1e9,1,`placeholder="不限" data-id="${esc(k)}"`)}</label>`).join('')}</div>`+button('unlimit','清空上限'),()=>{
   const limits={};let land=null;
   for(const el of $('form').querySelectorAll('[data-labnum]')){
    const id=el.dataset.id;if(el.value==='')continue;
    if(id==='land')land=+el.value;else limits[id]=+el.value
   }
   change(()=>{s.land=land;s.limits=limits})
  });
  $('form').querySelector('[data-lab="applyRegion"]').onclick=()=>{
   if(!$('lRegion').value)return;
   const t=get($('lRegion').value),set=new Set(labResourceKeys()),values=new Map(t.land.map(([b,x,y])=>[b,x+(+$('lPhase').value?y:0)]));
   for(const el of $('form').querySelectorAll('[data-labnum]')){
    const id=el.dataset.id;
    if(id==='land')el.value=t.v?.['可耕地']??'';
    else if(set.has(id))el.value=Math.max(0,Math.floor(values.get(id)||0))
   }
  };
  $('form').querySelector('[data-lab="unlimit"]').onclick=()=>{$('form').querySelectorAll('[data-labnum]').forEach(e=>e.value='')}
 }
 function trade(){
  const goods=byType(GOODS).slice().sort((a,b)=>Number(!s.trade[a])-Number(!s.trade[b])||name(a).localeCompare(name(b),'zh'));
  modal('外部订单',searchBar('搜索商品')+msg('每周净供给。正数表示外部供给，负数表示外部需求。留空或填 0 即移除。仅影响市场订单，不直接计入建筑收入。')+
   `<div class="labLimits">${goods.map(g=>`<label>${esc(name(g))}${numInput('order',name(g),s.trade[g],-1e12,1e12,'any',`placeholder="0" data-id="${esc(g)}"`)}</label>`).join('')}</div>`+button('erase','清空全部'),()=>{
   const trade={};
   for(const el of $('form').querySelectorAll('[data-labnum]'))if(+el.value)trade[el.dataset.id]=+el.value;
   change(()=>s.trade=trade)
  });
  const els=$('form').querySelectorAll('[data-labnum]');
  $('lf').oninput=()=>els.forEach(el=>el.parentElement.hidden=!searchable(el.dataset.id,$('lf').value.trim()));
  $('form').querySelector('[data-lab="erase"]').onclick=()=>els.forEach(el=>el.value='')
 }


 function build(produce=false){
  const selected=new Map(),special=['building_groups:bg_monuments','building_groups:bg_monuments_hidden'];
  const exclusionKey=STORE+'.excludedBuildingGroups';
  let excluded=new Set(special),shown=[];
  try{
   const stored=JSON.parse(localStorage.getItem(exclusionKey));
   if(Array.isArray(stored))excluded=new Set(stored.filter(id=>typeof id==='string'&&type(id)==='building_groups'))
  }catch{}
  const candidates=byType('buildings').filter(id=>!r.entries.has(id)).map(id=>{
   const group=out(id).find(x=>x[0]==='所属建筑组')?.[1],ms=(tree[id]||[]).flatMap(g=>tree[g]||[]);
   const makes=unique(ms.flatMap(k=>flows(k).filter(([role,g,q])=>role==='产出'&&q>0).map(v=>v[1])));
   if(produce&&!makes.includes(good))return null;
   const line={id,n:1,pm:{}};
   if(produce){
    for(const g of tree[id]||[]){
     const m=(tree[g]||[]).find(k=>flows(k).some(([role,obj,q])=>role==='产出'&&q>0&&obj===good));
     if(m){line.pm[g]=m;break}
    }
   }
   const needs=labMissing([id,...labConfig(line).map(c=>c.m)],new Set());
   const lock=needs.filter(k=>!r.tech.has(k));
   return {id,group,makes,line,needs,lock}
  }).filter(Boolean).sort((a,b)=>Number(!a.makes.length)-Number(!b.makes.length)||a.lock.length-b.lock.length||name(a.id).localeCompare(name(b.id),'zh'));
  const items=new Map(candidates.map(x=>[x.id,x]));
  const groups=names(unique(candidates.map(x=>x.group).filter(Boolean)));
  const otherGroups=names(byType('building_groups').filter(id=>!special.includes(id)));
  const exclude=(id,prefix='')=>`<label><input type="checkbox" data-hide-group="${esc(id)}" ${excluded.has(id)?'checked':''}>${prefix}${esc(name(id))}</label>`;
  const filters=`<div class="buildFilters">
   <label><input id="lOn" type="checkbox">仅已解锁</label>${special.map(id=>exclude(id,'隐藏')).join('')}
   <button type="button" class="minor" id="moreGroups" aria-controls="buildExclusions" aria-expanded="false">${ic('settings')}排除其他组 <span id="extraCount"></span>${ic('down')}</button></div>
   <div id="buildExclusions" hidden><div class="spread"><small>勾选要排除的建筑组，该组已选建筑也会取消勾选。</small><button type="button" class="minor" id="showAllGroups">清除排除</button></div>
    <div class="buildGroupList">${otherGroups.map(([id])=>exclude(id)).join('')}</div></div>`;
  const actions=`<div class="buildActions">
    <label><input type="checkbox" id="buildAll">全选当前结果</label>
    <small id="lcount"></small><span class="spring"></span>
    <label><input type="checkbox" id="buildReview">仅看已选</label>
    <button type="button" class="minor" id="buildClear">清空已选</button>
   </div>`;
  modal(produce?'可生产「'+name(good)+'」的建筑':'添加建筑',`<div id="buildingPicker">
   ${searchBar('搜索建筑或产出商品',[['','全部建筑组'],...groups])}${filters}${actions}${selection}
   <div class="buildTotals"><label>默认等级 <input id="lLevels" aria-label="默认等级" type="number" required min="1" max="1000000000" step="1" value="1"></label>
   <span id="buildCount" role="status"></span></div><p id="lInfo" class="labHint"></p></div>`,()=>{
   if(!selected.size)return '请先勾选建筑';
   const batch=[...selected.keys()].map(id=>items.get(id));
   const lines=batch.map(x=>({...x.line,n:level(x.id)}));
   if(lines.some(l=>!valid(l.n)))return '请检查已选建筑的等级，最小为 1，且必须是整数';
   const missing=unique(batch.flatMap(x=>x.lock));
   const add=()=>{
    s.lines.push(...lines);
    active=lines[0].id;switchTab('plants');sideOpen=false;drawer=true
   };
   if(!missing.length)change(add);
   else{
    const targets=unique([...missing,...batch.flatMap(x=>x.needs)]);
    const resume=()=>{
     for(const x of candidates)x.lock=x.needs.filter(k=>!r.tech.has(k));
     show();dlg.showModal()
    };
    queueMicrotask(()=>techChooser('',targets,lines.length===1?'添加建筑':'添加 '+lines.length+' 种建筑',add,resume))
   }
  },'添加');
  const panel=$('buildingPicker'),list=$('lopts'),defaults=$('lLevels'),review=$('buildReview'),allBox=$('buildAll');
  const level=id=>Number(selected.get(id)??defaults.value);
  const valid=n=>Number.isInteger(n)&&n>0&&n<=1e9;
  function info(){
   const checked=shown.filter(x=>selected.has(x.id)).length;
   allBox.checked=shown.length>0&&shown.length===checked;
   allBox.indeterminate=checked>0&&checked<shown.length;
   allBox.disabled=!shown.length;
   const ids=[...selected.keys()],locked=ids.filter(id=>items.get(id).lock.length).length;
   const count=ids.length,hidden=count-checked;
   const levels=ids.map(level);
   $('lcount').textContent='显示 '+shown.length+' 种';
   $('buildClear').disabled=!count;
   $('buildCount').textContent=`已选 ${count} 种`+(count&&levels.every(valid)?` · 共 ${num(levels.reduce((sum,n)=>sum+n,0))} 级`:'')+(hidden?`（${hidden} 种未显示）`:'');
   $('ok').disabled=!count;
   $('ok').textContent=locked?'前往科技树':count?`添加 ${count} 种建筑`:'添加';
   $('lInfo').textContent=locked?`${locked} 种建筑还需研究，满足全部科技条件后一起添加。`:count?'可在已勾选的行内单独修改等级。':'可跨搜索和建筑组多选。已有建筑请在经营表中调整等级。'
  }
  function show(resetScroll=false){
   const q=$('lf').value.trim(),category=$('lc').value;
   const scroll=resetScroll?0:list.scrollTop;
   $('lf').disabled=$('lc').disabled=$('lOn').disabled=review.checked;
   $('extraCount').textContent=otherGroups.filter(([id])=>excluded.has(id)).length||'';
   for(const opt of $('lc').options)opt.disabled=excluded.has(opt.value);
   shown=candidates.filter(x=>!excluded.has(x.group)&&(review.checked?selected.has(x.id):
    (!category||x.group===category)&&(!$('lOn').checked||!x.lock.length)&&(searchable(x.id,q)||x.makes.some(g=>searchable(g,q)))));
   list.innerHTML=shown.map(x=>{
    const picked=selected.has(x.id);
    const text=[x.group?name(x.group):'',x.makes.map(name).join('、')].filter(Boolean).join(' · ');
    const limit=s.limits[x.id]!=null?' · 上限 '+s.limits[x.id]:'';
    return `<div class="buildRow"><label class="labChoice"><input type="checkbox" name="building" value="${esc(x.id)}" ${picked?'checked':''}><span><b>${esc(name(x.id))}</b><small>${esc(text)}</small></span>
     <small class="${x.lock.length?'buildLocked':''}">${esc((x.lock.length?'需'+x.lock.map(name).join('、'):'可建造')+limit)}</small></label>
     ${picked?`<label class="buildQty"><input type="number" required step="1" min="1" max="1000000000" data-level-for="${esc(x.id)}" aria-label="${esc(name(x.id))}初始等级" value="${esc(selected.get(x.id)??defaults.value)}">级</label>`:''}</div>`
   }).join('')||`<p class="labEmpty">${review.checked?'还没有勾选建筑':candidates.length?'没有符合条件的建筑，请调整筛选条件。':'可选建筑均已添加。'}</p>`;
   list.scrollTop=scroll;info()
  }
  function updateExclusions(){
   excluded=new Set([...panel.querySelectorAll('[data-hide-group]:checked')].map(e=>e.dataset.hideGroup));
   for(const id of selected.keys())if(excluded.has(items.get(id).group))selected.delete(id);
   if(excluded.has($('lc').value))$('lc').value='';
   if(!selected.size)review.checked=false;
   try{localStorage.setItem(exclusionKey,JSON.stringify([...excluded]))}catch{notify('当前浏览器未能保存建筑组过滤设置')}
   show(true)
  }
  $('moreGroups').onclick=()=>{
   const area=$('buildExclusions');area.hidden=!area.hidden;
   $('moreGroups').setAttribute('aria-expanded',String(!area.hidden))
  };
  $('showAllGroups').onclick=()=>{
   panel.querySelectorAll('[data-hide-group]').forEach(el=>el.checked=false);updateExclusions()
  };
  panel.querySelectorAll('[data-hide-group]').forEach(el=>el.onchange=updateExclusions);
  $('lf').oninput=$('lc').onchange=$('lOn').onchange=review.onchange=()=>show(true);
  $('lf').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault()};
  defaults.oninput=()=>{
   for(const el of list.querySelectorAll('[data-level-for]'))if(selected.get(el.dataset.levelFor)==null)el.value=defaults.value;
   info()
  };
  list.oninput=e=>{
   const id=e.target.dataset.levelFor;if(!id)return;
   selected.set(id,e.target.value);info()
  };
  list.onchange=e=>{
   const el=e.target;if(el.name!=='building')return;
   if(el.checked)selected.set(el.value,null);else selected.delete(el.value);
   if(!selected.size)review.checked=false;
   show();
   [...list.querySelectorAll('[name=building]')].find(n=>n.value===el.value)?.focus({preventScroll:true})
  };
  allBox.onchange=()=>{
   for(const x of shown){
    if(!allBox.checked)selected.delete(x.id);
    else if(!selected.has(x.id))selected.set(x.id,null)
   }
   if(!selected.size)review.checked=false;
   show()
  };
  $('buildClear').onclick=()=>{selected.clear();review.checked=false;show()};
  show()
 }
 function ladder(){
  const v=r.living;
  if(!v.levels.length){modal('比较财富档位',msg(v.reason||'请先设置人口。'),null);return}
  const body=v.levels.map(({level,cost})=>{
   const gap=cost==null?null:v.income-cost;
   return `<label class="ladderRow ${level===v.current?'today':''}"><span><input type="radio" name="wealthTarget" value="${level}" ${level===v.current?'checked':''}>${level} 级</span><small>${level===v.current?'当前':level===v.affordable?'最高可维持':''}</small><span>${cash(cost)}</span>${tone(gap,cash(gap))}</label>`
  }).join('');
  modal('比较财富档位',msg(`每周可支配收入 ${cash(v.income)}。以下按现有价格和供给估算，应用新档位后会重新计算供需和价格。`)+
   `<div class="ladderTable"><div class="ladderRow"><b>财富</b><span></span><span>含税周支出</span><span>周结余</span></div>${body}</div>`,()=>{
    const target=+$('form').querySelector('input[name=wealthTarget]:checked').value;
    change(()=>s.wealth=target)
   },'按所选档位试算');
  $('form').querySelector('.ladderRow.today').scrollIntoView({block:'center'})
 }
 function taxGoods(){
  const chosen=new Set(s.tax.goods),ids=byType(GOODS).slice().sort((a,b)=>Number(chosen.has(b))-Number(chosen.has(a))||r.fiscal.goods.get(b).base-r.fiscal.goods.get(a).base);
  modal('选择消费税商品',searchBar('按商品名称搜索')+
   `<div class="labBulk spread"><label><input type="checkbox" id="taxBuying">仅有居民购买</label><small id="taxStat"></small><button type="button" class="minor" id="taxAll">全选当前</button><button type="button" class="minor" id="taxNone">清空</button></div>`+
   selection+msg('按居民实际购买额征收。调整后会重新估算同组替代、价格与税收，不向工厂用料征税。'),()=>change(()=>s.tax.goods=[...chosen]));
  let visible=[];
  function refresh(){
   visible=ids.filter(g=>(!$('taxBuying').checked||r.goods.get(g).household>0)&&searchable(g,$('lf').value.trim()));
   $('taxStat').textContent=`已选 ${chosen.size} 种 · 显示 ${visible.length} 种`;
   $('lopts').innerHTML=visible.map(g=>range(name(g),`居民购买 ${fmt(r.goods.get(g).household)} · 未税支出 ${cash(r.fiscal.goods.get(g).base)} / 周`,`value="${esc(g)}" ${chosen.has(g)?'checked':''}`)).join('')||blank()
  }
  $('lopts').onchange=e=>{const x=e.target;x.checked?chosen.add(x.value):chosen.delete(x.value);refresh()};
  $('taxAll').onclick=()=>{visible.forEach(k=>chosen.add(k));refresh()};
  $('taxNone').onclick=()=>{chosen.clear();refresh()};
  $('lf').oninput=$('taxBuying').onchange=refresh;refresh()
 }
 function help(){
  modal('数值测试的计算口径',`<div class="labHelp"><h3>一个市场，按周估算</h3>${msg('测试采用原版与 Tech & Res 合并设定和当前草稿。首次打开是自拟的工业示例，可新建空白方案。测试条件自动保存在本机，导出的测试方案含条件和对比基准，引用的自建设定需要另行导入草稿。')}
  <h3>科技、国家加成与资源</h3>${msg('单击科技规划包含前置的路线，按住 Shift 单击追加项目。每次研究一项，可按顺序快速完成。只有已完成且前置齐全的科技生效。建筑或所选配方缺科技时暂停生产。资源上限按建筑等级使用，空白不限。仅计算结构化的生产修正，不推断其他法律、资质、事件触发或未建模的州与国家效果。')}
  <h3>生产与工资</h3>${msg('按生产方式汇总每级净数量，乘以吞吐倍率、商品修正、可用等级与开工率。劳动力不足时按各建筑岗位同比例分配。年薪按职业工资权重调整后除以 52，以实际就业计费。')} ${msg('经营盈亏 = 市价产出收入 − 市价投入支出 − 工资。产出按订单计价，不模拟库存、税费、投资成本和政府补贴。')}
  <h3>基础设施</h3>${msg('按一个州汇总人口、地形、汽车和建筑供给。占用按可运行等级计。缺少可靠数据的建筑组暂按 0 计。覆盖率只提示缺口，不自动降低市场接入度。')}
  <h3>税收与生活水平</h3>${msg('直接税按就业、工资和正利润分红计算。消费税仅对指定商品的居民买单征收。按当前价格比较 99 档消费成本，取税后收入能负担的最高档。结余超过支出 2% 视为有上升压力，赤字超过 2% 视为有下降压力。全体居民按同一家庭群体估算。')}
  <h3>居民与商品市场</h3>${msg('受扶养者按半额消费。在每个需求组内按供给、权重、偏好倍数和相对含税价分配购买份额，受最低、最高份额限制。价格敏感度是测试参数，越高越倾向相对低价商品。买单与市场价格交替更新，最多计算 96 轮。')}
  ${msg('买单来自生产用料、居民需求和外部需求，卖单来自本地产出和外部供给。价格 = 基价 × [1 + 0.75 × (买单 − 卖单) / 较小订单量]，浮动限于 ±75%，最低 £1。无订单或黄金按基价结算。')}
  ${msg('卖单低于买单一半时为严重短缺。启用减产后以最紧缺的原料估算惩罚，减产比例 = 50% − 卖单 / 买单，上限 50%。各供应链反复重算。这里是静态近似，未模拟跨州价格、逐周招工或短缺积累。')}</div>`,null)
 }
 function switchTab(t){
  tab=t;sort=kind=filter='';drawer=sideOpen=false
 }
 function focus(which,id){
  const to=which==='plant'?'plants':'goods';
  if(to!==tab)switchTab(to);
  if(to==='plants')active=id;else good=id;
  drawer=true;sideOpen=false;open();
  $('labList').querySelector('tr.selected')?.scrollIntoView({block:'nearest'})
 }
 function replace(next){
  change(()=>{s=next;switchTab('plants');active=''})
 }
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'vix3-test-1',scenario:s})],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='数值测试方案.vix3test';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000)
 }
 async function readFile(file){
  if(!file)return;
  try{
   const data=JSON.parse(await file.text());if(data.format!=='vix3-test-1')throw Error();
   const next=labValidate(data.scenario);
   modal('导入测试方案',msg(`导入 ${fmt(next.pop,0)} 人、${next.lines.length} 种建筑的测试条件并替换当前方案？可撤销。`),()=>replace(next),'导入')
  }catch{notify('无法导入，请检查测试方案格式、数值和当前设定库中的关联条目。')}
 }
 function action(e){
  if(dlg.open||e.target.closest('input,select,summary,label'))return;
  const el=e.target.closest('[data-lab],[data-select]');if(!el||el.disabled)return;
  const {lab,select,id}=el.dataset,k=lab||select,a=r.entries.get(active);
  switch(k){
   case 'help':help();break;
   case 'undo':case 'redo':undo(k==='redo');break;
   case 'save':download();break;
   case 'load':$('labFile').click();break;
   case 'new':case 'demo':modal(k==='demo'?'载入工业示例':'新建测试方案',msg('替换当前测试条件和订单，可撤销。设定工作台的草稿会保留。'),()=>replace(labNewScenario(k==='demo')),'确定');break;
   case 'pin':change(()=>{
    if(s.baseline){delete s.baseline;return}
    s.baseline={totals:[r.total.output,r.total.input,r.total.wages,r.total.profit,r.spending],economy:economySnapshot(r),
      profits:Object.fromEntries([...r.buildings].map(([k,v])=>[k,v.profit])),
      quotes:Object.fromEntries([...r.goods].map(([k,v])=>[k,[v.price,v.produced,v.buy]]))}
   });break;
   case 'settings':sideOpen=!sideOpen;drawer=false;layout();break;
   case 'close':drawer=false;layout();break;
   case 'trade':trade();break;
   case 'resources':resources();break;
   case 'research':techChooser(id);break;
   case 'buff':buffChooser();break;
   case 'custom':custom(id);break;
   case 'build':case 'producer':build(k==='producer');break;
   case 'good':case 'plant':focus(k,id);break;
   case 'goods':case 'plants':case 'tax':case 'infra':case 'living':case 'stats':switchTab(k);open();break;
   case 'breakdown':
    statsView.mode=id;switchTab('stats');open();$('labList').scrollTop=0;break;
   case 'job':case 'sector':
    if(tab!=='stats'){switchTab('stats');statsView.filter='all'}
    if(k==='job'){statsView.mode='roles';statsView.role=id}else statsView.sector=id;
    drawer=true;sideOpen=false;open();break;
   case 'statsHelp':{
    const t=r.stats.total;
    modal('GDP 与就业统计口径',`<div class="labHelp"><h3>按当前一周折算全年</h3>${msg('以各建筑实际产出和用料乘以当前市价，扣除中间投入后按 52 周折算。工资、分红、税收与居民消费均不重复加减。')} ${line('年化商品产值',cash(t.output))}${line('年化中间投入',cash(t.input))}${line('负增加值合计',cash(r.stats.losses))}${line('总 GDP',cash(t.gdp))}
    <label class="check"><input type="checkbox" id="gdpFloor" ${s.floorGDP?'checked':''}>逐栋负增加值按零计</label>
    ${msg('默认保留负增加值。公共服务与自给活动只计有商品价格的部分。此开关只影响统计，未改变建筑盈亏。')}
    <h3>职业统计</h3>${msg('岗位按可运行等级与各生产方式的净用工合计。缺工时按比例分配就业人数，闲置劳动力和受扶养者不归入具体职业。职业工资沿用当前年薪及职业权重，不分摊分红。')}</div>`,()=>change(()=>s.floorGDP=$('gdpFloor').checked))
    break
   }
   case 'policies':sideOpen=false;drawer=true;layout();$('labRight').scrollTop=0;$('labRight').querySelector('select,input')?.focus();break;
   case 'taxGoods':taxGoods();break;
   case 'packages':openPackages();break;
   case 'ladder':ladder();break;
   case 'taxUnlock':techChooser('',r.taxLocks,'启用税制');break;
   case 'need':selectedNeed=id;switchTab('living');open();$('labList').scrollTop=0;break;
   case 'resetPrefs':change(()=>delete s.preferences[selectedNeed]);break;
   case 'adopt':if(r.living.affordable)change(()=>s.wealth=r.living.affordable);break;
   case 'short':switchTab('goods');kind='short';open();break;
   case 'sort':rev=sort===id?!rev:id!=='title';sort=id;table();break;
   case 'plus':case 'minus':change(()=>r.entries.get(id).line.n=clamp(r.entries.get(id).line.n+(k==='plus'?1:-1),0,1e9));break;
   case 'remove':change(()=>{s.lines=s.lines.filter(l=>l.id!==active);drawer=false});break;
   case 'resetPm':change(()=>a.line.pm={});break;
   case 'unlock':techChooser('',a.locks,'恢复生产');break
  }
 }
 function edited(e){
  const el=e.target,{labnum:field,labcheck,method,id,policy,pref,need}=el.dataset;
  if(policy){
   const value=el.value;
   if(policy==='jobFilter'){statsView.filter=value;statsView.role='';open();return}
   if(policy==='need'){selectedNeed=value;open();return}
   if(policy==='law'){
    const locks=value?labMissing([value],r.tech):[];
    if(locks.length){el.value=s.tax.law;techChooser('',locks,'启用税制',()=>s.tax.law=value);return}
    change(()=>s.tax.law=value)
   }else if(policy==='level')change(()=>s.tax.level=+value);
   else if(policy==='infraRegion')change(()=>s.infraRegion=value);
   return
  }
  if(el.id==='labFile'){readFile(el.files[0]);el.value='';return}
  if(el.id==='labKind'){kind=el.value;table();return}
  if(labcheck){change(()=>s[labcheck]=el.checked);return}
  if(method){
   const m=el.value,line=r.entries.get(active).line;
   const needs=labMissing([line.id,m],r.tech);
   const setMethod=()=>{line.pm[method]=m};
   if(!needs.length){change(setMethod);return}
   el.value=r.entries.get(active).config.find(v=>v.g===method).m;
   techChooser('',needs,'切换生产方式',setMethod);return
  }
  if(!field&&!pref)return;
  if(el.value===''||!el.checkValidity()){
   el.value=el.defaultValue;notify('请输入有效数值，范围为 '+el.min+' 至 '+el.max+(el.step==='1'?' 的整数':''));return
  }
  const n=el.valueAsNumber;
  change(()=>{
   if(pref){
    const row=s.preferences[need]??={};
    if(n===1)delete row[pref];else row[pref]=n;
    if(!Object.keys(row).length)delete s.preferences[need]
   }
   else if(field==='collection'||field==='payout')s.tax[field]=n;
   else if(field==='levels')r.entries.get(id).line.n=n;
   else if(field==='net'){if(n)s.trade[good]=n;else delete s.trade[good]}
   else s[field]=n
  },true)
 }
 $lab.addEventListener('input',e=>{if(e.target.id==='labSearch'){filter=e.target.value.trim();table()}});
 for(const el of [$lab,tools]){
  el.addEventListener('click',action);
  el.addEventListener('change',edited)
 }
 function previewMethod(group,method){
  const current=r.entries.get(active);
  const next=labPreviewMethod(s,r,active,group,method);
  return {current,next,impact:{supply:r.infra.supply,used:r.infra.used,tax:r.fiscal.total,gdp:r.stats.total.gdp}}
 }
 return {open,key,previewMethod}

})();

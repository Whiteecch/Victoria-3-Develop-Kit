// Values shared between the national totals and the detailed reports.
function affordableText(v){return v==null?'待核算':v===0?'不足 1 级':v+' 级'}
function economyTabLabels(r,fmt,cash){
 return [
  ['plants','建筑经营','plant',r.entries.size+' 种'],
  ['goods','商品市场','box',[...r.goods.values()].filter(x=>x.buy||x.sell).length+' 种'],
  ['stats','GDP 与就业','graph',r.stats.total.gdp==null?'待核算':Math.abs(r.stats.total.gdp)>=1e4?cash(r.stats.total.gdp/1e4)+' 万':cash(r.stats.total.gdp)],
  ['infra','基础设施','rail','用 '+fmt(r.infra.used)+' / 供 '+fmt(r.infra.supply)],
  ['tax','周税收','law',cash(r.fiscal.total)],
  ['living','生活与消费','people',r.living.current+' → '+affordableText(r.living.affordable)]
 ]
}
function economicReport(s,r,tab,selected,ui){

 const {fmt,cash,pct,sign,cls,tone,button,link,choices,labelInput,section,panelTitle,line,msg,alert}=ui;
 const {infra:i,fiscal:f,living:v,pop}=r,base=s.baseline?.economy;
 const group=pop.groups.find(x=>x.need===selected)||pop.groups[0];
 const per=v=>fmt(100*v)+'%',n=v=>v==null?'—':fmt(v);
 
 const note=text=>`<div class="econNote">${esc(text)}</div>`;
 const select=(key,label,value,items)=>`<label class="econSelect"><span>${label}</span><select data-policy="${key}" aria-label="${label}">${choices(items,value)}</select></label>`;
 const diff=(a,b,unit='')=>b==null||a==null?'':`<small>较基准 ${unit}${sign(a-b)}</small>`;
 const metrics=rows=>`<div class="econMetrics">${rows.map(([title,value,delta])=>`<div><small>${title}</small><strong>${value}</strong>${delta||''}</div>`).join('')}</div>`;
 const heading=(label,more='')=>`<div class="econTitle"><b>${label}</b>${more}</div>`;
 const table=(heads,rows,foot='')=>`<div class="econGrid"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(cells=>`<tr>${cells.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>${foot?`<tfoot><tr>${foot.map(v=>`<td>${v}</td>`).join('')}</tr></tfoot>`:''}</table></div>`;
 const split=(a,b)=>`<div class="econMeter"><i style="width:${Math.max(0,Math.min(100,100*a/(b||1)))}%"></i></div>`;
 const wrap=(title,html,side,foot,action)=>({title,side,foot,action,html:`<div class="economic">${html}</div>`});
 if(tab==='stats'){
  const a=r.stats,t=a.total,pin=base?.stats,st=ui.statsView;
  const roles=[...a.roles.values()].sort((x,y)=>y.people-x.people||y.jobs-x.jobs||name(x.id).localeCompare(name(y.id),'zh'));
  const groups=['上层','中层','下层',...new Set([...a.classes.keys()].filter(x=>!['上层','中层','下层'].includes(x)))];
  const subset=roles.filter(x=>st.filter==='all'||(st.filter==='hired'?x.jobs>0:x.layer===st.filter));
  const role=subset.find(x=>x.id===st.role)||subset[0];
  const precise=v=>v==null?'—':(v<0?'−':'')+'£'+fmt(Math.abs(v),4);
  const delta=(v,b)=>v==null||b==null?'':`<small>较基准 ${v>b?'+':''}${precise(v-b)}</small>`;
  const moneyShare=amount=>t.gdp>0&&amount!=null?per(amount/t.gdp):'—';
  const statsHead=metrics([['总 GDP · 年化',cash(t.gdp),diff(t.gdp,pin?.gdp,'£')],
   ['人均 GDP · 年化',precise(a.perCapita),delta(a.perCapita,pin?.perCapita)],
   ['每名就业者 GDP · 年化',precise(a.productivity),delta(a.productivity,pin?.productivity)]]);
  const switcher=`<div class="statsBar"><div class="branchset">${[['roles','职业人数'],['plants','各建筑 GDP'],['sectors','建筑组 GDP']].map(([k,v])=>button('breakdown',v,'',st.mode===k?'on':'',`data-id="${k}"`)).join('')}</div>
   ${st.mode==='roles'?`<select aria-label="筛选职业" data-policy="jobFilter">${choices([['all','全部职业'],['hired','有岗位的职业'],...groups.map(g=>[g,g])],st.filter)}</select>`:`<small>市价 · 年化金额 £</small>`}</div>`;
  const employment=section('人口结构',line('总人口',fmt(s.pop,0))+line('劳动力',fmt(pop.workers,0))+line('受扶养者',fmt(a.dependents,0))+
   `<div class="statStaff">${line('已就业',fmt(t.people,0)+' 人')}${split(t.people,pop.workers)}${line('劳动力就业率',a.participation==null?'—':per(a.participation))}${line('闲置劳动力',fmt(a.unemployed,0))}${line('岗位空缺',fmt(t.jobs-t.people,0))}</div>`);
  let body='',aside='';
  if(st.mode==='roles'){
   const rows=subset.map(x=>[
    button('job',esc(name(x.id)),'','labLink'+(role===x?' needCurrent':''),`data-id="${esc(x.id)}"`),esc(x.layer),fmt(x.jobs,0),`<b>${fmt(x.people,0)}</b>`,
    ...(pin?[tone(x.people-(pin.roles[x.id]??0),sign(x.people-(pin.roles[x.id]??0)))]:[]),
    fmt(x.jobs-x.people,0),`<div class="econShare">${x.share==null?'—':per(x.share)}${split(x.people,t.people)}</div>`,cash(x.salary),cash(x.wages)]);
   const sum=k=>subset.reduce((v,row)=>v+row[k],0),people=sum('people'),jobs=sum('jobs');
   const old=pin&&subset.reduce((n,x)=>n+(pin.roles[x.id]||0),0);
   const foot=[st.filter==='all'?'合计':'筛选合计','',fmt(jobs,0),fmt(people,0),...(pin?[tone(people-old,sign(people-old))]:[]),fmt(jobs-people,0),t.people?per(people/t.people):'—',sum('workers')?cash(52*sum('wages')/sum('workers')):'—',cash(sum('wages'))];
   body=table(['职业','阶层','岗位','就业人数',...(pin?['较基准']:[]),'空缺','就业占比','人均年薪','周工资总额'],rows,foot)+
    note('就业占比以全部就业人数为分母。缺工时按岗位比例分配劳动力，人数取整后与全国合计对齐。工资按未取整人数计算。');
   const sites=role?.sites.slice().sort((x,y)=>y.people-x.people||y.jobs-x.jobs)||[];
   aside=section('阶层就业人数',groups.map(k=>line(esc(k),fmt(a.classes.get(k)?.people||0,0)+' 人')).join(''))+
    (role?section(esc(name(role.id))+' · 就业去向',line('实际就业 / 岗位',fmt(role.people,0)+' / '+fmt(role.jobs,0))+
     line('周工资总额',cash(role.wages))+(sites.length?`<div class="statStaff">${sites.map(x=>line(link('plant',x.id),fmt(x.people,0)+' / '+fmt(x.jobs,0))).join('')}</div>`:msg('当前没有设置这种职业的岗位。'))):'');
  }else{
   const byPlant=st.mode==='plants';
   const records=[...(byPlant?a.plants:a.sectors).values()].sort((x,y)=>y.gdp-x.gdp);
   body=table([byPlant?'建筑':'建筑组',byPlant?'运行等级':'建筑种类','产值','中间投入','GDP 贡献','占比'],
    records.map(x=>[byPlant?link('plant',x.id):button('sector',x.id?esc(name(x.id)):'未分组','','labLink'+(st.sector===x.id?' needCurrent':''),`data-id="${esc(x.id)}"`),
     fmt(byPlant?x.levels:x.sites.length,0),fmt(x.output),fmt(x.input),tone(x.gdp,fmt(x.gdp)),moneyShare(x.gdp)]),
    ['合计','',fmt(t.output),fmt(t.input),fmt(t.gdp),t.gdp>0?'100%':'—'])+
    note('每周产值减去中间投入，再乘 52。工资和分红不重复扣除。按基价复算使用相同的实际数量，方便分辨价格变化与产量变化。');
   const sector=a.sectors.get(st.sector);
   aside=section('年度增加值',line('商品产值',cash(t.output))+line('中间投入',cash(t.input))+line('其中负增加值合计',cash(a.losses))+line('按基价复算 GDP',cash(t.constant))+
    `<label class="labSwitch statStaff">逐栋负增加值按零计<input type="checkbox" data-labcheck="floorGDP" ${s.floorGDP?'checked':''}></label>`+
    msg('只改变 GDP 的统计口径，不影响建筑盈亏、市场或税收。'))+
    (!byPlant&&sector?section(sector.id?esc(name(sector.id)):'未分组',sector.sites.map(k=>line(link('plant',k),cash(a.plants.get(k).gdp))).join('')):'')
  }
  return wrap('国内生产总值与就业',statsHead+switcher+body,panelTitle('people','人口与就业')+employment+aside,
   `当前按${s.floorGDP?'各建筑非负增加值':'全部建筑净增加值'}年化估算。人均 GDP 的分母为总人口。`,['statsHelp','统计口径','info'])
 }
 if(tab==='infra'){
  const infraRows=i.rows.slice().sort((a,b)=>b.supply-a.supply||b.used-a.used);
  const info=row=>row.unknown?'<small class="labOrange">待核</small>':row.estimated?'<small>参考</small>':'';
  const rows=infraRows.map(row=>[link('plant',row.id)+' '+info(row),fmt(row.levels),row.unknown?'—':fmt(row.perLevel),row.unknown?'—':fmt(row.used),fmt(row.supply),row.unknown?'—':tone(row.supply-row.used,sign(row.supply-row.used))]);
  const ok=i.balance>=0;
  const html=metrics([
   ['基础设施供给',fmt(i.supply),diff(i.supply,base?.supply)],
   ['基础设施使用量',fmt(i.used),diff(i.used,base?.used)],
   [ok?'剩余容量':'基础设施缺口',tone(i.balance,fmt(Math.abs(i.balance))),diff(i.balance,base?base.supply-base.used:null)]
  ])+`<div class="econCoverage ${ok?'':'low'}"><span>供给覆盖率</span>${split(i.access,1)}<b>${per(i.access)}</b></div>`+
   heading('各建筑使用与供给','<small>按实际可运行等级 · 建筑供给未乘全州倍率</small>')+
   (rows.length?table(['建筑','运行等级','每级占用','使用量','供给量','净贡献'],rows,['建筑合计','','',fmt(i.used),fmt(i.buildings),sign(i.buildings-i.used)]):note('添加建筑后，将在这里显示各项用量。'))+
   (i.unknownCount?alert(`${i.unknownCount} 种运行中建筑的占用量缺少依据，暂按 0 计。实际缺口可能更大。`):'')+
   note('标为「参考」的项目采用社区整理的建筑组用量。可在设定工作台编辑建筑组的每级使用量和生产方式的供给值。');
  const regions=byType('state_regions').filter(k=>get(k).infraTerrain||k===s.infraRegion).sort((a,b)=>name(a).localeCompare(name(b),'zh'));
  const opts=regions.map(k=>{const [v,p]=get(k).infraTerrain||[0,0];return [k,name(k)+'　'+[v?sign(v):'',p?pct(p):''].filter(Boolean).join(' ')]});
  const constant=i.flatBonus||0;
  const side=panelTitle('rail','基础设施设置')+
   section('单州供给',`<div class="labInputs">${labelInput('infraBase','基础值',s.infraBase,0,1e9,'any','点')}${labelInput('infraPct','额外修正',s.infraPct,-100,1e5,'any','%')}</div>`+
   select('infraRegion','州特质',s.infraRegion,[['','不套用'],...opts])+msg('只套用基础设施特质，不更改资源上限或人口。'))+
   section('供给来源',line('基础值',fmt(i.base))+line('人口贡献',fmt(i.population))+line('建筑固定供给',fmt(i.rows.reduce((a,x)=>a+x.fixed,0)))+
    line('建筑就业供给',fmt(i.rows.reduce((a,x)=>a+x.staffed,0)))+line('汽车消费',fmt(i.cars))+line('州特质固定量',sign(i.terrain))+(constant?line('其他固定加成',sign(constant)):'')+
    line('总修正',pct(i.multiplier))+`<div class="labProfit">${line('最终供给',fmt(i.supply))}</div>`)+
   section('人口与交通',line('每十万人提供',fmt(i.popRate))+line('人口贡献上限',fmt(i.popCap))+line('汽车消费量',fmt(i.carOrders))+line('每单位汽车提供',fmt(i.carRate))+
    (i.terrainPct?line('州特质修正',pct(i.terrainPct)):'')+i.buffLabels.map(x=>msg(x.label)).join('')+
    msg('当人口贡献达到上限，可增加铁路、港口等建筑供给。'));
  return wrap('单州基础设施',html,side,'覆盖率用于判断供给不足，未额外扣减市场接入度或产量。',['build','添加建筑','plus'])
 }
 if(tab==='tax'){
  const tax=s.tax,rates=f.rates,taxable=[...f.goods].filter(([k])=>tax.goods.includes(k));
  const fraction=tax.collection/100;
  const levy=(title,base,unit,total)=>[title,base,unit,per(fraction),cash(total)];
  const taxes=[
   levy('所得税',cash(f.wages),per(rates.income),f.income),
   levy('分红税',cash(f.dividends),per(rates.dividend),f.dividend),
   levy('人头税',fmt(f.payers,0)+' 人',cash(rates.poll)+'/人年',f.poll),
   levy('土地税',fmt(f.peasants,0)+' 人',cash(rates.land)+'/人年',f.land),
   levy('消费税',cash(taxable.reduce((a,[,v])=>a+v.base,0)),per(rates.consumption),f.consumption)];
  const b=[...f.buildings].sort((a,b)=>b[1].total-a[1].total);
  const html=metrics([['每周税收总量',cash(f.total),diff(f.total,base?.tax,'£')],['按 52 周折算全年',cash(f.total*52)],['人均年税额',s.pop?cash(f.total*52/s.pop):'—']])+
   (r.taxLocks.length?alert('尚未解锁 '+r.taxLocks.map(name).join('、')+'，当前税制暂停征收。')+button('taxUnlock','前往科技树','flask'):'')+
   heading('税种明细','<small>工资和分红按周，人头税和土地税按年折算</small>')+
   table(['税种','计税基数','名义税率或税额','征收率','周入库'],taxes,['税收合计','','','',cash(f.total)])+
   heading('居民消费税',button('taxGoods','选择应税商品','settings'))+
   (taxable.length?table(['应税商品','居民买单','未税市价','含税单价','周入库'],taxable.map(([g,t])=>{
    const item=r.goods.get(g);return [link('good',g),fmt(item.household),cash(item.price),cash(item.price*(1+t.rate)),cash(t.tax)]
   })):note('还没有指定应税商品。只对居民购买征税，不向生产投入征收消费税。'))+
   heading('直接税来源','<small>按用工与分红来源归集</small>')+
   (b.length?table(['建筑','所得税','分红税','人头税','土地税','周合计'],b.map(([k,v])=>[link('plant',k),fmt(v.income),fmt(v.dividend),fmt(v.poll),fmt(v.land),cash(v.total)]),['直接税合计',fmt(f.income),fmt(f.dividend),fmt(f.poll),fmt(f.land),cash(f.direct)]):note('没有运行中的建筑。'));
  const laws=fiscalConfig.laws.map(x=>[x.id,name(x.id)+(labMissing([x.id],r.tech).length?' · 待研究':'')]);
  const side=panelTitle('law','税收设置')+section('征税政策',select('law','税制',tax.law,[['','不征税'],...laws])+select('level','税档',String(tax.level),['极低','低','中等','高','极高'].map((v,i)=>[String(i+1),v]))+
   `<div class="labInputs">${labelInput('collection','征收率',tax.collection,0,100,'any','%')}${labelInput('payout','利润分红比例',tax.payout,0,100,'any','%')}</div>`+
   msg('征收率控制居民实际缴纳比例。分红只取各建筑的正利润，留存利润不计入家庭收入。'))+
   section('消费税',line('应税商品',tax.goods.length+' 种')+line('有效税率',per(rates.consumption*fraction))+line('周税收',cash(f.consumption))+button('taxGoods','选择应税商品','plus'))+
   section('家庭收入',line('工资',cash(f.wages))+line('分红',cash(f.dividends))+line('直接税',cash(-f.direct))+`<div class="labProfit">${line('每周可支配收入',cash(f.disposable))}</div>`+button('living','查看生活与消费','people'));
  return wrap('每周税收 · '+(tax.law?esc(name(tax.law)):'不征税'),html,side,'税款从家庭收入与消费中征收，建筑经营盈亏不重复扣税。',['taxGoods','应税商品','settings'])
 }


 const groupRows=pop.groups.slice().sort((a,b)=>b.cost-a.cost);
 const head=metrics([
  ['每周可支配收入',cash(f.disposable)],
  ['含税消费支出',cash(pop.cost),diff(pop.cost,base?.cost,'£')],
  ['家庭结余',tone(v.balance,cash(v.balance)),diff(v.balance,base?.balance,'£')]
 ]);
 const ref=base?.shares?.[group?.need];
 const needs=groupRows.map(g=>[g.need,name(g.need)]);
 const detail=group?`<div class="econTitle"><b>同组购买倾向</b>
   <select id="needGroup" aria-label="选择需求组" data-policy="need">${choices(needs,group.need)}</select>
   <span class="spring"></span>${button('resetPrefs','重置本组','reset')}</div>`+
   table(['商品','可用供给','含税价','偏好 ×','原份额','现份额',ref?'较基准':'转移','居民买单'],
    group.items.map(x=>{
     const start=ref?.[x.good]??(ref?0:x.before),pp=(x.share-start)*100;
     const range=`最低 ${per(x.min)}，最高 ${per(x.max)}，替代权重 ${fmt(x.weight)}`;
     return [link('good',x.good),fmt(x.supply),cash(x.unitPrice),
      `<input type="number" class="econPref" data-pref="${esc(x.good)}" data-need="${esc(group.need)}" min="0" max="100" step="any" value="${x.preference}" aria-label="${esc(name(x.good))}偏好倍数">`,
      `<span title="${esc(range)}">${per(x.before)}</span>`,
      `<div class="econShare" title="${esc(range)}"><b>${per(x.share)}</b>${split(x.share,1)}</div>`,
      tone(pp,sign(pp)+' 点'),n(x.q)]
    }))+note('原份额按设定权重及份额上下限分配。现份额考虑供给、含税价与偏好。'+(ref?'变化按记录基准计算。':'变化按原份额计算。')+'份额为需求组基价预算占比，变化以百分点计。')+
    (group.unassigned>1e-7?alert(`未分配 ${cash(group.unassigned)}。请检查偏好、份额上限与基价。`):''):'';
 const levelText=affordableText(v.affordable);
 const html=head+detail+
  heading('各需求组支出 · 财富 '+s.wealth+' 级',button('packages','消费包对照','grid'))+
  (groupRows.length?table(['需求组','基价预算','市价支出','消费税','含税支出','支出占比'],groupRows.map(g=>[
   button('need',esc(name(g.need)),'','labLink'+(group===g?' needCurrent':''),`data-id="${esc(g.need)}"`),cash(g.budget),cash(g.spending),cash(g.tax),cash(g.cost),pop.cost?per(g.cost/pop.cost):'—'
  ]),['合计',cash(pop.budget),cash(pop.spending),cash(pop.tax),cash(pop.cost),pop.cost?'100%':'—']):note('当前人口或消费预算为零。'))+
  (r.settled?'':alert('多轮计算后购买份额仍在变化。当前结果取最后一轮的估算值。'));
 const side=panelTitle('people','生活水平')+
  section('当前与可维持水平',`<div class="econSol"><div><small>当前财富</small><b>${s.wealth} 级</b></div>${ic('arrow')}<div><small>可维持水平</small><b>${levelText}</b></div></div>`+
   line('生活水平趋势',tone(v.pressure==='上升'?1:v.pressure==='下降'?-1:0,v.pressure))+
   (base&&base.affordable!=null?line('基准可维持水平',affordableText(base.affordable)):'')+
   (v.ratio!=null?line('收入 / 支出',per(v.ratio)):'')+
   (v.nextCost!=null?line('下一档每周成本',cash(v.nextCost)):'')+
   (v.reason?alert(v.reason):'')+
   (v.affordable>0&&v.affordable!==s.wealth?button('adopt','按 '+v.affordable+' 级重新试算','switch'):'')+
   msg('按当前价格和税后收入逐档比较每周消费成本。调整财富会改变需求，市场将重新定价。'))+
  section('家庭收支',line('工资与分红',cash(f.gross))+line('直接税',cash(-f.direct))+line('可支配收入',cash(f.disposable))+line('居民消费（未税）',cash(pop.spending))+line('消费税',cash(f.consumption))+`<div class="labProfit">${line('本周结余',tone(v.balance,cash(v.balance)))}</div>`+button('tax','查看税收','law'))+
  section('消费替代',`<div class="labInputs">${labelInput('elasticity','价格敏感度',s.elasticity,0,3,'any','倍')}</div>`+msg('0 表示只按可用供给和偏好分配，1 表示按相对含税价反向调整。数值越大，越倾向于买入相对便宜的商品。')+
   (group?`<div class="econSub">${esc(name(group.need))} · 份额限制</div>`+group.items.map(x=>line(esc(name(x.good)),per(x.min)+' – '+per(x.max))).join(''):''));
 return wrap('生活水平与购买倾向',html,side,'点击需求组查看替代关系。修改偏好倍数只影响当前需求组。',['ladder','比较财富档位','layers'])

}

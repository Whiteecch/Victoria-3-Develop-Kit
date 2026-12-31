// Ratios in the editor are percentage points. The stored flow quantities stay unscaled.
const percent=v=>(v>0?'+':'')+num(v)+'%';
const trials=new Map();
let pmContext='';
function throughputLabel(k){
 const t=get(k),s=t.tpScope;
 const area=s==='state'?'本州':s==='country'?'全国':'';
 return area+(t.tpTarget?name(t.tpTarget):area?'所有建筑':'本建筑')
}
function throughputCell(k){
 const t=get(k);
 if(!t.tp)return '—';
 const title=throughputLabel(k);
 return `<span class="rateBadge${t.tp<0?' loss':''}" title="${esc(title)}吞吐量">${percent(t.tp)}</span>${title==='本建筑'?'':`<span class="tpTarget">${esc(title)}</span>`}`
}
function pmSites(k){
 const sites=[];
 for(const [r,g] of inc(k))if(r==='候选方式')
  for(const [link,b] of inc(g))if(link==='包含方式组')sites.push([b,g]);
 return sites
}
// Per-building trials are independent of the editable game definitions.
function trialFor(b){
 if(!trials.has(b))trials.set(b,{groups:{},techs:[]});
 return trials.get(b)
}
function buildingScenario(b){
 const sel=trialFor(b).groups;
 return (tree[b]||[]).map(g=>{
  const options=tree[g]||[],method=options.includes(sel[g])?sel[g]:options[0];
  return {g,method,options}
 })
}
function buildingScope(b){
 const set=new Set(['all',b]);
 for(const [parent,children] of Object.entries(tree)){
  if(!parent.startsWith('building_groups:')||!children.includes(b))continue;
  let p=parent;
  while(p&&!set.has(p)){set.add(p);p=get(p)?.parentGroup}
 }
 return set
}
// Existing metadata stores percentage points already. Do not infer rules from prose.
function productionEffect(f){
 if(!Number.isFinite(f.value))return null;
 if(f.trial)return {...f.trial,value:f.value};
 const key=f.key||'';
 if(key==='building_throughput_add')return {metric:'tp',scope:'all',value:f.value};
 let m=key.match(/^building_group_(bg_.+)_throughput_add$/);
 if(m)return {metric:'tp',scope:'building_groups:'+m[1],value:f.value};
 m=key.match(/^(building_.+)_throughput_add$/);
 if(m)return {metric:'tp',scope:'buildings:'+m[1],value:f.value};
 m=key.match(/^goods_(input|output)_(.+)_mult$/);
 if(m)return {metric:m[1],scope:'all',good:'goods:'+m[2],value:f.value};
 m=key.match(/^state_(building_.+)_max_level_add$/);
 if(m)return {metric:'capacity',scope:'buildings:'+m[1],value:f.value};
 return null
}
function roleOf(metric){return metric==='input'?'投入':'产出'}
function effectName(e){
 const s=e.scope==='all'?'全部建筑':e.scope.startsWith('building_groups:')?name(e.scope)+'组':name(e.scope);
 if(e.metric==='tp')return `${s} · 吞吐量`;
 if(e.metric==='capacity')return `${s} · 等级上限`;
 return (e.scope==='all'?'':s+' · ')+name(e.good)+roleOf(e.metric)
}
function effectText(e){
 return effectName(e)+' '+(e.metric==='capacity'?((e.value>0?'+':'')+num(e.value)+' 级'):percent(e.value))
}
function scopedEffects(k,scope){
 return (get(k).fx||[]).map(productionEffect).filter(x=>x&&scope.has(x.scope))
}
function combinedOutput(building,methods,technologies=[],modifiers=[]){
 const rows=new Map(),applied=[],techEffects=[],warnings=[],rates=new Map();
 const available=new Set((tree[building]||[]).flatMap(g=>tree[g]||[]));
 let rate=0,techRate=0,capacity=0;
 const addRate=(role,g,value)=>{
  const id=role+'|'+g;
  rates.set(id,(rates.get(id)||0)+value)
 };
 for(const k of methods){
  if(!k){warnings.push('存在未配置的方式组');continue}
  const t=get(k);
  if(t.tp&&(!t.tpScope||t.tpScope==='building')&&(!t.tpTarget||t.tpTarget===building)){
   rate+=t.tp;applied.push([k,t.tp])
  }
  for(const [role,g,pct] of t.flowRates||[])addRate(role,g,pct);
  const allowed=out(k).filter(([r,m])=>r==='方式条件'&&available.has(m)).map(r=>r[1]);
  if(allowed.length&&!allowed.some(m=>methods.includes(m)))
   warnings.push(`${name(k)}需要搭配${unique(allowed.map(name)).join('或')}`);
  for(const [role,g,q] of flows(k)){
   const idx=role+'|'+g,rec=rows.get(idx)||{role,g,q:0};
   rec.q=rec.q==null||q==null?null:rec.q+q;
   rows.set(idx,rec)
  }
 }
 const pmRate=rate;
 // Use the same scope and recipe checks for the picker and the result.
 // Retain selections whose targets changed so the user can remove them.
 const selected=technologies.length?techOptions(building,{rows:[...rows.values()]},unique(technologies),true):[];
 for(const {k,live,waiting,limits} of selected){
  const active=[...live,...limits];
  for(const fx of active){
   if(fx.metric==='tp')techRate+=fx.value;
   else if(fx.metric==='capacity')capacity+=fx.value;
   else addRate(roleOf(fx.metric),fx.good,fx.value)
  }
  techEffects.push({k,active,idle:waiting})
 }
 const bonuses=[];
 let bonusRate=0;
 if(modifiers.length){
  const scope=buildingScope(building);
  for(const buff of modifiers)for(const fx of buff.effects){
   if(!scope.has(fx.scope))continue;
   if(fx.metric==='tp')bonusRate+=fx.value;
   else{
    const role=roleOf(fx.metric);
    if(!(rows.get(role+'|'+fx.good)?.q>0))continue;
    addRate(role,fx.good,fx.value)
   }
   bonuses.push([buff.name,fx])
  }
 }
 rate+=techRate+bonusRate;
 const totals={投入:0,产出:0,岗位:0};
 if(rate < -100)warnings.push('合计吞吐量低于 −100%');
 for(const [id,r] of rows){
  const isJob=r.role==='岗位',price=isJob?1:get(r.g).p;
  r.rate=isJob?0:rates.get(id)||0;
  r.final=r.q==null?null:isJob?r.q:r.q*(1+rate/100)*(1+r.rate/100);
  if(r.rate < -100)warnings.push(`${name(r.g)}${r.role}修正低于 −100%`);
  if(r.q<0)warnings.push(`${name(r.g)}的${r.role}合计为负，请检查组合`);
  totals[r.role]=totals[r.role]==null||price==null||r.final==null?null:totals[r.role]+r.final*price;
 }
 totals.diff=totals.投入==null||totals.产出==null?null:totals.产出-totals.投入;
 return {totals,rate,pmRate,techRate,capacity,applied,techEffects,rows:[...rows.values()],warnings,bonusRate,bonuses}
}
function techOptions(building,baseline,techKeys,keepSelected=false){
 const scope=buildingScope(building);
 const active=new Set(baseline.rows.filter(r=>r.q>0).map(r=>r.role+'|'+r.g));
 const possible=new Set();
 for(const g of tree[building]||[])for(const method of tree[g]||[]){
  for(const [role,obj,q] of flows(method))if(q>0)possible.add(role+'|'+obj)
 }
 return techKeys.map(k=>{
  const live=[],waiting=[],limits=[];
  for(const fx of scopedEffects(k,scope)){
   const id=roleOf(fx.metric)+'|'+fx.good;
   if(fx.metric==='capacity')limits.push(fx);
   else if(fx.metric==='tp'||active.has(id))live.push(fx);
   else if(possible.has(id))waiting.push(fx)
  }
  return {k,live,waiting,limits}
 }).filter(r=>keepSelected||r.live.length+r.waiting.length+r.limits.length)
}
function summaryNumbers(d,cls){
 return `<div class="recipeTotal ${cls}">${[['投入',money(d.投入)],['产出',money(d.产出)],['差额',money(d.diff)],['岗位',num(d.岗位)]].map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`
}
function trialHtml(b,expanded=false){
 const trial=trialFor(b),groups=buildingScenario(b);
 const header=sectionHead('建筑试算',`<button class="minor" data-sim="clear" title="恢复各组首项并移除试算科技">重置试算</button>`);
 if(!groups.length)return header+hint('添加生产方式组后即可试算。');
 const methods=groups.map(x=>x.method),techs=unique(trial.techs.filter(k=>exists(k)&&isTech(k)));
 const base=combinedOutput(b,methods);
 const result=combinedOutput(b,methods,techs);
 const {rate,techRate,pmRate,capacity,applied,techEffects,rows,warnings,totals}=result;
 const choices=groups.map(({g,method,options})=>{
  const optionText=m=>{
   const law=out(m).find(([r,t])=>r==='需法律'&&type(t)==='laws');
   return esc(name(m))+(law?' · '+esc(name(law[1])):'')+(get(m).tp?' ('+percent(get(m).tp)+')':'')
  };
  return `<label><span>${esc(name(g))}</span><select data-simgroup="${esc(g)}" ${options.length?'':'disabled'} aria-label="试算${esc(name(g))}">${options.map(m=>`<option value="${esc(m)}" ${m===method?'selected':''}>${optionText(m)}</option>`).join('')||'<option>未配置</option>'}</select></label>`
 }).join('');
 const picked=techEffects.map(({k,active,idle})=>{
  const detail=active.map(effectText).join('，');
  return `<div class="simTech"><div>${lineButton(k)}<small>${esc(detail||'当前组合未生效')}</small>${idle.length?`<small class="dormant">未用到：${esc(idle.map(effectText).join('，'))}</small>`:''}</div>${xbtn(`data-unsim="${esc(k)}"`,'移除'+name(k))}</div>`
 }).join('');
 const count=techs.length?0:techOptions(b,base,byType(techType)).length;
 const select=`<div class="tpLine simHeading"><b>试算科技 <small>${techs.length}</small></b><button class="minor" data-sim="choose">${ic('plus')}添加科技</button></div>`;
 const noTech=`<small>有 ${count} 项相关科技可选。仅影响本次试算。</small>`;
 const delta=(x,y,isJob=false)=>{
  if(x==null||y==null)return '—';
  const change=Math.round((y-x)*1e6)/1e6;
  return change?`${change>0?'+':'−'}${isJob?num(Math.abs(change)):money(Math.abs(change))}`:'—'
 };
 const compare=([title,field])=>{
  const a=base.totals[field],z=totals[field],job=field==='岗位',fmt=job?num:money;
  return `<div><span>${title}</span><span>${fmt(a)}</span><b>${fmt(z)}</b><span>${delta(a,z,job)}</span></div>`
 };
 const stats=warnings.length?`<p class="tpAlert">${esc(warnings.join('。'))}。</p>`:
   techs.length?`<div class="simTable"><div><small>项目</small><small>不计科技</small><small>计入科技</small><small>变化</small></div>${[['投入','投入'],['产出','产出'],['差额','diff'],['岗位','岗位']].map(compare).join('')}</div>`:summaryNumbers(totals,'trialValues');
 const lines=rows.map((r,i)=>{
  if(r.role==='岗位'||r.q===0)return '';
  const offset=r.rate-base.rows[i].rate;
  const extra=offset?`<small title="指定商品的科技修正">${percent(offset)}</small>`:'';
  return `<div><span>${r.role} · ${esc(name(r.g))} ${extra}</span><span>${num(base.rows[i].final)}</span><b>${num(r.final)}</b></div>`
 }).join('');
 return header+`<div class="pmChoices">${choices}</div>${select}${picked||noTech}
 <div class="simResults">
 <div class="tpLine calcLabel"><span>合计吞吐量修正</span><b>${percent(rate)}</b></div>
 <small class="simBreakdown">生产方式 ${percent(pmRate)}　科技 ${percent(techRate)}</small>
 ${capacity?`<small class="simBreakdown">建筑等级上限 ${capacity>0?'+':''}${num(capacity)} 级，等级上限不参与单级试算</small>`:''}
 ${stats}</div>
 <details id="pmCombination" ${expanded?'open':''}><summary>用量明细与计算说明</summary>
 ${applied.length?hint('生产方式加成：'+applied.map(([m,q])=>name(m)+' '+percent(q)).join('，')):''}
 ${!warnings.length&&lines?`<div class="actuals"><div><b>商品</b><b>不计科技</b><b>计入科技</b></div>${lines}</div>`:''}
 ${hint('每组初始取首项。相同方向的商品数量先合计，再乘以吞吐倍率和对应商品倍率。岗位不乘倍率。只计算已选科技，未自动计入前置、外部修正或完整解锁条件。')}
 </details>${hint('一级满员，按基价估算，差额未扣工资。')}`
}
function throughputPanel(k){
 const t=get(k),area=throughputLabel(k),other=t.tpScope&&t.tpScope!=='building';
 const shared=unique(pmSites(k).map(([site])=>site)).length;
 const effect=other?`影响${area}，不计入来源建筑的单项收支。`:('同时调整投入和产出，不改变岗位。'+(shared>1?'此方式由 '+shared+' 种建筑共用。':''));
 return `<div class="tpEdit">${formInput(area+'吞吐量','tp',t.tp??0,{number:true,unit:'%'})}${hint(effect)}</div>`
}
function refreshTrial(){
 const trial=$('trial');
 if(!trial||!chosen||type(chosen)!=='buildings')return;
 const scroll=$('details').scrollTop;
 trial.innerHTML=trialHtml(chosen,!!$('pmCombination')?.open);
 $('details').scrollTop=scroll
}
function storeTrials(){
 try{localStorage.setItem(STORE+'.trials',JSON.stringify([...trials].filter(([,t])=>t.techs.length||Object.keys(t.groups).length)))}catch{notify('当前浏览器未能保存试算选择')}
}
function loadTrials(){
 try{
  const entries=JSON.parse(localStorage.getItem(STORE+'.trials')||'[]');
  for(const [k,v] of entries)if(exists(k)&&type(k)==='buildings'&&v?.groups&&Array.isArray(v.techs))
   trials.set(k,{groups:v.groups,techs:unique(v.techs.filter(x=>typeof x==='string'&&isTech(x)&&exists(x)))})
 }catch{notify('未能读取上次试算，已使用默认组合')}
}
function chooseTechs(b){
 const state=trialFor(b),active=new Set(state.techs.filter(k=>exists(k)&&isTech(k)));
 const base=combinedOutput(b,buildingScenario(b).map(x=>x.method));
 const candidates=techOptions(b,base,byType(techType));
 for(const k of active)if(!candidates.some(x=>x.k===k))candidates.push({k,live:[],waiting:[],limits:[]});
 const rank=opt=>opt.live.length?0:opt.limits.length?1:2;
 candidates.sort((a,b)=>rank(a)-rank(b)||get(a.k).era-get(b.k).era||name(a.k).localeCompare(name(b.k),'zh'));
 const options=candidates.map(({k,live,waiting,limits})=>{
  const relevant=[...live,...limits].map(effectText);
  const pending=waiting.map(effectText).join('，');
  return `<label class="techChoice"><input type="checkbox" value="${esc(k)}" ${active.has(k)?'checked':''}><span><b>${esc(name(k))}</b><small>时代 ${get(k).era}</small>${relevant.length?`<div>${esc(relevant.join('，'))}</div>`:''}
  ${pending?`<div class="dormant">当前配方未使用 · ${esc(pending)}</div>`:!relevant.length?'<div class="dormant">作用范围已更改，当前未生效</div>':''}</span></label>`
 }).join('');
 const controls=`<input type="search" id="techFilter" placeholder="搜索科技、范围或商品" aria-label="筛选试算科技">
 <div class="tpLine simSelectBar"><small id="simCount"></small><div><button class="minor" id="techAll" type="button">全选当前适用</button><button class="minor" id="techNone" type="button">清空</button></div></div>
 <div id="eligible">${options}<p class="tip" id="noMatch" hidden>没有符合条件的科技</p></div>
 ${hint('仅列出全局、本建筑、所属建筑组和可用配方涉及的科技。切换配方会重新判断商品修正。等级上限只作提示。')}`;
 ask(`为${name(b)}添加科技`,controls,()=>{
  state.techs=[...active];storeTrials();refreshTrial()
 },'应用试算');
 const choices=[...$('eligible').querySelectorAll('label')];
 function sync(){
  const query=$('techFilter').value.trim().toLowerCase();
  let visible=0;
  for(const [i,el] of choices.entries()){
   el.hidden=!!query&&!el.innerText.toLowerCase().includes(query)&&!el.textContent.toLowerCase().includes(query);
   if(!el.hidden)visible++;
   el.firstElementChild.checked=active.has(candidates[i].k)
  }
  $('noMatch').hidden=visible>0;
  $('simCount').textContent=`已选 ${active.size} 项 · 显示 ${visible} 项`
 }
 $('eligible').onchange=e=>{const el=e.target;if(el.checked)active.add(el.value);else active.delete(el.value);sync()};
 $('techAll').onclick=()=>{candidates.forEach((v,i)=>{if(!choices[i].hidden&&(v.live.length||v.limits.length))active.add(v.k)});sync()};
 $('techNone').onclick=()=>{active.clear();sync()};
 $('techFilter').oninput=sync;sync()
}
document.addEventListener('change',e=>{
 const g=e.target.dataset.simgroup;
 if(g&&type(chosen)==='buildings'){
  trialFor(chosen).groups[g]=e.target.value;storeTrials();refreshTrial()
 }
});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn||dlg.open)return;
 const {sim,unsim}=btn.dataset;
 if(!sim&&!unsim||type(chosen)!=='buildings')return;
 if(sim==='choose'){chooseTechs(chosen);return}
 if(sim==='clear')trials.delete(chosen);
 else if(unsim){const t=trialFor(chosen);t.techs=t.techs.filter(k=>k!==unsim)}
 storeTrials();refreshTrial()
})
// Attach semantics to a numeric effect instead of interpreting a user-supplied label.
function productionEffectEditor(k,index){
 const item=get(k).fx?.[index],previous=item&&productionEffect(item);
 const numeric=previous&&previous.metric!=='capacity';
 const initial=numeric?previous.metric:'other';
 const fieldChoices=[['other','其他效果'],['tp','建筑吞吐量'],['input','商品投入量'],['output','商品产出量']];
 const opts=(keys,v)=>keys.map(id=>`<option value="${esc(id)}" ${id===v?'selected':''}>${esc(name(id))}</option>`).join('');
 const scope=numeric?previous.scope:'all',kindName=scope==='all'?'all':type(scope);
 const goods=byType('goods').slice().sort((a,b)=>name(a).localeCompare(name(b),'zh'));
 const form=dropdown('效果类型','effectKind',initial,fieldChoices)+
 `<div id="regularFx">${question('效果名称','fxName',item?.label||'')}${dropdown('单位','fxUnit',typeof item?.value==='string'?'bool':item?.unit||'',[['','固定值'],['%','百分比'],['bool','开关']])}</div>
 <div id="productionFx">${dropdown('作用范围','effectScope',kindName,[['all','全部建筑'],['building_groups','指定建筑组（含子组）'],['buildings','指定建筑']])}
 <label class="field" id="scopeTargetField"><span>作用对象</span><select id="scopeTarget"></select></label>
 <label class="field" id="effectGoodField"><span>适用商品</span><select id="effectGood">${opts(goods,previous?.good)}</select></label></div>`+
 question('效果数值','newQty',typeof item?.value==='number'?item.value:0,'type="number" step="any"')+
 `<p class="tip" id="fxHelp"></p>`;
 const field=s=>$('form').querySelector(`[data-edit="${s}"]`);
 ask(item?'调整研究效果':'添加研究效果',form,()=>{
  const metric=field('effectKind').value,n=+$('newQty').value;
  if(!Number.isFinite(n)||Math.abs(n)>1e10)return '请填写有效数值';
  let next;
  if(metric==='other'){
   const unit=field('fxUnit').value,label=$('fxName').value.trim();
   if(!label)return '请填写效果名称';
   next={label,value:unit==='bool'?item?.value==='否'?'否':'是':n,unit:unit==='bool'?'':unit,scale:unit==='%'?100:1}
  }else{
   const target=field('effectScope').value==='all'?'all':$('scopeTarget').value;
   const trial={metric,scope:target};
   if(metric!=='tp')trial.good=$('effectGood').value;
   if(!target||metric!=='tp'&&!trial.good)return '请选择作用对象和商品';
   next={trial,unit:'%',scale:100,label:effectName(trial),value:n}
  }
  const fx=structuredClone(get(k).fx||[]);
  if(item)fx[index]=next;else fx.push(next);
  mutate(()=>set(k,'fx',fx))
 },'保存');
 function refreshTargets(){
  const group=field('effectScope').value;
  $('scopeTargetField').hidden=group==='all';
  $('scopeTarget').innerHTML=group==='all'?'':opts(byType(group).slice().sort((a,b)=>name(a).localeCompare(name(b),'zh')),scope)
 }
 function refresh(){
  const metric=field('effectKind').value,custom=metric==='other',toggle=custom&&field('fxUnit').value==='bool';
  $('regularFx').hidden=!custom;$('fxName').required=custom;
  $('productionFx').hidden=custom;$('effectGoodField').hidden=metric==='tp';
  $('newQty').closest('.field').hidden=toggle;
  $('newQty').closest('.field').querySelector('span').textContent=custom?'效果数值':'效果数值（%）';
  $('fxHelp').textContent=custom?'其他效果仅供策划记录。选择吞吐量、商品投入量或产出量即可用于建筑试算。':'百分数直接输入数字。填 5 表示增加 5%，填 −5 表示减少 5%。'
 }
 field('effectKind').onchange=refresh;field('fxUnit').onchange=refresh;
 field('effectScope').onchange=refreshTargets;refreshTargets();refresh()
}

const formInput=(title,field,v,config={})=>{
 const {unit='',number=false,readonly=false,placeholder='',wide='',maxlen=120}=config;
 return `<label class="field ${wide}"><span>${esc(title)}</span><div>${unit?'<i>'+esc(unit)+'</i>':''}<input aria-label="${esc(title)}" data-edit="${esc(field)}" ${number?'type="number" step="any"':''} ${readonly?'readonly':''} placeholder="${esc(placeholder)}" value="${esc(v??'')}" maxlength="${maxlen}"></div></label>`
};
const dropdown=(label,key,value,items,locked=false)=>`<label class="field"><span>${label}</span><select ${locked?'disabled':''} data-edit="${key}" aria-label="${label}">${items.map(([id,text])=>`<option ${String(value)===String(id)?'selected':''} value="${esc(id)}">${esc(text)}</option>`).join('')}</select></label>`;
const textarea=(label,key,value,locked=false)=>`<label class="field longfield"><span>${label}</span><textarea aria-label="${esc(label)}" rows="3" data-edit="${esc(key)}" maxlength="3500" ${locked?'readonly':''}>${esc(value||'')}</textarea></label>`;
const addLink=(attr,what)=>`<button class="minor" ${attr}>${ic('plus')}${what}</button>`;
const sectionHead=(s,a='')=>`<h3>${s}<span class="spring"></span>${a}</h3>`;
const sec=(html,cls='')=>`<section class="part ${cls}">${html}</section>`;
const xbtn=(attr,title='移除')=>`<button ${attr} title="${title}" aria-label="${title}" class="rm">${ic('x')}</button>`;
const hint=s=>`<p class="tip">${esc(s)}</p>`;
function techForm(k,t,locked){
 const eCost=eraCost(t.era,locked);
 let h=textarea(t.englishIntro&&!locked?'科技简介（中译）':'科技简介', 'desc',t.desc,locked);
 h+=`<div class="cols">${dropdown('类别','branch',t.branch,Object.entries(branches),locked)}${dropdown('时代','era',t.era,Array.from({length:locked?5:11},(_,i)=>[i+1,`时代 ${i+1}`]),locked)}`;
 h+=formInput('研究成本','cost',techCost(k),{number:true,unit:'点',readonly:locked});
 if(!locked)h+=formInput('研究倾向','weight',t.weight,{number:true,placeholder:'未指定'});
 h+='</div>';
 if(!locked)h+=`<div class="spread subnote"><span>时代基准 ${num(eCost)} 点${t.cost!=null?' · 单项设定':''}</span>${t.cost!=null?'<button class="minor" data-action="resetCost">跟随时代</button>':''}</div>`;
 if(locked)h+='<div class="spread subnote">原版布局与数值仅供对照。<button class="minor" data-action="useMod">编辑到方案</button></div>';
 if(t.englishIntro&&!locked)h+=`<details class="prose"><summary>模组英文简介</summary><p>${esc(t.englishIntro)}</p></details>`;
 else if(t.note?.includes('译')&&!locked)h+=`<small class="translation">${draft[k]?.desc?'简介已编辑':'模组简介中译'}</small>`;
 let p=sectionHead(`前置科技 <small>${t.parents?.length||0}</small>`,locked?'':addLink('data-pick="pre"','添加'));
 p+=`<div class="tags">${(t.parents||[]).map(a=>`<span class="tagbox"><button data-item="${esc(a)}">${esc(name(a))}</button>${locked?'':xbtn(`data-detach="${esc(a)}"`,'移除前置')}</span>`).join('')||'<small>无前置要求</small>'}</div>`;
 let fx=sectionHead(`研究效果 <small>${t.fx?.length||0}</small>`,locked?'':addLink('data-pick="fx"','添加'));
 
 for(const [i,x] of (t.fx||[]).entries()){
  const prod=productionEffect(x);
  const title=prod?effectName(prod):x.label;
  const editable=!locked&&(prod&&prod.metric!=='capacity'||!x.key);
  fx+=`<div class="factor"><span title="${esc(title)}">${esc(title)}</span>${typeof x.value==='number'?`<label><input type="number" step="any" data-edit="fx:${i}" aria-label="${esc(title)}" value="${x.value}" ${locked?'readonly':''}><i>${esc(x.unit)}</i></label>`:`<select data-edit="fx:${i}" ${locked?'disabled':''} aria-label="${esc(title)}">${['是','否'].map(v=>`<option ${v===x.value?'selected':''}>${v}</option>`).join('')}</select>`}${editable?`<button data-scope-edit="${i}" class="rm" title="修改效果和范围" aria-label="修改效果和范围">${ic('pen')}</button>`:''}${locked?'':xbtn(`data-fxdrop="${i}"`,'移除效果')}</div>`
 }
 if(t.action&&!locked)fx+=textarea('研究完成后','action',t.action);
 return sec(h)+sec(p)+sec(fx)
}
function ordinaryForm(k,t){
 if(vanilla&&type(k)==='eras'&&t.origCost)return sec(formInput('基础研究成本','base',t.origCost,{unit:'点',readonly:true}));
 let form='';
 if(type(k)===GOODS){
  form+='<div class="cols">'+formInput('商品基价','p',t.p,{number:true,unit:'£'})+dropdown('分类','cat',t.cat,['工业品','必需品','奢侈品','军事','其他'].map(z=>[z,z]))+'</div>';
  const n=inc(k).filter(([r,p])=>r==='投入'&&flows(p).some(t=>t[1]===k&&t[0]===r&&t[2]>0)).length;
  form+=hint(`基价由全部配方共享，${n} 个生产方式使用正投入量。`)
 }
 if(type(k)==='eras')form+=hint('更改时代成本会同步更新使用该时代基准的科技。');
 if(t.desc)form+=textarea('简介','desc',t.desc);
 const entries=Object.entries(type(k)==='building_groups'?{'每级基础设施使用量':0,...t.v}:t.v||{});
 if(entries.length){
  form+='<div class="cols">';
  for(const [s,v] of entries){
   const u='v:'+s;
   if(t.budget&&s==='总量')form+=formInput('预算合计',u,num(v),{readonly:true});
   else if(typeof v==='number')form+=formInput(s,u,v,{number:true,readonly:!!t.budget&&s==='财富等级'});
   else if(typeof v==='string')form+=v.length>26?textarea(s,u,v):formInput(s,u,v,{wide:'wide'})
  }
  form+='</div>'
 }
 if(type(k)==='building_groups'&&(t.infraSource==='unknown'||t.infraSource==='reference'))form+=hint(t.infraSource==='unknown'?'缺少原始占用量，初始按 0 计算。':'初始占用量采用社区参考值，可调整。');
 if(t.budget||t.needs)form+=`<div class="spread subnote"><small>${t.budget?'原版合计 '+num(t.baseTotal)+' · 按分项自动求和':'查看各财富等级与原版差异'}</small><button class="minor" data-action="packages">${ic('grid')}消费包对照</button></div>`;
 if(t.needs)form+=sectionHead('替代商品')+'<div class="limits"><small>商品</small><small>权重</small><small>最少</small><small>最多</small></div>'+t.needs.map((v,i)=>`<div class="limits">${lineButton(v[0])}${v.slice(1).map((n,j)=>`<input aria-label="${esc(name(v[0]))}${['权重','最少','最多'][j]}" type="number" step="any" data-edit="needs:${i}:${j+1}" value="${n??''}">`).join('')}</div>`).join('');
 for(const s of ['land','budget']){
  if(t[s]?.length)form+=sectionHead(s==='land'?'资源潜力':'消费预算')+`<div class="limits ${s}"><small>${s==='land'?'资源建筑':'需求'}</small><small>${s==='land'?'开局':'预算'}</small>${s==='land'?'<small>后续增量</small>':''}</div>`+t[s].map((v,i)=>`<div class="limits ${s}">${lineButton(v[0])}${v.slice(1).map((n,j)=>`<input type="number" step="any" aria-label="${esc(name(v[0]))}" data-edit="${s}:${i}:${j+1}" value="${n??''}">`).join('')}</div>`).join('')
 }
 if(type(k)!==PTYPE&&type(k)!=='pop_needs'&&!t.desc)form+=textarea('设定备注','memo',t.memo||'');
 return form?sec(form):''
}
function recipe(k,t){
 const rows=flows(k),v=calc(k);
 const totals=summaryNumbers(v,'baseValues');
 const infraKeys=['每级固定基础设施','每级满员基础设施','每单位汽车消费提供的基础设施','人口基础设施修正（%）'];
 const infra=`<details class="pmInfra" ${infraKeys.some(f=>t.v?.[f])?'open':''}><summary>基础设施供给</summary><div class="cols">${infraKeys.map(f=>formInput(f,'v:'+f,t.v?.[f]??0,{number:true})).join('')}</div>${hint('固定值按建筑等级累加，满员值按实际就业比例折算。汽车消费和人口修正每种方式计一次。')}</details>`;
 return sec(throughputPanel(k)+infra+sectionHead('本方式基础收支')+totals+hint('本方式单独列出的增减量，未计整栋建筑的吞吐变化。')+flowRoles.map(role=>{
  const a=rows.map((r,i)=>[r,i]).filter(([[s]])=>s===role);
  return sectionHead(`${role} <small>${a.length}</small>`,addLink(`data-flow="${role}"`,'添加'))+`<div class="recipeRows">${a.map(([[s,m,q],i])=>`<div class="recipeLine">${lineButton(m)}<input type="number" step="any" data-edit="f:${i}:2" aria-label="${esc(name(m)+s)}" value="${q??''}"><span>${role==='岗位'?'人':money(get(m).p==null||q==null?null:q*get(m).p)}</span><button data-swap="${i}" class="rm" title="替换关联">${ic('switch')}</button>${xbtn(`data-drop="${i}"`)}</div>`).join('')||'<small>暂无</small>'}</div>`
 }).join('')) 
}
function getRelations(k,rev){
 if(vanilla&&isTech(k)){
  const t=techRec(k);
  if(!rev)return [['所属时代',eraKey(t.era)]];
  return byType(techType).filter(z=>db[z]?.orig?.parents.includes(k)).map(z=>['需科技',z]).concat(db[k].vanillaUses||[])
 }
 return (rev?inc(k):out(k)).filter(([r,a])=>{
  if(!rev&&isTech(k)&&r==='需科技')return false;
  if(!rev&&type(k)===PTYPE&&flowRoles.includes(r))return false;
  return exists(a)
 })
}
function references(k,rev){
 const rows=getRelations(k,rev),bags={};
 rows.sort((a,b)=>Number(!isTech(a[1]))-Number(!isTech(b[1])));
 for(const [r,target] of rows){
  const title=linkName(r,target,rev);
  (bags[title]??=[]).push(target)
 }
 const heading=rev?'被引用':'引用';
 const allowEdit=!vanilla&&isTech(k)&&rev;
 let s=sectionHead(`${heading} <small>${rows.length}</small>`,allowEdit?addLink('data-pick="next"','关联解锁'):'');
 if(!rows.length)s+='<small>暂无其他关联</small>';
 for(const [label,list] of Object.entries(bags)){
  const compact=list.length>24;
  const content=unique(list).map(a=>{
   const del=allowEdit&&(get(a).parents||[]).includes(k);
   return `<span class="tagbox"><button data-item="${esc(a)}" title="${esc(variant(a))}">${esc(name(a))}</button>${del?xbtn(`data-after="${esc(a)}"`,'解除前置关系'):''}</span>`
  }).join('');
  s+=`<details class="linkGroup" ${compact?'':'open'}><summary>${esc(label)} <small>${list.length}</small></summary><div class="tags">${content}</div></details>`
 }
 return sec(s,'refsec')
}
function inspector(sc=0){
 const k=chosen;if(!k||!exists(k)){$('inspector').hidden=true;return}
 const t=isTech(k)?techRec(k):get(k),locked=vanilla&&(isTech(k)||type(k)==='eras');
 const el=$('inspector');el.hidden=false;
 const base=sectionHead(`${esc(label(k))}`,`${!locked&&canMake(type(k))?'<button class="minor" data-action="copy">'+ic('copy')+'复制</button>':''}${draft[k]&&!locked?'<small class="changedText">已修改</small>':''}`)+formInput('名称','n',t.n,{readonly:locked,maxlen:90});
 el.innerHTML=`<div class="cap">${trailStack.length?`<button data-action="prev" title="返回上一项">${ic('left')}</button>`:''}<b>引用栏</b><span class="spring"></span><button data-action="close" title="关闭引用栏">${ic('x')}</button></div>
 <div id="details">${sec(base,'first')}${isTech(k)?techForm(k,t,locked):(type(k)===PTYPE?recipe(k,t):ordinaryForm(k,t))}
 ${!isTech(k)&&!vanilla&&['buildings',PTYPE,'laws','decrees','combat_unit_types','ship_types','mobilization_options','amendments'].includes(type(k))?sec(sectionHead('科技条件',addLink('data-pick="pre"','添加'))+`<div class="tags">${(t.parents||[]).map(z=>`<span class="tagbox"><button data-item="${esc(z)}">${esc(name(z))}</button>${xbtn(`data-detach="${esc(z)}"`)}</span>`).join('')||'<small>无直接科技条件</small>'}</div>`):''}
 ${type(k)==='buildings'?sec(`<div id="trial">${trialHtml(k)}</div>`,'trialPart'):''}
 ${references(k,false)}${references(k,true)}
 ${draft[k]&&!locked&&db[k]?sec('<button class="minor" data-action="restoreObject">'+ic('reset')+'恢复此项原值</button>'):''}
 </div>`;
 $('details').scrollTop=sc
}
function refreshSummary(){
 if(!chosen||!$('details'))return;
 const total=$('details').querySelector('[data-edit="v:总量"]');
 if(total&&type(chosen)==='buy_packages')total.value=num(get(chosen).v.总量);
 if(type(chosen)===PTYPE){
  const v=calc(chosen);
  const els=$('details').querySelectorAll('.baseValues b');
  [money(v.投入),money(v.产出),money(v.diff),num(v.岗位)].forEach((a,i)=>{if(els[i])els[i].textContent=a});
  document.querySelectorAll('.recipeLine').forEach(node=>{
   const i=+node.querySelector('input').dataset.edit.split(':')[1],r=flows(chosen)[i];
   if(r&&r[0]!=='岗位')node.querySelector('span').textContent=money(r[2]==null||get(r[1]).p==null?null:r[2]*get(r[1]).p)
  })
 }
 if(draft[chosen]&&!$('details').querySelector('.changedText')){
  $('details').querySelector('.first h3').insertAdjacentHTML('beforeend','<small class="changedText">已修改</small>')
  if(db[chosen]&&!$('details').querySelector('[data-action=restoreObject]'))$('details').insertAdjacentHTML('beforeend',sec('<button class="minor" data-action="restoreObject">'+ic('reset')+'恢复此项原值</button>'))
 }
}
function depCheck(proj,target){
 if(target===proj)return '不能把科技自身设为前置';
 if(!isTech(proj))return '';
 let stack=[target],visited=new Set();
 while(stack.length){
  const k=stack.pop();if(visited.has(k))continue;visited.add(k);
  if(k===proj)return '这条前置关系会形成循环';
  stack.push(...(get(k).parents||[]))
 }
 return ''
}
function updateField(input){
 if(!chosen||input.readOnly||input.disabled)return;
 const k=chosen,t=get(k),[field,i,j]=input.dataset.edit.split(':'),val=input.value.trim();
 const invalid=s=>{notify(s);input.value=input.defaultValue??t[field];if(input.tagName==='SELECT')input.value=t[field]};
 const number=input.type==='number'||field==='era';
 if(field==='n'&&!val)return invalid('请填写名称');
 if(number&&val!==''&&(!Number.isFinite(+val)||Math.abs(+val)>1e10))return invalid('数值超出可编辑范围');
 if(number&&val===''&&!['weight','cost'].includes(field))return invalid('请输入数值');
 const v=number?(val===''?undefined:Number(val)):val;
 if(field==='tp'){
  if(!isProduction(k)||v < -100)return invalid('吞吐量修正不能低于 −100%');
  mutate(()=>set(k,'tp',v===0&&db[k]?.tp==null?undefined:v),'field');
  input.defaultValue=input.value;
  return
 }
 if(['p','cost','weight'].includes(field)&&+val<0)return invalid('此项不能为负数');
 if(field==='p'&&t.p!==v){
  const count=unique(inc(k).filter(([r,p])=>isProduction(p)&&['投入','产出'].includes(r)).map(a=>a[1])).length;
  input.value=t.p??'';
  return ask('修改商品基价',`<p>将「${esc(name(k))}」基价从 ${money(t.p)} 调整为 ${money(v)}？</p><p class="tip">会同步更新 ${count} 个关联生产方式的基价折算，各配方用量不变。</p>`,()=>mutate(()=>set(k,'p',v)),'确认修改')
 }
 if(['branch','era'].includes(field)){
  if(!vanilla&&isTech(k)&&chosen===anchor&&category===techType&&field==='branch')branch=v;
  mutate(()=>{set(k,field,v);set(k,'manual',undefined)});
  if(category===techType&&k===anchor)centerTree(k);
  return
 }
 if(field==='v'){
  if(i==='每级基础设施使用量'&&v<0)return invalid('基础设施使用量不能为负');
  if((type(k)===PTYPE||type(k)==='building_groups')&&i.includes('基础设施')){
   const fields={...t.v};
   if(v===0&&db[k]?.v?.[i]==null)delete fields[i];else fields[i]=v;
   mutate(()=>set(k,'v',fields),'field');input.defaultValue=input.value;return
  }
  if(i==='基础研究成本'&&v<0)return invalid('成本不得为负');
  mutate(()=>set(k,'v',{...t.v,[i]:v}),'field')
 }else if(['f','needs','budget','land','fx'].includes(field)){
  const list=structuredClone(t[field]);
  if(field==='fx')list[+i].value=v;
  else{
   if(field==='budget'&&v<0)return invalid('消费预算不能为负');
   if(field==='f'&&list[i][0]==='岗位'&&!Number.isInteger(v))return invalid('岗位数量需为整数');
   if(field==='needs'&&(v<0||j>1&&v>1||j==='2'&&list[i][3]!=null&&v>list[i][3]||j==='3'&&list[i][2]!=null&&v<list[i][2]))return invalid('权重不得为负，份额应满足 0 ≤ 最少 ≤ 最多 ≤ 1');
   list[+i][+j]=v
  }
  mutate(()=>set(k,field,list),'field')
 }else mutate(()=>set(k,field,v),'field');
 input.defaultValue=input.value;
 if(field==='cost'){input.value=techCost(k);$('details').querySelector('.subnote').innerHTML=`<span>时代基准 ${num(eraCost(t.era))} 点${v!=null?' · 单项设定':''}</span>${v!=null?'<button class="minor" data-action="resetCost">跟随时代</button>':''}`}
}
function isProduction(k){return type(k)===PTYPE}

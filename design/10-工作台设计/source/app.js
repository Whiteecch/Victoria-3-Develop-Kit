const STORE='vix3.structure.d1.'+location.pathname;
const BLD=['building_groups','buildings','production_method_groups','production_methods'];
const PTYPE='production_methods', GOODS='goods',flowRoles=['投入','产出','岗位'];
let db,kinds,rel,tree,baseTree,all,categories,navs,refs,back,index,usedChildren;
let screen='work',category=techType,chosen='technologies:enclosure',anchor=chosen,section=''; 
let trailStack=[],opened=new Set(['01']),expanded=new Set(),page=1,query='',quick='',draft={},past=[],future=[],localOK=true,timer,completion;
const type=k=>String(k).split(':')[0],bare=k=>String(k).slice(String(k).indexOf(':')+1);
const own=(o,k)=>Object.hasOwn(o,k),exists=k=>k&&(own(db,k)||own(draft,k)),isBuilding=k=>BLD.includes(type(k)),buildingMode=()=>BLD.includes(category);
let packagesPage;
const get=k=>{
 const t={...db[k],...draft[k]};
 if(t.budget&&type(k)==='buy_packages'){
  t.v={...t.v,财富等级:db[k].v.财富等级,总量:t.budget.reduce((sum,[,v])=>sum+v,0)}
 }
 return t
},name=k=>draft[k]?.n||db[k]?.n||'未命名',byType=k=>index.get(k)||[],unique=a=>[...new Set(a)];
const label=k=>kinds[type(k)]?.[1]||'设定',clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const out=k=>refs.get(k)||[],inc=k=>back.get(k)||[],num=v=>v==null?'—':(+v).toLocaleString('zh-CN',{maximumFractionDigits:6}),money=v=>v==null?'—':'£ '+num(v);
const groupIcon=k=>ic(icons[parseInt(kinds[type(k)]?.[0]||'2')-1]);
const relNames={has_law:'法律条件',has_technology_researched:'已研究',is_researching_technology:'正在研究',add_technology_researched:'直接授予',add_technology_progress:'研究进度',activate_law:'实行法律',add_modifier:'增加效果',remove_modifier:'移除效果','需科技':'所需科技','所属建筑组':'归属建筑组','候选方式':'生产方式','包含方式组':'生产方式组','需法律':'法律条件','所属时代':'所属时代','需集团原则':'集团原则','脚本赋予特质':'获得特质','原版开局州域与资源':'开局地区'};
const linkName=(r,k,reverse=false)=>{
 if(r==='需科技'&&reverse)return isTech(k)?'后续科技':'解锁'+label(k);
 if(reverse&&r==='候选方式')return '所属方式组';
 if(reverse&&r==='包含方式组')return '所属建筑';
 if(reverse&&r==='所属建筑组')return '组内建筑';
 if(reverse&&r==='所属时代')return '包含科技';
 return relNames[r]||(/[_$#]/.test(r)?label(k):r)
};
const flows=k=>draft[k]?.f||db[k]?.f||[];
function calc(k){
 const a={投入:0,产出:0,岗位:0};
 for(const [r,g,q] of flows(k)){
  const p=r==='岗位'?1:get(g).p;
  a[r]=p==null||q==null||a[r]==null?null:a[r]+q*p;
 }
 a.diff=a.产出==null||a.投入==null?null:a.产出-a.投入;return a
}
function variant(k){
 if(!exists(k))return '';
 if(isTech(k)){const t=get(k);return `${branches[t.branch]} · 时代 ${t.era}`}
 if(type(k)==='production_methods'){
  const law=out(k).find(([rel,t])=>rel==='需法律'&&type(t)==='laws')?.[1];
  if(law)return name(law);
  const bonus=get(k).tp;
  if(bonus){
   const sites=pmSites(k),single=sites.length===1?name(sites[0][0]):'';
   return (single?single+' · ':'')+'吞吐量 '+percent(bonus)
  }
 }
 if(type(k)==='goods')return get(k).cat||'商品';
 return label(k)
}
function record(m,k,v){if(!m.has(k))m.set(k,[]);m.get(k).push(v)}
function rebuild(){
 all=[...Object.keys(db),...Object.keys(draft).filter(k=>!db[k]&&kinds[type(k)]&&draft[k].n)];
 index=new Map();refs=new Map();back=new Map();
 for(const k of all)record(index,type(k),k);
 tree={...baseTree};for(const [k,d] of Object.entries(draft))if(d.children)tree[k]=d.children;
 usedChildren=new Set(Object.values(tree).flat());
 function connect(a,r,b){if(!exists(a)||!exists(b))return; record(refs,a,[r,b]);record(back,b,[r,a])}
 for(const [a,r,b] of rel){
  if((type(a)===PTYPE&&flowRoles.includes(r))||(r==='需科技')||r==='所属时代'&&isTech(a)||['候选方式','包含方式组','所属建筑组'].includes(r))continue;
  connect(a,r,b)
 }
 for(const [p,children] of Object.entries(tree))for(const c of children){
  if(type(p)==='building_groups')connect(c,'所属建筑组',p);
  else connect(p,type(p)==='buildings'?'包含方式组':'候选方式',c)
 }
 for(const k of byType(PTYPE))for(const [r,b] of flows(k))connect(k,r,b);
 for(const k of all){
  const t=get(k);
  for(const p of t.parents||[])connect(k,'需科技',p);
  if(isTech(k))connect(k,'所属时代',eraKey(t.era));
  if(t.links&&!db[k])for(const [r,b] of t.links)if(!['需科技','所属时代','候选方式','包含方式组'].includes(r))connect(k,r,b)
 }
}
function normalizeBase(){
 for(const [a,r,b] of rel)if(r==='需科技'&&!isTech(a)&&isTech(b))(db[a].parents??=[]).push(b);
 for(const [k,d] of Object.entries(draft)){
  if(!db[k]&&d.links&&!d.parents)d.parents=d.links.filter(x=>x[0]==='需科技').map(x=>x[1]);
  
 }
}
function notify(s){clearTimeout(timer);$('notice').textContent=s;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,2600)}
function status(){
 const n=Object.keys(draft).length;
 $('changed').textContent=n||'';$('undo').disabled=!past.length;$('redo').disabled=!future.length;
 $('status').innerHTML=ic(localOK?'saved':'info')+(localOK?(n?`本地已保存 · ${n} 项变更`:'本地已保存'):'浏览器保存不可用，请导出草稿');
 $('statusR').textContent=category===techType?'滚轮浏览 · 拖动平移 · Ctrl + 滚轮缩放':'点击条目在右侧编辑'
}
function set(k,field,value){
 if(value===undefined||db[k]&&JSON.stringify(db[k][field])===JSON.stringify(value)){
  if(draft[k]){delete draft[k][field];if(!Object.keys(draft[k]).length)delete draft[k]}
 }else(draft[k]??={})[field]=value
}
function save(){
 try{localStorage.setItem(STORE,JSON.stringify(draft));localOK=true}catch{localOK=false}
 status()
}
function mutate(fn,mode='redraw'){
 const before=JSON.stringify(draft);fn();
 if(before===JSON.stringify(draft))return;
 past.push(before);if(past.length>80)past.shift();future=[];save();
 if(mode!=='field')rebuild();
 if(mode==='skip')return;
 if(screen==='changes'){changes();if(chosen)inspector($('details')?.scrollTop||0);return}
 if(mode==='field'){
  refreshSummary();if(category===techType)refreshTechText();else refreshRows();
  return
 }
 render(true)
}
function restore(redo=false){
 const a=redo?future:past,b=redo?past:future;
 if(!a.length)return;b.push(JSON.stringify(draft));draft=JSON.parse(a.pop());save();rebuild();
 if(!exists(chosen))chosen='';
 if(!exists(anchor))anchor='technologies:enclosure';
 render(true)
}
function trail(group,title){
 return `<span>${esc(group)}</span>${ic('right')}<b>${esc(title)}</b>`
}
const canMake=k=>BLD.includes(k)||[techType,GOODS].includes(k);
function newBtn(k){
 return canMake(k)?`<button class="btn primary" data-create="${k}">${ic('plus')}新增${({production_methods:'方式',goods:'商品',technologies:'科技',building_groups:'建筑组',buildings:'建筑',production_method_groups:'方式组'})[k]}</button>`:''
}
function sidebar(){
 let buf='';
 for(const [title,keys] of navs){
  const tag=title.slice(0,2),open=opened.has(tag);
  if(tag==='04'){
   buf+=`<button data-cat="buildings" class="master ${buildingMode()?'current':''}">${ic('plant')}建筑与生产${ic('right')}</button>`;continue
  }
  buf+=`<button data-group="${tag}" class="${open?'open':''}">${ic(icons[+tag-1])}${esc(title.slice(3))}<i class="arrow">${ic('down')}</i></button>`;
  if(open)buf+='<div class="children">'+keys.map(k=>`<button data-cat="${k}" class="${category===k?'active':''}">${k===techType?'科技树':label(k)}<small>${num(byType(k).length)}</small></button>`).join('')+'</div>'
 }
 $('tree').innerHTML=buf
}
function navClick(k,remember=true,site=null){
 if(!exists(k))return;
 if(screen==='work'&&vanilla&&isTech(k)&&!db[k]?.orig){vanilla=false;render(true)}
 if(remember&&chosen&&(chosen!==k||site!=null&&site!==pmContext))trailStack.push([chosen,$('details')?.scrollTop||0,pmContext]);
 if(site!=null)pmContext=site;
 else if(type(chosen)==='buildings')pmContext=chosen;
 else if(type(k)==='buildings')pmContext=k;
 else if(type(k)==='production_methods'&&type(chosen)!=='production_method_groups')pmContext='';

 if(trailStack.length>70)trailStack.shift();
 chosen=k;quick='';
 if(diagram?.points[k]&&category===techType)anchor=k;
 if(innerWidth<860)document.body.classList.add('collapsed');
 const closed=$('inspector').hidden;
 $('inspector').hidden=false;
 inspector();
 if(category===techType){if(closed)resizeBoard();markTech();if(closed)keepNodeVisible(k)}
 else markRows();
 clearSearch()
}
function keepNodeVisible(k){
 if(!diagram?.points[k]||!$('plane'))return;
 const el=Array.from($('techNodes').children).find(el=>el.dataset.item===k),a=$('stage').getBoundingClientRect();
 if(!el)return;const b=el.getBoundingClientRect();
 if(b.left<a.left+RULER||b.right>a.right-6||b.top<a.top||b.bottom>a.bottom)centerTree(k)
}
function selectCategory(k,pick='',initial=false){
 category=k;page=1;query='';trailStack=[];quick='';chosen=pick;
 if(k===techType){
  if(!chosen)chosen='technologies:enclosure';anchor=chosen;branch=techRec(anchor).branch
 }else vanilla=false;
 if(innerWidth<=860)document.body.classList.add('collapsed');
 opened.add(kinds[k][0].slice(0,2));render();
 if(k===techType){zoom=defaultZoom();resizeBoard();centerTree(chosen,initial||!pick)}
 if(buildingMode()&&!query)centerBuilding()
}
function render(keep=false){
 const v=$('stage'),old=[v.scrollLeft,v.scrollTop],oldPanel=keep?$('details')?.scrollTop||0:0;
 $('side').hidden=screen!=='work'||document.body.classList.contains('collapsed');
 $('inspector').hidden=screen!=='work'||!chosen;
 $('work').hidden=screen!=='work';$('other').hidden=screen!=='changes';
 const testing=screen==='test';
 $('lab').hidden=$('labTools').hidden=!testing;
 document.querySelectorAll('header .tools,#omni,#importBtn,#export,#toggleSide,#toggleSide+.sep').forEach(el=>el.hidden=testing);
 document.querySelectorAll('nav button').forEach(el=>el.classList.toggle('active',el.dataset.page===screen));
 status();if(testing){clearSearch();lab.open();return}
 if(screen==='changes'){changes();if(chosen&&exists(chosen))inspector(oldPanel);return}
 sidebar();v.onwheel=v.onscroll=v.onpointerdown=v.onpointerup=v.onpointermove=v.onpointercancel=null;
 v.className='';$('summary').innerHTML='';
 if(category===techType)techBoard();else standard();
 if(chosen)inspector(oldPanel);
 v.scrollTo(...(keep?old:[0,0]));if(category===techType)syncRuler()
}
function refreshTechText(){
 if(!$('techNodes'))return;
 for(const el of $('techNodes').children){
  const k=el.dataset.item,t=techRec(k);
  el.querySelector('b').textContent=t.n;el.title=t.n+'\n'+(t.desc||'');
  el.classList.toggle('edited',!!draft[k]&&!vanilla)
 }
}
function standard(){
 const hierarchy=buildingMode();
 $('bar').innerHTML=trail(hierarchy?'设定目录':kinds[category][0].slice(3),hierarchy?'建筑与生产':label(category))+'<span class="spring"></span><small id="nFound"></small>';
 $('head').innerHTML=`<div class="finder">${ic('search')}<input id="find" type="search" placeholder="筛选${hierarchy?'建筑和生产方式':label(category)}" value="${esc(query)}"></div>`+
 (hierarchy?`<button class="btn" data-action="foldAll">${ic('fold')}全部折叠</button><button class="btn" data-action="openAll">全部展开</button>`:'')+`<span class="spring"></span>`+newBtn(hierarchy?'building_groups':category);
 if(['buy_packages','pop_needs'].includes(category))$('head').insertAdjacentHTML('beforeend','<button type="button" class="btn" data-action="packages">'+ic('grid')+'消费包对照</button>');
 $('find').oninput=e=>{query=e.target.value.trim();page=1;refreshRows();$('stage').scrollTop=0};
 refreshRows()
}
function searchable(k,q){return !q||[name(k),db[k]?.en].some(s=>s&&s.toLowerCase().includes(q.toLowerCase()))}
function compactSearch(k,q){return searchable(k,q)||q&&variant(k).includes(q)}
function lineButton(k){return `<button class="obj" data-item="${esc(k)}">${esc(name(k))}</button>`}
function markRows(){
 $('stage').querySelectorAll('[data-row]').forEach(r=>r.classList.toggle('selected',r.dataset.row===chosen&&(!pmContext||!isProduction(chosen)||!r.dataset.site||r.dataset.site===pmContext||r.dataset.site.startsWith(pmContext+'|'))))
}
function refreshRows(){
 if(category===techType||screen!=='work')return;
 if(buildingMode()){buildingRows();return}
 const list=byType(category).filter(k=>compactSearch(k,query));
 const many=Math.max(1,Math.ceil(list.length/70));page=clamp(page,1,many);
 const custom={
  qualifications:['所属阶层','转职门槛','工资权重'],pop_types:['初始生活水平','工资权重','劳动人口占比'],
  goods:['商品类别','商品基价','贸易批量'],laws:['法律组','进步性'],eras:['基础研究成本'],buy_packages:['原版合计','娱乐预算','预算合计','政治力量'],state_regions:['可耕地'],country_start:['开局人口'],cultures:['开局人口'],pop_needs:['可替代商品']
 };
 const cols=custom[category]||[];
 function attr(k,s){
  const t=get(k);
  if(s==='商品基价')return money(t.p);
  if(s==='商品类别')return t.cat||'其他';
  if(s==='原版合计')return num(t.baseTotal);
  if(s==='娱乐预算')return num(t.budget.find(([g])=>g==='pop_needs:popneed_entertainment')?.[1]??0);
  if(s==='预算合计')return num(t.v.总量);
  if(s==='可替代商品')return (t.needs||[]).map(a=>name(a[0])).join('、');
  if(s==='法律组')return out(k).find(r=>type(r[1])==='law_groups')?.[1]&&name(out(k).find(r=>type(r[1])==='law_groups')[1]);
  return t.v?.[s]
 }
 $('nFound').textContent=`${num(list.length)} 项`;
 $('stage').innerHTML=`<table class="sheet"><thead><tr><th>名称</th>${cols.map(c=>`<th>${c}</th>`).join('')}<th class="narrow">引用</th><th class="narrow">被引用</th></tr></thead><tbody>`+list.slice((page-1)*70,page*70).map(k=>`<tr data-row="${esc(k)}"><td>${lineButton(k)}${draft[k]?'<i class="editDot"></i>':''}</td>`+cols.map(c=>`<td>${esc(attr(k,c)??'—')}</td>`).join('')+`<td>${out(k).length}</td><td>${inc(k).length}</td></tr>`).join('')+'</tbody></table>'+(!list.length?blank():'');
 $('summary').innerHTML=many>1?`<div class="pages"><button data-move="-1" ${page<=1?'disabled':''}>上一页</button>${page} / ${many}<button data-move="1" ${page===many?'disabled':''}>下一页</button></div>`:'';
 markRows()
}
function blank(){return '<div class="empty">没有匹配的条目</div>'}
function buildingRows(){
 const roots=byType(BLD[0]),buf=[],seen=new Set();
 function visit(k,path,force=false){
  if(!exists(k))return false;
  const level=BLD.indexOf(type(k)),ch=tree[k]||[],len=buf.length;
  const open=query||expanded.has(path),hit=force||!!query&&compactSearch(k,query);
  const state=type(k)===PTYPE?calc(k):null;
  const note=state?`${!get(k).tp&&variant(k)!==label(k)?esc(variant(k))+' · ':''}${flows(k).filter(v=>v[0]==='投入').length} 投入　${flows(k).filter(v=>v[0]==='产出').length} 产出`:`${ch.length} 个${['建筑','方式组','方式'][level]}`;
  const context=level===3?path.split('|').slice(-3,-1).join('|'):'';
  buf.push(`<tr data-row="${esc(k)}" data-site="${esc(context)}"><td style="--depth:${level}"><div class="treecell">${ch.length?`<button class="twist" data-toggle="${esc(path)}" title="${open?'折叠':'展开'}">${ic(open?'down':'right')}</button>`:'<i class="twist"></i>'}${ic(['layers','plant','grid','settings'][level])}${lineButton(k)}${draft[k]?'<i class="editDot"></i>':''}</div></td><td>${label(k)}</td><td>${note}</td><td class="rateCell">${state?throughputCell(k):"—"}</td><td>${state?num(state.岗位):'—'}</td><td>${level<3?`<button data-addchild="${esc(k)}" data-path="${esc(path)}" title="增加${label(BLD[level+1])}" class="twist">${ic('plus')}</button>`:''}</td></tr>`);
  let matched=false;
  if(open)for(const id of ch)if(visit(id,path+'|'+id,hit))matched=true;
  if(query&&!hit&&!matched){buf.splice(len);return false}
  seen.add(k);return true
 }
 for(const k of roots)visit(k,k);
 let orphan=[];
 for(const k of BLD.slice(1))for(const a of byType(k))if(!usedChildren.has(a))orphan.push(a);
 if(orphan.length){
  const at=buf.length;
  for(const a of orphan)visit(a,a);
  if(buf.length>at)buf.splice(at,0,'<tr><td class="unbound" colspan="6">未分组的设定</td></tr>')
 }
 $('nFound').textContent=query?`显示 ${seen.size} 项（含上级）`:BLD.map(k=>`${label(k)} ${num(byType(k).length)}`).join('　');
 $('stage').innerHTML=`<table class="sheet hierarchy"><thead><tr><th>建筑与生产方式</th><th>层级</th><th>内容</th><th class="rateCell">吞吐量</th><th>岗位</th><th></th></tr></thead><tbody>${buf.join('')}</tbody></table>`+(!buf.length?blank():'');markRows()
}
function centerBuilding(){
 if(!expanded.size)return;
 const btn=Array.from($('stage').querySelectorAll('[data-row]')).find(e=>e.dataset.row==='buildings:building_food_industry');
 if(btn&&expanded.size<6)$('stage').scrollTop=Math.max(0,btn.offsetTop-92)
}
const dlg=$('modal');
function ask(title,body,fn,ok='确定'){
 $('dialogTitle').textContent=title;$('form').innerHTML=body;$('formError').textContent='';
 completion=fn;$('ok').hidden=!fn;$('ok').disabled=false;$('ok').textContent=ok;$('cancel2').textContent=fn?'取消':'关闭';
 if(!dlg.open)dlg.showModal();
 $('form').querySelector('input,textarea')?.focus()
}
$('cancel').onclick=$('cancel2').onclick=()=>dlg.close();
$('dialogform').onsubmit=e=>{e.preventDefault();if(!completion)return;const err=completion();if(typeof err==='string')$('formError').textContent=err;else dlg.close()};
function option(k,s){return `<button type="button" data-${s||'item'}="${esc(k)}"><b>${esc(name(k))}</b><small>${esc(variant(k))}</small></button>`}
function question(label,id,val='',attrs=''){return `<label class="field"><span>${label}</span><input id="${id}" value="${esc(val)}" required maxlength="90" ${attrs}></label>`}
function inputNumber(s,n=0){return question(s,'newQty',n,'type="number" step="any"')}
function propose(typ,copy=false,parent='',role='',path=''){
 const item=copy?get(chosen):null;
 let markup=question('名称','newName',item?item.n+' 副本':'');
 const initEra=item?.era||get(anchor).era||1;
 if(typ===GOODS)markup+=inputNumber('基价（£）',item?.p||1)+dropdown('分类','newCat',item?.cat||'工业品',['工业品','必需品','奢侈品','军事','其他'].map(i=>[i,i]));
 if(typ===techType)markup+=`<div class="cols">${dropdown('类别','newBranch',item?.branch||branch,Object.entries(branches))}${dropdown('时代','newEra',initEra,Array.from({length:11},(_,i)=>[i+1,`时代 ${i+1}`]))}</div>`+textarea('科技简介','newInfo',item?.desc||'')+(isTech(chosen)&&!copy?`<label class="check"><input type="checkbox" id="usePre">将「${esc(name(chosen))}」设为前置</label>`:'');
 if(role)markup+=question(role+'数量','addedQ',1,'type="number" step="any"');
 if(!parent&&copy&&isBuilding(chosen))markup+=hint('会沿用当前上级，复制后可分别编辑。');
 ask((copy?'复制':'新增')+label(typ),markup,()=>{
  const n=$('newName').value.trim();
  if(!n)return '名称不能为空';
  const id=typ+':new_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const pick=k=>$('form').querySelector(`[data-edit="${k}"]`)?.value;
  const rec={n,v:{}};
  if(typ===GOODS){
   if(+$('newQty').value<0)return '商品基价必须为非负数';
   rec.p=+$('newQty').value;rec.cat=pick('newCat')
  }
  if(typ===techType){
   rec.branch=pick('newBranch');rec.era=+pick('newEra');rec.desc=pick('newInfo').trim();
   rec.parents=copy?[...item.parents]:$('usePre')?.checked?[chosen]:[];
   rec.fx=structuredClone(item?.fx||[]);
   if(item?.weight!=null)rec.weight=item.weight;
   if(item?.cost!=null)rec.cost=item.cost
  }
  if(typ===PTYPE){
   rec.f=structuredClone(item?.f||[]);
   if(copy)for(const prop of ['tp','tpScope','tpTarget','flowRates'])if(item[prop]!=null)rec[prop]=structuredClone(item[prop]);
  }
  if(copy&&typ!==techType){
   rec.v=structuredClone(item.v||{});rec.parents=[...(item.parents||[])];
   rec.links=out(chosen).filter(([r])=>!['需科技','包含方式组','候选方式','所属建筑组',...flowRoles].includes(r));
   if(tree[chosen])rec.children=[...tree[chosen]]
  }
  let parents=parent?[parent]:copy&&isBuilding(chosen)?Object.keys(tree).filter(a=>tree[a].includes(chosen)):[];
  mutate(()=>{
   draft[id]=rec;
   for(const p of parents)set(p,'children',[...(tree[p]||[]),id]);
   if(role)set(chosen,'f',[...flows(chosen),[role,id,+$('addedQ').value]])
  },'skip');
  if(path)expanded.add(path);
  if(role){render(true);notify('已新增商品并关联当前配方');return}
  if(typ===techType&&category===techType){branch=rec.branch;anchor=id;vanilla=false}
  if(chosen)trailStack.push([chosen,0]);chosen=id;query='';if(typ===category&&!isBuilding(id))page=Math.ceil(byType(typ).length/70);
  render(true);
  if(typ===techType&&category===techType)centerTree(id);
  else [...$('stage').querySelectorAll('[data-row]')].find(el=>el.dataset.row===id)?.scrollIntoView({block:'center'});
  notify('已加入本地草稿')
 },'创建')
}
function picker(title,keys,apply,plus='',filterable=false){
 const typs=unique(keys.map(type));
 ask(title,`<div class="row">${filterable&&typs.length>1?`<select id="pickKind"><option value="">全部类型</option>${typs.map(k=>`<option value="${k}">${label(k)}</option>`).join('')}</select>`:''}<input id="pickFilter" type="search" placeholder="输入名称筛选"></div><div class="choiceList" id="options"></div><div id="pickStat" class="tip"></div>${plus}`,null);
 function refresh(){
  const q=$('pickFilter').value.trim(),kind=$('pickKind')?.value;
  const matches=keys.filter(k=>(!kind||type(k)===kind)&&compactSearch(k,q));
  $('options').innerHTML=matches.slice(0,200).map(k=>option(k,'pickone')).join('')||blank();
  $('pickStat').textContent=matches.length>200?'显示前 200 项，继续输入名称可缩小范围。':`共 ${matches.length} 项`;
  $('options').scrollTop=0
 }
 refresh();$('pickFilter').oninput=refresh;if($('pickKind'))$('pickKind').onchange=refresh;
 $('options').onclick=e=>{
  const k=e.target.closest('[data-pickone]')?.dataset.pickone;if(!k)return;
  const msg=apply(k);if(msg){$('formError').textContent=msg;return}dlg.close()
 }
}
function updateParents(k,id,remove=false){
 const t=get(k),p=t.parents||[];
 if(!remove){
  const err=depCheck(k,id);if(err)return err;
  if(p.includes(id))return '已有该项前置'
 }
 mutate(()=>set(k,'parents',remove?p.filter(x=>x!==id):[...p,id]));
 if(!remove&&isTech(k)&&t.era<get(id).era)notify('前置科技所处时代较晚，请核对时代设置。')
}
function pickLink(key){
 const k=chosen;
 if(key==='fx')return productionEffectEditor(k);
 const pre=key==='pre';
 const next=[techType,'buildings','production_methods','laws','decrees','combat_unit_types','ship_types','mobilization_options','amendments'];
 const list=(pre?byType(techType):next.flatMap(byType)).filter(id=>id!==k&&!(get(pre?k:id).parents||[]).includes(pre?id:k));
 picker(pre?'添加前置科技':'选择需要此科技的对象',list,id=>pre?updateParents(k,id):updateParents(id,k), '',true)
}
function editFlow(role,swap){
 const k=chosen,original=flows(k)[swap],ty=role==='岗位'?'pop_types':GOODS;
 const list=byType(ty).filter(x=>!flows(k).some(r=>r[0]===role&&r[1]===x));
 const form=question('单级数量','qty',original?original[2]:1,'type="number" step="any"')+(swap==null&&ty===GOODS?'<button class="minor newGood" type="button" id="newGood">＋ 新建商品并加入配方</button>':'');
 picker((original?'更换':'添加')+role,list,id=>{
  if($('qty').value.trim()===''||role==='岗位'&&!Number.isInteger(+$('qty').value))return '请检查数量，岗位需填写整数';
  const f=structuredClone(flows(k)),tuple=[role,id,+$('qty').value];
  if(original)f[swap]=tuple;else f.push(tuple);
  mutate(()=>set(k,'f',f))
 },form);
 if($('newGood'))$('newGood').onclick=()=>propose(GOODS,false,'',role)
}
function addChild(parent,path){
 const c=BLD[BLD.indexOf(type(parent))+1];
 picker(`加入${label(c)} · ${name(parent)}`,byType(c).filter(k=>!(tree[parent]||[]).includes(k)),id=>{
  if(c==='buildings'&&usedChildren.has(id))return '建筑已属于其他组，可新增建筑或选择未分组建筑。';
  expanded.add(path);mutate(()=>set(parent,'children',[...(tree[parent]||[]),id]))
 },'<button type="button" class="minor newGood" id="createChild">＋ 新建并加入</button>');
 $('createChild').onclick=()=>propose(c,false,parent,'',path)
}
function changes(){
 const names={tp:'吞吐量修正',v:'属性',memo:'设定备注',n:'名称',desc:'简介',branch:'科技类别',era:'时代',parents:'科技条件',f:'生产配方',fx:'研究效果',action:'研究后操作',p:'基价',children:'子项',manual:'科技位置',cat:'商品类别',cost:'研究成本',weight:'研究倾向',land:'资源潜力',budget:'消费预算',needs:'消费替代'};
 const a=[];
 for(const [k,d] of Object.entries(draft)){
  if(!exists(k)||!kinds[type(k)])continue;
  const base=db[k];
  if(!base){a.push([k,'新增'+label(k),'—',name(k)]);continue}
  for(const [f,v] of Object.entries(d)){
   if(!names[f])continue;
   if(f==='tp'){a.push([k,throughputLabel(k)+'吞吐量',percent(base.tp||0),percent(v)])}else if(f==='f'){
    for(const [r,t] of new Map([...(base.f||[]),...v].map(([r,t])=>[r+t,[r,t]])).values()){
     const old=base.f?.find(q=>q[0]===r&&q[1]===t),next=v.find(q=>q[0]===r&&q[1]===t);
     if(old?.[2]!==next?.[2])a.push([k,r+' · '+name(t),old?num(old[2]):'—',next?num(next[2]):'已移除'])
    }
   }else if(f==='v'){
    for(const [key,v2] of Object.entries(v))if(v2!==base.v?.[key])a.push([k,key,base.v?.[key]??'—',v2])
   }else{
    const display=x=>x==null?'—':f==='branch'?branches[x]:f==='fx'?x.map(y=>`${y.label} ${y.value}${y.unit}`).join('、')||'—':f==='manual'?`第 ${x.row} 行，第 ${x.column} 列`:Array.isArray(x)?x.map(t=>Array.isArray(t)?name(t[0])+' '+t.slice(1).join(' / '):name(t)).join('、')||'—':x;
    a.push([k,names[f],display(base[f]),display(v)])
   }
  }
 }
 $('other').innerHTML=`<div class="spread"><h2>变更检查　<small>${Object.keys(draft).length} 个对象</small></h2><button class="btn" data-action="reset" ${a.length?'':'disabled'}>还原全部修改</button></div>`+(a.length?`<table class="sheet"><thead><tr><th>对象</th><th>变更</th><th>原值</th><th>草稿值</th></tr></thead><tbody>${a.map(([k,s,b,v])=>`<tr data-row="${esc(k)}"><td>${lineButton(k)}<small>${label(k)}</small></td><td>${esc(s)}</td><td>${esc(b)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">当前没有修改</p>')
}
function clearSearch(){$('hits').hidden=true;$('search').value='';$('search').blur()}
function search(){
 const q=$('search').value.trim().toLowerCase();$('hits').hidden=!q;if(!q)return;
 const list=all.filter(k=>searchable(k,q)).sort((a,b)=>Number(name(b)===q)-Number(name(a)===q));
 $('hits').innerHTML=list.slice(0,65).map(k=>option(k)).join('')||blank();$('hits').scrollTop=0
}
function exportFile(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:'VIX3-planning-2',draft})],{type:'application/json'}));
 const el=document.createElement('a');el.href=url;el.download='设定草稿.vix3';el.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function validate(d){
 const valid=k=>typeof k==='string'&&/^[\w.-]+:[\w.-]+$/.test(k)&&kinds[type(k)]&&(db[k]||d[k]?.n);
 if(typeof d!=='object'||!d||Array.isArray(d))throw Error();
 for(const [k,v] of Object.entries(d)){
  if(!valid(k)||!v||typeof v!=='object'||v.n!=null&&typeof v.n!=='string')throw Error();
  if(own(v,'tp')&&(type(k)!==PTYPE||!Number.isFinite(v.tp)||v.tp < -100||v.tp>1e10))throw Error();
  if(own(v,'tpScope')&&!['state','country','building'].includes(v.tpScope))throw Error();
  if(v.tpTarget&&(!valid(v.tpTarget)||type(v.tpTarget)!=='buildings'))throw Error();
  if(v.f&&!v.f.every(([r,m,q])=>flowRoles.includes(r)&&valid(m)&&[GOODS,'pop_types'].includes(type(m))&&(q===null||Number.isFinite(q))))throw Error();
  if(v.parents&&!v.parents.every(id=>valid(id)&&isTech(id)))throw Error();
  if(v.links&&!v.links.every(([r,id])=>typeof r==='string'&&valid(id)))throw Error();
  if(v.children&&!v.children.every(id=>valid(id)&&BLD.indexOf(type(k))+1===BLD.indexOf(type(id))))throw Error();
  if(v.fx&&!v.fx.every(x=>{
   if(!x||typeof x.label!=='string'||(!Number.isFinite(x.value)&&!['是','否'].includes(x.value)))return false;
   const rule=x.trial;if(!rule)return true;
   return Number.isFinite(x.value)&&x.unit==='%'&&['tp','input','output'].includes(rule.metric)
    &&(rule.scope==='all'||valid(rule.scope)&&['buildings','building_groups'].includes(type(rule.scope)))
    &&(rule.metric==='tp'||valid(rule.good)&&type(rule.good)==='goods')
  }))throw Error();
  if(v.manual&&(!Number.isInteger(v.manual.row)||v.manual.row<1||v.manual.row>100||!Number.isInteger(v.manual.column)||v.manual.column<1||v.manual.column>150))throw Error();
  const o={...db[k],...v};
  if(isTech(k)&&(!own(branches,o.branch)||!(o.era>=1&&o.era<=11)||!Array.isArray(o.parents)))throw Error();
 }
 const temp=new Set(),done=new Set();
 function walk(k){
  if(temp.has(k))throw Error();
  if(done.has(k))return;
  temp.add(k);for(const z of d[k]?.parents??db[k]?.parents??[])walk(z);temp.delete(k);done.add(k)
 }
 Object.keys(d).filter(isTech).forEach(walk)
}
$('importFile').onchange=async()=>{
 const f=$('importFile').files[0];$('importFile').value='';if(!f)return;
 try{
  const d=JSON.parse(await f.text()).draft;validate(d);
  ask('导入草稿',`以文件中的 ${Object.keys(d).length} 项设定替换当前本地草稿？可撤销。`,()=>{
   mutate(()=>{draft=d},'skip');screen='work';vanilla=false;selectCategory(techType,'technologies:enclosure',true)
  },'导入')
 }catch{notify('未能导入。请检查文件格式、科技前置或关联对象。')}
};
$('search').oninput=search;
$('search').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing)$('hits').querySelector('button')?.click();
 if(e.key==='Escape')clearSearch()
};
$('collapse').onclick=()=>{opened.clear();sidebar()};
$('undo').onclick=()=>restore(false);$('redo').onclick=()=>restore(true);
$('export').onclick=exportFile;$('importBtn').onclick=()=>$('importFile').click();
$('toggleSide').onclick=()=>{document.body.classList.toggle('collapsed');$('side').hidden=document.body.classList.contains('collapsed')};
document.addEventListener('change',e=>{
 if(!dlg.open&&e.target.closest('#details')&&e.target.dataset.edit)updateField(e.target)
});
document.addEventListener('keydown',e=>{
 if(dlg.open||e.isComposing)return;
 if(screen==='test'){lab.key(e);return}
 const el=e.target;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('search').focus();$('search').select();return}
 if(el.matches('input,textarea,select')){
  if(e.key==='Escape'&&el.dataset.edit){el.value=el.defaultValue;el.blur()}
  if(e.key==='Enter'&&el.dataset.edit&&el.tagName==='INPUT'){e.preventDefault();el.blur()}
  return
 }
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();restore(e.shiftKey||e.key.toLowerCase()==='y')}
 if(e.key==='Escape'&&chosen){$('inspector').hidden=true;chosen='';trailStack=[];markRows();resizeBoard()}
});
document.addEventListener('click',e=>{
 if(!e.target.closest('#omni'))$('hits').hidden=true;
 const hit=e.target.closest('button,[data-row]');if(!hit||dlg.open||hit.disabled||suppress)return;
 const d=hit.dataset,k=chosen;
 if(d.page){if(d.page===screen)return;screen=d.page;if(screen==='changes'){trailStack=[];chosen='';vanilla=false}render(true);return}
 if(d.group){opened.has(d.group)?opened.delete(d.group):opened.add(d.group);sidebar();return}
 if(d.cat){selectCategory(d.cat);return}
 if(d.branch){
  branch=d.branch;
  const id=branch==='production'?'technologies:enclosure':branch==='military'?'technologies:standing_army':'technologies:urbanization';
  const next=exists(id)&&techRec(id).branch===branch?id:byType(techType).find(v=>(!vanilla||db[v]?.orig)&&techRec(v).branch===branch);
  if(next)selectCategory(techType,next,true);return
 }
 if(d.item||d.row){
  const target=d.item||d.row;
  if(screen==='changes'){
   if(chosen)trailStack.push([chosen,0,pmContext]);chosen=target;pmContext='';vanilla=false;inspector();return
  }
  const row=hit.closest('[data-site]');
  navClick(target,true,row?.dataset.site??null);return
 }
 if(d.toggle){
  if(query){query='';$('find').value='';expanded.add(d.toggle)}
  else expanded.has(d.toggle)?expanded.delete(d.toggle):expanded.add(d.toggle);refreshRows();return
 }
 if(d.move){page+=+d.move;refreshRows();$('stage').scrollTop=0;return}
 if(d.create){propose(d.create);return}
 if(d.addchild){addChild(d.addchild,d.path);return}
 if(d.flow){editFlow(d.flow);return}
 if(d.swap!==undefined){editFlow(flows(k)[+d.swap][0],+d.swap);return}
 if(d.drop!==undefined){mutate(()=>set(k,'f',flows(k).filter((_,i)=>i!==+d.drop)));return}
 if(d.pick){pickLink(d.pick);return}
 if(d.detach){updateParents(k,d.detach,true);return}
 if(d.after){updateParents(d.after,k,true);return}
 if(d.scopeEdit!=null){productionEffectEditor(k,+d.scopeEdit);return}
 if(d.fxdrop!=null){mutate(()=>set(k,'fx',get(k).fx.filter((_,i)=>i!==+d.fxdrop)));return}
 switch(d.action){
  case 'packages':openPackages();break;
  case 'prev':{const prev=trailStack.pop();if(prev&&exists(prev[0])){navClick(prev[0],false,prev[2]||'');$('details').scrollTop=prev[1]}break}
  case 'close':chosen='';trailStack=[];$('inspector').hidden=true;markRows();resizeBoard();break;
  case 'resetCost':mutate(()=>set(k,'cost',undefined));break;
  case 'useMod':switchScope(false);break;
  case 'fit':scaleTree(($('stage').clientWidth-RULER-10)/diagram.width,0,0);$('stage').scrollTo(0,0);break;
  case 'scale':scaleTree(defaultZoom());break;
  case 'in':scaleTree(zoom+.1);break;
  case 'out':scaleTree(zoom-.1);break;
  case 'locate':{
    if(isTech(k)&&!diagram.points[k]){selectCategory(techType,k);break}
    centerTree(diagram.points[k]?k:anchor);break
  }
  case 'copy':propose(type(k),true);break;
  case 'auto':mutate(()=>{for(const n of diagram.items)set(n.id,'manual',undefined)});notify('已按时代和前置关系排列');break;
  case 'openAll':expanded.clear();{function unfold(key,p){if(tree[key]?.length){expanded.add(p);for(const child of tree[key])unfold(child,p+'|'+child)}}for(const typ of BLD)for(const k of byType(typ))if(!usedChildren.has(k))unfold(k,k)}refreshRows();break;
  case 'foldAll':query='';$('find').value='';expanded.clear();refreshRows();$('stage').scrollTop=0;break;
  case 'reset':ask('还原全部修改','清空本地草稿并恢复初始设定？可以撤销。',()=>{mutate(()=>draft={},'skip');chosen='';anchor='technologies:enclosure';trailStack=[];render()},'还原');break;
  case 'restoreObject':ask('恢复此项原值',`还原「${esc(name(k))}」的名称、属性与引用？`,()=>{mutate(()=>{delete draft[k]})},'还原');break;
 }
});
function openPackages(){
 const dialog=document.createElement('dialog'),frame=document.createElement('iframe');
 dialog.id='packageViewer';frame.title='原版与 Tech & Res 消费包对照';
 const level=screen==='test'?Number(document.querySelector('[data-labnum=wealth]')?.value):type(chosen)==='buy_packages'?get(chosen).v.财富等级:20;
 const selected=screen!=='test'&&type(chosen)==='pop_needs'?db[chosen].n:'娱乐';
 frame.dataset.level=level||20;frame.dataset.need=selected;
 dialog.append(frame);document.body.append(dialog);dialog.onclose=()=>dialog.remove();
 frame.srcdoc=packagesPage;dialog.showModal()
}
async function init(){
 const stream=new Blob([Uint8Array.from(atob($('dataset').textContent.trim()),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
 [kinds,db,rel,baseTree,countryBuffs,fiscalConfig,infraConfig,packagesPage]=await new Response(stream).json();$('dataset').remove();
 try{draft=JSON.parse(localStorage.getItem(STORE)||'{}')}catch{localOK=false}
 normalizeBase();rebuild();loadTrials();navs=new Map();
 for(const [ty,[group]] of Object.entries(kinds)){
  if(!index.has(ty))continue;
  if(!navs.has(group))navs.set(group,[]);navs.get(group).push(ty)
 }
 const root=out('buildings:building_food_industry').find(v=>v[0]==='所属建筑组')?.[1];
 if(root){
  expanded.add(root);expanded.add(root+'|buildings:building_food_industry');
  expanded.add(root+'|buildings:building_food_industry|production_method_groups:pmg_base_building_food_industry')
 }
 const media=matchMedia('(max-width:860px)');
 media.addEventListener('change',()=>{document.body.classList.toggle('collapsed',media.matches);render(true)});
 if(media.matches)document.body.classList.add('collapsed');if(innerWidth<=1080)chosen=''
 render();zoom=defaultZoom();resizeBoard();centerTree(anchor,true);
 new ResizeObserver(()=>resizeBoard()).observe($('stage'));
 $('loading').hidden=true
}
init().catch(e=>{console.error(e);$('loading').textContent='工作台加载失败。请用较新的 Chrome 或 Edge 打开。'})

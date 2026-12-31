// Aggregate on both direction and item; a commodity may be consumed and produced in the same building.

function pmDifference(before,after){
 const rows=new Map();
 for(const [slot,values] of [['from',before],['to',after]])for(const [role,g,q] of values){
  const id=role+'|'+g;
  if(!rows.has(id))rows.set(id,{role,g,from:0,to:0});
  const row=rows.get(id);
  row[slot]=q==null||row[slot]==null?null:row[slot]+q
 }
 const result=[];
 for(const row of rows.values()){
  row.change=row.from==null||row.to==null?null:row.to-row.from;
  if(row.change==null||Math.abs(row.change)>1e-8)result.push(row)
 }
 return result
}
function pmActualRows(entry){
 return entry.actual.flows.map(f=>[f.role,f.g,f.q]).concat(entry.definition.rows.filter(f=>f.role==='岗位').map(f=>[f.role,f.g,f.q*entry.levels]))
}
function pmCompare(select,method){
 const old=select.value,labGroup=select.dataset.method,notes=[];
 const perLevel=d=>d.rows.map(f=>[f.role,f.g,f.final]);
 let left,right,rows,stats=[],caption;
 if(labGroup){
  const {current,next,impact}=lab.previewMethod(labGroup,method);
  left=current.definition;right=next.definition;
  if(next.locks.length)notes.push('需解锁 '+next.locks.map(name).join('、'));
  if(current.levels&&next.levels){
   rows=pmDifference(pmActualRows(current),pmActualRows(next));
   caption=`${next.levels} 级合计 · 每周预估`;
   const a=current.actual,b=next.actual;
   stats=[['岗位总数',a.jobs,b.jobs],['实际就业',a.workers,b.workers],['原料支出',a.input,b.input,'£'],['产出收入',a.output,b.output,'£'],['工资支出',a.wages,b.wages,'£'],['经营盈亏',a.profit,b.profit,'£']];
   if(next.impact)stats.push(['全州基建供给',impact.supply,next.impact.supply],['全州基建使用',impact.used,next.impact.used],['全国周税收',impact.tax,next.impact.tax,'£'],['全国年化 GDP',impact.gdp,next.impact.gdp,'£']);
   if(b.shortage>1e-6)notes.push('原料短缺预计减产 '+num(+(100*b.shortage).toFixed(2))+'%');
   if(b.workers<b.jobs-1e-6)notes.push('劳动力不足，岗位与实际就业有差异')
  }
 }else{
  const b=chosen,key=select.dataset.simgroup,groups=buildingScenario(b);
  const techs=trialFor(b).techs.filter(k=>exists(k)&&isTech(k));
  left=combinedOutput(b,groups.map(x=>x.method),techs);
  right=old===method?left:combinedOutput(b,groups.map(x=>x.g===key?method:x.method),techs);
  if(!left.warnings.length&&!right.warnings.length)stats=[['基价差额',left.totals.diff,right.totals.diff,'£']]
 }
 notes.push(...right.warnings);
 if(!rows){
  if(left.warnings.length||right.warnings.length){
   rows=pmDifference(flows(old),flows(method));caption='仅比较两项方式的每级基础配方';
   if(!right.warnings.length)notes.push('原组合不满足生产条件')
  }else{
   rows=pmDifference(perLevel(left),perLevel(right));
   caption='每级满员 · 每周用量';
   if(labGroup)caption+='（按当前修正）';
   stats.unshift(['岗位总数',left.totals.岗位,right.totals.岗位])
  }
 }
 if(left.rate!==right.rate)stats.unshift(['吞吐量',left.rate,right.rate,'%']);
 return {rows,stats,caption,notes}
}
function pmPreviewHTML(select,method){
 const current=select.value===method,t=get(method),data=pmCompare(select,method);
 const value=(v,unit='',signed=false)=>{
  if(v==null)return '—';
  const n=+v.toFixed(unit==='£'?2:4);
  return (n<0?'−':signed&&n>0?'+':'')+(unit==='£'?'£':'')+num(Math.abs(n))+(unit==='%'?'%':'')
 };
 const change=(v,u)=>`<b class="${v>1e-8?'pmMore':v< -1e-8?'pmLess':''}">${value(v,u,true)}</b>`;
 const row=(label,a,b,u='')=>`<div><span>${label}</span><span>${value(a,u)}</span><span>${value(b,u)}</span>${change(a==null||b==null?null:b-a,u)}</div>`;
 const changes=data.stats.filter(([k,a,b])=>k==='经营盈亏'||a==null||b==null||Math.abs(a-b)>1e-8);
 const pairs=flowRoles.map(role=>{
  const entries=data.rows.filter(f=>f.role===role);
  return entries.map(f=>row(`<i>${role}</i>${esc(name(f.g))}`,f.from,f.to)).join('')
 }).join('');
 const totals=changes.map(([k,a,b,u])=>row(esc(k),a,b,u)).join('');
 const direct=flowRoles.map(role=>{
  const entries=flows(method).filter(f=>f[0]===role&&f[2]!==0);
  return entries.length?`<div><small>${role}</small><span>${entries.map(([,g,v])=>`<span>${esc(name(g))} ${change(v)}</span>`).join('')}</span></div>`:''
 }).join('');
 const other=(t.tp?[throughputLabel(method)+'吞吐量 '+percent(t.tp)]:[]).concat((t.flowRates||[]).map(([role,g,v])=>name(g)+role+' '+percent(v)));
 for(const [key,v] of Object.entries(t.v||{}))if(key.includes('基础设施')&&v)other.push(key+' '+value(v,'',true));
 const base=direct+(other.length?`<div><small>修正</small><span>${esc(other.join('，'))}</span></div>`:'');
 const law=out(method).filter(([role,k])=>role==='需法律'&&type(k)==='laws').map(([,k])=>name(k));
 const unchanged=flowRoles.filter(role=>!data.rows.some(row=>row.role===role));
 const diff=current?'':`<div class="mpSubtitle">对比「${esc(name(select.value))}」 · ${esc(data.caption)}</div>
  ${pairs||totals?`<div class="mpGrid"><div><span>项目</span><span>当前</span><span>切换后</span><span>变化</span></div>${pairs}${totals}</div>`:''}
  ${unchanged.length?`<div class="mpSame">${unchanged.join('、')}不变</div>`:''}`;
 return `<div class="mpName"><strong>${esc(name(method))}</strong><small>${current?'当前使用':'切换预览'}</small></div>
 ${law.length?`<div class="mpLaw">${esc(law.join('、'))}</div>`:''}
 ${data.notes.length?`<div class="mpWarn">${esc(unique(data.notes).join('。'))}</div>`:''}${diff}
 <div class="mpBase"><h4>本方式每级基础效果</h4>${base||'<small>无直接投入、产出或岗位修正</small>'}</div>`
}


// Keep each select as the value and change-event owner. Intercept opening
// the system menu so each option can display its own live comparison.
const pmPicker=(()=>{
 const match='select[data-method]:enabled,select[data-simgroup]:enabled';
 let anchor=null,menu=null,card=null,hoverTimer=0,active=-1,touch=false,cache;
 const bounded=(x,w,extent)=>Math.max(8,Math.min(x,extent-w-8));
 const at=(el,left,top)=>{
  el.style.left=bounded(left,el.offsetWidth,innerWidth)+'px';
  el.style.top=bounded(top,el.offsetHeight,innerHeight)+'px'
 };
 function close(){
  clearTimeout(hoverTimer);
  if(!anchor)return;
  anchor.removeAttribute('aria-expanded');anchor.removeAttribute('aria-controls');
  anchor.removeAttribute('aria-activedescendant');anchor.removeAttribute('aria-describedby');
  menu?.remove();card?.remove();menu=card=anchor=cache=null;active=-1;touch=false
 }
 function place(){
  if(!anchor)return;
  const box=anchor.getBoundingClientRect();
  if(!anchor.isConnected||!box.width){close();return}
  let left=box.left,top=box.top,w=box.width;
  if(menu){
   menu.style.width=Math.min(innerWidth-16,Math.max(box.width,250))+'px';
   const h=menu.offsetHeight;
   top=innerHeight-box.bottom-10>=h||innerHeight-box.bottom>=box.top?box.bottom+3:box.top-3-h;
   at(menu,box.right-menu.offsetWidth,top);
   left=menu.offsetLeft;top=menu.offsetTop;w=menu.offsetWidth
  }
  card.style.maxHeight='';
  const width=card.offsetWidth;
  if(left>=width+16)at(card,left-width-8,top);
  else if(innerWidth-left-w>=width+16)at(card,left+w+8,top);
  else if(menu){
   const h=menu.offsetHeight;
   const below=box.top<innerHeight/2;
   // Keep the options stationary while a taller or shorter preview is hovered.
   const y=below?Math.min(box.bottom+3,Math.max(8,innerHeight-h-388)):Math.max(box.top-h-3,Math.min(388,innerHeight-h-8));
   at(menu,box.right-w,y);
   card.style.maxHeight=Math.max(60,below?innerHeight-menu.offsetTop-h-14:menu.offsetTop-14)+'px';
   at(card,box.right-width,below?menu.offsetTop+h+6:menu.offsetTop-card.offsetHeight-6)
  }else at(card,box.right-width,box.top>=card.offsetHeight+12?box.top-card.offsetHeight-6:box.bottom+6)
 }
 function point(index,scroll=false){
  if(!anchor||!anchor.isConnected){close();return}
  if(index===active)return;
  const opt=anchor.options[index];if(!opt)return;
  active=index;
  if(menu){
   const item=menu.children[index];
   menu.querySelector('.pointed')?.classList.remove('pointed');
   item.classList.add('pointed');anchor.setAttribute('aria-activedescendant',item.id);
   if(scroll)item.scrollIntoView({block:'nearest'})
  }
  if(!cache.has(index))cache.set(index,pmPreviewHTML(anchor,opt.value));
  card.innerHTML=cache.get(index);card.scrollTop=0;
  if(touch)card.insertAdjacentHTML('beforeend','<div class="mpSame">再点一次该选项即可切换</div>');
  place()
 }
 function show(el,expanded,viaTouch=false){
  close();if(!el.isConnected||!el.options.length)return;
  anchor=el;cache=new Map();touch=viaTouch;
  if(expanded){
   anchor.focus({preventScroll:true});
   menu=document.createElement('div');menu.id='pmMenu';
   menu.setAttribute('role','listbox');menu.setAttribute('aria-label',el.getAttribute('aria-label'));
   menu.innerHTML=[...el.options].map((opt,i)=>`<div id="pmOption${i}" role="option" aria-selected="${opt.selected}" data-pm="${i}"><i>${opt.selected?ic('ok'):''}</i><span>${esc(opt.textContent)}</span></div>`).join('');
   document.body.append(menu);
   anchor.setAttribute('aria-controls',menu.id);anchor.setAttribute('aria-expanded','true');
   menu.onpointerover=menu.onpointermove=e=>{
    const item=e.target.closest('[data-pm]');
    if(item&&e.pointerType!=='touch')point(+item.dataset.pm)
   };
   menu.onmousedown=e=>{if(e.target.closest('[data-pm]'))e.preventDefault()};
   menu.onclick=e=>{
    const item=e.target.closest('[data-pm]');if(!item)return;
    const index=+item.dataset.pm;
    if((touch||e.pointerType==='touch')&&active!==index){touch=true;point(index);return}
    choose(index)
   }
  }
  card=document.createElement('div');card.id='pmPreview';card.setAttribute('role','tooltip');
  if(!expanded)card.className='standalone';
  document.body.append(card);anchor.setAttribute('aria-describedby',card.id);
  point(el.selectedIndex);
  if(menu)menu.children[active]?.scrollIntoView({block:'nearest'})
 }
 function choose(index){
  const el=anchor;
  close();
  if(el.selectedIndex===index)return;
  el.selectedIndex=index;el.dispatchEvent(new Event('change',{bubbles:true}))
 }
 document.addEventListener('pointerover',e=>{
  if(menu||e.pointerType==='touch'||!e.target.matches(match))return;
const el=e.target;
  clearTimeout(hoverTimer);
  hoverTimer=setTimeout(()=>{if(!menu&&el.matches(':hover'))show(el,false)},280)
 });
 document.addEventListener('pointerout',e=>{
  if(menu||!e.target.matches(match))return;
  close()
 });
 document.addEventListener('pointerdown',e=>{
  const el=e.target;
  if(menu?.contains(el)||card?.contains(el))return;
  if(e.button!==0||!el.matches(match)){close();return}
  e.preventDefault();
  if(menu&&anchor===el){close();return}
  show(el,true,e.pointerType==='touch')
 },true);
 // Some browsers dispatch the compatibility mouse event on the native control.
 document.addEventListener('mousedown',e=>{if(e.button===0&&e.target.matches(match))e.preventDefault()},true);
 document.addEventListener('click',e=>{
  if(!e.target.matches(match))return;
  e.preventDefault();
  if(!e.detail&&!menu)show(e.target,true)
 },true);
 document.addEventListener('keydown',e=>{
  if(anchor&&['Tab','Escape'].includes(e.key)){
   close();
   if(e.key==='Escape'){e.stopPropagation();e.preventDefault()}
   return
  }
  if(!e.target.matches(match))return;
  if(!['Enter',' ','ArrowDown','ArrowUp','Home','End','F4'].includes(e.key)){
   if(menu&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();
    const size=anchor.options.length;
    for(let j=1;j<=size;j++){
     const next=(active+j)%size;
     if(anchor.options[next].text.toLowerCase().startsWith(e.key.toLowerCase())){point(next,true);break}
    }
   }
   return
  }
  e.preventDefault();e.stopPropagation();
  if(!menu){show(e.target,true);return}
  if(e.key==='Enter'||e.key===' '){choose(active);return}
  if(e.key==='F4'){close();return}
  const last=anchor.options.length-1;
  point(e.key==='Home'?0:e.key==='End'?last:clamp(active+(e.key==='ArrowUp'?-1:1),0,last),true)
 },true);
 document.addEventListener('scroll',e=>{
  if(anchor&&e.target!==menu&&e.target!==card)close()
 },true);
 document.addEventListener('focusin',e=>{if(anchor&&e.target!==anchor&&!menu?.contains(e.target)&&!card?.contains(e.target))close()});
 document.addEventListener('change',e=>{if(e.target===anchor)close()},true);
 window.addEventListener('blur',close);window.addEventListener('resize',close);
 return {close}
})()

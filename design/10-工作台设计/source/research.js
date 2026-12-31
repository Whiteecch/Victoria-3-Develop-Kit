// Only completed technologies contribute to the economy. Stage a plan in this
// modal, and commit a single undoable change when the user applies it.
function researchTree({known,queue,branch,targets=[],purpose='',commit,onCancel}){

 const view=document.createElement('dialog'),rt=id=>$('rt'+id);
 view.id='researchTree';view.setAttribute('aria-label','数值测试科技树');
 document.body.append(view);
 const all=byType(techType),maps={},coords={};
 const requested=unique(targets);
 let learned=new Set(known),plan=labQueue([...(queue||[]),...requested],learned);
 let selected=requested[0]||plan.find(k=>!branch||get(k).branch===branch)||'';
 let cat=selected?get(selected).branch:branch||'production',g,z=1,drag=null,ignore=false,confirming='';
 let undo=[],redo=[];
 const states={done:'已解锁',now:'当前研究',queued:'队列中',ready:'可研究',locked:'缺少前置'};
 const palette=[['base','#bdc8d6'],['done','#61a894'],['route','#457adc'],['before','#3166bf'],['after','#8664cb']];
 Object.assign(P,{padlock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3M12 14v3'});
 const btn=(act,label,icon='',cls='minor',attr='')=>`<button type="button" data-rt="${act}" class="${cls}" ${attr}>${icon?ic(icon):''}${label}</button>`;
 const icon=(act,label,key)=>btn(act,'',key,'minor',`title="${label}" aria-label="${label}"`);
 const step=(id,label=name(id))=>btn('jump',esc(label),'','rtLink',`data-key="${esc(id)}"`);
 const parents=k=>get(k).parents||[];
 const state=k=>learned.has(k)?'done':labGrantOnly(k)?'locked':plan[0]===k?'now':plan.includes(k)?'queued':parents(k).every(p=>learned.has(p))?'ready':'locked';
 const status=k=>labGrantOnly(k)&&!learned.has(k)?'初始持有或授予':states[state(k)]+(state(k)==='queued'?' · '+(plan.indexOf(k)+1):'');
 const targetsReady=()=>requested.every(k=>learned.has(k));
 view.innerHTML=`<div id="rtHeader"><h2>${ic('flask')} 科技树</h2><div class="branchset">${Object.keys(branches).map(id=>btn('branch',`${branches[id]} <small></small>`,BIC[id],'',`data-key="${id}"`)).join('')}</div><select id="rtEras" aria-label="前往时代"></select>
  <div id="rtSearchBox" class="finder">${ic('search')}<input id="rtSearch" type="search" placeholder="搜索科技、建筑或效果" aria-label="搜索科技、建筑或效果" autocomplete="off"><div id="rtHits" hidden></div></div>
  <span class="spring"></span><small id="rtCount"></small>${icon('undo','撤销研究操作','undo')}${icon('redo','重做研究操作','redo')}${icon('cancel','关闭科技树','x')}</div>
 <div id="rtLayout"><div id="rtCanvas"><div id="rtstage" class="techStage"></div>
  <div class="techTools">${icon('out','缩小','minus')}${btn('scale','','','minor','id="rtamount" title="恢复缩放"')}${icon('in','放大','plus')}${icon('fit','适应宽度','fit')}${btn('locate','定位','locate')}<span class="spring"></span><div id="rtLegend">${Object.entries(states).map(([id,text])=>`<span class="rs-${id}">${text}</span>`).join('')}</div></div></div>
 <div id="rtSide"><div id="rtQueue"></div><div id="rtDetails"></div></div></div>
 <div id="rtFoot">${btn('reset','重置研究','reset')}<small id="rtNotice" role="status"></small><span class="spring"></span>${btn('cancel','取消','','btn')}${btn('apply','应用到测试','','btn primary')}</div>`;
 const stage=rt('stage'),find=rt('Search'),hits=rt('Hits'),side=rt('Details'),order=rt('Queue');
 const commands=act=>view.querySelector(`[data-rt="${act}"]`);
 const message=text=>rt('Notice').textContent=text;
 function point(k){
  const pt=g.points[k];if(!pt)return;
  const left=rt('plane').offsetLeft+pt.x*z-(stage.clientWidth+RULER)/2;
  const y=pt.y*z-stage.clientHeight*.44;
  stage.scrollTo(left,y<70*z?0:y);
  sync()
 }
 function fit(){return clamp((stage.clientWidth-RULER-14)/g.width,.22,1.8)}
 function zoomDefault(){
  const xs=Object.values(g.points).filter(p=>p.row<=5).map(p=>p.x);
  const width=Math.max(1134,Math.max(...xs)-Math.min(...xs)+W+26);
  return clamp(Math.floor((stage.clientWidth-RULER-15)*100/width)/100,.74,1.1)
 }
 function resize(){sizeTechSurface(g,z,false,rt)}
 function sync(){rt('ruler').style.left=stage.scrollLeft+'px'}
 function scale(n,px=(stage.clientWidth+RULER)/2,py=stage.clientHeight/2){
  const x=(stage.scrollLeft+px-rt('plane').offsetLeft)/z,y=(stage.scrollTop+py)/z;
  z=clamp(Math.round(n*1000)/1000,.22,1.8);
  resize();stage.scrollTo(rt('plane').offsetLeft+x*z-px,y*z-py);sync()
 }
 function chart(target='',restore=false){
  g=maps[cat]??=makeDiagram(cat,false);
  const last=restore&&coords[cat];
  selected=target||last?.selected||plan.find(k=>get(k).branch===cat)||
    g.items.filter(n=>state(n.id)==='ready').sort((a,b)=>g.points[a.id].row-g.points[b.id].row)[0]?.id||g.items[0]?.id||'';
  stage.innerHTML=techSurface(g,'rt');
  rt('Eras').innerHTML='<option value="">前往时代</option>'+g.bands.map(b=>`<option value="${b.era}">时代 ${b.era} · ${YEARS[b.era]}</option>`).join('');
  z=last?.z||coords[cat]?.z||zoomDefault();
  resize();
  if(last&&!target)stage.scrollTo(last.x,last.y);
  else if(!target&&g.points[selected]?.row<=5){
   const early=Object.values(g.points).filter(p=>p.row<=5).map(p=>p.x);
   const mid=(Math.min(...early)+Math.max(...early))/2;
   const usable=stage.clientWidth-RULER;
   const x=g.points[selected].x;
   stage.scrollTo(clamp(mid*z-usable/2,(x+W/2+10)*z-usable,(x-W/2-10)*z),0)
  }else point(selected);
  sync()
 }
 function switchBranch(next,target=''){
  if(g)coords[cat]={x:stage.scrollLeft,y:stage.scrollTop,z,selected};
  cat=next;chart(target,!target);refresh()
 }
 function jump(k){
  if(!k||!exists(k))return;
  if(get(k).branch!==cat)switchBranch(get(k).branch,k);
  else {selected=k;point(k);refresh()}
 }
 function highlight(){
  const route=new Set(plan);
  const mark=e=>e.b===selected?'before':e.a===selected?'after':route.has(e.b)&&(route.has(e.a)||learned.has(e.a))?'route':learned.has(e.b)?'done':'base';
  drawTechLinks(g,selected,rt('wires'),'rt',mark,palette);
  const direct=new Set(selected?parents(selected):[]);
  for(const el of rt('techNodes').children){
   const k=el.dataset.research,s=state(k),i=plan.indexOf(k);
   el.className=`tech ${cat} rs-${s}`+(selected===k?' rtSelected':'')+(direct.has(k)?' rtParent':'');
   el.setAttribute('aria-pressed',String(k===selected));
   el.setAttribute('aria-label',name(k)+' · '+status(k));
   el.lastElementChild.innerHTML=s==='done'?ic('ok'):s==='locked'?ic('padlock'):i>=0?i+1:ic('plus')
  }
  for(const el of view.querySelectorAll('[data-rt="branch"]')){
   const id=el.dataset.key,keys=all.filter(k=>get(k).branch===id);
   el.classList.toggle('on',id===cat);
   el.querySelector('small').textContent=keys.filter(k=>learned.has(k)).length+'/'+keys.length
  }
  rt('Count').textContent=`已解锁 ${learned.size} / ${all.length}`;
  commands('undo').disabled=!undo.length;commands('redo').disabled=!redo.length
 }
 function queuePanel(){
  const old=rt('Items')?.scrollTop||0;
  const need=requested.filter(k=>!learned.has(k));
  const pending=purpose?`<div class="rtPurpose">${esc(purpose)}${need.length?` · 还需 ${need.map(k=>step(k)).join('、')} ${btn('request','规划路线')}`:' · 条件已满足'}</div>`:'';
  const title=`<div class="rtLine"><h3>研究队列 <small>${plan.length}</small></h3><span class="spring"></span>${plan.length?btn('clear','清空队列'):''}</div>`;
  const stages=plan.map((k,i)=>`<div class="rtLine ${k===selected?'pick':''}"><i>${i+1}</i>${step(k)}<span class="spring"></span><small>${i?branches[get(k).branch]:'当前研究'}</small>${btn('remove','', 'x','minor',`title="移除并取消依赖它的研究" aria-label="移除${esc(name(k))}" data-key="${esc(k)}"`)}</div>`).join('');
  const actions=`<div class="rtLine rtComplete">${btn('finish','完成当前','check','btn primary')}${btn('finishAll','依次完成全部','','btn')}</div>`;
  order.innerHTML=pending+title+(plan.length?`<div id="rtItems">${stages}</div>${actions}`:`<p>单击未解锁的科技规划研究路线。按住 Shift 单击可追加，缺少的前置科技会排在目标之前。</p>`);
  if(plan.length)rt('Items').scrollTop=old;
  commands('apply').textContent=purpose&&targetsReady()?'应用并'+purpose:'应用到测试'
 }
 function detail(){
  const k=selected;
  if(!k){side.innerHTML='<p>这个分支还没有科技。</p>';return}
  const t=get(k),s=state(k),pp=parents(k),next=all.filter(v=>parents(v).includes(k));
  const f=(t.fx||[]).map(x=>{
   const p=productionEffect(x);
   return `<li>${esc(p?effectText(p):x.label+' '+x.value+(x.unit||''))}</li>`
  }).join('');
  const uses=new Map();
  for(const [role,id] of inc(k))if(role==='需科技'&&!isTech(id)&&exists(id)){
   if(!uses.has(label(id)))uses.set(label(id),new Set());
   uses.get(label(id)).add(name(id))
  }
  const links=keys=>`<div class="rtTags">${keys.map(a=>btn('jump',esc(name(a)),learned.has(a)?'ok':plan.includes(a)?'clock':'right','rs-'+state(a),`data-key="${esc(a)}" title="${esc(status(a))}"`)).join('')}</div>`;
  const planned=plan.includes(k);
  const actions=learned.has(k)?btn('forget','撤回解锁','undo'):labGrantOnly(k)?btn('grant','设为初始持有','check','btn',pp.every(p=>learned.has(p))?'':'disabled'):planned?btn('remove','移出队列','x','minor',`data-key="${esc(k)}"`):btn('start','规划研究','flask','btn')+(plan.length?btn('append','追加队列','plus','btn'):'');
  side.innerHTML=`<div class="rtLine"><small>${branches[t.branch]} · 时代 ${t.era} · ${num(t.cost??eraCost(t.era))} 点</small><span class="spring"></span><span class="rtState rs-${s}">${status(k)}</span></div>
    <h2>${esc(t.n)}</h2>${t.desc?`<p>${esc(t.desc)}</p>`:''}<div class="rtLine">${actions}</div>
    <h3>前置科技 <small>${pp.filter(a=>learned.has(a)).length} / ${pp.length}</small></h3>${pp.length?links(pp):'<small>无前置要求</small>'}
    ${f?`<h3>研究效果</h3><ul>${f}</ul>`:''}
    ${uses.size?`<h3>解锁内容</h3>${[...uses].map(([category,items])=>`<div class="rtUses"><b>${esc(category)}</b>${esc([...items].join('、'))}</div>`).join('')}`:''}
    ${next.length?`<h3>后续科技</h3>${links(next)}`:''}`;
  side.scrollTop=0
 }
 function refresh(note='单击规划研究，Shift 加单击追加。只有完成的科技会在应用后生效。'){
  confirming='';commands('reset').innerHTML=ic('reset')+'重置研究';highlight();queuePanel();detail();message(note)
 }


 function snapshot(){return {learned:new Set(learned),plan:[...plan]}}
function remember(){
  undo.push(snapshot());if(undo.length>60)undo.shift();redo=[]
 }
 function revert(forward){
  const from=forward?redo:undo,to=forward?undo:redo;
  if(!from.length)return;
  to.push(snapshot());({learned,plan}=from.pop());refresh()
 }
 function planFor(keys,append){
  const next=labQueue(append?[...plan,...keys]:keys,learned);
  if(keys.some(k=>!learned.has(k)&&!next.includes(k))){
   message('无法排入研究，请检查是否缺少授予类科技，或前置关系是否有误。');return
  }
  if(JSON.stringify(next)!==JSON.stringify(plan)){remember();plan=next}
  refresh(`共 ${plan.length} 项待研究。完成当前科技后，队列会自动移向下一项。`);
  if(rt('Items'))rt('Items').scrollTop=0
 }
 function finish(count){
  if(!plan.length)return;
  remember();
  const done=[];
  while(count--&&plan.length&&parents(plan[0]).every(p=>learned.has(p))){
   const key=plan.shift();learned.add(key);done.push(key)
  }
  if(!done.length){refresh('缺少前置科技，无法完成研究。');return}
   const messageText=done.length===1?`已完成「${name(done[0])}」。`:`已按前置顺序完成 ${done.length} 项研究。`;
  const k=done.at(-1);
  if(!plan.length&&selected!==k)jump(k);
  refresh(messageText+(plan.length?'下一项为「'+name(plan[0])+'」。':'点击「应用」更新测试方案。'));
  if(rt('Items'))rt('Items').scrollTop=0
 }
 function close(apply){
  if(!view.open)return;
  const focusAfter=targetsReady();
  view.close();resizer.disconnect();view.remove();
  if(apply)commit([...learned],[...plan],focusAfter);
  else onCancel?.()
 }
 function askAgain(key,count){
  if(confirming===key)return true;
  confirming=key;
  const b=commands(key);
  b.textContent='确认'+(key==='reset'?'重置':'撤回')+' '+count+' 项';
  message(key==='reset'?'将清空全部解锁和研究队列，已建建筑会保留。再次点击确认。':`会一并撤回依赖这项科技的 ${count-1} 项后续研究。再次点击确认。`);
  return false
 }
 function command(act,k){
  if(confirming&&confirming!==act)refresh();
  switch(act){
   case 'branch':if(cat!==k)switchBranch(k);break;
   case 'jump':jump(k);break;
   case 'start':case 'append':planFor([selected],act==='append');break;
   case 'request':planFor(requested,true);break;
   case 'finish':finish(1);break;
   case 'finishAll':finish(plan.length);break;
   case 'clear':remember();plan=[];refresh('已清空研究队列。已完成的科技保持不变。');break;
   case 'remove':{
    const next=labUnqueue(plan,k),n=plan.length-next.length;
    remember();plan=next;refresh(`已移除 ${n} 项排队研究。`);break
   }
   case 'grant':
    if(labGrantOnly(selected)&&parents(selected).every(k=>learned.has(k))){
     remember();learned.add(selected);refresh('已将这项科技设为初始持有。')
    }
    break;
   case 'forget':{
    const next=labDrop(learned,selected),n=learned.size-next.length;
    if(n>1&&!askAgain('forget',n))return;
    remember();learned=new Set(next);plan=labUnqueue(plan,selected);
    refresh(`已撤回 ${n} 项科技，并移除相关的待研究项目。`);break
   }
   case 'reset':
    if(!learned.size&&!plan.length)return;
    if(!askAgain('reset',learned.size+plan.length))return;
    remember();learned.clear();plan=[];refresh('已重置科技。可从没有前置要求的科技开始研究。');break;
   case 'undo':case 'redo':revert(act==='redo');break;
   case 'out':scale(z-.1);break;
   case 'in':scale(z+.1);break;
   case 'scale':scale(zoomDefault());break;
   case 'fit':scale(fit());break;
   case 'locate':point(selected);break;
   case 'apply':close(true);break;
   case 'cancel':close(false);break
  }
 }
 function search(){
  const q=find.value.trim().toLowerCase();
  hits.hidden=!q;if(!q)return;
  const matches=all.filter(k=>searchable(k,q)||inc(k).some(([role,b])=>role==='需科技'&&!isTech(b)&&searchable(b,q))||
   (get(k).fx||[]).some(x=>{const fx=productionEffect(x);return String(fx?effectName(fx):x.label).toLowerCase().includes(q)}));
  const rank=k=>name(k).toLowerCase()===q?0:searchable(k,q)?1:2;
  matches.sort((a,b)=>rank(a)-rank(b));
  hits.innerHTML=matches.map(k=>btn('jump',`<b>${esc(name(k))}</b><small>${branches[get(k).branch]} · ${status(k)}</small>`,'','',`data-key="${esc(k)}"`)).join('')||blank();
  hits.scrollTop=0
 }
 find.oninput=search;
 view.oncancel=e=>{e.preventDefault();close(false)};
 view.onkeydown=e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Escape'&&!hits.hidden){e.preventDefault();hits.hidden=true;return}
  if(e.target===find&&e.key==='Enter'&&!hits.hidden){e.preventDefault();hits.querySelector('button')?.click();return}
  if(e.ctrlKey||e.metaKey){
   const key=e.key.toLowerCase();
   if(key==='k'||key==='f'){e.preventDefault();find.focus();find.select();return}
   if(e.target!==find&&['z','y'].includes(key)){e.preventDefault();revert(key==='y'||e.shiftKey)}
  }
 };
 view.onclick=e=>{
  e.stopPropagation();
  const el=e.target.closest('button');
  if(e.target!==find)hits.hidden=true;
  if(!el||el.disabled||ignore)return;
  const {rt:act,research:k,key}=el.dataset;
  if(k){
   selected=k;
   if(learned.has(k)||labGrantOnly(k))refresh();
   else planFor([k],e.shiftKey);
   return
  }
  if(hits.contains(el))find.value='';
  if(act)command(act,key)
 };
 rt('Eras').onchange=e=>{
  const band=g.bands.find(b=>b.era===+e.target.value);if(!band)return;
  const rows=Object.values(g.points).filter(p=>p.row>=band.start&&p.row<=band.end);
  stage.scrollTo(rt('plane').offsetLeft+z*rows.reduce((a,p)=>a+p.x,0)/rows.length-(stage.clientWidth+RULER)/2,band.top*z);
  e.target.value='';sync()
 };
 stage.onscroll=sync;
 stage.onwheel=e=>{
  if(!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();const box=stage.getBoundingClientRect();
  scale(z*(e.deltaY>0?.9:1.1),e.clientX-box.left,e.clientY-box.top)
 };
 stage.onpointerdown=e=>{
  const b=stage.getBoundingClientRect();
  if(e.button||!e.isPrimary||e.clientX-b.left>=stage.clientWidth||e.clientY-b.top>=stage.clientHeight)return;
  ignore=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop}
 };
 stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!ignore&&Math.hypot(dx,dy)<6)return;
  if(!ignore){ignore=true;stage.setPointerCapture(e.pointerId);stage.classList.add('dragging')}
  stage.scrollTo(drag.left-dx,drag.top-dy)
 };
 stage.onpointerup=stage.onpointercancel=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  drag=null;stage.classList.remove('dragging');
  if(ignore)setTimeout(()=>ignore=false,30)
 };
 let lastWidth;
 const resizer=new ResizeObserver(()=>{
  if(!g||!view.open)return;
  resize();
  if(lastWidth&&lastWidth!==stage.clientWidth)point(selected);
  lastWidth=stage.clientWidth
 });
 view.showModal();chart(selected);refresh();resizer.observe(stage)

}

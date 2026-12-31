const dlg=$('dialog'),body=$('dlgBody');
let submit;
function modal(title,html,fn,confirm='确定',danger=false){
 $('dlgTitle').textContent=title;body.innerHTML=html;submit=fn;
 $('dlgFoot').hidden=!fn;$('confirm').textContent=confirm;$('confirm').classList.toggle('danger',danger);
 dlg.showModal();const el=body.querySelector('input,textarea');
 if(el){el.focus();el.select()}
}
$('cancel').onclick=$('back').onclick=()=>dlg.close();
$('dlgForm').onsubmit=e=>{e.preventDefault();if(submit&&submit()!==false)dlg.close()};
dlg.onclose=()=>{submit=null;body.innerHTML=''};
function requestText(title,value,fn,len=80){
 modal(title,`<input id="text" aria-label="${esc(title)}" required maxlength="${len}" placeholder="输入${esc(title.replace(/^(添加|编辑|重命名)/,''))}" value="${esc(value)}">`,()=>{
  const v=$('text').value.trim();if(!v){$('text').focus();return false}
  fn(v);
 });
}
function editName(){
 requestText('重命名科技树',data.title,title=>{change(()=>data.title=title);render()})
}
$('project').onclick=editName;
function refTag(t,remove=false){
 return `<span class="tag"><button data-jump="${t.id}" title="定位到 ${esc(t.name)}"><img alt="" src="${thumb(t)}"><em>${esc(t.name)}</em></button>${remove?`<button aria-label="移除前置 ${esc(t.name)}" title="移除前置" data-remove="${t.id}">${ico('close')}</button>`:''}</span>`
}
function relations(){
 const t=selected();if(!t)return;
 $('requirements').innerHTML=t.requires.map(r=>refTag(getTech(r),true)).join('')||'<span class="empty">无前置科技</span>';
 $('unlocks').innerHTML=t.unlocks.map((v,i)=>`<span class="tag"><button title="编辑 ${esc(v)}" data-edit="${i}"><em>${esc(v)}</em></button><button data-delete="${i}" title="移除解锁内容" aria-label="移除 ${esc(v)}">${ico('close')}</button></span>`).join('')||'<span class="empty">暂无解锁内容</span>';
 const next=data.techs.filter(b=>b.requires.includes(current));
 $('nextGroup').hidden=!next.length;$('next').innerHTML=next.map(v=>refTag(v)).join('');
}
function showEditor(reset=true){
 const t=selected();if(!t||panel.hidden)return;
 if(reset)$('fields').scrollTop=0;
 $('scene').src=sceneURLs[t.branch];$('chooseIcon').innerHTML=`<img alt="" src="${thumb(t)}">${ico('edit')}`;
 $('branchIcon').innerHTML=ico(t.branch);$('branchIcon').style.setProperty('--color',BRANCHES[t.branch].color);
 for(const k of ['techName','description','year','cost','branch'])$(k).value=t[k==='techName'?'name':k];
 relations()
}
for(const el of ['techName','cost','description','year']){
 const input=$(el),key=el==='techName'?'name':el;
 const edit=()=>{
  const t=selected();if(!t)return;
  if(!input.validity.valid)return;
  const v=input.type==='number'?Number(input.value):key==='name'?input.value.trim():input.value;
  if(key==='name'&&!v)return;
  if(change(()=>t[key]=v,t.id+'-'+key)&&key!=='description'){
   draw();if(key==='year')reveal(t.id);
  }
 };
 input.oninput=e=>{if(!e.isComposing)edit()};input.oncompositionend=edit;
 input.onblur=()=>{
  const t=selected();if(!t)return;
  if(!input.validity.valid||key==='name'&&!input.value.trim())toast(key==='year'?'年份范围为 2000–2199，已恢复原值':key==='cost'?'研究成本应为 0–9999999 的整数':'名称不能为空，已恢复原值');
  input.value=t[key];groupKey='';
 };
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&input.tagName==='INPUT')input.blur()};
}
$('branch').onchange=()=>{
 const t=selected(),k=$('branch').value;
 change(()=>{t.branch=k;delete t.track});
 if(filter!=='all')filter=k;
 render();reveal(t.id);
};
$('chooseIcon').onclick=()=>{
 const list=window.ICON_LIBRARY;
 modal('选择科技图标',`<div class="iconSet">${list.map(t=>`<button type="button" title="${esc(t.name)}" class="${(selected().icon||current)===t.id?'chosen':''}" data-icon="${t.id}"><img alt="${esc(t.name)}" src="${thumb(t)}"></button>`).join('')}</div>`);
 body.querySelector('.iconSet').onclick=e=>{
  const n=e.target.closest('[data-icon]');if(!n)return;
  change(()=>selected().icon=n.dataset.icon);draw();showEditor(false);dlg.close()
 }
};
function addTech(atYear){
 const t=selected(),branch=filter==='all'?(t?.branch||names[0]):filter;
 modal('新增科技',`<div class="twocol">
 <label class="field wide"><span>科技名称</span><input id="newName" placeholder="填写科技名称" required maxlength="48"></label>
 <label class="field wide"><span>科技分支</span><select id="newBranch">${names.map(k=>`<option value="${k}" ${k===branch?'selected':''}>${BRANCHES[k].name}</option>`).join('')}</select></label>
 <label class="field"><span>研发年份</span><input id="newYear" type="number" min="2000" max="2199" value="${typeof atYear==='number'?atYear:t?.year||2000}" required></label>
 <label class="field"><span>研究成本</span><input id="newCost" type="number" min="0" max="9999999" value="${t?.cost??500}" required></label>
 ${t?`<label class="wide option"><input type="checkbox" id="inherit">将「${esc(t.name)}」设为前置</label>`:''}</div>`,()=>{
   const name=$('newName').value.trim();
   if(!name){$('newName').focus();return false}
   const a={name,id:uid(),year:+$('newYear').value,branch:$('newBranch').value,cost:+$('newCost').value,description:'',requires:$('inherit')?.checked?[t.id]:[],unlocks:[]};
   change(()=>{data.techs.push(a);current=a.id});
   if(filter!=='all')filter=a.branch;
   choose(a.id,true,true);toast('已新增科技')
 },'创建科技')
}
$('add').onclick=$('emptyAdd').onclick=addTech;
$('copy').onclick=()=>{
 const t=structuredClone(selected());delete t.track;
 if(!t.icon)t.icon=t.id;t.id=uid();t.name=t.name.slice(0,43)+' 副本';
 change(()=>{data.techs.push(t);current=t.id});
 choose(t.id,true,true);$('techName').select()
};
$('del').onclick=()=>{
 const t=selected(),count=data.techs.filter(b=>b.requires.includes(t.id)).length;
 modal('删除科技',`<p>确定删除「${esc(t.name)}」？</p>${count?`同时移除 ${count} 项后续科技中指向它的前置关系。后续科技会保留。`:'删除后可以撤销。'}`,()=>{
  change(()=>{
   data.techs=data.techs.filter(b=>b.id!==t.id);
   data.techs.forEach(b=>b.requires=b.requires.filter(id=>id!==t.id));
   current=data.techs.find(b=>b.branch===t.branch&&b.year===t.year)?.id||data.techs.find(b=>b.branch===t.branch)?.id||(filter==='all'?data.techs[0]?.id:undefined)
  });render();reveal(current);toast('已删除，可按 Ctrl+Z 撤销')
 },'删除',true)
};
function pickNeeds(){
 const t=selected(),blocked=new Set([t.id]),check=new Set(t.requires);
 for(let added=true;added;){
  added=false;
  for(const b of data.techs)if(!blocked.has(b.id)&&b.requires.some(id=>blocked.has(id))){blocked.add(b.id);added=true}
 }
 const options=data.techs.filter(v=>!blocked.has(v.id)).sort((a,b)=>Number(check.has(b.id))-Number(check.has(a.id))||a.year-b.year);
 modal('选择前置科技',`<input id="pickSearch" type="search" placeholder="搜索名称或年份" aria-label="搜索前置科技"><div id="pickList"></div><div class="note">已排除当前科技及其后续科技，避免形成循环。<span id="later"></span></div>`,()=>{
   change(()=>t.requires=[...check]);relations();draw()
 },'应用');
 function refresh(){
  const q=$('pickSearch').value.toLowerCase().trim();
  const list=options.filter(b=>(b.name+b.year).toLowerCase().includes(q));
  $('pickList').innerHTML=list.map(b=>`<button type="button" class="pick ${check.has(b.id)?'added':''}" aria-pressed="${check.has(b.id)}" data-ref="${b.id}"><img alt="" src="${thumb(b)}"><span class="txt">${esc(b.name)}</span><small>${b.year}</small><span class="flex"></span>${check.has(b.id)?ico('check'):ico('plus')}</button>`).join('')||'没有可选的科技';
  $('later').textContent=[...check].some(id=>getTech(id).year>t.year)?' 已选前置中有科技的年份晚于本项。':'';
 }
 $('pickSearch').oninput=refresh;
 $('pickList').onclick=e=>{
   const row=e.target.closest('button');if(!row)return;
   const id=row.dataset.ref;check.has(id)?check.delete(id):check.add(id);refresh();
   $('pickList').querySelector(`[data-ref="${id}"]`)?.focus({preventScroll:true});
 };
 refresh();
}
$('reqAdd').onclick=pickNeeds;
function unlock(i){
 const t=selected(),add=i===undefined;
 requestText(add?'添加解锁内容':'编辑解锁内容',add?'':t.unlocks[i],v=>{
   change(()=>{if(add)t.unlocks.push(v);else t.unlocks[i]=v});
   relations()
 })
}
$('unlockAdd').onclick=()=>unlock();
$('fields').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset;
 if(a.jump)choose(a.jump,true,true);
 if(a.remove){change(()=>selected().requires=selected().requires.filter(k=>k!==a.remove));relations();draw()}
 if(a.edit!==undefined)unlock(+a.edit);
 if(a.delete!==undefined){change(()=>selected().unlocks.splice(+a.delete,1));relations()}
});
$('close').onclick=()=>{panelShown=false;panel.hidden=true;$('panelToggle').hidden=false};
$('panelToggle').onclick=()=>choose(current,true,true);
$('undo').onclick=()=>rewind();$('redo').onclick=()=>rewind(true);
const search=$('search'),results=$('matches');
let mark=0;
function lookup(){
 const q=search.value.trim().toLowerCase();mark=0;results.hidden=!q;if(!q)return;
 const list=data.techs.filter(t=>[t.name,t.year,...t.unlocks,t.description].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b.name.includes(q))-Number(a.name.includes(q)));
 results.innerHTML=list.map(t=>`<button data-find="${t.id}"><img alt="" src="${thumb(t)}"><span class="txt">${esc(t.name)}</span><span class="flex"></span><small>${t.year}</small></button>`).join('')||'<div>没有匹配的科技</div>';
 results.firstElementChild?.classList.add('marked')
}
function clearSearch(){search.value='';results.hidden=true;search.blur()}
search.oninput=search.onfocus=lookup;
search.onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='Escape'){clearSearch();return}
 const btns=[...results.querySelectorAll('button')];if(!btns.length||results.hidden)return;
 if(e.key==='Enter'){btns[mark].click();return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();btns[mark].classList.remove('marked');mark=(mark+(e.key==='ArrowDown'?1:-1)+btns.length)%btns.length;btns[mark].classList.add('marked');btns[mark].scrollIntoView({block:'nearest'})
 }
};
results.onclick=e=>{
 const k=e.target.closest('button')?.dataset.find;if(k){clearSearch();choose(k,true,true)}
};
document.addEventListener('pointerdown',e=>{
 if(!$('findbox').contains(e.target))results.hidden=true;
 if(!$('export').parentElement.contains(e.target))$('exportMenu').hidden=true;
});
document.addEventListener('keydown',e=>{
 if(dlg.open||e.isComposing)return;
 if(e.key==='Escape'){$('exportMenu').hidden=true;results.hidden=true}
 if(e.target.matches('input,textarea,select'))return;
 const ctrl=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
 if(ctrl&&(key==='z'||key==='y')){e.preventDefault();rewind(key==='y'||e.shiftKey)}
 if(e.key==='/'||(ctrl&&key==='k')){e.preventDefault();search.focus();search.select()}
 if(ctrl&&key==='s'){e.preventDefault();$('json').click()}
 if(e.key==='Escape'&&!panel.hidden)$('close').click()
});

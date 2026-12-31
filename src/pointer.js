$('filters').onclick=e=>{
 const btn=e.target.closest('[data-filter]');if(!btn)return;
 filter=btn.dataset.filter;
 if(filter!=='all'&&selected()?.branch!==filter)current=data.techs.find(t=>t.branch===filter)?.id;
 if(filter==='all'&&!current)current=data.techs[0]?.id;
 groupKey='';render();vp.scrollTo(0,0);adaptWidth();
};
$('nodes').onpointerover=e=>{
 const n=e.target.closest('.node');if(drag||!n||n.dataset.id===hot)return;
 hot=n.dataset.id;edgeHTML(hot);
};
$('nodes').onpointerout=e=>{
 const n=e.target.closest('.node');if(!n||drag||n.contains(e.relatedTarget))return;
 hot=null;edgeHTML(current);
};
vp.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey){e.preventDefault();const r=vp.getBoundingClientRect();scaleTo(zoom*(e.deltaY>0?.9:1.11),e.clientX-r.x,e.clientY-r.y)}
 else if(vp.scrollHeight<=vp.clientHeight+1&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();vp.scrollLeft+=e.deltaY}
},{passive:false});
vp.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||e.offsetX>=vp.clientWidth&&e.target===vp)return;
 const n=e.target.closest('.node');
 drag={link:!!e.target.closest('.connector'),x:e.clientX,y:e.clientY,l:vp.scrollLeft,t:vp.scrollTop,id:n?.dataset.id,n,el:e.pointerId};
};
vp.onpointermove=e=>{
 if(!drag||drag.el!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.active&&Math.hypot(dx,dy)<6)return;
 if(!drag.active){
  drag.active=true;vp.setPointerCapture(e.pointerId);vp.classList.add('moving');
  if(drag.link){
   vp.classList.add('linking');
   drag.line=document.createElementNS('http://www.w3.org/2000/svg','path');
   drag.line.setAttribute('fill','none');
   drag.line.setAttribute('stroke',BRANCHES[getTech(drag.id).branch].color);
   drag.line.setAttribute('stroke-width','2');drag.line.setAttribute('stroke-dasharray','5 4');
   $('links').append(drag.line);
  }else if(drag.n&&e.pointerType!=='touch'){
   drag.clone=drag.n.cloneNode(true);drag.clone.style.cssText+=`;z-index:4;pointer-events:none;opacity:.9;cursor:grabbing`;
   $('nodes').append(drag.clone);drag.n.style.opacity='.35';
  }
 }
 if(drag.link||drag.clone){
  if(drag.link){
   const p=graph.coords.get(drag.id),r=world.getBoundingClientRect();
   const x=p.x+NW/2,y=p.y+NH,u=(e.clientX-r.x)/zoom,v=(e.clientY-r.y)/zoom;
   drag.line.setAttribute('d',`M${x} ${y} C${x} ${y+55} ${u} ${v-55} ${u} ${v}`);
  }else drag.clone.style.transform=`translate(${dx/zoom}px,${dy/zoom}px)`;
  drag.other?.classList.remove('drop');
  drag.other=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node');
  if(drag.other!==drag.n)drag.other?.classList.add('drop');
 }else vp.scrollTo(drag.l-dx,drag.t-dy);
};
function drop(e){
 if(!drag||e.pointerId!==drag.el)return;
 const d=drag;drag=null;vp.classList.remove('moving','linking');
 if(d.active&&vp.hasPointerCapture(e.pointerId))vp.releasePointerCapture(e.pointerId);
 if(d.link){
  d.line?.remove();d.other?.classList.remove('drop');
  if(e.type!=='pointerup')return;
  if(!d.other||d.n===d.other){toast('把 + 拖到后续科技上即可连接');return}
  const a=getTech(d.id),b=getTech(d.other.dataset.id);
  if(b.requires.includes(a.id)){toast('已存在这条前置关系');return}
  const visit=new Set();
  function dependsOn(t){
   if(t.id===b.id)return true;
   if(visit.has(t.id))return false;
   visit.add(t.id);return t.requires.some(id=>dependsOn(getTech(id)));
  }
  if(dependsOn(a)){toast('不能添加这条关系，会形成循环依赖');return}
  change(()=>{b.requires.push(a.id);current=b.id});render();
  toast(`已将「${a.name}」设为「${b.name}」的前置`+(a.year>b.year?'，请核对研发年份':''));return;
 }
 if(d.clone){
  d.clone.remove();d.n.style.opacity='';d.other?.classList.remove('drop');

  if(e.type==='pointerup'){
   const a=getTech(d.id),r=world.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right)return;
   const track=clamp(Math.floor(((e.clientX-r.left)/zoom-AXIS)/CW),0,graph.count-1);
   const original=graph.coords.get(d.id).col;
   if(track===original)return;
   const other=[...graph.coords.values()].find(p=>p.t.year===a.year&&p.col===track);
   change(()=>{a.track=track;if(other)other.t.track=original});draw();
   toast('已调整横向位置，修改研发年份可改变纵向位置');
  }
 }
 if(!d.active&&d.n&&e.type==='pointerup'&&d.n.contains(e.target))choose(d.id);
}
vp.onpointerup=vp.onpointercancel=drop;
$('nodes').onclick=e=>{if(e.detail===0){const n=e.target.closest('.node');if(n)choose(n.dataset.id)}};
vp.onscroll=onScroll;
new ResizeObserver(()=>{sizeGraph()}).observe(vp);
$('in').onclick=()=>scaleTo(zoom+.1);$('out').onclick=()=>scaleTo(zoom-.1);
$('scale').onclick=()=>{scaleTo(1);if(current)reveal(current)};
$('fit').onclick=fit;
$('layout').onclick=()=>{

 change(()=>{data.techs.forEach(t=>delete t.track)});
 draw();toast('已按年份和前置关系重新排列');
};

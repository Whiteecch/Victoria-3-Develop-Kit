"use strict";
const $=id=>document.getElementById(id);
const iconPaths={
 plus:"M12 5v14M5 12h14",minus:"M5 12h14",close:"M6 6l12 12M18 6 6 18",
 down:"M6 9l6 6 6-6",search:"M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zm-1.6 4.7 5.3 5.3",
 check:"M4 12l5 5L20 6",save:"M8 18H6a4 4 0 0 1-1-7.9 7 7 0 0 1 13.3-1.4 4.7 4.7 0 0 1 .7 9.2h-1m-9-4 2.5 2.6L16 12",
 edit:"M15 5l4 4m-15 11 1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19z",
 copy:"M9 9h12v12H9zM5 15H3V3h12v2",download:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
 upload:"M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4",trash:"M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7",
 undo:"M4 10h10a6 6 0 0 1 6 6v3M4 10l5-5m-5 5 5 5",redo:"M20 10H10a6 6 0 0 0-6 6v3m16-9-5-5m5 5-5 5",
 layout:"M3 4h7v5H3zm11 11h7v5h-7zM3 15h7v5H3zm3-6v6m11 0v-3H6",
 panel:"M3 4h18v16H3zM15 4v16",fit:"M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
 image:"M3 4h18v16H3zm0 13 5-5 4 4 5-6 4 4M10 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
 file:"M5 2h9l5 5v15H5zM14 2v6h5m-10 5h6m-6 4h4",code:"m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
 calendar:"M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
 flask:"M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
 all:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 industry:"M3 21V4h4l1 9 6-4v4l7-4v12H3zM7 17h1m4 0h1m4 0h1",
 society:"M3 20h18M4 17h16M6 17v-7m6 7v-7m6 7v-7M2 8l10-5 10 5H2Z",
 space:"M9 16l-2-3C10 6 16 3 21 3c0 6-4 11-10 14ZM8 11H4l-2 4 6-1m5 2-1 6 4-3v-5m-10 3-3 4m13-12a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0"
};
function ico(key){return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[key]}"/></svg>`}
const plainTemplate='<!doctype html>\n'+document.documentElement.outerHTML;
document.querySelectorAll('[data-i]').forEach(el=>{
 el.insertAdjacentHTML('afterbegin',ico(el.dataset.i));
 if(!el.getAttribute('aria-label')&&el.title)el.setAttribute('aria-label',el.title);
});
const BRANCHES={
 industry:{name:'工业与能源',color:'#e8c283'},
 society:{name:'社会与治理',color:'#8dc5ab'},
 space:{name:'航天与殖民',color:'#96bddd'}
};
const names=Object.keys(BRANCHES), defaults=window.TECH_SEED;
const sceneURLs=window.SCENES;
const esc=str=>String(str).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const uid=()=>`tech-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;

const thumb=t=>window.techIcon(t.icon||t.id,t.branch);
const STORE="vix3.tech.tree.v1."+(window.TREE_ID||location.pathname);
function validate(d){
 const fail=s=>{throw new Error(s)};
 const validStr=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
 if(!d||!validStr(d.title,80)||!Array.isArray(d.techs))fail('请导入包含标题和科技列表的 JSON。');
 const seen=new Map();
 for(const t of d.techs){
   if(!t||!validStr(t.id,120)||!/^[\w.-]+$/.test(t.id)||seen.has(t.id))fail("科技 ID 为空、重复或含有特殊字符。");
   if(!validStr(t.name,48)||!names.includes(t.branch)||!Number.isInteger(t.year)||t.year<2000||t.year>2199||!Number.isInteger(t.cost)||t.cost<0||t.cost>9999999)fail(`请检查「${t.name||t.id}」的名称、分支、年份和成本。`);
   if(!Array.isArray(t.requires)||new Set(t.requires).size!==t.requires.length||!Array.isArray(t.unlocks)||t.unlocks.some(v=>!validStr(v,80))||typeof t.description!=='string'||t.description.length>2400)fail(`请检查「${t.name}」的前置、解锁或描述字段。`);
   const obj={id:t.id,name:t.name,branch:t.branch,year:t.year,cost:t.cost,requires:t.requires,unlocks:t.unlocks,description:t.description};
   if(typeof t.icon==='string'&&/^[\w.-]{1,120}$/.test(t.icon))obj.icon=t.icon;
   if(Number.isInteger(t.track)&&t.track>=0&&t.track<1000)obj.track=t.track;
   seen.set(t.id,obj);
 }
 const marked=new Set(),done=new Set();
 function visit(t){
   if(done.has(t.id))return;
   if(marked.has(t.id))fail(`「${t.name}」存在循环前置关系。`);
   marked.add(t.id);
   for(const r of t.requires){
    if(!seen.has(r))fail(`「${t.name}」的前置科技不存在。`);
    visit(seen.get(r));
   }
   done.add(t.id);
 }
 seen.forEach(visit);
 return {title:d.title,techs:[...seen.values()]};
}
let data=validate(defaults),historyBack=[],historyNext=[],storageProblem=false;
try{
 const stored=localStorage.getItem(STORE);
 if(stored!==null)data=validate(JSON.parse(stored));
}catch{storageProblem=true}
const getTech=id=>data.techs.find(t=>t.id===id);
let current=getTech('machine-vision')?.id??data.techs[0]?.id,filter='all',zoom=1;
const selected=()=>getTech(current);
const panel=$('editor'),vp=$('viewport'),world=$('world');
const narrow=()=>matchMedia('(max-width:950px)').matches;
let panelShown=false,timer,groupKey='';
function toast(s){
 clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;
 timer=setTimeout(()=>$('toast').hidden=true,3000)
}
function snap(){return JSON.stringify({data,current})}
function save(){
 if(!storageProblem){
   try{localStorage.setItem(STORE,JSON.stringify(data))}catch{storageProblem=true;toast('本机存储不可用，请导出 JSON 备份')}
 }
 updateStatus();
}
function updateStatus(){
 $('status').classList.toggle('problem',storageProblem);
 $('status').innerHTML=storageProblem?'请导出备份':ico('save')+'已保存至本机';
 $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;
}
function change(fn,group=''){
 const prev=snap();fn();if(snap()===prev)return false;
 if(!group||group!==groupKey){
   historyBack.push(prev);if(historyBack.length>100)historyBack.shift();
 }
 groupKey=group;historyNext=[];save();return true;
}
function rewind(redo=false){
 const to=redo?historyNext:historyBack,other=redo?historyBack:historyNext;
 if(!to.length)return;
 other.push(snap());({data,current}=JSON.parse(to.pop()));groupKey='';
 if(filter!=='all'&&selected()?.branch!==filter)filter='all';
 save();render();if(current)reveal(current);
}
function choose(id,show=true,focus=false){
 if(!getTech(id))return;
 groupKey='';current=id;
 if(show)panelShown=true;
 if(filter!=='all'&&selected().branch!==filter)filter='all';
 render();reveal(id,focus);
}
function render(){
 $('project').innerHTML=`<span>${esc(data.title)}</span>${ico('edit')}`;
 document.title=`${data.title} · 科技树编辑器`;
 $('filters').innerHTML=['all',...names].map(key=>{
  const count=data.techs.filter(t=>key==='all'||t.branch===key).length;
  return `<button data-filter="${key}" aria-pressed="${key===filter}" class="${key===filter?'on':''}" style="--color:${BRANCHES[key]?.color||'#dce1e9'}">${ico(key)}${BRANCHES[key]?.name||'全部科技'}<small>${count}</small></button>`
 }).join('');
 panel.hidden=!panelShown||!selected();$('panelToggle').hidden=!panel.hidden||!selected();
 updateStatus();draw();showEditor();
}

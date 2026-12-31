
// A chronological axis shared by every branch. Distances expand at crowded dates.
const AXIS=85,CW=182,NW=153,NH=60,MIN=.12,MAX=1.9;
let graph,hot,drag=null,autoScale=true;
const columns=[
 'regional-grid grid-storage fusion-grid compact-fusion fusion-propulsion',
 'wafer-fab chiplets rad-hard vacuum-fab orbital-chips',
 'flexible-assembly machine-vision robotic-factory regolith-smelting local-spares',
 'vocational-training retraining remote-apprenticeship lunar-college settlement-schools',
 'digital-customs supply-tracing anchor-contracts transit-tariffs revenue-sharing',
 'earth-observation satellite-bus docking orbital-yard closed-habitat orbital-city',
 'commercial-launch reusable-launch orbital-depot cislunar-tugs mass-driver mars-settlement'
].map(s=>s.split(' '));
const hints={'portable-benefits':4,'work-sharing':4,'broadband-constellation':5,'lunar-survey':5,'lunar-base':5,'crew-protection':3,'residency':3,'local-charter':3};
function compute(branch='all'){
 const coords=new Map(),edges=[],rows=new Map(),marks=[];
 const items=data.techs.filter(t=>branch==='all'||t.branch===branch).sort((a,b)=>a.year-b.year);
 for(const t of items){
  if(!rows.has(t.year))rows.set(t.year,[]);
  rows.get(t.year).push(t);
 }
 const count=Math.max(branch==='all'?7:4,...[...rows.values()].map(r=>r.length),...items.map(t=>(t.track??-1)+1));
 const width=AXIS+CW*count+18;
 const tracks=Array.from({length:count},()=>[]);
 let prev=2000,y=57;
 const stops=new Map([[2000,57]]);
 for(const [year,row] of rows){
  const used=new Set();
  y+=Math.min(106,(year-prev)*9);prev=year;
  const places=[];
  for(const t of [...row].sort((a,b)=>Number(b.track!=null)-Number(a.track!=null))){
   const parents=t.requires.map(id=>coords.get(id)).filter(Boolean);
   let preferred=Object.hasOwn(hints,t.id)?hints[t.id]:columns.findIndex(col=>col.includes(t.id));
   if(branch!=='all'&&preferred>=0)preferred=1+((preferred- (branch==='society'?3:branch==='space'?5:0)+3)%3);
   if(preferred<0)preferred=parents.length?parents[0].col:branch==='all'?names.indexOf(t.branch)*2+1:Math.floor(count/2);
   preferred=t.track??preferred;
   const order=tracks.map((_,i)=>i).filter(c=>!used.has(c)).sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
   const col=order[0];used.add(col);
   const last=tracks[col].at(-1);
   if(last)y=Math.max(y,last.cy+106);
   parents.forEach(p=>{y=Math.max(y,p.cy+126)});
   places.push({t,col});
  }
  stops.set(year,y);
  for(const {t,col} of places){
   const cx=AXIS+CW*(col+.5);
   const p={x:cx-NW/2,y:y-NH/2,cx,cy:y,col,id:t.id,t};
   coords.set(t.id,p);tracks[col].push(p);
  }
 }
 if(!stops.has(2199))stops.set(2199,y+Math.min(148,(2199-prev)*9));
 const ticks=[...stops];
 function yearY(year){
  const i=ticks.findIndex(v=>v[0]>=year);
  if(i<0)return ticks.at(-1)[1];
  if(!i)return ticks[0][1];
  const [a,ya]=ticks[i-1],[b,yb]=ticks[i];
  return ya+(yb-ya)*(year-a)/(b-a)
 }
 for(let yr=2000;yr<=2199;yr+=5){
  const cy=yearY(yr);
  if(cy-(marks.at(-1)?.cy??-100)>34&&(yr%10===0||yearY(yr+5)-cy>=35))marks.push({yr,cy})
 }
 if(yearY(2199)-marks.at(-1).cy>38)marks.push({yr:2199,cy:yearY(2199)});
 const height=Math.max(260,yearY(2199)+64);
 const occupied=new Map();
 function path(a,b){
  const down=a.cy<b.cy,sign=down?1:-1;
  const step=Math.sign(b.col-a.col),start=a.cy+sign*23,end=b.cy-sign*24;
  // Technologies with the same suggested year share a row.
  if(a.cy===b.cy){
   const level=a.cy-NH/2-17;
   return [[a.cx,a.y+7],[a.cx,level],[b.cx,level],[b.cx,b.y+6]];
  }
  const low=Math.min(a.cy,b.cy),high=Math.max(a.cy,b.cy);
  const clear=col=>tracks[col].every(p=>p.cy<=low||p.cy>=high);
  if(a.col===b.col&&clear(a.col))return [[a.cx,start],[b.cx,end]];
  const rail=(left,col)=>{
   const n=occupied.get(left)||0;occupied.set(left,n+1);
   return AXIS+CW*(left+1)+[0,-5,5,-9,9][(n+col)%5]
  };
  const out=start+sign*18,into=end-sign*18;
  if(!step){
   const r=rail(a.col===0?0:a.col-1,0);
   return [[a.cx,start],[a.cx,out],[r,out],[r,into],[b.cx,into],[b.cx,end]];
  }
  if(Math.abs(b.col-a.col)===1&&clear(a.col)&&clear(b.col)){
   const mid=Math.round((start+end)/2);
   return [[a.cx,start],[a.cx,mid],[b.cx,mid],[b.cx,end]];
  }
  // Cross multiple tracks on a single clear horizontal segment when possible.
  const middle=(into+out)/2;
  const crossing=tracks.slice(Math.min(a.col,b.col)+1,Math.max(a.col,b.col)).flat();
  if(crossing.length){
   const pass=[middle,out,into,...crossing.flatMap(p=>[p.cy-44,p.cy+44])].filter(
    v=>(v-out)*sign>=0&&(into-v)*sign>=0&&crossing.every(p=>Math.abs(p.cy-v)>=42)
   ).sort((l,r)=>Math.abs(l-middle)-Math.abs(r-middle))[0];
   if(pass!==undefined){
    const p=rail(Math.min(a.col,a.col+step),0),q=rail(Math.min(b.col,b.col-step),1);
    const startRun=tracks[a.col].every(t=>t===a||Math.abs(t.cy-pass)>42&&!(t.cy>Math.min(pass,a.cy)&&t.cy<Math.max(pass,a.cy)));
    const endRun=tracks[b.col].every(t=>t===b||Math.abs(t.cy-pass)>42&&!(t.cy>Math.min(pass,b.cy)&&t.cy<Math.max(pass,b.cy)));
    return [[a.cx,start],...(startRun?[[a.cx,pass]]:[[a.cx,out],[p,out],[p,pass]]),...(endRun?[[b.cx,pass]]:[[q,pass],[q,into],[b.cx,into]]),[b.cx,end]];
   }
  }
  const pts=[[a.cx,start],[a.cx,out]];
  let k=out;
  for(let col=a.col;col!==b.col;col+=step){
   const rx=rail(Math.min(col,col+step),1);
   pts.push([rx,k]);
   if(col+step===b.col)k=into;
   else{
    const ideal=out+(into-out)*Math.abs((col+step-a.col)/(b.col-a.col));
    const choices=[ideal,...tracks[col+step].flatMap(p=>[p.y-16,p.y+NH+16])];
    const safe=choices.filter(v=>tracks[col+step].every(p=>Math.abs(p.cy-v)>=NH/2+13));
    k=safe.sort((l,r)=>Math.abs(l-ideal)-Math.abs(r-ideal))[0]??ideal;
   }
   pts.push([rx,k]);
  }
  pts.push([b.cx,into],[b.cx,end]);
  return pts;
 }
 for(const b of coords.values())for(const id of b.t.requires){
  const a=coords.get(id);if(!a)continue;
  edges.push({from:id,to:b.id,points:path(a,b),reverse:a.cy>b.cy,up:a.cy>b.cy,color:BRANCHES[a.t.branch].color})
 }
 return {coords,edges,count,width,height,marks,yearY,rows};
}
function route(points){
 let d='M'+points[0];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],q=points[i-1],r=points[i+1];
  const radius=Math.min(17,...[q,r].map(t=>Math.hypot(t[0]-p[0],t[1]-p[1])/2));
  const cut=t=>p.map((v,j)=>v+Math.sign(t[j]-v)*radius);
  d+=' L'+cut(q)+' Q'+p+' '+cut(r)
 }
 return d+' L'+points.at(-1);
}
function arrow(e){
 const [x,y]=e.points.at(-1);
 return `M${x} ${y} `+(e.up?'l-4 8 4 -2 4 2z':'l-4 -8 4 2 4 -2z');
}
function edgeHTML(id){
 let normal='',active='';
 graph.edges.forEach(e=>{
  const rel=e.from===id||e.to===id;
  const color=e.reverse?'#ec967a':rel?'#ffde85':'#c5ba93';
  const path=route(e.points);
  const html=`<g opacity="${rel?1:.74}" stroke-linejoin="round" fill="none"><path d="${path}" stroke="#111811" stroke-width="4.4"/><path d="${path}" stroke="${color}" stroke-width="${rel?2.6:1.8}" ${e.reverse?'stroke-dasharray="6 4"':''}/><path fill="${color}" d="${arrow(e)}"/></g>`;
  if(rel)active+=html;else normal+=html;
 });
 $('links').innerHTML=normal+active;
}
function nodeHTML({t,x,y}){
 const color=BRANCHES[t.branch].color;
 return `<button class="node ${t.branch}${t.id===current?' selected':''}" data-id="${t.id}" style="left:${x}px;top:${y}px;width:${NW}px;height:${NH}px;--color:${color}" aria-pressed="${t.id===current}" title="${esc(t.name)} · ${t.year} 年 · ${t.cost} 研究点&#10;${esc(t.description)}"><span class="medal"><img draggable="false" src="${thumb(t)}" alt=""></span><span class="words"><strong>${esc(t.name)}</strong><span class="meta">${t.year}<i></i>${ico('flask')}${t.cost}</span></span><i class="connector" title="拖到后续科技上，添加前置关系">${ico('plus')}</i></button>`;
}
function draw(){
 graph=compute(filter);hot=undefined;
 $('noNodes').hidden=graph.coords.size>0;
 $('grid').innerHTML=graph.marks.map(({yr,cy})=>`<div class="yearline ${yr%10?'minor':''}" style="top:${cy}px"><button title="在 ${yr} 年新增科技" data-year="${yr}">${yr}</button></div>`).join('');
 $('nodes').innerHTML=[...graph.coords.values()].map(nodeHTML).join('');
 edgeHTML(current);sizeGraph();
}
$('grid').onclick=e=>{const n=e.target.closest('[data-year]');if(n)addTech(+n.dataset.year)};
function sizeGraph(){
 if(!graph)return;
 if(autoScale)zoom=clamp(Math.floor((vp.clientWidth-10)*100/graph.width)/100,.7,1.18);
 const w=graph.width*zoom,h=graph.height*zoom;
 const offset=Math.max(0,(vp.clientWidth-w)/2);
 world.style.width=graph.width+'px';world.style.height=graph.height+'px';
 world.style.left=offset+'px';world.style.transform=`scale(${zoom})`;
 $('sizer').style.width=w+'px';$('sizer').style.height=h+'px';
 $('scale').textContent=Math.round(zoom*100)+'%';$('out').disabled=zoom<=MIN;$('in').disabled=zoom>=MAX;
 onScroll()
}
function onScroll(){
 if(!graph)return;
 const yr=graph.marks.filter(p=>p.cy<=vp.scrollTop/zoom+57).at(-1)?.yr??2000;
 $('jump').value=Math.floor(yr/5)*5;
}
function reveal(id,center=false){
 const p=graph.coords.get(id);if(!p)return;
 const x=p.x*zoom,y=p.y*zoom,w=NW*zoom,h=NH*zoom;
 if(center||x<vp.scrollLeft+16||x+w>vp.scrollLeft+vp.clientWidth-16)vp.scrollLeft=x+w/2-vp.clientWidth/2;
 if(center||y<vp.scrollTop+8||y+h>vp.scrollTop+vp.clientHeight-16)vp.scrollTop=y+h/2-vp.clientHeight/2;
}
function scaleTo(next,px=vp.clientWidth/2,py=vp.clientHeight/2){
 autoScale=false;
 const left=(vp.scrollLeft+px-world.offsetLeft)/zoom,top=(vp.scrollTop+py)/zoom;
 zoom=clamp(Math.round(next*100)/100,MIN,MAX);sizeGraph();
 vp.scrollTo(left*zoom+world.offsetLeft-px,top*zoom-py);onScroll();
}
function adaptWidth(){autoScale=true;sizeGraph();vp.scrollLeft=0}
function fit(){
 scaleTo(Math.floor(100*Math.min((vp.clientWidth-10)/graph.width,(vp.clientHeight-6)/graph.height,1.35))/100,0,0);vp.scrollTo(0,0)
}
$('jump').innerHTML=Array.from({length:40},(_,i)=>`<option value="${2000+i*5}">${2000+i*5} 年</option>`).join('');
$('jump').onchange=()=>{vp.scrollTo({top:Math.max(0,graph.yearY(+$('jump').value)*zoom-54),behavior:'instant'})};
$('top').onclick=()=>vp.scrollTo(0,0);
vp.onscroll=onScroll;


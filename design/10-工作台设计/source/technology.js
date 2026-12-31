const branches={production:'生产',military:'军事',society:'社会'};
const BIC={production:'plant',military:'shield',society:'law'};
const YEARS=['','1836 年前','1836–1861','1862–1886','1887–1911','1912–1931','1932–1951','1952–1971','1972–1991','1992–2011','2012–2031','2032–2051'];
const techType='technologies',isTech=k=>type(k)===techType;
const techRec=k=>vanilla&&db[k]?.orig?{...db[k],...db[k].orig,manual:null}:get(k);
const eraKey=n=>'eras:era_'+n;
const eraCost=(n,orig=false)=>orig?db[eraKey(n)]?.origCost:get(eraKey(n)).v?.['基础研究成本'];
const techCost=k=>techRec(k).cost??eraCost(techRec(k).era,vanilla&&!!db[k]?.orig);
const W=126,H=46,DX=72,DY=96,SPACE=22,RULER=77;
let branch='production',vanilla=false,zoom=.92,diagram=null,treeMoves=null,suppress=false,hoverKey='';
const defaultZoom=()=>Math.max(.745,Math.min(1.1,Math.floor(($('stage').clientWidth-RULER-15)*100/1134)/100));
Object.assign(P,{
 minus:'M5 12h14',fit:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',locate:'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0m7-10v5m0 10v5M2 12h5m10 0h5m-10 0a2 2 0 1 0 2-2',
 field:'M4 19v-9m-2 2 6-8 6 8m0 7v-6m-12 7h20M10 6l2-3 9 11v4M7 14h3v5m5-15h4v6',
 leaf:'M3 21 16 8M6 18Q-1 3 21 3 21 24 6 18ZM11 13v-3m1 2h4',
 drill:'m4 6 14 14M2 9l7-7 4 4-7 7ZM21 5 7 20M13 3q6-2 9 7',
 gear:'M9 2h6l1 3 3-1 3 4-2 4 2 4-3 4-3-1-1 3H9l-1-3-3 1-3-4 2-4-2-4 3-4 3 1zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 flame:'M12 2c1 6-4 6-3 11-2-1-3-2-3-4-8 12 11 18 14 6 1-5-3-6-3-9l-2 4c1-4-2-7-3-8z',
 rail:'M5 15V6q0-4 7-4t7 4v9q0 2-2 2H7q-2 0-2-2m0-5h14M8 17l-4 5m12-5 4 5M8 14h1m6 0h1M12 3v7',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
 ship:'M2 13l10-4 10 4-4 6H6zM6 11V6h12v5m-8-5V3h4v3M2 21h20M12 9v8',
 atom:'M12 12h.1M2 12c0-6 20-6 20 0s-20 6-20 0zm15-9C12 0 2 18 7 21s15-15 10-18zM7 3C2 6 12 24 17 21S12 0 7 3Z',
 health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 scope:'M2 12h20M12 2v20M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
 plane:'M10 10 2 14v2l8-1v4l-2 2h8l-2-2v-4l8 1v-2l-8-4V5q-2-6-4 0z',
 pen:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',clock:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M12 6v6l4 2',
 reset:'M3 4v6h6M4 9a9 9 0 1 1 1 9',up:'m5 15 7-7 7 7',
});
function glyph(k,t=techRec(k)){
 const s=t.n;
 for(const [pattern,id] of [[/圈地|农场|耕作/,'field'],[/铁路|机车|火车|车厢/,'rail'],[/电力|发电|电气|电网|电容/,'electricity'],[/铁矿|矿|勘探|开采|地质/,'drill'],[/钢|冶金|合金|炼铁/,'steel'],[/化学|蒸馏|催化|实验|分馏|塑料|漂白|肥料/,'flask'],[/航空|飞行|飞机|飞艇|航天/,'plane'],[/航海|船|海军|航母|潜艇|海战|舰|导航/,'ship'],[/枪|防御|士兵|火炮|战术|弹药/,'scope'],[/物理|原子|量子|核能|电磁/,'atom'],[/医学|医疗|药|病|疫苗|健康/,'health'],[/发酵|农业|养蚕|植物|生物|橡胶|种植/,'leaf'],[/蒸汽|阀|锅炉|燃烧|引擎|发动机/,'engines'],[/炸药|煤气|石油|燃料/,'flame'],[/商|市场|交易|贸易|证券|货币|银行/,'layers'],[/电路|微型|智能|电子|计算|数字|网络/,'chip'],[/纺织|机械|轧棉|加工|织布|机床|车床|涡轮|机器/,'gear'],[/工具|装配|自动化|锻造/,'machinists'],[/国|外交|地理/,'world'],[/教育|主义|研究|学术/,'book'],[/人口|组织|劳工|权利/,'people']])if(pattern.test(s))return ic(id)
 return ic(BIC[t.branch])
}
function wire(points){
 const a=[];
 for(const p of points){
  if(a.length&&p[0]===a.at(-1)[0]&&p[1]===a.at(-1)[1])continue;
  if(a.length>1&&((a.at(-2)[0]===a.at(-1)[0]&&a.at(-1)[0]===p[0])||(a.at(-2)[1]===a.at(-1)[1]&&a.at(-1)[1]===p[1])))a.pop();
  a.push(p)
 }
 let d='M'+a[0];
 for(let i=1;i<a.length-1;i++){
  const p=a[i],u=a[i-1],v=a[i+1],r=Math.min(8,...[u,v].map(b=>Math.hypot(b[0]-p[0],b[1]-p[1])/2));
  const cut=b=>p.map((x,j)=>x+Math.sign(b[j]-x)*r);
  d+='L'+cut(u)+'Q'+p+' '+cut(v)
 }
 return d+'L'+a.at(-1)
}
function makeDiagram(group=branch,reference=vanilla){
 const read=reference?k=>({...db[k],...db[k].orig,manual:null}):get;
 const items=byType(techType).filter(k=>!reference||db[k]?.orig).filter(k=>read(k).branch===group)
 .map(k=>{const t=read(k);return {id:k,era:+t.era,parents:t.parents,ref:t.ref,manual:t.manual}});
 const g=window.layoutTree(items,reference);
 const py=[],width=(g.cols+1)*DX+20,levels=[];
 for(const [i,b] of g.bands.entries()){
  b.top=(b.start-1)*DY+i*SPACE;b.height=(b.end-b.start+1)*DY+SPACE;
  for(let j=b.start;j<=b.end;j++){py[j]=b.top+(j-b.start)*DY+(DY+SPACE)/2;levels[j]=[]}
 }
 for(const n of items){
  const p=g.points[n.id];p.x=DX*p.column+10;p.y=py[p.row];
  levels[p.row].push(p.x)
 }
 const crossByRow=new Map();
 function cost(x,y,index){
  const last=crossByRow.get(index)||[];
  return last.filter(v=>Math.min(x,y)<v[1]&&Math.max(x,y)>v[0])
 }
 function track(j,x,dest){
  if(x===dest)return (py[j]+py[j+1])/2;
  const last=crossByRow.get(j)||[];
  const taken=new Set(cost(x,dest,j).filter(v=>v[3]!==x&&v[4]!==dest).map(v=>v[2]));
  const off=[0,7,-7,14,-14,19,-19].find(i=>!taken.has(i))??0;
  last.push([Math.min(x,dest),Math.max(x,dest),off,x,dest]);crossByRow.set(j,last);
  return (py[j]+py[j+1])/2+off
 }
 function connect(a,b){
  const p=g.points[a],q=g.points[b];
  if(p.row===q.row){
   let top=q.y-H/2-15;
   return wire([[p.x,p.y-H/2],[p.x,top],[q.x,top],[q.x,q.y-H/2-1]])
  }
  const down=p.row<q.row,f=down?p:q,t=down?q:p;
  let x=f.x;
  const path=[[x,f.y+H/2+1]];
  const clear=(j,x)=>!levels[j].some(v=>Math.abs(v-x)<W/2+5);
  for(let j=f.row;j<t.row;j++){
   let dest=t.x;
   if(j+1<t.row){
    if(clear(j+1,x))continue;
    const left=levels[j+1].flatMap(z=>[z-DX,z+DX]).concat(t.x).filter(z=>z>=5&&z<=width-5&&clear(j+1,z));
    left.sort((a,b)=>(Math.abs(a-x)+1.1*Math.abs(a-t.x))-(Math.abs(b-x)+1.1*Math.abs(b-t.x)));
    dest=left[0]??10
   }
   if(dest!==x){const y=track(j,x,dest);path.push([x,y],[dest,y]);x=dest}
  }
  path.push([t.x,t.y-H/2-1]);return wire(down?path:path.reverse())
 }
 const allEdges=[];
 for(const t of items)for(const id of t.parents)if(g.points[id])allEdges.push({a:id,b:t.id});
 allEdges.sort((a,b)=>Math.abs(g.points[a.a].row-g.points[a.b].row)-Math.abs(g.points[b.a].row-g.points[b.b].row));
 for(const e of allEdges)e.d=connect(e.a,e.b);
 return {...g,items,width,py,height:g.bands.length?g.bands.at(-1).top+g.bands.at(-1).height:250,allEdges}
}
// Both the editor and the test scenario use this grid, including manual offsets.
function techSurface(g,prefix=''){
 const nodes=g.items.map(n=>{
  const t=prefix?get(n.id):techRec(n.id),p=g.points[n.id];
  return `<button type="button" class="tech ${t.branch}" data-${prefix?'research':'item'}="${esc(n.id)}" title="${esc(t.n)}${t.desc?'&#10;'+esc(t.desc):''}" style="left:${p.x-W/2}px;top:${p.y-H/2}px;width:${W}px;height:${H}px"><i>${glyph(n.id,t)}</i><b class="${t.n.length>5?'long':''}">${esc(t.n)}</b>${prefix?'<span class="researchStatus"></span>':draft[n.id]&&!vanilla?'<em></em>':''}</button>`
 }).join('');
 return `<div id="${prefix}map"><div id="${prefix}plane"><div id="${prefix}sheet"></div><svg id="${prefix}wires" xmlns="http://www.w3.org/2000/svg"></svg><div id="${prefix}techNodes">${nodes}</div></div></div><div id="${prefix}ruler"></div>`
}
function techBoard(){
 diagram=makeDiagram();
 const g=diagram;
 $('bar').innerHTML=trail('研究与解锁','科技树')+`<div class="spring"></div><small>${g.items.length} 项科技　${g.allEdges.length} 条前置关系</small>`;
 $('head').innerHTML=`<div class="branchset">${Object.entries(branches).map(([cat,v])=>`<button class="${cat===branch?'on':''}" data-branch="${cat}">${ic(BIC[cat])}${v}</button>`).join('')}</div>
 <select id="techScope" aria-label="科技范围"><option value="mod">原版 + Tech &amp; Res</option><option value="base" ${vanilla?'selected':''}>原版参考</option></select>
 <select id="eraJump" aria-label="跳到时代"><option value="">前往时代</option>${g.bands.map(b=>`<option value="${b.era}">时代 ${b.era}${vanilla?'':' · '+YEARS[b.era]}</option>`).join('')}</select><span class="spring"></span>
 ${vanilla?'<button class="btn" data-action="useMod">回到编辑</button>':newBtn(techType)}`;
 $('stage').className='techStage';
 $('stage').innerHTML=techSurface(g);
 $('summary').innerHTML=`<div class="techTools"><button data-action="out" title="缩小">${ic('minus')}</button><button data-action="scale" id="amount" title="恢复默认缩放"></button><button data-action="in" title="放大">${ic('plus')}</button><button data-action="fit" title="适应宽度">${ic('fit')}</button><span class="sep"></span><button title="定位选中科技" data-action="locate">${ic('locate')}定位</button>${!vanilla?`<button title="取消当前分支的手动位置" data-action="auto">${ic('reset')}自动排列</button>`:''}<span class="spring"></span><small class="legend"><i></i>前置<i></i>当前<i></i>后续</small></div>`;
 resizeBoard();markTech();
 $('stage').onscroll=syncRuler;
 $('stage').onwheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const box=$('stage').getBoundingClientRect();scaleTree(zoom*(e.deltaY<0?1.1:.90),e.clientX-box.x,e.clientY-box.y)}};
 $('stage').onpointerdown=beginDrag;
 $('stage').onpointermove=moveDrag;
 $('stage').onpointerup=$('stage').onpointercancel=endDrag;
 $('techScope').onchange=e=>switchScope(e.target.value==='base');
 $('eraJump').onchange=e=>{
  const b=g.bands.find(b=>b.era===+e.target.value);
  if(!b)return;
  const subset=Object.values(g.points).filter(p=>p.row>=b.start&&p.row<=b.end);
  $('stage').scrollTop=b.top*zoom;
  $('stage').scrollLeft=RULER+zoom*subset.reduce((sum,p)=>sum+p.x,0)/subset.length-$('stage').clientWidth/2;
  e.target.value=''
 }
}
function syncRuler(){if($('ruler')){$('ruler').style.left=$('stage').scrollLeft+'px'}}
function resizeBoard(){
 if(!$('plane'))return;
 sizeTechSurface(diagram,zoom,vanilla,$)
}
function sizeTechSurface(g,zoom,vanilla,$){
 const w=Math.max(g.width,($('stage').clientWidth-RULER-1)/zoom);
 $('map').style.width=(RULER+w*zoom)+'px';$('map').style.height=(g.height*zoom)+'px';
 Object.assign($('plane').style,{width:w+'px',height:g.height+'px',transform:`scale(${zoom})`,left:(RULER+(w-g.width)*zoom/2)+'px'});
 $('sheet').innerHTML=g.bands.map(b=>`<div class="band" style="top:${b.top}px;height:${b.height}px;left:${-(w-g.width)/2}px;width:${w}px"></div>`).join('');
 $('ruler').innerHTML=g.bands.map(b=>`<div class="yearMark" style="top:${b.top*zoom}px;height:${b.height*zoom}px"><b>时代 ${b.era}</b>${vanilla?'':`<small>${YEARS[b.era]}</small>`}</div>`).join('');
 $('plane').style.setProperty('--labelSize',Math.min(16,Math.max(13,12.5/zoom))+'px');
 $('amount').textContent=Math.round(zoom*100)+'%';$('ruler').style.left=$('stage').scrollLeft+'px'
}
function scaleTree(z,px=$('stage').clientWidth/2,py=$('stage').clientHeight/2){
 const ob=$('stage'),x=(ob.scrollLeft+px-$('plane').offsetLeft)/zoom,y=(ob.scrollTop+py)/zoom;
 zoom=clamp(Math.round(z*100)/100,.22,1.8);resizeBoard();
 ob.scrollTo($('plane').offsetLeft+x*zoom-px,y*zoom-py);syncRuler()
}
function centerTree(k,first=false){
 const p=diagram.points[k],a=$('stage');
 const start=Object.values(diagram.points).filter(n=>n.row<4);
 const x=p&&!first?p.x:(Math.min(...start.map(n=>n.x))+Math.max(...start.map(n=>n.x)))/2;
 let left=$('plane').offsetLeft+x*zoom-(a.clientWidth+RULER)/2;
 if(first&&p){
  const usable=a.clientWidth-RULER;
  left=clamp(left,(p.x+W/2+30)*zoom-usable,(p.x-W/2-30)*zoom);
  const x0=Math.min(...start.map(n=>n.x));
  if((x0-W/2)*zoom-left<4 && (x0+W/2)*zoom-left>0)left=(x0-W/2-10)*zoom
 }
 a.scrollLeft=left;
 a.scrollTop=p&&!first?p.y*zoom-a.clientHeight/2:0;syncRuler()
}
function markTech(){
 if(!$('wires'))return;
 const k=diagram.points[chosen]?chosen:anchor;
 const {pred,successors}=drawTechLinks(diagram,k,$('wires'));
 for(const el of $('techNodes').children){
  const t=el.dataset.item;
  el.classList.toggle('chosen',t===k);el.classList.toggle('pre',pred.has(t));el.classList.toggle('post',successors.has(t))
 }
}
function beginDrag(e){
 if(e.button!==0||!e.isPrimary||e.target.closest('#ruler'))return;
 const box=$('stage').getBoundingClientRect();
 if(e.clientX-box.left>=$('stage').clientWidth||e.clientY-box.top>=$('stage').clientHeight)return;
 suppress=false;
 const el=e.target.closest('.tech');
 treeMoves={x:e.clientX,y:e.clientY,l:$('stage').scrollLeft,t:$('stage').scrollTop,el:vanilla||e.pointerType==='touch'?null:el,id:e.pointerId}
}
function moveDrag(e){
 if(!treeMoves||e.pointerId!==treeMoves.id)return;
 const m=treeMoves,dx=e.clientX-m.x,dy=e.clientY-m.y;
 if(!m.go&&Math.hypot(dx,dy)<7)return;
 if(!m.go){m.go=true;$('stage').setPointerCapture(e.pointerId);$('stage').classList.add('dragging');suppress=true}
 if(m.el){m.el.style.transform=`translate(${dx/zoom}px,${dy/zoom}px)`;m.el.style.zIndex='8'}
 else $('stage').scrollTo(m.l-dx,m.t-dy)
}
function endDrag(e){
 const m=treeMoves;if(!m||m.id!==e.pointerId)return;
 treeMoves=null;$('stage').classList.remove('dragging');
 if(!m.go)return;
 if($('stage').hasPointerCapture(e.pointerId))$('stage').releasePointerCapture(e.pointerId);
 setTimeout(()=>suppress=false,40);
 if(!m.el)return;
 m.el.style.transform='';m.el.style.zIndex='';
 if(e.type==='pointercancel')return;
 const id=m.el.dataset.item,t=get(id),p=diagram.points[id],band=diagram.bands.find(b=>b.era===t.era);
 const column=clamp(p.column+Math.round((e.clientX-m.x)/zoom/DX),1,diagram.cols);
 const row=clamp(p.row+Math.round((e.clientY-m.y)/zoom/DY),band.start,band.end);
 if(row===p.row&&column===p.column)return;
 if(Object.values(diagram.points).some(pt=>pt!==p&&pt.row===row&&Math.abs(pt.column-column)<2))return notify('这里已有科技，请换一个位置。');
 if(diagram.allEdges.some(v=>v.a===id&&diagram.points[v.b].row<=row||v.b===id&&diagram.points[v.a].row>=row))return notify('请把科技放在前置项下方、后续项上方。');
 mutate(()=>set(id,'manual',{column,row:row-band.start+1}));notify('已记住该科技的位置')
}
function switchScope(orig){
 vanilla=orig;const a=chosen&&isTech(chosen)?chosen:anchor;
 const target=vanilla&&!db[a]?.orig?byType(techType).find(k=>db[k]?.orig?.branch===branch):a;
 selectCategory(techType,target||'technologies:enclosure',true)
}

function drawTechLinks(g,k,wires,prefix='',style=null,palette=[['base','#a1b2c6'],['after','#7963cd'],['before','#13957c']]){
 const pred=new Set(),successors=new Set();let a='',b='';
 for(const e of g.allEdges){
  const st=style?style(e):e.a===k?'after':e.b===k?'before':'base';
  if(st==='before')pred.add(e.a);if(st==='after')successors.add(e.b);
  const s=`<path d="${e.d}" data-from="${e.a}" data-to="${e.b}" class="${st}" marker-end="url(#${prefix}m${st})"/>`;
  if(st==='base')a+=s;else b+=s
 }
 wires.innerHTML=`<defs>${palette.map(([cl,c])=>`<marker id="${prefix}m${cl}" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="8.5" refY="5" orient="auto"><path fill="${c}" d="M0 1L9 5L0 9Z"/></marker>`).join('')}</defs>`+a+b;
 return {pred,successors}
}

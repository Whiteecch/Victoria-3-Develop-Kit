function download(blob,ext){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=data.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g,'_').slice(0,80)+'-科技树.'+ext;
 a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('export').onclick=()=>{$('exportMenu').hidden=!$('exportMenu').hidden};
$('exportMenu').onclick=()=>{$('exportMenu').hidden=true};
$('json').onclick=()=>download(new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}),'json');
$('share').onclick=()=>{
 const seed=JSON.stringify(data).replace(/</g,'\\u003c');
 const html=plainTemplate.replace(/<script id="seed">[\s\S]*?<\/script>/,()=>`<script id="seed">window.TREE_ID="${uid()}";window.TECH_SEED=${seed};<\/script>`);
 download(new Blob([html],{type:'text/html;charset=utf-8'}),'html')
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';if(!file)return;
 try{
  const incoming=validate(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
  modal('导入科技树',`<p>「${esc(incoming.title)}」包含 ${incoming.techs.length} 项科技。</p>导入会替换当前画布。可用撤销恢复，或先导出当前版本备份。`,()=>{
   change(()=>{data=incoming;current=incoming.techs[0]?.id});
   filter='all';vp.scrollTo(0,0);render();adaptWidth();toast('已导入科技树')
  },'导入');
 }catch(e){modal('无法导入',esc(e instanceof SyntaxError?'文件不是有效的 JSON，请选择导出的科技树数据。':e.message),()=>{},'知道了')}
};

async function exportImage(){
 const graph=compute(),pad=25,dy=92,w=graph.width+pad*2,h=graph.height+dy+pad;
 const factor=Math.min(2,16000/h,16000/w,Math.sqrt(40000000/(w*h)));
 if(factor<.42)throw Error('科技树过大，建议先导出 JSON。');
 const c=document.createElement('canvas');
 c.width=Math.floor(w*factor);c.height=Math.floor(h*factor);
 const ctx=c.getContext('2d');
 ctx.scale(factor,factor);
 ctx.fillStyle='#17272a';ctx.fillRect(0,0,w,h);
 const font='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
 function text(s,x,y,f,color,width=w-100){
  ctx.fillStyle=color;ctx.font=f;ctx.fillText(s,x,y,width)
 }
 const bg=new Image();bg.src=getComputedStyle($('work')).backgroundImage.match(/data:image\/jpeg;base64,[\w+/=]+/)?.[0]||'';
 if(bg.src.startsWith('data:')){
   await bg.decode();
   const bh=w*bg.height/bg.width;
   ctx.globalAlpha=.59;
   ctx.drawImage(bg,0,h-bh,w,bh);
   ctx.globalAlpha=1;
   const shade=ctx.createLinearGradient(0,h-bh,0,h-bh*.58);
   shade.addColorStop(0,'#17272a');shade.addColorStop(1,'#17272a00');
   ctx.fillStyle=shade;ctx.fillRect(0,h-bh,w,bh*.42);
 }
 ctx.fillStyle='#452932';ctx.fillRect(0,0,w,78);
 ctx.fillStyle='#ae8953';ctx.fillRect(0,76,w,2);ctx.fillRect(0,2,w,1);
 text(data.title+'   ·   科技树',36,49,'bold 25px '+font,'#f1d597',w-600);
 names.forEach((key,i)=>text('◆  '+BRANCHES[key].name,w-490+i*155,45,'15px '+font,BRANCHES[key].color));
 ctx.translate(pad,dy);
 for(const {yr,cy} of graph.marks){
   ctx.fillStyle=yr%10?'#cfb57913':'#cfb57936';ctx.fillRect(70,cy,graph.width-70,1);
   text(String(yr),8,cy+6,yr%10?'15px Georgia':'bold 19px Georgia',yr%10?'#cabd98':'#f4d390')
 }
 for(const e of graph.edges){
  ctx.lineJoin='round';ctx.lineCap='round';const p=new Path2D(route(e.points));
  ctx.strokeStyle='#132124';ctx.lineWidth=4;ctx.stroke(p);
  ctx.strokeStyle=ctx.fillStyle=e.reverse?'#ef9a87':'#c3b892';ctx.lineWidth=1.8;
  ctx.setLineDash(e.reverse?[6,4]:[]);ctx.stroke(p);ctx.setLineDash([]);ctx.fill(new Path2D(arrow(e)));
 }
 const images=await Promise.all([...graph.coords.values()].map(async p=>{
   const img=new Image();img.src=thumb(p.t);await img.decode();return img
 }));
 ctx.imageSmoothingEnabled=false;let i=0;
 for(const {t,x,y} of graph.coords.values()){
   const main=BRANCHES[t.branch].color;
   ctx.save();ctx.translate(x,y);
   const g=ctx.createLinearGradient(0,7,0,53);
   g.addColorStop(0,{industry:'#464536',society:'#35534a',space:'#3e5064'}[t.branch]);g.addColorStop(1,'#1f2b2f');
   ctx.fillStyle=g;ctx.strokeStyle='#ccae77';ctx.lineWidth=1.3;
   ctx.beginPath();ctx.roundRect(12,7,NW-12,NH-14,5);ctx.fill();ctx.stroke();
   ctx.strokeStyle='#d6c29955';ctx.strokeRect(22,10,NW-25,NH-20);
   for(const [r,color,thick] of [[29,'#1c1d1b',4],[28,'#c6a367',3],[24,main,1]]){
    ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.beginPath();ctx.arc(29,30,r,0,Math.PI*2);ctx.fill();ctx.stroke()
   }
   ctx.drawImage(images[i++],10,11,38,38);
   ctx.textAlign='center';text(t.name,103,29,'bold 14px '+font,'#f7ecd8',84);
   text(`${t.year}  ·  ${t.cost} 点`,103,44,'12px '+font,main,84);
   ctx.restore()
 }
 c.toBlob(blob=>{if(blob)download(blob,'png');else toast('画布过大，导出失败。')},'image/png')
}
$('snapshot').onclick=()=>exportImage().catch(e=>toast(e.message));
render();
if(storageProblem)toast('未能读取本机存储，请将更改导出到文件。');


/* Grid positions are 1-based. A technology spans two half-card columns.
   positions.json stores the 179 matching keys in the community's hand-placed
   Victoria 3 reference grid, Schimotzki/Vic3database, commit 8281a037d81b3829f9b51db84f0edae8aea7580f,
   web/src/core/domain/technology-engine.ts (97–288). Mod placements below are inferred. */
window.layoutTree = function layoutTree(items, vanilla = false) {
  const points = Object.create(null), bands = [], warnings = [];
  const nodes = new Map(), rows = new Map(), eras = new Map();
  const positive = value => Number.isSafeInteger(+value) && +value > 0 ? +value : 0;
  const order = (a, b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1;
  const mean = values => values.reduce((s,n) => s+n,0) / values.length;
  for (const t of items) {
    const node = {id: t.id, era: positive(t.era) || 1, x: positive(t.ref?.column),
      y: positive(t.ref?.row), px: positive(t.manual?.column), py: positive(t.manual?.row),
      prev: [], next: [], parents: t.parents || []};
    nodes.set(node.id,node);
    if (!eras.has(node.era)) eras.set(node.era,[]);
    eras.get(node.era).push(node);
  }
  for (const n of nodes.values()) {
    for (const p of new Set(n.parents)) {
      const a = nodes.get(p);
      if (!a || a === n) continue;
      n.prev.push(a);
      a.next.push(n);
    }
  }
  const groups = [...eras].sort(([a],[b])=>a-b);
  let last = 0;
  for (const [era, group] of groups) {
    const start=last+1, byDepth=new Map();
    const reserve = (n, depth) => {
      n.row=start+depth-1;
      if (!byDepth.has(depth)) byDepth.set(depth,[]);
      byDepth.get(depth).push(n);
      last=Math.max(last,n.row);
    };
    const fixed = n => n.py || (vanilla && n.y ? Math.max(1,n.y-start+1) : 0);
    const pending = new Set(group.slice().sort(order));
    for (const n of group) if (fixed(n)) {
      reserve(n,fixed(n));pending.delete(n);
    }
    while (pending.size) {
      let ready=[...pending].filter(n=>!n.prev.some(p=>pending.has(p)));
      if (!ready.length) {
        ready=[[...pending][0]];
        warnings.push({kind:'cycle',id:ready[0].id});
      }
      for (const n of ready) {
        let d=1;
        for (const p of n.prev) if(p.era===era && p.row) d=Math.max(d,p.row-start+2);
        while ((byDepth.get(d)?.length||0)>=15) d++;
        reserve(n,d);pending.delete(n);
      }
    }
    for (const [d,line] of byDepth) rows.set(start+d-1,line);
    bands.push({era,start,end:last});
  }
  const lines=[...rows].sort(([a],[b])=>a-b).map(([,r])=>r);
  const widest=Math.max(0,...lines.map(line=>line.length));
  const anchorMax=Math.max(0,...items.map(n=>positive(n.ref?.column)));
  const width=Math.max(2*widest-1,anchorMax,Math.min(29,2*widest+1));
  const center=(width+1)/2;
  function clear(col,taken){return !taken.has(col)&&!taken.has(col+1)&&!taken.has(col-1)}
  for (const line of lines) {
    const taken=new Set();
    // Exact hand-placed slots precede reference slots. Displace only collisions.
    const pins=line.filter(n=>n.px || n.x).sort((a,b)=>
      Number(!!b.px)-Number(!!a.px) || (a.px||a.x)-(b.px||b.x) || order(a,b));
    for (const n of pins) {
      const x=n.px||n.x;
      if(clear(x,taken)){n.col=x;taken.add(x)}
    }
    for (const n of pins) if(!n.col && n.px) {
      let delta=1;
      while(!clear(n.px+delta,taken)&&!(n.px>delta&&clear(n.px-delta,taken)))delta++;
      n.col=clear(n.px+delta,taken)?n.px+delta:n.px-delta;
      taken.add(n.col);warnings.push({kind:'collision',id:n.id});
    }
    line.slots=[];
    for(let x=1;x<=width;x++)if(clear(x,taken))line.slots.push(x);
    line.free=line.filter(n=>!n.col);
    const capacity=()=>{let k=0,old=-1;for(const x of line.slots)if(x-old>=2){k++;old=x}return k};
    for(let x=width+1;capacity()<line.free.length;x++)if(clear(x,taken))line.slots.push(x);
  }
  // Position the free nodes with a bidirectional barycentre sweep. For each
  // proposed order, dynamic programming finds disjoint slots of minimum cost.
  const sweep=(line,down)=>{
    if(!line.free.length)return;
    for (const n of line.free) {
      const nbrs=[...n.prev,...n.next].filter(p=>p.col);
      let weight=0.17,sum=weight*center;
      if(n.x){sum+=n.x*3;weight+=3}
      for(const p of nbrs) {
        const w=((n.row>p.row)===down?1:0.7)/Math.max(1,Math.abs(p.row-n.row));
        weight+=w;sum+=p.col*w;
      }
      n.target=sum/weight;
      n.weight=weight;
      n.anchor=nbrs.length?mean(nbrs.map(q=>q.col)):center;
    }
    const ls=line.free.sort((a,b)=>a.target-b.target || a.anchor-b.anchor || (a.col||0)-(b.col||0) || order(a,b));
    const slots=line.slots, costs=[], back=[];
    for(let i=0;i<ls.length;i++) {
      const n=ls[i];costs[i]=[];back[i]=[];
      let best=Infinity,index=-1,prev=0;
      for(let j=0;j<slots.length;j++) {
        const x=slots[j];
        while(i && prev<j && slots[prev]<=x-2){
          if(costs[i-1][prev]<best){best=costs[i-1][prev];index=prev}
          prev++;
        }
        costs[i][j]=(i?best:0)+n.weight*(x-n.target)**2;
        back[i][j]=index;
      }
    }
    const ends=costs.at(-1);
    let j=ends.indexOf(Math.min(...ends));
    for(let i=ls.length-1;i>=0;i--){ls[i].col=slots[j];j=back[i][j]}
  };
  const reverse=lines.slice().reverse();
  for(let i=0;i<4;i++) {
    for(const line of lines)sweep(line,true);
    for(const line of reverse)sweep(line,false);
  }
  let cols=0;
  for(const n of nodes.values()){
    points[n.id]={column:n.col,row:n.row};cols=Math.max(cols,n.col);
  }
  return {points,cols,rows:last,bands,warnings};
};

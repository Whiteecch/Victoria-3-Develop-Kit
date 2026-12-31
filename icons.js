/* Original 24 px workshop sprites. All coordinates are integral; no external assets. */
(() => {
  const cache = new Map();
  const colors = {
    industry: ['#844225','#d67727','#ffa836','#ffdb70','#fff1bb'],
    society:  ['#135559','#188777','#35c3a2','#86f2cd','#dcfff1'],
    space:    ['#453387','#6555c3','#9482fa','#c1b7ff','#f2eaff']
  };
  const sprites = {
    industry: 'wafer-fab flexible-assembly regional-grid chiplets machine-vision grid-storage rad-hard robotic-factory fusion-grid vacuum-fab regolith-smelting compact-fusion orbital-chips local-spares fusion-propulsion'.split(' '),
    society: 'vocational-training digital-customs portable-benefits retraining supply-tracing work-sharing remote-apprenticeship anchor-contracts crew-protection lunar-college transit-tariffs residency settlement-schools revenue-sharing local-charter'.split(' '),
    space: 'earth-observation satellite-bus commercial-launch broadband-constellation docking reusable-launch lunar-survey orbital-yard orbital-depot lunar-base closed-habitat cislunar-tugs mass-driver orbital-city mars-settlement'.split(' ')
  };
  const index = new Map(Object.entries(sprites).flatMap(([k, ids]) => ids.map((id,i)=>[id, [k,i]])));
  window.techIcon = (id, branch) => {
    const [kind, num] = index.get(id) || [Object.hasOwn(colors, branch) ? branch : 'industry', -1];
    const key = kind+num;
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas');
    c.width=c.height=24;
    const ctx = c.getContext('2d');
    const [a,b,d,e,f] = colors[kind];
    const k='#131924', j='#2b3748', g='#475973', h='#7a90ad', i='#b6cde2', l='#edfaff', w='#ffffff', y='#ffcd64', t='#54e8ef', r='#ff7151';
    const R=(x,z,m,n,C)=>{ctx.fillStyle=C;ctx.fillRect(x,z,m,n)};
    const P=(x,z,C)=>R(x,z,1,1,C);
    const L=(x,z,u,v,C,m=1)=>{
      let count=Math.max(1,Math.abs(u-x),Math.abs(v-z));
      for(let n=0;n<=count;n++) R(Math.round(x+(u-x)*n/count),Math.round(z+(v-z)*n/count),m,m,C);
    };
    const D=(x,z,m,C,n=m)=>{
      for(let q=-n;q<=n;q++){
        const o=n ? Math.round(Math.sqrt(1-q*q/n/n)*m) : m;
        R(x-o,z+q,2*o+1,1,C);
      }
    };
    const poly=(C,...ls)=>{
      for(let z=0;z<24;z++){
        let hits=[];
        for(let q=0;q<ls.length;q+=2){
          const x=ls[q],v=ls[q+1],u=ls[(q+2)%ls.length],m=ls[(q+3)%ls.length];
          if((v<=z&&m>z)||(m<=z&&v>z)) hits.push(Math.round(x+(z-v)*(u-x)/(m-v)));
          L(x,v,u,m,C);
        }
        hits.sort((m,n)=>m-n);
        for(let q=0;q<hits.length;q+=2) R(hits[q],z,hits[q+1]-hits[q]+1,1,C);
      }
    };
    const box=(x,z,m,n,C=g,A=i,B=j)=>{
      R(x,z,m,n,B);R(x,z,m-1,n-1,C);R(x,z,m-1,1,A);R(x,z,1,n-1,A)
    };
    const star=(x,z,C=e)=>{R(x-1,z,3,1,C);R(x,z-1,1,3,C);P(x,z,w)};
    const chip=(x,z,m=14)=>{
      for(let q=1;q<m;q+=3){
        R(x-2,z+q,m+4,1,e);R(x+q,z-2,1,m+4,d);
      }
      box(x,z,m,m,g,l,h);box(x+1,z+1,m-2,m-2,j,h,k);
      box(x+3,z+3,m-6,m-6,b,e,a);R(x+4,z+4,m-8,m-8,d);
      P(x+4,z+4,f);
    };
    const bolt=(x,z,C=f)=>poly(C,x+5,z,x,z+6,x+3,z+6,x+2,z+11,x+8,z+4,x+5,z+4);
    const boltJoint=(x,z)=>{D(x,z,3,k);D(x,z,2,d);P(x-1,z-1,f);P(x,z,g)};
    const deck=(x,z,m)=>{box(x,z,m,4,g,h,j);R(x+1,z+1,m-2,1,i);for(let p=2;p<m-2;p+=4) R(x+p,z+2,2,1,d)};
    const starfield=()=>{star(3,4);star(20,8,i);P(16,2,l);P(2,14,e);P(20,18,e);P(6,21,l)};
    const shield=(x,z)=>{poly(l,x-7,z+2,x,z,x+7,z+2,x+6,z+10,x,z+15,x-6,z+10);poly(d,x-6,z+3,x,z+1,x+6,z+3,x+5,z+9,x,z+13,x-5,z+9);poly(b,x,z+2,x+5,z+3,x+4,z+9,x,z+13)};
    const page=(x,z)=>{box(x,z,14,18,i,w,h);R(x+2,z+2,9,3,d);R(x+3,z+3,5,1,f);for(let q=7;q<=13;q+=3) R(x+2,z+q,8,1,g)};
    const check=(x,z)=>{L(x,z,x+2,z+2,w,2);L(x+2,z+2,x+6,z-2,w,2)};
    const coin=(x,z)=>{D(x,z,4,a);D(x,z-1,4,d);D(x,z-1,3,f);D(x,z-1,2,b);R(x,z-2,1,3,f)};
    const windowRow=(x,z,m,C=e)=>{for(let q=x;q<x+m;q+=3) R(q,z,2,2,C)};
    const foot=()=>{R(1,21,22,1,g);R(4,22,16,1,j);R(5,21,11,1,i)};
    const panel=(x,z,m,n)=>{
      box(x,z,m,n,a,i,h);
      for(let q=x+1;q<=x+m-3;q+=3)for(let v=z+1;v<=z+n-3;v+=3) {R(q,v,2,2,b);P(q,v,d)}
    };
    const moon=()=>{D(12,24,15,g,9);D(10,24,15,h,8);D(8,18,6,i,1);D(5,20,2,g,1);D(18,20,3,g,1);R(12,22,3,1,i)};
    const pod=(x,z,m,n)=>{box(x,z,m,n,h,l,g);R(x+1,z+1,2,n-2,i);R(x,z+2,m,2,b);R(x,z+2,3,1,e);R(x+1,z+n-2,m-2,1,j)};
    const dome=(x,z,m)=>{D(x,z,m,i,m-1);D(x,z,m-1,b,m-2);D(x+1,z,m-2,a,m-3);L(x-2,z-2,x-1,z-m+2,l);R(x-m,z,2*m+1,m,g);R(x-m,z,2*m+1,1,l);windowRow(x-m+2,z+2,2*m-3,y)};
    const flame=(x,z,m)=>{poly(r,x-2,z,x+2,z,x,z+m);poly(y,x-1,z,x+1,z,x,z+m-2);R(x,z,1,2,l)};
    const rocket=(x,z)=>{
      poly(b,x,z+4,x-5,z+11,x-5,z+15,x,z+12,x+5,z+15,x+5,z+11);
      R(x-5,z+12,1,3,e);R(x+4,z+12,1,3,d);
      poly(h,x,z,x-2,z+4,x-2,z+13,x+2,z+13,x+2,z+4);
      R(x-2,z+4,3,9,i);R(x-1,z+2,1,10,w);
      poly(e,x,z,x-2,z+4,x+2,z+4);P(x,z,l);
      D(x,z+7,1,j);P(x,z+7,t);R(x-2,z+11,5,2,d);R(x-2,z+11,3,1,e);R(x-1,z+14,3,1,h);
    };
    if(kind==='industry')switch(num){
      case 0:
        chip(5,5);R(8,8,8,8,d);
        for(let q=8;q<16;q+=3){R(q,8,1,8,b);R(8,q,8,1,b)}
        R(9,9,2,2,f);R(12,12,2,2,e);R(9,15,2,1,e);P(6,6,w);break;
      case 1:
        deck(1,19,22);box(4,15,8,5,h,l);
        L(7,14,5,7,g,4);L(7,14,5,7,i,2);L(6,6,14,3,b,4);L(6,6,14,3,e,2);
        L(15,4,18,8,h,3);L(15,4,18,8,l);
        boltJoint(6,7);boltJoint(15,4);boltJoint(8,15);
        R(16,9,6,2,i);L(16,11,16,13,h);L(21,11,21,13,h);box(17,13,4,5,b,e,a);break;
      case 2:
        for(let q=0;q<2;q++){
          let x=q?19:3;L(11,2,x,21,h,2);L(11,2,x,21,l);
          L(10,5,x,9,h);L(10,10,x-1,14,i);
          L(7,14,18,21,h);L(15,14,4,21,i);L(7,7,15,14,i);L(15,7,7,14,h);
          R(x-1,9,2,3,d);R(x-1,14,2,3,e);
        }
        R(2,8,20,1,i);R(1,13,22,1,i);D(11,11,4,a);bolt(7,5,e);foot();break;
      case 3:
        for(let z=16;z>5;z-=5){
          poly(g,2,z,21,z,21,z+2,11,z+6,2,z+2);
          poly(z===6?b:h,2,z,12,z-4,21,z,11,z+4);
          L(2,z,11,z+4,l);L(11,z+4,21,z,i);L(11,z+5,21,z+1,d)
        }
        D(11,5,4,e,1);P(9,5,f);break;
      case 4:
        box(3,6,19,13,h,l);box(5,3,8,4,g,i);R(16,8,4,2,e);R(4,14,17,4,g);R(5,15,2,1,r);
        D(11,12,8,j);D(11,12,7,h);D(11,12,6,k);D(11,12,5,b);D(11,12,4,d);D(11,12,3,j);D(11,12,1,t);R(8,9,2,2,l);R(11,16,3,1,e);star(20,4);break;
      case 5:
        box(2,3,9,13,g,i);box(4,1,5,2,d,e);R(4,7,5,7,d);R(4,7,5,1,f);
        box(9,7,13,15,b,l,g);box(13,5,5,2,h,l);R(11,9,9,11,a);bolt(11,9,e);R(3,18,4,2,e);break;
      case 6:
        chip(4,4,15);shield(12,4);D(12,11,3,a);D(12,11,2,d);R(11,10,3,3,f);break;
      case 7:
        box(3,4,4,14,b,e);box(9,1,4,15,g,i);R(9,3,4,2,r);R(3,6,4,2,l);
        poly(h,2,12,8,8,8,12,15,8,15,12,21,8,21,20,2,20);
        R(2,13,20,8,g);R(2,13,20,1,i);windowRow(4,15,16);R(10,17,5,4,j);R(11,17,1,4,i);foot();break;
      case 8:
        for(const x of [2,15]){
          poly(h,x,5,x+6,5,x+5,12,x+7,20,x-1,20,x+1,12);
          R(x+1,6,2,13,i);R(x,5,7,2,g);R(x,4,7,1,l);R(x,8,6,2,d);
        }
        D(11,15,7,j);D(11,15,6,d);D(11,15,5,a);D(11,15,4,b);D(11,15,3,e);D(11,15,1,w);star(11,4);foot();break;
      case 9:
        D(11,12,9,i);D(11,12,8,g);D(11,12,7,j);L(4,11,8,6,h);box(8,2,7,6,g,l);
        R(10,8,3,2,d);L(11,10,7,15,e);L(11,10,15,15,e);L(11,10,11,15,f);
        R(6,16,12,2,d);R(7,16,8,1,w);deck(3,19,18);break;
      case 10:
        box(3,9,18,12,g,i);R(5,11,14,8,b);R(5,14,14,4,d);R(6,14,9,1,f);
        for(let x of [7,14]){R(x,4,3,9,j);R(x,5,1,8,i);R(x-1,3,5,2,h);R(x,2,4,1,l)}
        D(12,8,1,e);P(11,4,i);D(20,5,1,l);star(3,6);foot();break;
      case 11:
        for(let q=0;q<8;q++){
          const u=10+Math.round(Math.sin(q*Math.PI/4)*9),v=10+Math.round(Math.cos(q*Math.PI/4)*9);
          box(u,v,4,4,h,l);
        }
        D(11,11,9,h);D(11,11,8,j);D(11,11,7,d);D(11,11,6,a);D(11,11,5,g);D(11,11,4,k);D(11,11,3,b);D(11,11,2,e);star(11,11,w);R(6,6,2,1,w);break;
      case 12:
        starfield();chip(6,6,12);L(1,16,4,12,d);L(19,10,22,7,e);L(22,7,20,5,e);L(1,16,4,17,i,2);L(4,17,20,10,l);D(19,10,2,h);P(18,9,w);break;
      case 13:
        box(2,3,20,18,g,l);R(5,6,14,13,k);R(3,4,16,1,h);R(6,7,12,1,i);box(10,5,5,5,h,l);R(11,10,3,2,d);
        for(let v=0;v<3;v++){R(8+v,17-v*2,9-v*2,2,b);R(8+v,17-v*2,9-v*2,1,e)}
        star(12,12,f);R(3,21,18,1,h);break;
      case 14:
        flame(12,14,9);flame(6,14,6);flame(18,14,6);
        for(let x of [6,18])pod(x-2,6,5,9);
        poly(h,9,7,15,7,17,14,7,14);R(8,12,8,2,l);
        for(let q=2;q<11;q+=3)box(8,q,9,3,b,e,a);
        R(9,14,7,1,t);R(11,15,3,5,f);break;
      default:chip(5,5);
    }
    if(kind==='society')switch(num){
      case 0:
        box(6,10,12,8,b,e);D(12,14,6,b,4);R(6,12,12,2,a);
        poly(g,1,8,12,4,22,8,22,10,12,14,1,10);
        poly(d,1,8,12,3,22,8,12,12);L(1,8,12,3,f);L(11,8,20,10,y);R(20,10,1,7,y);R(19,16,3,4,y);R(19,16,1,3,f);D(11,8,1,l);break;
      case 1:
        page(4,2);D(16,15,6,a);D(16,15,5,d);check(13,15);break;
      case 2:
        box(1,6,18,14,g,l);box(5,3,18,14,b,e);R(6,6,16,3,j);R(7,10,10,5,d);R(8,11,5,1,f);
        D(17,16,5,i);D(17,16,4,b);R(16,13,2,7,w);R(14,15,7,2,w);break;
      case 3:
        box(2,3,19,14,b,f);R(4,5,15,10,a);R(5,7,6,1,i);R(5,10,4,1,i);L(11,11,14,8,e);L(14,8,16,10,e);L(16,10,19,6,e);
        R(2,16,19,2,h);D(6,21,5,d,4);D(6,14,4,j);D(6,14,3,l);L(9,19,15,12,d,2);break;
      case 4:
        poly(i,2,7,10,3,19,7,19,16,10,20,2,16);
        poly(h,2,7,10,11,10,20,2,16);poly(g,10,11,19,7,19,16,10,20);
        L(5,6,13,9,f,2);R(13,10,3,4,d);R(4,13,4,2,f);
        L(18,17,21,20,l,3);D(15,14,6,j);D(15,14,5,d);D(15,14,4,a);check(12,14);break;
      case 5:
        D(11,12,10,g);D(11,11,10,d);D(11,11,8,i);D(11,11,7,j);
        for(let q=0;q<12;q++) P(11+Math.round(Math.sin(q*Math.PI/6)*6),11+Math.round(Math.cos(q*Math.PI/6)*6),l);
        R(11,5,1,7,l);L(11,11,16,14,e,2);D(11,11,1,w);R(16,18,6,2,e);R(17,16,2,6,e);break;
      case 6:
        box(2,3,20,15,g,l);R(4,5,16,11,a);D(11,15,5,d,3);D(11,9,3,i);R(7,9,2,3,b);R(14,9,2,3,b);L(15,11,12,12,f);
        R(10,18,4,2,g);box(6,20,12,2,h,l);R(18,17,2,1,e);break;
      case 7:
        page(5,2);L(9,17,18,8,j,3);L(9,16,18,7,b,3);L(10,16,19,7,e);L(18,7,20,5,i,3);P(9,18,g);D(18,17,4,b);star(18,17,f);break;
      case 8:
        box(3,7,17,14,g,i);D(11,22,9,h,6);R(6,19,11,4,l);D(11,10,8,i);D(11,9,7,l);D(11,10,6,j,5);D(11,10,5,a,4);R(7,8,8,2,d);R(8,8,4,1,f);R(3,9,2,5,h);shield(16,8);R(13,14,7,3,l);R(15,12,3,7,l);break;
      case 9:
        D(12,9,8,h);D(11,8,7,i);D(13,7,2,h);D(7,9,1,h);star(21,4);star(3,6);R(2,13,20,8,b);
        for(let q=0;q<2;q++){let x=q?12:2;poly(l,x,11,x+4,10,x+9,11,x+9,19,x+5,18,x,19);R(x+2,13,6,1,d);R(x+2,15,5,1,h)}
        R(11,11,2,10,g);break;
      case 10:
        R(11,3,2,16,h);D(11,3,2,e);R(3,6,18,2,l);R(5,5,14,1,i);
        for(let x of [5,18]){L(x,7,x-4,14,h);L(x,7,x+4,14,i);D(x,15,4,d,2);R(x-4,14,9,1,f)}
        box(6,19,12,3,b,e);break;
      case 11:
        box(4,3,17,18,g,l);box(3,2,16,18,b,e,a);R(5,3,1,16,d);
        D(12,10,5,e);D(12,10,4,a);R(7,10,11,1,e);R(12,5,1,11,e);R(10,7,1,7,e);R(14,7,1,7,e);R(9,17,7,1,f);break;
      case 12:
        R(11,1,1,8,l);R(12,1,6,3,d);R(12,1,2,3,f);box(2,11,20,10,h,l);
        poly(b,1,11,6,7,17,7,22,11);R(2,11,20,1,e);windowRow(3,13,17);windowRow(3,17,17);
        box(8,9,8,13,i,l);poly(d,6,10,11,5,17,10);D(11,12,2,g);P(11,11,w);R(10,17,4,4,b);foot();break;
      case 13:
        for(let x of [2,13]){
          for(let z=18;z>= (x===2 ? 5:11);z-=3){
            R(x,z,9,3,b);R(x+2,z,3,3,d);R(x,z,9,1,f);R(x,z+2,9,1,a)
          }
        }
        coin(6,7);coin(17,13);coin(11,18);break;
      default:
        R(11,1,1,5,l);R(12,1,5,2,d);poly(b,1,9,11,4,22,9);L(1,9,11,4,e);L(11,4,22,9,e);D(11,7,1,l);R(2,10,20,2,i);
        for(let x=4;x<21;x+=5){R(x,12,2,7,i);R(x,12,1,7,f);R(x-1,12,4,1,d);R(x-1,18,4,1,d)}
        R(3,19,18,1,i);R(2,20,20,1,h);R(1,21,22,1,d);
    }
    if(kind==='space'){
      starfield();
      switch(num){
        case 0:
          D(12,25,16,b,9);D(10,25,15,d,8);D(4,20,6,h,2);D(17,20,4,i,1);R(5,23,5,1,i);
          poly(a,11,9,6,17,16,17);L(11,9,6,17,t);L(11,9,16,17,t);
          R(4,6,15,2,h);panel(1,4,7,7);panel(16,4,7,7);box(9,3,6,9,h,l);D(11,11,3,i,1);P(11,12,w);break;
        case 1:
          R(1,11,22,2,h);panel(1,7,7,10);panel(16,7,7,10);pod(9,7,6,10);R(11,3,2,7,i);
          D(11,5,4,h,2);R(7,4,9,1,w);R(11,2,1,3,i);P(11,2,y);R(11,17,2,4,e);break;
        case 2:
          box(3,6,4,14,g,i);for(let q=6;q<18;q+=4)L(3,q,6,q+3,e);
          R(3,8,10,1,h);R(3,13,10,1,h);rocket(13,2);flame(13,17,6);foot();
          D(6,20,3,h,2);D(4,19,2,i);D(18,20,4,h,2);D(19,19,3,l,1);break;
        case 3:
          D(11,14,8,b);D(10,13,7,d);D(9,13,6,a);D(7,10,3,h,2);D(11,15,3,i,2);R(10,17,2,3,h);
          L(2,15,11,4,e);L(11,4,21,14,e);L(2,15,21,14,l);
          for(const [x,z] of [[3,15],[11,4],[20,14]]){R(x-3,z-1,7,3,h);R(x-1,z-2,3,5,f);P(x,z,y)}
          break;
        case 4:
          R(2,10,20,4,h);for(const x of [2,16]){R(x+2,2,2,19,l);panel(x,2,6,6);panel(x,16,6,6);pod(x-1,8,8,8)}
          box(9,9,6,6,h,w);R(11,9,1,6,d);R(12,9,1,6,j);break;
        case 5:
          rocket(11,2);L(9,12,6,20,i);L(13,12,17,20,l);flame(11,17,5);
          for(let x of [3,20]){R(x,6,1,9,d);L(x,15,x-2,12,e);L(x,15,x+2,12,e)}
          R(3,21,17,1,h);break;
        case 6:
          moon();box(4,10,13,6,h,l);R(6,11,9,2,d);L(7,10,5,4,i);D(5,4,2,h,1);P(4,3,y);
          R(12,6,2,4,l);panel(11,4,10,5);L(16,11,21,14,i,2);R(21,14,2,5,e);
          for(let x=5;x<=16;x+=5){D(x,17,3,j);D(x,17,2,h);D(x,17,1,g)}
          break;
        case 7:
          R(4,4,16,2,i);R(4,18,16,2,h);panel(1,2,6,8);panel(17,2,6,8);panel(1,14,6,8);panel(17,14,6,8);
          box(4,9,16,6,g,i);R(4,11,16,1,l);R(11,4,2,15,h);pod(9,6,6,12);R(9,14,6,1,e);R(9,15,6,1,b);R(10,18,4,3,g);R(10,19,4,1,t);break;
        case 8:
          R(2,9,20,3,h);for(let x of [3,14]){D(x+3,6,3,i);D(x+3,16,3,h);pod(x,6,7,11);R(x,12,7,2,b);R(x+1,12,2,1,e)}
          D(11,16,5,j);poly(t,11,11,8,17,11,19,14,17);P(10,16,w);break;
        case 9:
          moon();D(18,6,4,d);D(17,5,3,b);R(6,4,1,11,h);R(7,4,4,2,e);dome(8,14,7);box(13,12,9,7,g,i);R(13,13,8,2,d);windowRow(15,16,5,y);pod(17,8,4,6);R(1,20,21,1,h);break;
        case 10:
          D(11,11,10,h);D(11,11,9,i);D(12,12,8,a);D(12,12,7,j);D(7,5,1,w);
          R(11,10,1,9,'#77fbb2');
          poly('#71d094',11,15,6,13,5,9,9,10);poly('#a9f4a0',11,12,12,8,17,6,16,10);
          L(11,12,15,8,'#46bf9e');R(7,18,10,1,h);deck(4,19,16);break;
        case 11:
          panel(3,2,7,7);panel(3,15,7,7);R(5,7,2,9,i);box(3,8,16,8,h,l);R(2,10,3,4,d);R(1,11,2,2,t);
          for(let x of [7,12]){box(x,9,5,7,b,e,a);R(x+2,10,1,5,d)}
          poly(i,17,8,22,11,22,13,17,15);R(18,10,3,2,g);break;
        case 12:
          moon();for(let x of [5,11,17])R(x,20-x+3,2,x-4,g);
          for(let z=0;z<7;z+=6){L(2,15+z,15,2+z,g,2);L(2,15+z,15,2+z,l)}
          L(4,16,20,0,d,2);L(5,16,19,2,t);L(15,6,19,2,w,2);
          for(let x=3;x<16;x+=4){L(x,16-x,x+4,20-x,b,2);L(x,16-x,x+4,20-x,e)}break;
        case 13:
          D(11,12,10,g);D(11,11,10,e);D(11,11,8,b);D(11,11,7,k);
          for(let x of [-1,1]){L(11,11,11+7*x,5,h,2);L(11,11,11+7*x,17,i,2)}
          R(1,10,21,2,l);R(11,2,1,18,i);D(11,11,4,g);D(11,10,3,e);D(11,10,2,b);P(11,10,w);
          R(4,3,4,1,l);R(14,3,4,1,l);R(9,19,6,1,d);break;
        case 14:
          D(12,11,10,'#a24442');D(11,10,9,'#e56242');D(10,9,7,'#ff9360');
          R(5,5,9,1,'#ffcc95');D(15,9,5,'#c6513b',1);D(6,12,4,'#e56242',1);
          R(4,8,1,12,h);R(5,8,4,2,e);dome(14,16,6);box(3,15,7,6,h,l);R(4,17,5,2,b);foot();break;
        default:rocket(11,2);flame(11,17,6);
      }
    }
    const data=c.toDataURL('image/png');
    cache.set(key,data);
    return data;
  };
})();

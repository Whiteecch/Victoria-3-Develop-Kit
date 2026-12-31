'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,q=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[q]));
const P={
 search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zm-1.6 4.7 5.3 5.3',
 download:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',undo:'M4 10h10a6 6 0 0 1 6 6v3M4 10l5-5m-5 5 5 5',redo:'M20 10H10a6 6 0 0 0-6 6v3m16-9-5-5m5 5-5 5',
 box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5m-20 4 10 5 10-5',
 fold:'M6 8l6-5 6 5M6 16l6 5 6-5',panel:'M3 4h18v16H3zM9 4v16',left:'M20 12H4m7-7-7 7 7 7',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
 flask:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',plant:'M3 21V4h4l1 9 6-4v4l7-4v12H3zM7 17h1m4 0h1m4 0h1',
 people:'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM2 20v-2q0-5 8-5t8 5v2M17 4q5 3 0 6m2 4q3 1 3 5',
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',
 world:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM3 12h18M12 3c6 4 6 14 0 18-6-4-6-14 0-18',
 law:'M3 20h18M4 17h16M6 17v-7m6 7v-7m6 7v-7M2 8l10-5 10 5H2Z',
 graph:'M9 3h6v5H9zM2 16h6v5H2zm14 0h6v5h-6zM12 8v4m-7 4v-4h14v4',
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z',book:'M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15',
 file:'M5 2h9l5 5v15H5zM14 2v6h5m-10 5h6m-6 4h4',settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 4h4v4H7zm7 6h4v4h-4zm-7 6h4v4H7z',
 screen:'M3 4h18v13H3zM9 21h6m-3-4v4',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 grid:'M3 4h18v16H3zM3 9h18M3 14h18M9 4v16',plus:'M12 5v14M5 12h14',link:'M9 15l6-6M8 11l-3 3a4 4 0 1 0 5 6l4-4m2-3 3-3a4 4 0 1 0-5-6l-4 4',
 steel:'M4 4h16v3h-6v10h6v3H4v-3h6V7H4z',batteries:'M3 6h16v12H3zM22 10v4M6 12h3m3 0h4m-2-2v4',
 engines:'M5 9h3l2-3h5l2 3h2v9H5zm0 4H2m0-3v6m17-5h3v6h-3M9 3h6m-3 0v3',
 wood:'M3 15C3 7 11 7 11 15S3 23 3 15zM5.5 15c0-3 3-3 3 0s-3 3-3 0zm0-5 10-7c5-2 8 7 4 10l-10 7',
 copperwires:'M4 6h13m-13 12h13M5 4v16M17 4v16M8 7v10m3-10v10m3-10v10m3-6h3q2 0 2 2v2',
 electricity:'M14 2 4 14h7l-1 8 10-13h-7z',global_electricity:'m6 21 6-18 6 18M5 8h14M3 13h18M7 18l9-5m1 5-9-5',
 worker:'M4 12h16M5 11a7 7 0 0 1 14 0M10 4v5m4-5v5M7 14q5 7 10 0M4 22q1-4 8-4t8 4',
 engineers:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-3q0-5 8-5t8 5v3M9 14l3 6 3-6',
 machinists:'m4 17 8-8a6 6 0 0 1 7-7l-4 4 3 3 4-4a6 6 0 0 1-8 7l-7 8q-5 2-3-3',
 switch:'M3 8h17l-5-5m6 13H4l5 5',open:'M14 3h7v7m0-7-11 11m9 0v6H4V5h6',ok:'M5 12l5 5 9-10',saved:'M7 18H6a4 4 0 0 1-1-8 7 7 0 0 1 13-1 5 5 0 0 1 0 9h-1m-8-4 2 2 5-5',x:'M6 6l12 12M18 6 6 18',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM12 11v5M12 7v.4',
 arrow:'M3 12h17m-6-6 6 6-6 6',pin:'M6 4h12l-2 8 3 3H5l3-3zM12 15v7',check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM8 12l3 3 5-6'
};
const icons='flask box people plant map world law graph link shield file settings screen book'.split(' ');
const ic=k=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]||P.box}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(e=>{e.insertAdjacentHTML('afterbegin',ic(e.dataset.icon));if(e.title)e.setAttribute('aria-label',e.title)});

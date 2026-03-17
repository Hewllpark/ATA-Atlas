/**
 * app.js — MRO Component Explorer
 * Main application logic: data loading, rendering, zoom/pan, panels, mobile bottom sheet
 */
"use strict";

// ── DATA (loaded via fetch) ──────────────────────────────
let DB = {};
let ZONES = {};
let SCHEMATICS = {};
let SOFTWARE_ATA = new Set();

// ── STATE ─────────────────────────────────────────────────
let ac = 'a320', view = 'side', ata = null;
let sc = 1, tx = 0, ty = 0, drag = false, ds = {x:0,y:0}, ot = 0, ou = 0;

const isMobile = () => window.innerWidth <= 768;

// ── DATA LOADING ─────────────────────────────────────────
async function loadData() {
  const [a320Res, b737Res, metaRes, zonesRes, schemRes] = await Promise.all([
    fetch('data/a320.json'),
    fetch('data/b737.json'),
    fetch('data/meta.json'),
    fetch('data/zones.json'),
    fetch('data/schematics.json')
  ]);
  DB = {
    a320: await a320Res.json(),
    b737: await b737Res.json()
  };
  const meta = await metaRes.json();
  ZONES = await zonesRes.json();
  SCHEMATICS = await schemRes.json();

  if (meta.software_ata) {
    SOFTWARE_ATA = new Set(meta.software_ata);
  }
}

// ── SVG MAP ──────────────────────────────────────────────
const SVGS = {
  a320: { side: null, top: null, front: null },
  b737: { side: null, top: null, front: null }
};

function initSVGs() {
  SVGS.a320.side  = AIRCRAFT_SVG.a320.side;
  SVGS.a320.top   = AIRCRAFT_SVG.a320.top;
  SVGS.a320.front = AIRCRAFT_SVG.a320.front;
  SVGS.b737.side  = AIRCRAFT_SVG.b737.side;
  SVGS.b737.top   = AIRCRAFT_SVG.b737.top;
  SVGS.b737.front = AIRCRAFT_SVG.b737.front;
}

// ── ZOOM / PAN ───────────────────────────────────────────
function applyT() {
  const w = document.getElementById('cwrap');
  const r = w.getBoundingClientRect();
  document.getElementById('cinner').style.transform =
    `translate(${r.width/2+tx}px,${r.height/2+ty}px) scale(${sc}) translate(-50%,-50%)`;
}

function resetT() { sc=1; tx=0; ty=0; applyT(); }

function initZP() {
  const w = document.getElementById('cwrap');
  w.addEventListener('wheel', e => {
    e.preventDefault();
    sc = Math.min(Math.max(sc * (e.deltaY > 0 ? .94 : 1.06), .45), 4.5);
    applyT();
  }, {passive:false});
  w.addEventListener('mousedown', e => { drag=true; ds={x:e.clientX,y:e.clientY}; ot=tx; ou=ty; });
  window.addEventListener('mousemove', e => { if(!drag)return; tx=ot+(e.clientX-ds.x)*0.45; ty=ou+(e.clientY-ds.y)*0.45; applyT(); });
  window.addEventListener('mouseup', () => { drag=false; });
  document.addEventListener('keydown', e => { if(e.key==='r'||e.key==='R') resetT(); });
}

// ── RENDER ────────────────────────────────────────────────
function renderAircraft() {
  const cfg = SVGS[ac] && SVGS[ac][view] ? SVGS[ac][view] : SVGS.a320.side;
  const [vx,vy,vw,vh] = cfg.vb.split(' ').map(Number);
  const iScale = cfg.imgScale || 1;
  const ix = vw * (1 - iScale) / 2;
  const iy = vh * (1 - iScale) / 2 + (cfg.imgOffsetY || 0);
  const iw = vw * iScale;
  const ih = vh * iScale;
  const morphOp = cfg.morph || 'erode';
  const morphR  = cfg.morphR || 0.8;

  document.getElementById('cinner').innerHTML =
    `<svg viewBox="${cfg.vb}" xmlns="http://www.w3.org/2000/svg"
          style="width:100%;height:100%;position:absolute;top:0;left:0;">
       <defs>
         <filter id="zg" x="-30%" y="-30%" width="160%" height="160%">
           <feGaussianBlur stdDeviation="7" result="b"/>
           <feComposite in="b" in2="SourceGraphic" operator="over"/>
         </filter>
         <filter id="cyan" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
           <feMorphology operator="${morphOp}" radius="${morphR}" result="thin"/>
           <feColorMatrix in="thin" type="matrix" values="
             0 0 0 0 0
             0 0 0 0 0.831
             0 0 0 0 1
             0 0 0 1 0"/>
         </filter>
       </defs>
       <image href="${cfg.img}" x="${ix}" y="${iy}" width="${iw}" height="${ih}"
              preserveAspectRatio="none" filter="url(#cyan)"/>
       <g id="dynamicOverlay" transform="translate(${ix},${iy}) scale(${iScale})" style="transition:opacity .28s"></g>
     </svg>`;
  applyT();
  if (ata) applyOverlay();
}

// ── OVERLAYS ──────────────────────────────────────────────
function buildShape(s, base, glow) {
  if (s.T==='e') return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" ${base}/><ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" ${glow}/>`;
  if (s.T==='r') return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r||2}" ${base}/><rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r||2}" ${glow}/>`;
  if (s.T==='p') return `<path d="${s.d}" ${base}/><path d="${s.d}" ${glow}/>`;
  return '';
}

function applyOverlay() {
  const ov = document.getElementById('dynamicOverlay');
  if (!ov) return;
  if (SOFTWARE_ATA.has(ata)) { ov.innerHTML=''; return; }
  const acZ = ZONES[ac] || ZONES.a320;
  const vZ  = acZ[view] || acZ.side || {};
  const cfg = vZ[ata];
  if (!cfg) { ov.innerHTML=''; return; }
  const base = `fill="${cfg.c}" fill-opacity="0.16" stroke="${cfg.c}" stroke-width="1.5" stroke-dasharray="6 3"`;
  const glow = `fill="${cfg.c}" fill-opacity="0.05" stroke="none" filter="url(#zg)"`;
  let html = '';

  // Zone shapes
  if (cfg.t==='z' && cfg.s) {
    html += cfg.s.map(s => buildShape(s, base, glow)).join('');
  }

  // Dots
  const dots = cfg.dots || (cfg.t==='d' ? cfg.dots : null);
  if (dots) {
    html += dots.map((d, i) => {
      const dl = (i * 0.32) % 2.6;
      const p = d.p || 'a';
      const off = d.o || 18;
      let lx=d.x, ly=d.y-off, anc='middle', lnX2=d.x, lnY2=d.y-7;
      if(p==='b')  { ly=d.y+off+2; lnY2=d.y+7; }
      if(p==='l')  { lx=d.x-off; ly=d.y+3; anc='end';   lnX2=d.x-6; lnY2=d.y; }
      if(p==='r')  { lx=d.x+off; ly=d.y+3; anc='start'; lnX2=d.x+6; lnY2=d.y; }
      if(p==='al') { lx=d.x-off*0.7; ly=d.y-off*0.7; anc='end';   lnX2=d.x-5; lnY2=d.y-5; }
      if(p==='ar') { lx=d.x+off*0.7; ly=d.y-off*0.7; anc='start'; lnX2=d.x+5; lnY2=d.y-5; }
      if(p==='bl') { lx=d.x-off*0.7; ly=d.y+off*0.7+2; anc='end';   lnX2=d.x-5; lnY2=d.y+5; }
      if(p==='br') { lx=d.x+off*0.7; ly=d.y+off*0.7+2; anc='start'; lnX2=d.x+5; lnY2=d.y+5; }
      const hasLabel = d.l && d.l.trim() !== '';
      const labelMarkup = hasLabel ? `
      <line x1="${d.x}" y1="${d.y}" x2="${lnX2}" y2="${lnY2}" stroke="${cfg.c}" stroke-width="0.5" class="dot-label-el"/>
      <text x="${lx}" y="${ly}" text-anchor="${anc}" fill="${cfg.c}" font-family="Share Tech Mono,monospace" font-size="7.5" paint-order="stroke" stroke="#080c14" stroke-width="3" stroke-linejoin="round" class="dot-label-el">${d.l}</text>` : '';
      return `<g class="dot-group" style="cursor:pointer">
      <circle cx="${d.x}" cy="${d.y}" r="22" fill="transparent" class="dot-hitarea"/>
      <circle cx="${d.x}" cy="${d.y}" r="16" fill="${cfg.c}" fill-opacity="0.04">
        <animate attributeName="r" values="10;18;10" dur="2.6s" begin="${dl}s" repeatCount="indefinite"/>
      </circle>
      <circle cx="${d.x}" cy="${d.y}" r="5" fill="${cfg.c}" fill-opacity="0.8">
        <animate attributeName="r" values="3.5;6;3.5" dur="2.6s" begin="${dl}s" repeatCount="indefinite"/>
      </circle>
      <circle cx="${d.x}" cy="${d.y}" r="2.5" fill="${cfg.c}"/>${labelMarkup}
      </g>`;
    }).join('');
  }
  ov.innerHTML = html;
}

// ── SCHEMATICS ────────────────────────────────────────────
function toggleSchem() {
  const isSoft = ata && SOFTWARE_ATA.has(ata);
  const sl = document.getElementById('schem');
  const cw = document.getElementById('cwrap');
  if (isSoft) {
    const s = SCHEMATICS[ata];
    if (!s) { sl.classList.remove('on'); cw.style.opacity='1'; return; }
    const ln = s.lines.map(l => `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="#1a3e5a" stroke-width="1.4" stroke-dasharray="4 3"/>`).join('');
    const nd = s.nodes.map(n => `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="2" fill="#0b1826" stroke="#00d4ff" stroke-width="0.7" stroke-opacity=".42"/>
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="2" fill="#00d4ff" fill-opacity=".22"/>
      <text x="${n.x+n.w/2}" y="${n.y+14}" text-anchor="middle" fill="#00d4ff" font-family="Share Tech Mono,monospace" font-size="10.5" font-weight="bold">${n.l}</text>
      <text x="${n.x+n.w/2}" y="${n.y+26}" text-anchor="middle" fill="#3a6080" font-family="Share Tech Mono,monospace" font-size="7.5">${n.s}</text>`).join('');
    document.getElementById('schemSVG').innerHTML =
      `<rect x="8" y="8" width="704" height="244" rx="4" fill="#080c14" stroke="#1e2d45" stroke-width="1"/>
       <text x="360" y="26" text-anchor="middle" fill="#1e4060" font-family="Share Tech Mono,monospace" font-size="9.5" letter-spacing=".2em">${s.title}</text>
       <g transform="translate(0,8)">${ln}${nd}</g>`;
    sl.classList.add('on');
    cw.style.opacity = '.12';
  } else {
    sl.classList.remove('on');
    cw.style.opacity = '1';
  }
}

// ── SWITCH ────────────────────────────────────────────────
function switchAC(newAC, btn) {
  if (ac === newAC) return;
  ac = newAC;
  document.querySelectorAll('header .tab').forEach(t => t.classList.remove('on'));
  btn.classList.add('on');
  document.getElementById('aclbl').textContent = ac==='a320' ? 'AIRBUS' : 'BOEING';
  resetT(); renderAircraft(); toggleSchem();
  // Refresh panel data if ATA is selected
  if (ata) {
    if (isMobile()) {
      const el = document.querySelector(`.bs-ata-item[data-ata="${ata}"]`);
      bsSelectATA(ata, el);
    } else {
      fillPanel(ata);
    }
  }
}

function switchView(newV, btn) {
  if (view === newV) return;
  view = newV;
  document.querySelectorAll('.vctrl .tab').forEach(t => t.classList.remove('on'));
  btn.classList.add('on');
  resetT(); renderAircraft(); toggleSchem();
}

function selATA(el, code) {
  document.querySelectorAll('.ata-item').forEach(i => i.classList.remove('on'));
  el.classList.add('on');
  el.scrollIntoView({block:'nearest', behavior:'smooth'});
  ata = code;
  applyOverlay(); toggleSchem(); fillPanel(code);
}

// ── PANEL ─────────────────────────────────────────────────
function computeYears(ads) {
  const counts = {};
  for (let y = 2020; y <= 2024; y++) counts[y] = 0;
  if (ads) {
    ads.forEach(ad => {
      const year = parseInt(ad.dt);
      if (year >= 2020 && year <= 2024) counts[year]++;
    });
  }
  return [counts[2020], counts[2021], counts[2022], counts[2023], counts[2024]];
}

const YRS = ['2020','2021','2022','2023','2024'];

function renderTags(tags) {
  return tags.map(t => {
    const name = typeof t === 'string' ? t : t.name;
    const isLR = typeof t === 'object' && t.lr;
    return `<span class="tag ${isLR ? 'hl' : ''}">${name}</span>`;
  }).join('');
}

const NO_AD_MSG = 'No ADs were issued for this system during the 2020–2025 period.';

function fillPanel(code) {
  const d = (DB[ac] || DB.a320)[code];
  if (!d) return;
  const hasAds = d.ads && d.ads.length > 0;
  const years = computeYears(d.ads);
  const mx = Math.max(...years, 1);

  document.getElementById('pempty').style.display = 'none';
  document.getElementById('pcon').classList.add('on');
  document.getElementById('pbadge').textContent = `ATA ${code} · ${ac==='a320'?'A320neo':'B737-800'}`;
  document.getElementById('ptit').textContent = d.title;
  document.getElementById('psub2').textContent = d.sub;
  document.getElementById('pdesc').textContent = d.desc;
  document.getElementById('pshop').textContent = d.shop;
  document.getElementById('pint').textContent = d.int;
  document.getElementById('pprice').textContent = d.price;
  document.getElementById('pad').textContent = d.ad;

  if (hasAds) {
    document.getElementById('pchart').innerHTML = years.map((v,i) =>
      `<div class="cr"><div class="cl">${YRS[i]}</div><div class="cbg"><div class="cf" style="width:${(v/mx)*100}%"></div></div><div class="cv">${v}</div></div>`
    ).join('');
    document.getElementById('pads').innerHTML = d.ads.map(a =>
      `<div class="aditem"><div class="adid">${a.id}</div><div class="addesc">${a.d}</div><div class="addt">${a.dt}</div></div>`
    ).join('');
    document.getElementById('pads-sec').style.display = '';
  } else {
    document.getElementById('pchart').innerHTML = `<div class="no-ad-msg">${NO_AD_MSG}</div>`;
    document.getElementById('pads').innerHTML = '';
    document.getElementById('pads-sec').style.display = 'none';
  }
  document.getElementById('ptags').innerHTML = renderTags(d.tags);
}

// ── SIDEBAR / PANEL TOGGLE ───────────────────────────────
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const btn = document.getElementById('togSB');
  sb.classList.toggle('collapsed');
  btn.innerHTML = sb.classList.contains('collapsed') ? '&#9654;' : '&#9664;';
}

function togglePanel() {
  const pn = document.getElementById('panel');
  const btn = document.getElementById('togPN');
  pn.classList.toggle('collapsed');
  btn.innerHTML = pn.classList.contains('collapsed') ? '&#9664;' : '&#9654;';
}

// ── COORDINATE PICKER (press D to toggle) ─────────────────
let debugMode = false;
let debugEl = null;
document.addEventListener('keydown', e => {
  if (e.key==='d' || e.key==='D') {
    if (e.target.tagName==='INPUT' || e.target.tagName==='TEXTAREA') return;
    debugMode = !debugMode;
    if (!debugEl) {
      debugEl = document.createElement('div');
      debugEl.style.cssText = 'position:fixed;top:50px;right:340px;background:#0b1826;border:1px solid #00d4ff;padding:8px 14px;font:12px "Share Tech Mono",monospace;color:#00d4ff;z-index:9999;pointer-events:none;display:none;';
      document.body.appendChild(debugEl);
    }
    debugEl.style.display = debugMode ? 'block' : 'none';
    document.getElementById('cwrap').style.cursor = debugMode ? 'crosshair' : 'grab';
  }
});
document.getElementById('cwrap').addEventListener('mousemove', e => {
  if (!debugMode) return;
  const svg = document.querySelector('#cinner svg');
  if (!svg) return;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const svgP = pt.matrixTransform(svg.getScreenCTM().inverse());
  debugEl.textContent = `SVG: x=${Math.round(svgP.x)}, y=${Math.round(svgP.y)}  |  AC=${ac} VIEW=${view}`;
});
document.getElementById('cwrap').addEventListener('click', e => {
  if (!debugMode) return;
  e.stopPropagation();
  const svg = document.querySelector('#cinner svg');
  if (!svg) return;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const svgP = pt.matrixTransform(svg.getScreenCTM().inverse());
  const coord = `{"x":${Math.round(svgP.x)},"y":${Math.round(svgP.y)},"l":"LABEL","p":"a"}`;
  navigator.clipboard.writeText(coord).then(() => {
    debugEl.textContent = 'COPIED! ' + coord;
  });
  console.log('COORD:', coord);
});

// ── MOBILE BOTTOM SHEET ──────────────────────────────────
function initBottomSheet() {
  if (!isMobile()) return;
  const bs = document.getElementById('bsheet');
  const handle = document.getElementById('bsHandle');
  const pullHint = document.getElementById('bsPullHint');
  populateBsAta();

  let startY=0, startTranslate=0, sheetH=0, isDragging=false;
  let hintHidden = false;

  function hidePullHint() {
    if (!hintHidden && pullHint) {
      pullHint.classList.add('hidden');
      hintHidden = true;
    }
  }

  function getTranslateY() {
    const m = new DOMMatrix(getComputedStyle(bs).transform);
    return m.m42;
  }

  handle.addEventListener('touchstart', e => {
    isDragging = true;
    bs.classList.add('dragging');
    startY = e.touches[0].clientY;
    startTranslate = getTranslateY();
    sheetH = bs.offsetHeight;
    hidePullHint();
  }, {passive:true});

  document.addEventListener('touchmove', e => {
    if (!isDragging) return;
    const dy = e.touches[0].clientY - startY;
    const newY = Math.max(0, startTranslate + dy);
    bs.style.transform = `translateY(${newY}px)`;
  }, {passive:true});

  document.addEventListener('touchend', () => {
    if (!isDragging) return;
    isDragging = false;
    bs.classList.remove('dragging');
    const curY = getTranslateY();
    sheetH = bs.offsetHeight;
    const ratio = curY / sheetH;
    bs.style.transform = '';
    bs.classList.remove('snap-full', 'snap-list');
    if (ratio < 0.3) bs.classList.add('snap-full');
    else if (ratio < 0.7) bs.classList.add('snap-list');
  });

  handle.addEventListener('click', () => {
    hidePullHint();
    if (bs.classList.contains('snap-full')) {
      bs.classList.remove('snap-full');
      bs.classList.add('snap-list');
    } else if (bs.classList.contains('snap-list')) {
      bs.classList.remove('snap-list');
    } else {
      bs.classList.add('snap-list');
    }
  });
}

function populateBsAta() {
  const list = document.getElementById('bsAtaList');
  const items = document.querySelectorAll('.ata-item');
  let html = '';
  items.forEach(item => {
    const code = item.getAttribute('onclick').match(/'(\d+)'/)[1];
    const num = item.querySelector('.ata-num').textContent;
    const name = item.textContent.replace(num, '').trim();
    html += `<li class="bs-ata-item" data-ata="${code}" onclick="bsSelectATA('${code}',this)">
      <span class="bs-ata-num">${num}</span>
      <span class="bs-ata-name">${name}</span>
      <span class="bs-ata-arrow">▸</span>
    </li>`;
  });
  list.innerHTML = html;
}

function bsSelectATA(code, el) {
  document.querySelectorAll('.bs-ata-item').forEach(i => i.classList.remove('on'));
  if (el) el.classList.add('on');
  ata = code;
  applyOverlay(); toggleSchem();

  const d = (DB[ac] || DB.a320)[code];
  if (!d) return;
  const hasAds = d.ads && d.ads.length > 0;
  const years = computeYears(d.ads);
  const mx = Math.max(...years, 1);

  const adFreqHtml = hasAds
    ? years.map((v,i) => `<div class="cr"><div class="cl">${YRS[i]}</div><div class="cbg"><div class="cf" style="width:${(v/mx)*100}%"></div></div><div class="cv">${v}</div></div>`).join('')
    : `<div class="no-ad-msg">${NO_AD_MSG}</div>`;
  const adListHtml = hasAds
    ? d.ads.map(a => `<div class="aditem"><div class="adid">${a.id}</div><div class="addesc">${a.d}</div><div class="addt">${a.dt}</div></div>`).join('')
    : '';

  const bsPanel = document.getElementById('bsPanel');
  bsPanel.innerHTML = `
    <div class="phd">
      <div class="pbadge">ATA ${code} · ${ac==='a320'?'A320neo':'B737-800'}</div>
      <div class="ptit">${d.title}</div>
      <div class="psub2">${d.sub}</div>
    </div>
    <div class="psec"><div class="psec-t">Overview</div>
      <div class="pdesc">${d.desc}</div></div>
    <div class="psec"><div class="psec-t">At a Glance</div>
      <div class="sgrid">
        <div class="sbox"><div class="sval">${d.shop}</div><div class="slbl2">Shop</div></div>
        <div class="sbox"><div class="sval">${d.int}</div><div class="slbl2">Maint. Basis</div></div>
        <div class="sbox"><div class="sval">${d.price}</div><div class="slbl2">Cost Tier</div></div>
        <div class="sbox"><div class="sval">${d.ad}</div><div class="slbl2">Est. ADs</div></div>
      </div></div>
    <div class="psec"><div class="psec-t">AD Frequency</div>
      <div class="mchart">${adFreqHtml}</div></div>
    ${hasAds ? `<div class="psec"><div class="psec-t">Sample ADs</div>
      <div class="adlist">${adListHtml}</div></div>` : ''}
    <div class="psec"><div class="psec-t">Key LRU / Components</div>
      <div class="taglist">${renderTags(d.tags)}</div></div>
  `;
  document.getElementById('bsAtaList').style.display = 'none';
  bsPanel.classList.add('on');
  document.getElementById('bsBack').classList.add('show');
  document.getElementById('bsTitle').textContent = `ATA ${code} · ${d.title}`;
  const bs = document.getElementById('bsheet');
  bs.classList.remove('snap-full');
  bs.classList.add('snap-list');
  document.getElementById('bsBody').scrollTop = 0;
}

function bsShowList() {
  document.getElementById('bsAtaList').style.display = '';
  document.getElementById('bsPanel').classList.remove('on');
  document.getElementById('bsPanel').innerHTML = '';
  document.getElementById('bsBack').classList.remove('show');
  document.getElementById('bsTitle').textContent = 'ATA Chapters';
}

// ── MOBILE TOUCH ZOOM/PAN ────────────────────────────────
function initTouchZP() {
  if (!isMobile()) return;
  const w = document.getElementById('cwrap');
  let lastDist = 0, touchDrag = false, tds = {x:0,y:0}, tot=0, tou=0;
  let lastTapTime = 0;

  w.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      lastDist = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY);
    } else if (e.touches.length === 1) {
      touchDrag = true;
      tds = {x:e.touches[0].clientX, y:e.touches[0].clientY};
      tot = tx; tou = ty;
    }
  }, {passive:true});

  w.addEventListener('touchmove', e => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const dist = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY);
      sc = Math.min(Math.max(sc * (dist / lastDist), 0.45), 4.5);
      lastDist = dist;
      applyT();
    } else if (e.touches.length === 1 && touchDrag) {
      tx = tot + (e.touches[0].clientX - tds.x) * 0.45;
      ty = tou + (e.touches[0].clientY - tds.y) * 0.45;
      applyT();
    }
  }, {passive:false});

  w.addEventListener('touchend', e => {
    // Double-tap to reset view
    if (e.changedTouches.length === 1) {
      const now = Date.now();
      const dx = Math.abs(e.changedTouches[0].clientX - tds.x);
      const dy = Math.abs(e.changedTouches[0].clientY - tds.y);
      if (dx < 10 && dy < 10 && now - lastTapTime < 350) {
        resetT();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    }
    touchDrag = false; lastDist = 0;
  }, {passive:true});
}

// ── INIT ──────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initSVGs();
  renderAircraft();
  initZP();
  initTouchZP();
  initBottomSheet();
  applyT();
});

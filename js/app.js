/* 看见海南 H5 — 交互逻辑（无框架） */
'use strict';
const $ = s => document.querySelector(s);
const SVGNS = 'http://www.w3.org/2000/svg';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

let POINTS = [], MAPD = null, CONTENT = null;
const CHS = [
  { key: 'all', name: '全部' },
  { key: 'ch1', name: '山海' },
  { key: 'ch2', name: '文脉' },
  { key: 'ch3', name: '目的地' },
  { key: 'ch4', name: '活力' },
];
let curFilter = 'all';

function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function svgEl(tag, attrs) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

/* ================= 初始化 ================= */
async function init() {
  try {
    const [pts, map, content] = await Promise.all([
      fetch('data/points.json').then(r => r.json()),
      fetch('data/map.json').then(r => r.json()),
      fetch('data/content.json').then(r => r.json()),
    ]);
    POINTS = pts; MAPD = map; CONTENT = content;
  } catch (e) {
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:20px;text-align:center">数据加载失败，请刷新重试</p>');
    return;
  }
  renderMap();
  renderChips();
  renderList();
  renderChapters();
  renderWorks();
  renderQuiz();
  renderSources();
  renderFooter();
  bindSheet();
  bindViewer();
  bindCountUp();
  qaHooks();
}

/* ================= 2. 地图 ================= */
function renderMap() {
  const svg = $('#island');
  svg.setAttribute('viewBox', `0 0 ${MAPD.vb[0]} ${MAPD.vb[1]}`);
  svg.appendChild(svgEl('path', { d: MAPD.path, 'class': 'land' }));
  const g = svgEl('g', {});
  for (const p of POINTS) {
    const m = svgEl('g', { 'class': 'mk', 'data-ch': p.ch, 'data-n': p.n });
    if (p.off > 3) {
      m.appendChild(svgEl('line', {
        'class': 'leader', x1: p.tx, y1: p.ty, x2: p.dx, y2: p.dy }));
    }
    m.appendChild(svgEl('circle', {
      'class': 'hit', cx: p.dx, cy: p.dy, r: 30,
      fill: '#000', fillOpacity: '0' }));
    m.appendChild(svgEl('circle', {
      'class': 'dot', cx: p.dx, cy: p.dy, r: 18, fill: p.color }));
    const t = svgEl('text', {
      'class': 'num', x: p.dx, y: p.dy + 6 });
    t.textContent = p.n;
    m.appendChild(t);
    m.addEventListener('click', () => openSheet(p));
    g.appendChild(m);
  }
  svg.appendChild(g);
}

function renderChips() {
  const box = $('#chips');
  box.innerHTML = '';
  for (const c of CHS) {
    const cnt = c.key === 'all' ? POINTS.length
      : POINTS.filter(p => p.ch === c.key).length;
    if (cnt === 0) continue;
    const b = document.createElement('button');
    b.className = 'chip' + (c.key === curFilter ? ' on' : '');
    b.type = 'button';
    b.innerHTML = `${esc(c.name)}<span class="cnt">${cnt}</span>`;
    b.addEventListener('click', () => {
      curFilter = c.key;
      box.querySelectorAll('.chip').forEach((x, i) =>
        x.classList.toggle('on', CHS[i].key === curFilter));
      applyFilter();
    });
    box.appendChild(b);
  }
}

function applyFilter() {
  const show = p => curFilter === 'all' || p.ch === curFilter;
  document.querySelectorAll('#island .mk').forEach(m => {
    const p = POINTS.find(x => x.n === +m.dataset.n);
    m.classList.toggle('hide', !show(p));
  });
  document.querySelectorAll('#plist li[data-n]').forEach(li => {
    const p = POINTS.find(x => x.n === +li.dataset.n);
    li.style.display = show(p) ? '' : 'none';
  });
  const empty = $('#plistEmpty');
  const cnt = POINTS.filter(show).length;
  if (empty) empty.hidden = cnt > 0;
  if (cnt === 0) {
    $('#mapNote').textContent = '该章节暂无地图点位';
  } else {
    $('#mapNote').textContent = `点位为示意定位 · 共 ${cnt} 个资源点位`;
  }
}

function renderList() {
  const ol = $('#plist');
  ol.innerHTML = '';
  for (const p of POINTS) {
    const li = document.createElement('li');
    li.dataset.n = p.n;
    li.innerHTML =
      `<button type="button" class="prow">` +
      `<span class="pn" style="background:${p.color}">${p.n}</span>` +
      `<span class="nm">${esc(p.name)}</span>` +
      `<span class="ch">${esc(p.chName)}</span></button>`;
    li.querySelector('button').addEventListener('click', () => openSheet(p));
    ol.appendChild(li);
  }
  const e = document.createElement('li');
  e.id = 'plistEmpty';
  e.className = 'plist-empty';
  e.hidden = true;
  e.textContent = '该章节暂无地图点位';
  ol.appendChild(e);
  applyFilter();
}

/* ================= 点位底部弹层 ================= */
let sheetP = null;
function openSheet(p) {
  sheetP = p;
  $('#sNo').textContent = p.n;
  $('#sNo').style.background = p.color;
  $('#sName').textContent = p.name;
  $('#sCh').textContent = p.chName;
  const dl = $('#sFields');
  dl.innerHTML = '';
  if (p.fields.length) {
    for (const [k, v] of p.fields) {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    }
  } else {
    const dd = document.createElement('dd');
    dd.textContent = '暂无更多信息';
    dl.appendChild(dd);
  }
  $('#sheetMask').hidden = false;
  $('#sheet').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  sheetP = null;
  $('#sheetMask').hidden = true;
  $('#sheet').hidden = true;
  document.body.style.overflow = '';
}
function bindSheet() {
  $('#sheetMask').addEventListener('click', closeSheet);
  $('#sClose').addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSheet(); closeViewer(); }
  });
}

/* ================= 3. 章节卡 ================= */
function parseNum(s) {
  const m = String(s).match(/^([^0-9]*)([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!m) return null;
  const pre = m[1] || '';
  const raw = m[2].replace(/,/g, '');
  const dec = (raw.split('.')[1] || '').length;
  return { pre, val: parseFloat(raw), dec };
}
function fmtNum(v, dec) {
  return v.toLocaleString('en-US',
    { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function countUp(el) {
  const info = parseNum(el.dataset.num);
  if (!info) { el.textContent = el.dataset.num; return; }
  if (RM) { el.textContent = info.pre + fmtNum(info.val, info.dec); return; }
  const t0 = performance.now(), dur = 900;
  (function step(t) {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = info.pre + fmtNum(info.val * e, info.dec);
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
function bindCountUp() {
  const nums = document.querySelectorAll('.metric .num');
  if (RM || !('IntersectionObserver' in window)) {
    nums.forEach(countUp); return;
  }
  const io = new IntersectionObserver(es => {
    es.forEach(en => {
      if (en.isIntersecting) { countUp(en.target); io.unobserve(en.target); }
    });
  }, { threshold: 0.4 });
  nums.forEach(n => io.observe(n));
}

function barChartSVG(ch) {
  const c = ch.chart, W = 320, H = 150, base = H - 34;
  const max = Math.max(...c.values);
  const bw = 58, gap = (W - 40 - bw * c.values.length) /
    (c.values.length - 1);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  c.values.forEach((v, i) => {
    const h = (v / max) * (base - 30);
    const x = 20 + i * (bw + gap), y = base - h;
    s += `<rect class="bar" x="${x}" y="${y}" width="${bw}" height="${h.toFixed(1)}" rx="6"/>`;
    s += `<text class="bval" x="${x + bw / 2}" y="${(y - 6).toFixed(1)}">${v.toFixed(1)}</text>`;
    s += `<text class="blab" x="${x + bw / 2}" y="${base + 18}">${c.labels[i]}</text>`;
  });
  s += `<text class="blab" x="8" y="14" text-anchor="start">${esc(c.title)}（${esc(c.unit)}人次）</text>`;
  return s + '</svg>';
}

function renderChapters() {
  const box = $('#chCards');
  box.innerHTML = '';
  for (const ch of CONTENT.chapters) {
    const art = document.createElement('article');
    art.className = 'chcard';
    art.style.setProperty('--c', ch.color);
    art.innerHTML =
      `<img class="chimg" src="${ch.img}" alt="${esc(ch.name)} 插画" loading="lazy">` +
      `<div class="chbody">` +
      `<div class="ch-head"><h3>${esc(ch.name)}</h3>` +
      `<span class="en" style="color:${ch.color}">${esc(ch.en)}</span></div>` +
      `<div class="bar" style="background:${ch.color}"></div>` +
      `<div class="metrics">` + ch.metrics.map(m =>
        `<div class="metric"><span class="num" data-num="${esc(m.n)}">${esc(m.n)}</span>` +
        `<span class="lab">${esc(m.label)}</span></div>`).join('') +
      `</div>` +
      `<div class="ch-extra"><ul>${ch.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` +
      (ch.chart ? `<p class="chart-cap">近三年游客接待量</p>${barChartSVG(ch)}` : '') +
      `</div>` +
      `<button type="button" class="ch-more">展开详情</button>` +
      `</div>`;
    art.addEventListener('click', () => {
      art.classList.toggle('open');
      art.querySelector('.ch-more').textContent =
        art.classList.contains('open') ? '收起详情' : '展开详情';
    });
    box.appendChild(art);
  }
}

/* ================= 4. 作品 ================= */
function renderWorks() {
  $('#longNote').textContent = CONTENT.longNote || '';
  const w = $('#longwrap');
  w.innerHTML = '';
  for (const src of CONTENT.longSegs || []) {
    const img = document.createElement('img');
    img.className = 'seg';
    img.loading = 'lazy';
    img.src = src;
    img.alt = '长图分段';
    img.addEventListener('click', () => openViewer(src));
    w.appendChild(img);
  }
}
let viewerSrc = null;
function openViewer(src) {
  viewerSrc = src;
  $('#viewerImg').src = src;
  $('#viewer').hidden = false;
  $('#viewer').classList.remove('zoom');
  document.body.style.overflow = 'hidden';
}
function closeViewer() {
  $('#viewer').hidden = true;
  document.body.style.overflow = '';
}
function bindViewer() {
  $('#viewer').addEventListener('click', e => {
    if (e.target === $('#viewer') || e.target.id === 'viewerClose') {
      closeViewer();
    }
  });
  $('#viewerImg').addEventListener('click', () =>
    $('#viewer').classList.toggle('zoom'));
}

/* ================= 5. 测验 ================= */
const QUIZ = [
  { q: '海南岛海岸线约多长？',
    opts: ['988.2 公里', '1,944 公里', '3,390 公里', '68 公里'], a: 1,
    e: '海南岛海岸线 1,944 公里，有大小海湾 68 处。' },
  { q: '海南热带雨林国家公园面积约多少？',
    opts: ['108 km²', '3,337.6 km²', '4,269 km²', '4,367 km²'], a: 2,
    e: '国家公园面积 4,269 km²，记录高等植物 4,367 种。' },
  { q: '截至 2025 年 3 月，海南有几家 5A 级景区？',
    opts: ['5 家', '7 家', '44 家', '94 家'], a: 1,
    e: '全省 A 级景区 94 家，其中 5A 级 7 家。' },
  { q: '黎族传统纺染织绣技艺 2024 年 12 月转入了哪个名录？',
    opts: ['世界文化遗产名录', '世界记忆名录', '人类非物质文化遗产代表作名录',
           '急需保护的非物质文化遗产名录'], a: 2,
    e: '黎锦技艺 2009 年入选急需保护名录，2024 年 12 月转入代表作名录。' },
  { q: '环岛旅游公路全长多少、串联几个市县？',
    opts: ['988.2 公里 · 12 个', '1,944 公里 · 18 个', '988.2 公里 · 18 个',
           '680 公里 · 12 个'], a: 0,
    e: '环岛旅游公路全长 988.2 公里，串联沿海 12 个市县。' },
  { q: '2026 年国庆假期海南接待游客约多少人次？',
    opts: ['106 万', '475.40 万', '1,060 万', '68.75 万'], a: 1,
    e: '国庆假期接待游客 475.40 万人次，同比增长 13.1%。' },
];
const quiz = { i: 0, score: 0, locked: false };

function renderQuiz() {
  const card = $('#quizCard');
  if (quiz.i >= QUIZ.length) { renderScore(card); return; }
  const q = QUIZ[quiz.i];
  quiz.locked = false;
  card.innerHTML =
    `<div class="q-prog">第 ${quiz.i + 1} / ${QUIZ.length} 题</div>` +
    `<div class="q-text">${esc(q.q)}</div>` +
    q.opts.map((o, i) =>
      `<button type="button" class="opt" data-i="${i}">${esc(o)}</button>`).join('') +
    `<div class="q-exp" id="qExp">${esc(q.e)}</div>` +
    `<div class="q-foot"><span></span><button type="button" class="q-btn" id="qNext" hidden>下一题</button></div>`;
  card.querySelectorAll('.opt').forEach(b =>
    b.addEventListener('click', () => quizChoose(+b.dataset.i)));
  $('#qNext').addEventListener('click', () => {
    quiz.i++; renderQuiz();
    card.scrollIntoView({ block: 'nearest' });
  });
}
function quizChoose(i) {
  if (quiz.locked) return;
  quiz.locked = true;
  const q = QUIZ[quiz.i];
  const opts = document.querySelectorAll('#quizCard .opt');
  opts.forEach((b, j) => {
    b.disabled = true;
    if (j === q.a) b.classList.add('right');
    else if (j === i) b.classList.add('wrong');
  });
  if (i === q.a) quiz.score++;
  $('#qExp').classList.add('show');
  const nx = $('#qNext');
  nx.hidden = false;
  nx.textContent = quiz.i === QUIZ.length - 1 ? '查看成绩' : '下一题';
}
function renderScore(card) {
  card.innerHTML =
    `<div class="q-score"><div class="big">${quiz.score} / ${QUIZ.length}</div>` +
    `<div class="lbl">答对 ${quiz.score} 题</div>` +
    `<button type="button" class="q-btn" id="qRetry">再来一次</button></div>`;
  $('#qRetry').addEventListener('click', () => {
    quiz.i = 0; quiz.score = 0; renderQuiz();
  });
}

/* ================= 6. 来源 + 页脚 ================= */
function renderSources() {
  const ol = $('#srcList');
  ol.innerHTML = '';
  CONTENT.sources.forEach((s, i) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'src-name';
    name.textContent = s.name;
    const links = document.createElement('span');
    links.className = 'src-links';
    s.urls.forEach((u, j) => {
      const a = document.createElement('a');
      a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = s.urls.length > 1 ? `链接 ${j + 1} ↗` : '原文 ↗';
      links.appendChild(a);
    });
    li.append(name, links);
    ol.appendChild(li);
  });
}
function renderFooter() {
  $('#footer').textContent = CONTENT.footer || '';
}

/* ================= QA hooks（?qa=） ================= */
function qaHooks() {
  const prm = new URLSearchParams(location.search);
  const q = prm.get('qa');
  if (!q) return;
  const go = id => document.getElementById(id).scrollIntoView();
  if (q === 'map') { go('map'); return; }
  if (q === 'chapters') { go('chapters'); return; }
  if (q === 'works') { go('works'); return; }
  if (q === 'quiz') {
    go('quiz');
    setTimeout(() => {
      document.querySelectorAll('#quizCard .opt')[QUIZ[0].a].click();
    }, 400);
    return;
  }
  if (q === 'score') {
    go('quiz');
    setTimeout(() => {
      for (let k = 0; k < QUIZ.length; k++) {
        document.querySelectorAll('#quizCard .opt')[QUIZ[k].a].click();
        $('#qNext').click();
      }
    }, 400);
    return;
  }
  if (q === 'sheet') {
    go('map');
    setTimeout(() => {
      const n = +(prm.get('p') || 1);
      const p = POINTS.find(x => x.n === n) || POINTS[0];
      openSheet(p);
    }, 400);
  }
}

init();

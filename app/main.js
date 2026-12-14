// 栗格 LiGrid — 界面主程序
import { Viewer } from './viewer.js';
import { MODULES, normalize, formatCode, parseCode, info, PALETTE, SYS, colLetter } from '/src/core/index.js';
import { layout, normItem, newId, firstFree, overlaps, defaultColor, projectWarnings, stringifyProject, spreadLayout } from '/src/core/scene.js';
import { THEMES, themeOf, themeColor, applyTheme as recolor, snapToOfficial, nearestOfficial } from '/src/core/themes.js';
import { normMaterial, cellsOf, catOf, locOf, materialStats, materialWarnings, inventory, isSlot } from '/src/core/materials.js';
import { createMaterials } from './materials.js';
import { createShelf } from './shelf.js';
import { PRINTERS, printerOf, printerFromBambu, officialColor } from '/src/core/constants.js';
import { zipStore } from '/src/core/export.js';
import { createPrint } from './print.js';
import { createWizard, maxPlate } from './wizard.js';
import { createTour } from './tour.js';
import { PRESETS } from '/src/core/presets.js';
import { isSupported } from '/src/core/font.js';
import { initShell, focusWindow } from './shell.js';
import { L, EN, plural, applyDom, setLang } from '/src/core/i18n.js';
// 英文界面：把 index.html 里 data-en 的文字换进去（先于任何渲染）
applyDom();
// 在 WebView2 窗口里：顶栏当标题栏，加窗口按钮（普通浏览器里什么都不做）
initShell();

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TYPE_COLOR = { BX: '#0D99FF', LD: '#9747FF', TP: '#14AE5C', BP: '#1E1F22', CU: '#FF6B2C' };
const svg = (d, extra = '') => `<svg class="i" viewBox="0 0 16 16" ${extra}>${d}</svg>`;
const ICON = {
  BP: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M6.2 2.5v11M9.8 2.5v11M2.5 6.2h11M2.5 9.8h11"/>'),
  BX: svg('<path d="M2.5 5.5h11v7a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/><path d="M6.2 5.5v8M9.8 5.5v8M2.5 3.5h11"/>'),
  LD: svg('<path d="M2.5 7.5h11v2h-11z"/><path d="M4 9.5v2.5h8V9.5M6.5 6V5h3v1"/>'),
  TP: svg('<path d="M2.5 4h11M2.5 6.5h11M2.5 9h11M2.5 11.5h11"/><path d="M4.5 3v10" opacity=".45"/>'),
  CU: svg('<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/><rect x="4.3" y="5.6" width="4" height="4.8" rx="1"/><circle cx="11" cy="8" r="1.4"/>'),
  eye: svg('<path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4z"/><circle cx="8" cy="8" r="1.8"/>'),
  eyeOff: svg('<path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4z" opacity=".4"/><path d="M3 13 13 3"/>'),
  copy: svg('<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/>'),
  dup: svg('<rect x="2.5" y="2.5" width="8" height="8" rx="1.5"/><path d="M13.5 5.5v6.5a1.5 1.5 0 0 1-1.5 1.5H5.5M6.5 4.5v4M4.5 6.5h4"/>'),
  trash: svg('<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.2a1 1 0 0 0 1 .8h3.8a1 1 0 0 0 1-.8l.6-8.2"/>'),
  focus: svg('<circle cx="8" cy="8" r="2"/><path d="M8 1.8v2.4M8 11.8v2.4M1.8 8h2.4M11.8 8h2.4"/>'),
  plus: svg('<path d="M8 3v10M3 8h10"/>'),
  x: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
  dl: svg('<path d="M8 2.5v7.5M4.8 7 8 10.2 11.2 7M3 12.5h10"/>'),
  check: svg('<path d="M3.5 8.5 6.5 11.5 12.5 4.5"/>'),
  gear: svg('<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1"/>'),
  folder: svg('<path d="M2.5 4.5a1 1 0 0 1 1-1h3l1.5 1.5h4.5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/>'),
};

// ───────────────────────── 状态 ─────────────────────────
const S = {
  name: null,                 // 项目文件名（不含 .json）
  project: { name: '', note: '', items: [], materials: [] },
  laid: [],
  sel: null,
  hov: null,
  meshes: new Map(),          // id → 构建结果
  building: new Set(),
  errors: new Map(),
  history: [], future: [], lastSnap: 0,
  saveTimer: null, unsaved: false, lastHash: null,
  hlCell: null, hlPocket: null,
  mat: null, matPick: null,   // 选中的物料 / 等着放进分格的物料
  open: new Set(),            // 图层里展开了物料的盒子
  openAll: false,             // O：全部开盖（否则只开选中的那个盒子）
  spread: null,               // 摊开：null | 'set'（这套）| 'all'（全部收纳）
  lidsShut: false,            // 摊开时按 O 把盖子合上
  extra: new Map(),           // 摊开全部收纳时，别的收纳的零件（id 带「文件名::」前缀）
  rightTab: 'design',
};
let mats = null; // 物料面板（createMaterials，下面初始化）
let shelf = null; // 左侧「收纳」列表（createShelf）
const int = (n) => (+n || 0).toLocaleString('en-US');

// ───────────────────────── 构建线程 ─────────────────────────
const POOL = Array.from({ length: Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1)) }, () => {
  const w = new Worker(EN ? './worker.js?lang=en' : './worker.js', { type: 'module' });
  w.busy = 0;
  w.onmessage = onBuilt;
  return w;
});
const cache = new Map();
const pending = new Map();
const reqs = new Map();
let reqSeq = 0;
const keyOf = (it) => `${it.type}|${JSON.stringify(it.bparams || it.params)}`;

function requestBuild(it) {
  const key = keyOf(it);
  if (S.meshes.get(it.id)?.key === key) return;
  if (cache.has(key)) { S.meshes.set(it.id, { ...cache.get(key), key }); S.errors.delete(it.id); return; }
  S.building.add(it.id);
  if (pending.has(key)) { pending.get(key).add(it.id); return; }
  pending.set(key, new Set([it.id]));
  const id = ++reqSeq;
  const w = POOL.reduce((a, b) => (b.busy < a.busy ? b : a));
  w.busy++;
  reqs.set(id, { key, w });
  w.postMessage({ id, type: it.type, params: it.bparams || it.params });
}
// 舞台左下角：生成进度（完成后显示零件数，耗时放进提示）
function buildStat() {
  const total = S.laid.length, done = S.laid.filter((i) => S.meshes.get(i.id)?.key === keyOf(i)).length;
  const el = $('#statBuild');
  el.textContent = done < total ? L(`生成中 ${done}/${total}`, `Building ${done}/${total}`) : L(`${total} 个零件`, plural(total, 'part'));
  el.title = S.lastMs ? L(`最近一次构建 ${S.lastMs} ms`, `Last build ${S.lastMs} ms`) : '';
}
function onBuilt(e) {
  const { id, ok, result, error } = e.data;
  const { key, w } = reqs.get(id); reqs.delete(id);
  w.busy--;
  const ids = pending.get(key) || new Set(); pending.delete(key);
  if (ok) {
    cache.set(key, result);
    if (cache.size > 240) cache.delete(cache.keys().next().value);
    if (!result.cached) S.lastMs = result.ms;
  }
  for (const iid of ids) {
    S.building.delete(iid);
    const it = S.laid.find((l) => l.id === iid) || S.extra.get(iid);
    if (!it) continue;
    if (keyOf(it) !== key) { requestBuild(it); continue; }
    if (ok) { S.meshes.set(iid, { ...result, key }); S.errors.delete(iid); }
    else { S.errors.set(iid, error); toast(L(`构建失败：${error}`, `Build failed: ${error}`)); }
  }
  refreshScene();
  renderLayers();
  buildStat();
  if (ids.has(S.sel)) renderInfoOnly();
  else if (!S.sel && !pending.size && !document.activeElement?.closest?.('#paneDesign')) renderRight();
  // 打印页开着就跟着刷新（分盘、预检、按钮可用状态都依赖构建结果），一帧最多一次
  if (!$('#panePrint').classList.contains('hidden') && !printRaf) printRaf = requestAnimationFrame(() => { printRaf = 0; renderPrint(); });
}
let printRaf = 0;
let buildTimer = null;
function scheduleBuild(delay = 60) {
  clearTimeout(buildTimer);
  buildTimer = setTimeout(() => { for (const it of S.laid) requestBuild(it); renderLayers(); refreshScene(); }, delay);
}

// ───────────────────────── 视口 ─────────────────────────
const viewer = new Viewer($('#viewport'), $('#overlay'));
function refreshScene() {
  const plate = S.laid.find((i) => i.type === 'BP');
  viewer.locked = !!S.spread;
  if (S.spread === 'all') {
    const c = composite();
    viewer.setPlate([c.cols, c.rows], false);
    viewer.setBed(null);
    viewer.setCeiling(0);
    viewer.groups = c.groups;
    viewer.setContents(c.chips);
    viewer.sync(c.laid, S.meshes);
  } else {
    viewer.setPlate(plate ? [plate.size.gx, plate.size.gy] : [5, 4], !!plate);
    const pr = printerOf(S.project);
    viewer.setBed(pr.bedW, pr.bedD);
    // 抽屉限高虚线：有一摞超高就标红（摊开时不画）
    viewer.setCeiling(S.spread ? 0 : plate?.params.dh || 0, projectWarnings(S.laid, S.project).some((w) => w.kind === 'height'));
    viewer.groups = null;
    viewer.setContents(chipMap(S.laid, S.project.materials));
    viewer.sync(S.spread === 'set' ? spreadLayout(S.project, S.laid).laid : S.laid, S.meshes);
  }
  viewer.chipSel = S.mat;
  $('#emptyHint').classList.toggle('hidden', !!S.spread || S.laid.some((i) => i.type !== 'BP'));
  renderSpreadBar();
}

// 每个盒子每一格装了什么（开盖时浮在格子上）。prefix：摊开全部收纳时别的收纳的 id 前缀
function chipMap(laidList, materials, prefix = '') {
  const inv = inventory(materials || [], laidList);
  const by = new Map();
  for (const m of inv) if (m.in) { const k = `${m.in}#${m.cell || 1}`; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  const map = new Map();
  for (const it of laidList) {
    if (!['BX', 'CU', 'TP'].includes(it.type)) continue;
    const cells = [];
    for (const c of cellsOf(it)) {
      const ms = by.get(`${it.id}#${c.n}`);
      if (ms) cells.push({ rect: c.rect, mats: ms.map((m) => ({ id: m.id, value: m.value, qty: m.qty ?? null, pkg: m.pkg, color: catOf(m.cat).color, slot: isSlot(m) })) });
    }
    if (cells.length) map.set(prefix + it.id, cells);
  }
  return map;
}

// ── 摊开 ──
// 这套：叠着的盒子挪到底板旁边，盖子全开，每格浮出装的物料。
// 全部收纳：projects/ 里每套都摊开，一套一块排在地上；点别的收纳的盒子就切过去。只看不改。
const foreign = new Map(); // 别的收纳：文件名 → { mtime, sp, chips }（文件没变就不重算）
function composite() {
  const sets = shelf.files();
  const GAP = 2;
  const blocks = sets.map((f) => {
    const cur = f.name === S.name;
    const pre = cur ? '' : `${f.name}::`;
    let sp, chips;
    const memo = !cur && foreign.get(f.name);
    if (memo && memo.mtime === f.mtime) ({ sp, chips } = memo);
    else {
      try { sp = spreadLayout(cur ? S.project : f.data, cur ? S.laid : f.laid); } catch { sp = { laid: [], cols: 1, rows: 1 }; }
      chips = chipMap(sp.laid, (cur ? S.project : f.data).materials, pre);
      if (!cur) foreign.set(f.name, { mtime: f.mtime, sp, chips });
    }
    return { f, cur, pre, sp, chips, w: Math.max(1, sp.cols), h: Math.max(1, sp.rows) };
  });
  const area = blocks.reduce((a, b) => a + (b.w + GAP) * (b.h + GAP), 0);
  const rowW = Math.max(...blocks.map((b) => b.w), Math.ceil(Math.sqrt(area) * 1.5));
  let x = 0, y = 0, rowH = 0, cols = 1;
  for (const b of blocks) {
    if (x > 0 && x + b.w > rowW) { x = 0; y += rowH + GAP; rowH = 0; }
    b.ox = x; b.oy = y;
    x += b.w + GAP; rowH = Math.max(rowH, b.h); cols = Math.max(cols, b.ox + b.w);
  }
  const rows = y + rowH;
  const laidAll = [], chips = new Map(), groups = [];
  S.extra = new Map();
  for (const b of blocks) {
    const dx = b.ox * SYS.G, dy = b.oy * SYS.G;
    for (const it of b.sp.laid) {
      const c = { ...it, id: b.pre + it.id, on: it.on ? b.pre + it.on : null, pos: { ...it.pos, x: it.pos.x + dx, y: it.pos.y + dy } };
      laidAll.push(c);
      if (!b.cur) { S.extra.set(c.id, c); requestBuild(c); }
    }
    for (const [k, v] of b.chips) chips.set(k, v);
    const sum = b.f.sum || {};
    groups.push({ x0: dx, y0: dy, x1: dx + b.w * SYS.G, y1: dy + b.h * SYS.G, title: b.f.title, letter: sum.letter || 'A', name: b.f.name, cur: b.cur, sub: sum.kinds ? L(`${sum.kinds} 种`, plural(sum.kinds, 'part type')) : '' });
  }
  // 不在场的别的收纳零件的网格不留着
  for (const id of [...S.meshes.keys()]) if (id.includes('::') && !S.extra.has(id)) S.meshes.delete(id);
  return { laid: laidAll, chips, groups, cols, rows };
}
function setSpread(mode) {
  const was = S.spread;
  S.spread = mode || null;
  if (!S.spread) {
    S.extra = new Map(); foreign.clear();
    for (const id of [...S.meshes.keys()]) if (id.includes('::')) S.meshes.delete(id);
  }
  S.lidsShut = false;
  syncOpen(false);
  refreshScene();
  if (was !== S.spread) setTimeout(() => viewer.view(viewer.viewKind || 'persp', null), 30);
}
function renderSpreadBar() {
  const el = $('#spreadBar');
  if (!el) return;
  $('[data-act="spread"]')?.classList.toggle('on', !!S.spread);
  el.classList.toggle('hidden', !S.spread);
  if (!S.spread) return;
  const n = shelf?.files().length || 1;
  const want = `${S.spread}|${n}`;
  if (el.dataset.k === want) return;
  el.dataset.k = want;
  el.innerHTML = `<span class="sb-t">${L('摊开', 'Spread out')}</span>
    <div class="seg"><button data-sp="set" class="${S.spread === 'set' ? 'on' : ''}">${L('这套', 'This set')}</button><button data-sp="all" class="${S.spread === 'all' ? 'on' : ''}">${L(`全部收纳 ${n}`, `All sets ${n}`)}</button></div>
    <button class="ibtn" data-sp="off" title="${L('收起  T / Esc', 'Close  T / Esc')}">${ICON.x}</button>`;
}
$('#spreadBar')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sp]');
  if (!b) return;
  setSpread(b.dataset.sp === 'off' ? null : b.dataset.sp);
});
$('#emptyHint').addEventListener('click', async (e) => {
  const k = e.target.closest('[data-empty]')?.dataset.empty;
  if (k === 'wizard') return wizard.open();
  if (k === 'code') return $('#codeInput').focus();
  if (k === 'template') {
    const t = await (await fetch('./templates/smd-a1mini.json')).json();
    snapshot(true);
    S.project.items = t.items.map(normItem);
    S.project.printer = t.printer;
    if (!S.project.name || /^(新收纳|New set)/.test(S.project.name)) { S.project.name = t.name; $('#projName').textContent = t.name; }
    relayout();
    setTimeout(() => viewer.view('persp', null), 60);
    toast(L(`已载入模板：${t.items.length} 个零件`, `Template loaded: ${plural(t.items.length, 'part')}`), L('撤销', 'Undo'), undo);
  }
});

// ───────────────────────── 外观 ─────────────────────────
const THEME_ICON = {
  system: '<svg class="i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11a5.5 5.5 0 0 0 0-11z" fill="currentColor" stroke="none"/></svg>',
  light: '<svg class="i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1"/></svg>',
  dark: '<svg class="i" viewBox="0 0 16 16"><path d="M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6z"/></svg>',
};
const THEME_NAME = { system: L('跟随系统', 'System'), light: L('浅色', 'Light'), dark: L('深色', 'Dark') };
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(pref, announce = false) {
  const dark = pref === 'dark' || (pref === 'system' && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.themePref = pref;
  try { localStorage.setItem('gewu.theme', pref); } catch { /* 隐私模式 */ }
  viewer.setTheme(dark);
  const b = $('#btnTheme');
  b.innerHTML = THEME_ICON[pref];
  b.title = L(`外观：${THEME_NAME[pref]}（点击切换）`, `Appearance: ${THEME_NAME[pref]} (click to switch)`);
  if (announce) toast(L(`外观：${THEME_NAME[pref]}`, `Appearance: ${THEME_NAME[pref]}`));
}
applyTheme(document.documentElement.dataset.themePref || 'system');
darkMQ.addEventListener('change', () => { if (document.documentElement.dataset.themePref === 'system') applyTheme('system'); });
$('#btnTheme').addEventListener('click', () => {
  const order = ['system', 'light', 'dark'];
  const cur = document.documentElement.dataset.themePref || 'system';
  applyTheme(order[(order.indexOf(cur) + 1) % 3], true);
});
// 界面语言：外观按钮左边一个小按钮，中文界面写 EN、英文界面写「中」。点一下先把没存的改动存掉，再记住选择、刷新页面
{
  const b = document.createElement('button');
  b.className = 'ibtn lang-btn';
  b.id = 'btnLang';
  b.textContent = EN ? '中' : 'EN';
  b.title = EN ? '中文界面 · Switch to Chinese' : 'English · 切换到英文界面';
  b.setAttribute('aria-label', b.title);
  b.style.cssText = 'width:auto;min-width:24px;padding:0 4px;font:600 11px var(--mono)';
  b.addEventListener('click', async () => {
    if (S.unsaved) { clearTimeout(S.saveTimer); await save(); }
    setLang(EN ? 'zh' : 'en');
  });
  $('#btnTheme').before(b);
}
// 点选：盒子和它的盖子是一组。点一下选中盒子并掀开盖子、浮出每格装的物料；再点盖子就选中盖子（盖子合上）。
// 叠着的盒子各是各的：点下面那个，压在上面的整摞抬起来。Alt 直接选中点到的零件
const rootOf = (id) => { let it = item(id); for (let k = 0; k < 6 && it?.on && item(it.on); k++) it = item(it.on); return it?.id || id; };
const boxOf = (id) => { let it = item(id); for (let k = 0; k < 6 && it?.type === 'LD' && it.on && item(it.on); k++) it = item(it.on); return it?.id || id; };
viewer.on('pick', async (id, ev, pt) => {
  if (id?.includes('::')) return jumpTo(id.split('::')[0], id.split('::').slice(1).join('::'));
  if (S.matPick) return pickCell(id, pt);
  if (!id) return select(null);
  const box = boxOf(id);
  if (ev?.altKey || box === id || S.sel === box || S.sel === id) return select(id);
  select(box);
});
// 摊开全部收纳时点了别的收纳：切过去（视角不动），选中那个盒子
async function jumpTo(file, id, mid = null) {
  if (file !== S.name && !(await loadProject(file, { fit: false }))) return;
  const m = mid && curMatById(mid);
  if (m) return revealMaterial(m);
  if (item(id)) select(boxOf(id));
}
// 点格子上浮着的物料签：选中这条物料（物料卡片 + 点亮那一格）
viewer.on('chip', (boxId, mid) => {
  if (boxId.includes('::')) return jumpTo(boxId.split('::')[0], boxId.split('::').slice(1).join('::'), mid);
  const m = curMatById(mid);
  if (m) revealMaterial(m);
});
viewer.on('group', (name) => { if (name !== S.name) loadProject(name, { fit: false }); });
viewer.on('hover', (id) => { S.hov = id; $$('.layer').forEach((el) => el.classList.toggle('hov', el.dataset.id === id)); });
let dragSnap = false;
viewer.on('drag', (id, at) => {
  const it = item(id);
  if (!it) return;
  if (!dragSnap) { snapshot(true); dragSnap = true; }
  if (S.sel !== id) select(id, { open: false });
  it.at = at;
  relayout({ build: false });
});
viewer.on('dragend', () => { dragSnap = false; scheduleSave(); renderRight(); });

// ───────────────────────── 数据操作 ─────────────────────────
const item = (id) => S.project.items.find((i) => i.id === id);
// 一个零件的全部问题：模块提醒 + 项目提醒 + 占位重叠 + 构建失败（图层黄点、设计面板、打印预检共用）
let issueMemo = { laid: null, map: null };
function issuesFor(id) {
  if (issueMemo.laid !== S.laid) {
    const map = new Map();
    const add = (k, m) => { if (!map.has(k)) map.set(k, []); map.get(k).push(m); };
    for (const w of projectWarnings(S.laid, S.project)) add(w.id, w.msg);
    for (const [a, b] of overlaps(S.laid)) { const m = L(`占位重叠：${laid(a)?.address} ↔ ${laid(b)?.address}`, `Overlap: ${laid(a)?.address} ↔ ${laid(b)?.address}`); add(a, m); add(b, m); }
    issueMemo = { laid: S.laid, map };
  }
  const it = laid(id);
  if (!it) return [];
  return [...info(it.type, it.params).warnings, ...(issueMemo.map.get(id) || []), ...(S.errors.has(id) ? [L('构建失败：', 'Build failed: ') + S.errors.get(id)] : [])];
}
const laid = (id) => S.laid.find((i) => i.id === id);

function relayout({ build = true, save = true, right = true } = {}) {
  S.laid = layout(S.project);
  if (build) scheduleBuild();
  refreshScene();
  renderLayers();
  mats?.render();
  shelf?.render();
  if (right) renderRight();
  if (save) scheduleSave();
  syncCodebox();
}
function snapshot(force = false) {
  const now = Date.now();
  if (!force && now - S.lastSnap < 600) return;
  S.lastSnap = now;
  S.history.push(snapState());
  if (S.history.length > 100) S.history.shift();
  S.future = [];
}
// 历史记录存零件 + 打印机 + 项目名
const snapState = () => JSON.stringify({ items: S.project.items, printer: S.project.printer || '', name: S.project.name, theme: S.project.theme || '', materials: S.project.materials || [] });
function restoreState(txt) {
  const v = JSON.parse(txt);
  if (Array.isArray(v)) { S.project.items = v; return; }
  S.project.items = v.items; S.project.printer = v.printer; S.project.name = v.name; S.project.theme = v.theme || ''; S.project.materials = v.materials || [];
  $('#projName').textContent = S.project.name;
}
function undo() {
  if (!S.history.length) return toast(L('没有可撤销的操作', 'Nothing to undo'));
  S.future.push(snapState());
  restoreState(S.history.pop());
  if (S.sel && !item(S.sel)) S.sel = null;
  relayout();
}
function redo() {
  if (!S.future.length) return;
  S.history.push(snapState());
  restoreState(S.future.pop());
  relayout();
}

function setParams(id, patch, opts = {}) {
  const it = item(id);
  if (!it) return;
  snapshot();
  it.params = normalize(it.type, { ...it.params, ...patch });
  // 盒子尺寸变了 → 同步它的盖子
  if (('gx' in patch || 'gy' in patch) && it.type !== 'LD') {
    for (const ch of S.project.items) if (ch.on === id && ch.type === 'LD') ch.params = normalize('LD', { ...ch.params, gx: it.params.gx, gy: it.params.gy });
  }
  // 盒子开 / 关合页 → 盖子跟着换成翻盖 / 平顶
  if ('hinge' in patch && it.type === 'BX') {
    for (const ch of S.project.items) if (ch.on === id && ch.type === 'LD') ch.params = normalize('LD', { ...ch.params, style: it.params.hinge ? 'hinge' : 'flat' });
  }
  relayout({ right: opts.render !== false });
  if (opts.render === false) { renderCodeCard(); renderInfoOnly(); }
}
function setProp(id, patch, opts = {}) {
  const it = item(id);
  if (!it) return;
  snapshot();
  Object.assign(it, patch);
  relayout({ build: false, right: opts.render !== false });
}

function addItem(type, params = {}, extra = {}) {
  snapshot(true);
  const p = normalize(type, params);
  if (type === 'BP') {
    const ex = S.project.items.find((i) => i.type === 'BP');
    if (ex) { ex.params = { ...p, letter: ex.params.letter ?? p.letter }; relayout(); select(ex.id); toast(L('每个项目只有一块底板，已更新现有底板（Ctrl+Z 撤销）', 'One baseplate per set: updated the existing one (Ctrl+Z to undo)')); return ex; }
  }
  const it = normItem({ type, params: p, ...extra });
  const host = laid(boxOf(S.sel));
  if (type === 'LD' && host && ['BX', 'TP', 'CU'].includes(host.type) && !S.project.items.some((c) => c.on === host.id && c.type === 'LD')) {
    it.on = host.id;
    it.params = normalize('LD', { ...it.params, gx: host.params.gx, gy: host.params.gy, ...(host.params.hinge ? { style: 'hinge' } : {}) });
  } else if (type !== 'BP' && !extra.at) {
    const plate = S.laid.find((i) => i.type === 'BP');
    const fp = { gx: p.gx || 1, gy: p.gy || 1 };
    it.at = firstFree(S.laid, plate, fp.gx, fp.gy);
  }
  // 没指定颜色：按这套的配色主题（没选主题就是「经典」），盖子看盒子里装的是什么
  if (!extra.color) it.color = themeColor(themeOf(S.project.theme) || THEMES[0], it, S.laid, inventory(S.project.materials || [], S.laid)) || it.color;
  S.project.items.push(it);
  relayout();
  select(it.id);
  const pl = S.laid.find((i) => i.type === 'BP');
  if (pl && !it.on && type !== 'BP' && it.at[0] >= pl.size.gx) toast(L('底板已满，零件放在板外', 'Baseplate full: part placed off the plate'), L('扩大底板', 'Resize baseplate'), () => wizard.open());
  return it;
}
function removeItem(id) {
  const it = item(id);
  if (!it) return;
  snapshot(true);
  const kill = new Set([id]);
  let grew = true;
  while (grew) { grew = false; for (const c of S.project.items) if (c.on && kill.has(c.on) && !kill.has(c.id)) { kill.add(c.id); grew = true; } }
  S.project.items = S.project.items.filter((i) => !kill.has(i.id));
  for (const k of kill) S.meshes.delete(k);
  // 盒子删了，里面的物料变成「还没放」（物料本身不删）
  for (const m of S.project.materials || []) if (kill.has(m.in)) { delete m.in; delete m.cell; }
  if (S.mat && !curMat()?.in) clearMat();
  S.sel = null;
  relayout();
  toast(L(`已删除 ${kill.size} 个零件`, `Deleted ${plural(kill.size, 'part')}`), L('撤销', 'Undo'), undo);
}
function duplicateItem(id) {
  const it = item(id);
  if (!it || it.type === 'BP') return;
  snapshot(true);
  const src = item(rootOf(id));
  const c = structuredClone(src);
  c.id = newId(c.type);
  c.on = null;
  const plate = S.laid.find((i) => i.type === 'BP');
  c.at = firstFree(S.laid, plate, c.params.gx || 1, c.params.gy || 1);
  S.project.items.push(c);
  // 盖子 / 叠放件一起复制
  const map = new Map([[src.id, c.id]]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const ch of [...S.project.items]) if (ch.on && map.has(ch.on) && !map.has(ch.id)) {
      const cc = structuredClone(ch); cc.id = newId(cc.type); cc.on = map.get(ch.on); map.set(ch.id, cc.id);
      S.project.items.push(cc); grew = true;
    }
  }
  relayout();
  select(c.id);
  if (c.at[0] >= (plate?.size.gx ?? 99)) toast(L('底板已满，复制件放在板外', 'Baseplate full: copy placed off the plate'), L('扩大底板', 'Resize baseplate'), () => wizard.open());
}

function select(id, { open = true } = {}) {
  S.sel = id && item(id) ? id : null;
  S.hlCell = null; S.hlPocket = null;
  viewer.select(S.sel);
  // 选到别的零件：物料的点亮跟着取消（放物料的过程中不取消）
  const m = curMat();
  if (m && !S.matPick && (!S.sel || boxOf(S.sel) !== boxOf(m.in || ''))) clearMat();
  syncOpen(open);
  renderLayers();
  mats?.render();
  renderRight();
  syncCodebox();
}

// ───────────────────────── 保存 / 加载 / 同步 ─────────────────────────
function serialize() {
  const items = S.project.items.map((it) => {
    const code = formatCode(it.type, it.params);
    const o = { id: it.id, code };
    if (it.name) o.name = it.name;
    if (it.type !== 'BP' && !it.on) o.at = it.at;
    if (it.on) o.on = it.on;
    if (it.color && it.color.toUpperCase() !== defaultColor(it.type).toUpperCase()) o.color = it.color;
    const base = parseCode(code).params;
    const extra = {};
    for (const [k, v] of Object.entries(it.params)) if (JSON.stringify(v) !== JSON.stringify(base[k])) extra[k] = v;
    if (Object.keys(extra).length) o.params = extra;
    if (it.hidden) o.hidden = true;
    return o;
  });
  return stringifyProject({ name: S.project.name || S.name, note: S.project.note, printer: S.project.printer, theme: S.project.theme || undefined, items, materials: (S.project.materials || []).map(normMaterial) });
}
function setSync(state, text) {
  const el = $('#sync');
  el.dataset.state = state;
  el.lastElementChild.textContent = text;
}
function scheduleSave() {
  if (!S.name) return;
  S.unsaved = true;
  setSync('saving', L('保存中…', 'Saving…'));
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(save, 450);
}
async function save() {
  try {
    const txt = serialize();
    const r = await fetch(`/api/project/${encodeURIComponent(S.name)}`, { method: 'PUT', body: txt, headers: { 'X-GEWU': '1' } });
    if (!r.ok) throw new Error(await r.text());
    S.unsaved = false;
    S.lastHash = (await r.json()).hash;
    setSync('saved', L(`已保存 · projects/${S.name}.json`, `Saved · projects/${S.name}.json`));
  } catch (e) {
    setSync('error', L('保存失败', 'Save failed'));
    console.error(e);
  }
}
async function loadProject(name, { keepView = false, fit = !keepView } = {}) {
  const r = await fetch(`/api/project/${encodeURIComponent(name)}`);
  if (!r.ok) { toast(L(`打不开收纳 ${name}`, `Can't open set ${name}`)); return false; }
  let data;
  try { data = JSON.parse(await r.text()); } catch (e) { toast(L(`收纳文件 JSON 解析失败：${e.message}`, `Invalid JSON in set file: ${e.message}`)); return false; }
  const items = [];
  const seen = new Set();
  for (const raw of data.items || []) {
    try {
      const it = normItem(raw);
      if (seen.has(it.id)) it.id = newId(it.type);
      seen.add(it.id);
      items.push(it);
    } catch (e) { toast(L(`跳过一个零件：${e.message}`, `Skipped a part: ${e.message}`)); }
  }
  S.name = name;
  S.project = { name: data.name || name, note: data.note || '', printer: data.printer || '', theme: data.theme || '', items, materials: (data.materials || []).map(normMaterial) };
  if (!keepView) { S.history = []; S.future = []; S.sel = null; S.mat = null; S.matPick = null; S.open.clear(); viewer.mark(null); document.body.classList.remove('picking'); syncOpen(false); }
  else if (S.mat && !curMat()) { S.mat = null; viewer.mark(null); }
  else if (S.sel && !item(S.sel)) S.sel = null;
  $('#projName').textContent = S.project.name;
  document.title = `${S.project.name} · ${L('栗格', 'LiGrid')}`;
  try { localStorage.setItem('gewu.last', name); } catch { /* 隐私模式 */ }
  history.replaceState(null, '', `?p=${encodeURIComponent(name)}`);
  S.laid = layout(S.project);
  scheduleBuild(0);
  refreshScene();
  renderLayers();
  mats?.render();
  shelf?.render();
  renderRight();
  syncCodebox();
  setSync('saved', L(`已保存 · projects/${name}.json`, `Saved · projects/${name}.json`));
  S.unsaved = false;
  if (fit) setTimeout(() => viewer.view('persp', null, false), 30);
  return true;
}
async function newProject() {
  const base = L('新收纳', 'New set'); // 也是文件名；载入模板时按这个前缀认「还没起名」
  const list = await (await fetch('/api/projects')).json();
  let n = 1, name = base;
  while (list.some((p) => p.name === name)) name = `${base}-${++n}`;
  S.name = name;
  let printer = '';
  try { printer = localStorage.getItem('gewu.printer') || ''; } catch { /* 隐私模式 */ }
  printer = printer || printUI.bambu?.prefs?.printer || 'A1';
  const [gx, gy] = maxPlate(printerOf({ printer }));
  S.project = { name, note: '', printer, items: [normItem({ type: 'BP', code: `BP-${gx}x${gy}` })], materials: [] };
  await save();
  await loadProject(name);
  shelf?.refresh();
  toast(L('已新建收纳', 'New set created'));
  wizard.open();
}

const es = new EventSource('/api/events');
es.addEventListener('focus', focusWindow);
// 任何收纳文件变了（Claude 新建 / 改了别的收纳）：左侧收纳列表和「全部收纳」物料跟着刷新
let shelfTimer = null;
es.addEventListener('change', () => { clearTimeout(shelfTimer); shelfTimer = setTimeout(() => shelf?.refresh(), 250); });
es.addEventListener('change', async (e) => {
  const d = JSON.parse(e.data);
  if (d.name !== S.name || d.origin === 'ui' || !d.exists) return;
  if (S.unsaved) {
    setSync('external', L('文件被外部修改', 'Changed outside'));
    toast(L('收纳文件在外部被修改', 'The set file was changed outside the app'), L('载入外部版本', 'Load it'), () => loadProject(S.name, { keepView: true }));
    return;
  }
  const prevSel = S.sel;
  await loadProject(S.name, { keepView: true });
  if (prevSel && item(prevSel)) select(prevSel);
  setSync('external', L('已同步外部修改', 'Synced external changes'));
  toast(L('已同步对话里的修改', 'Synced changes from the chat'));
  setTimeout(() => setSync('saved', L(`已保存 · projects/${S.name}.json`, `Saved · projects/${S.name}.json`)), 2500);
});

// ───────────────────────── 图层面板 ─────────────────────────
function renderLayers() {
  const el = $('#layers');
  const all = S.laid;
  const kids = (pid) => all.filter((i) => i.on === pid);
  const ground = all.filter((i) => !i.on && i.type !== 'BP').sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  const plate = all.find((i) => i.type === 'BP');
  // 每个盒子里的物料（登记过的 + 只写了标签的格子）
  const inBox = new Map();
  for (const m of inventory(S.project.materials || [], all)) if (m.in) (inBox.get(m.in) || inBox.set(m.in, []).get(m.in)).push(m);
  const rows = [];
  const push = (it, depth) => {
    const ms = inBox.get(it.id) || [];
    rows.push(layerRow(it, depth, ms.length));
    for (const c of kids(it.id)) push(c, depth + 1);
    if (ms.length && S.open.has(it.id)) for (const m of ms.sort((a, b) => (a.cell || 0) - (b.cell || 0))) rows.push(layerMatRow(m, depth + 1));
  };
  if (plate) push(plate, 0);
  for (const it of ground) push(it, plate ? 1 : 0);
  for (const it of all.filter((i) => i.on && !all.some((p) => p.id === i.on))) push(it, 0);
  el.innerHTML = rows.join('') || `<div class="empty-sel">${L('还没有零件', 'No parts yet')}</div>`;
  $('#layerCount').textContent = L(`${all.length} 个`, `${all.length}`);
}
function layerMatRow(m, depth) {
  const slot = isSlot(m);
  return `<div class="layer lm${S.mat === m.id ? ' sel' : ''}${slot ? ' slot' : ''}" data-lm="${esc(m.id)}" style="padding-left:${6 + depth * 14}px" title="${esc([m.mpn, m.desc].filter(Boolean).join(' · ') || (slot ? L('只写了标签；点开在右侧填数量', 'Label only: click to add a quantity on the right') : ''))}">
    <span class="l-cell">${m.cell || 1}</span>
    <i class="mdot${slot ? ' hollow' : ''}" style="--c:${catOf(m.cat).color}"></i>
    <span class="l-name">${esc(m.value || m.mpn || m.id)}</span>
    ${m.pkg ? `<span class="l-pkg">${esc(m.pkg)}</span>` : ''}
    <span class="l-qty">${slot ? '—' : int(m.qty)}</span>
  </div>`;
}
function layerRow(it, depth, nMat = 0) {
  const nm = it.name || (it.type === 'BP' ? L(`底板 ${it.params.letter || 'A'}`, `Baseplate ${it.params.letter || 'A'}`) : MODULES[it.type].name);
  const busy = S.building.has(it.id);
  const issues = issuesFor(it.id);
  const warn = issues.length;
  const addr = it.type === 'BP' ? it.params.letter || 'A' : it.address.split('·')[1] || it.address;
  return `<div class="layer${it.id === S.sel ? ' sel' : ''}${it.hidden ? ' hidden-item' : ''}${it.id === S.hov ? ' hov' : ''}" data-id="${it.id}" style="padding-left:${6 + depth * 14}px" title="${esc(it.code)}">
    <span class="l-ico">${busy ? '<i class="l-busy"></i>' : ICON[it.type]}</span>
    <span class="l-name">${esc(nm)}</span>
    ${warn ? `<i class="l-warn" title="${esc(issues.join(' · '))}"></i>` : ''}
    ${nMat ? `<button class="l-mat${S.open.has(it.id) ? ' on' : ''}" data-exp="${it.id}" title="${S.open.has(it.id) ? L(`收起 ${nMat} 种物料`, `Collapse ${plural(nMat, 'part')}`) : L(`展开 ${nMat} 种物料`, `Expand ${plural(nMat, 'part')}`)}">${nMat}<svg class="i" viewBox="0 0 16 16"><path d="M5 6.5 8 9.5l3-3"/></svg></button>` : ''}
    <span class="l-addr">${esc(addr)}</span>
    <button class="ibtn l-eye${it.hidden ? ' off' : ''}" data-eye="${it.id}" title="${L('显示/隐藏', 'Show/hide')}">${it.hidden ? ICON.eyeOff : ICON.eye}</button>
  </div>`;
}
$('#layers').addEventListener('click', (e) => {
  const eye = e.target.closest('[data-eye]');
  if (eye) { const it = item(eye.dataset.eye); setProp(it.id, { hidden: !it.hidden }); return; }
  const exp = e.target.closest('[data-exp]');
  if (exp) { const id = exp.dataset.exp; S.open.has(id) ? S.open.delete(id) : S.open.add(id); return renderLayers(); }
  const lm = e.target.closest('[data-lm]');
  if (lm) { const m = curMatById(lm.dataset.lm); if (m) revealMaterial(m); return; }
  const row = e.target.closest('.layer');
  if (row) select(row.dataset.id);
});
$('#layers').addEventListener('dblclick', (e) => { const row = e.target.closest('.layer'); if (row?.dataset.id) viewer.view(viewer.viewKind || 'persp', row.dataset.id); });
$('#layers').addEventListener('mouseover', (e) => { const row = e.target.closest('.layer'); viewer.hover(row?.dataset.id || (row?.dataset.lm && curMatById(row.dataset.lm)?.in) || null); });
$('#layers').addEventListener('mouseleave', () => viewer.hover(null));

// ───────────────────────── 组件面板 ─────────────────────────
function renderAssets() {
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  $('#assets').innerHTML = groups.map((g) => `
    <div class="asset-group">${g}</div>
    <div class="asset-grid">${PRESETS.filter((p) => p.group === g).map((p) => `
      <button class="asset" data-preset="${p.id}" title="${L('添加', 'Add')} ${esc(p.code)}">
        <img src="./thumbs/${p.id}.png" alt="" loading="lazy" draggable="false">
        <div class="a-meta"><div class="a-name">${esc(p.name)}</div><div class="a-code">${esc(p.code)}</div></div>
        <span class="a-plus">${ICON.plus}</span>
      </button>`).join('')}
    </div>`).join('');
}
$('#assets').addEventListener('click', (e) => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  const pr = PRESETS.find((p) => p.id === b.dataset.preset);
  const { type, params } = parseCode(pr.code);
  const box = addItem(type, { ...params, ...(pr.params || {}) });
  if (pr.lid && box) { const l = parseCode(pr.lid.code); addItem(l.type, l.params, pr.lid.color ? { color: pr.lid.color } : {}); select(box.id); }
});
$('#addCode').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  try {
    const { type, params } = parseCode(e.target.value);
    addItem(type, params);
    e.target.value = '';
  } catch (err) { toast(err.message); }
});

// ───────────────────────── 顶栏栗格码 ─────────────────────────
function syncCodebox() {
  const it = laid(S.sel);
  const inp = $('#codeInput');
  if (document.activeElement !== inp) inp.value = it ? it.code : '';
  $('#codeDot').style.background = it ? TYPE_COLOR[it.type] : 'var(--text-3)';
  $('#codeAddr').textContent = it ? it.address : '';
  $('#codebox').classList.remove('bad');
}
$('#codeInput').addEventListener('focus', (e) => e.target.select());
$('#codeInput').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { syncCodebox(); e.target.blur(); return; }
  if (e.key !== 'Enter') return;
  const v = e.target.value.trim();
  if (!v) return;
  try {
    const { type, params } = parseCode(v);
    const it = item(S.sel);
    // 只覆盖栗格码表达的部分，其余参数（标签、凹槽、刻字…）保留
    const fromCode = codeKeys(type, params);
    if (it && it.type === type) setParams(it.id, fromCode);
    else if (it && it.type !== 'BP' && type !== 'BP') {
      snapshot(true);
      it.type = type;
      it.params = normalize(type, params);
      it.color = defaultColor(type);
      relayout();
    } else addItem(type, params);
    e.target.blur();
    toast(L(`已生成 ${formatCode(type, params)}`, `Created ${formatCode(type, params)}`));
  } catch (err) {
    $('#codebox').classList.remove('bad'); void $('#codebox').offsetWidth; $('#codebox').classList.add('bad');
    toast(err.message);
  }
});
function codeKeys(type, params) {
  const keys = { BX: ['gx', 'gy', 'gz', 'cols', 'rows'], TP: ['gx', 'gy', 'gz', 'tape'], LD: ['gx', 'gy'], CU: ['gx', 'gy', 'gz'], BP: ['gx', 'gy', 'fit', 'fitW', 'fitD'] }[type];
  const out = {};
  for (const k of keys) out[k] = params[k];
  for (const [k, v] of Object.values(MODULES[type].flags || {})) out[k] = params[k];
  return out;
}

// ───────────────────────── 右侧：设计 ─────────────────────────
function renderRight() {
  const keep = document.activeElement;
  const keepKey = keep?.dataset?.k, keepSel = keep && 'selectionStart' in keep ? [keep.selectionStart, keep.selectionEnd] : null;
  const scroll = $('#paneDesign').scrollTop;
  renderDesign();
  renderPrint();
  $('#paneDesign').scrollTop = scroll;
  if (keepKey) {
    const el = $(`#paneDesign [data-k="${CSS.escape(keepKey)}"]`);
    if (el) { el.focus(); if (keepSel && el.setSelectionRange) try { el.setSelectionRange(...keepSel); } catch { /* 数字框 */ } }
  }
}

function renderDesign() {
  const pane = $('#paneDesign');
  const it = laid(S.sel);
  if (!it) { pane.innerHTML = projectPanel(); return; }
  const mod = MODULES[it.type];
  const p = it.params;
  // 选中了一条物料（它所在的盒子 / 盖子被选中）：物料卡片放最上面
  const cm = curMat();
  let h = cm && cm.in && boxOf(S.sel) === boxOf(cm.in) ? mats.cardHTML() : '';
  h += `<div class="head">
    <div class="head-top">
      <span class="type-badge" style="background:${TYPE_COLOR[it.type]}">${it.type}</span>
      <input class="head-name" data-k="name" value="${esc(it.name)}" placeholder="${esc(mod.name)}" spellcheck="false">
      <button class="ibtn" data-act="focus" title="${L('聚焦  双击', 'Focus  Double-click')}">${ICON.focus}</button>
      ${it.type !== 'BP' ? `<button class="ibtn" data-act="dup" title="${L('复制  Ctrl+D', 'Duplicate  Ctrl+D')}">${ICON.dup}</button>` : ''}
      <button class="ibtn" data-act="del" title="${L('删除  Del', 'Delete  Del')}">${ICON.trash}</button>
    </div>
    <div id="codeCard">${codeCard(it)}</div>
    ${(() => { const is = issuesFor(it.id); return is.length ? `<div class="warn">${esc(is[0])}${is.length > 1 ? ` <span style="opacity:.7">${L(`等 ${is.length} 条，见下方信息`, `${is.length} in all, see Info below`)}</span>` : ''}</div>` : ''; })()}
  </div>`;

  // 位置
  if (it.type !== 'BP') {
    const hosts = S.laid.filter((h2) => h2.id !== it.id && !isDescendant(h2.id, it.id) && (['BX', 'TP', 'CU'].includes(h2.type) || (h2.type === 'LD' && h2.params.style === 'stack')));
    h += `<div class="sec"><div class="sec-h">${L('位置', 'Position')}</div><div class="sec-b">
      ${!it.on ? `<div class="pair">
        <label class="field"><span class="fl" data-scrub="col">${L('列', 'Col')}</span><input data-k="col" value="${colLetter(it.at[0])}" spellcheck="false"></label>
        <label class="field"><span class="fl" data-scrub="row">${L('行', 'Row')}</span><input data-k="row" value="${it.at[1] + 1}"></label>
      </div>` : ''}
      <div class="row"><span class="lbl">${L('放在', 'On')}</span>
        <select class="field" data-k="on" style="padding:0 6px">
          <option value="">${L('底板上', 'Baseplate')}</option>
          ${hosts.map((h2) => `<option value="${h2.id}" ${it.on === h2.id ? 'selected' : ''}>${esc(h2.address)} · ${esc(h2.name || h2.code)}</option>`).join('')}
        </select></div>
      ${['BX', 'TP', 'CU'].includes(it.type) && (p.lip || p.hinge) && !S.project.items.some((c) => c.on === it.id && c.type === 'LD')
        ? `<button class="btn line block" data-act="add-lid">${ICON.plus}${p.hinge ? L('加翻盖', 'Add hinged lid') : L('加盖子', 'Add lid')}</button>` : ''}
    </div></div>`;
  }

  // 参数分组
  const groups = [];
  for (const d of mod.params) if (!groups.includes(d.group)) groups.push(d.group);
  // 「尺寸」「分格」两组按参数认（组名在英文界面里是英文）：gx 所在的组、cols 所在的组
  const sizeG = mod.params.find((d) => d.key === 'gx')?.group;
  const divG = mod.params.find((d) => d.key === 'cols')?.group;
  for (const g of groups) {
    // 盖子装在盒子上时尺寸跟随盒子
    const follow = it.type === 'LD' && it.on && laid(it.on);
    const followNote = follow ? `<div class="note">${L(`跟随 ${esc(follow.address)} 盒子：${follow.params.gx}×${follow.params.gy} 格`, `Follows bin ${esc(follow.address)}: ${follow.params.gx} × ${follow.params.gy} units`)}</div>` : '';
    const defs = mod.params.filter((d) => d.group === g && (!d.when || d.when(p)) && !(follow && (d.key === 'gx' || d.key === 'gy')));
    if (!defs.length) { if (follow && g === sizeG) h += `<div class="sec"><div class="sec-h">${esc(g)}</div><div class="sec-b">${followNote}</div></div>`; continue; }
    h += `<div class="sec"><div class="sec-h">${g}</div><div class="sec-b">`;
    if (follow && g === sizeG) h += followNote;
    const inline = defs.filter((d) => (d.type === 'int' || d.type === 'float') && (g === sizeG || g === divG));
    if (inline.length) {
      h += `<div class="${inline.length === 3 ? 'trio' : 'pair'}">${inline.map((d) => numField(d, p[d.key])).join('')}</div>`;
    }
    for (const d of defs) {
      if (inline.includes(d)) continue;
      h += paramRow(it, d, p[d.key]);
    }
    h += `</div></div>`;
  }

  // 颜色：拓竹官方 PLA（哑光 / 基础两排）
  h += colorSection(it);

  h += `<div class="sec" id="infoSec">${infoSection(it)}</div>`;
  pane.innerHTML = h;
}

function colorSection(it) {
  const cur = String(it.color || '').toUpperCase();
  const off = officialColor(cur);
  // 颜色名：中文界面「中文名 英文名」，英文界面只用拓竹官方英文名（c.en）
  const row = (line, label) => `<div class="sw-line"><span>${label}</span><div class="swatches">${PALETTE.filter((c) => c.line === line).map((c) =>
    `<button class="sw${c.hex === cur ? ' on' : ''}" style="background:${c.hex}" data-color="${c.hex}" title="${L(`${esc(c.name)} ${esc(c.en)}`, esc(c.en))} · ${c.line} ${c.code}"></button>`).join('')}</div></div>`;
  const near = off ? null : nearestOfficial(cur);
  return `<div class="sec"><div class="sec-h">${L('耗材颜色', 'Filament colour')} <span class="acts"><span class="sw custom${off ? '' : ' on'}" title="${L('自定义颜色', 'Custom colour')}"><input type="color" data-k="color" value="${esc(it.color)}"></span></span></div><div class="sec-b">
    <div class="sw-cur"><i style="background:${esc(it.color)}"></i>${off
      ? L(`<b>${esc(off.name)}</b><span>${esc(off.line)} · ${esc(off.en)} · ${cur}</span>`, `<b>${esc(off.en)}</b><span>${esc(off.line)} · ${cur}</span>`)
      : `<b>${cur}</b><span>${L('不是拓竹官方色', 'Not an official Bambu colour')}</span><button class="btn line sm" data-act="snap-color" title="${L(`换成 ${esc(near.name)} ${near.hex}`, `Use ${esc(near.en)} ${near.hex}`)}"><i style="background:${near.hex}"></i>${L(`换成${esc(near.name)}`, `Use ${esc(near.en)}`)}</button>`}</div>
    ${row('PLA Matte', L('哑光', 'Matte'))}${row('PLA Basic', L('基础', 'Basic'))}
  </div></div>`;
}
// 配色主题：一键给整套换色（底板 / 盒身 / 按种类配盖子）
function themeSection() {
  const cur = S.project.theme || '';
  const inv = inventory(S.project.materials || [], S.laid);
  const lids = S.laid.filter((i) => i.type === 'LD');
  const nonOfficial = S.project.items.filter((i) => !officialColor(i.color)).length;
  const cards = THEMES.map((t) => {
    // 预览：底板、盒身，再加这套里实际会用到的盖子色（最多 5 个）
    const lc = [...new Set(lids.map((l) => themeColor(t, l, S.laid, inv)))];
    const show = (lc.length ? lc : [t.lid, ...Object.values(t.cats)]).filter((c, i, a) => a.indexOf(c) === i).slice(0, 5);
    return `<button class="theme-card${cur === t.id ? ' on' : ''}" data-act="theme" data-theme="${t.id}" title="${esc(t.note)}">
      <span class="tc-sw"><i style="background:${t.plate}"></i><i style="background:${t.body}"></i>${show.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
      <b>${esc(t.name)}</b><span>${esc(t.note)}</span></button>`;
  }).join('');
  return `<div class="sec"><div class="sec-h">${L('配色主题', 'Colour theme')} <span class="muted" style="font-weight:400">${L('拓竹官方 PLA', 'Bambu PLA')}</span></div><div class="sec-b">
    <div class="themes">${cards}</div>
    ${nonOfficial ? `<div class="note">${L(`${nonOfficial} 个零件用的不是拓竹官方色`, `${plural(nonOfficial, 'part')} not in official Bambu colours`)} <button class="link" data-act="snap-colors">${L('换成最接近的', 'Use nearest')}</button></div>` : ''}
  </div></div>`;
}
function setTheme(id) {
  const t = themeOf(id);
  if (!t) return;
  snapshot(true);
  const n = recolor(S.project.items, S.laid, S.project.materials, t);
  S.project.theme = t.id;
  relayout({ build: false });
  toast(n ? L(`配色「${t.name}」：改了 ${n} 个零件的颜色`, `${t.name} theme: recoloured ${plural(n, 'part')}`) : L(`已经是「${t.name}」配色`, `Already using the ${t.name} theme`), n ? L('撤销', 'Undo') : null, n ? undo : null);
}

function isDescendant(id, ancestor) {
  let cur = item(id), n = 0;
  while (cur?.on && n++ < 10) { if (cur.on === ancestor) return true; cur = item(cur.on); }
  return false;
}

function codeCard(it) {
  const i = info(it.type, it.params);
  return `<div class="code-card">
    <div><div class="cc-code">${esc(it.code)}</div><div class="cc-sub">${esc(it.address)} · ${i.size.map((v) => +v.toFixed(1)).join(' × ')} mm</div></div>
    <button class="ibtn" data-act="copy" title="${L('复制栗格码', 'Copy LiGrid code')}">${ICON.copy}</button>
  </div>`;
}
function renderCodeCard() { const it = laid(S.sel); const el = $('#codeCard'); if (it && el) el.innerHTML = codeCard(it); syncCodebox(); }

function numField(d, v) {
  const short = d.short || d.label.slice(0, 1);
  return `<label class="field" title="${esc(d.label)}${d.hint ? ' — ' + esc(d.hint) : ''}"><span class="fl" data-scrub="${d.key}">${esc(short)}</span><input data-k="${d.key}" value="${fmtNum(v)}" inputmode="decimal"><span class="unit">${esc(d.unit || '')}</span></label>`;
}
const fmtNum = (v) => (Number.isInteger(v) ? String(v) : String(+(+v).toFixed(2)));

function paramRow(it, d, v) {
  const hint = d.hint ? `<div class="hint">${esc(d.hint)}</div>` : '';
  switch (d.type) {
    case 'int': case 'float':
      return `<div class="row"><span class="lbl">${esc(d.label)}</span>${numField(d, v)}${hint}</div>`;
    case 'bool':
      return `<div class="toggle-row" title="${esc(d.hint || '')}"><span class="lbl">${esc(d.label)}</span><button class="switch${v ? ' on' : ''}" data-bool="${d.key}" role="switch" aria-checked="${!!v}"></button></div>${d.hint && v ? `<div class="hint" style="margin-top:-6px;color:var(--text-3);font-size:11px;line-height:15px">${esc(d.hint)}</div>` : ''}`;
    case 'select':
      return `<div class="row"><span class="lbl">${esc(d.label)}</span><div class="seg">${d.options.map(([val, lab]) => `<button data-sel="${d.key}" data-v="${val}" class="${String(val) === String(v) ? 'on' : ''}">${esc(lab)}</button>`).join('')}</div>${hint}</div>`;
    case 'text':
      return `<div class="row"><span class="lbl">${esc(d.label)}</span><label class="field text"><input data-k="${d.key}" data-text="1" value="${esc(v)}" spellcheck="false" placeholder="—"></label>${hint}${unsupportedHint(v)}</div>`;
    case 'labels': return labelsEditor(it);
    case 'pockets': return pocketsEditor(it);
  }
  return '';
}
function unsupportedHint(v) {
  const bad = [...new Set([...String(v || '')].filter((c) => c !== ' ' && c !== '|' && !isSupported(c)))];
  return bad.length ? `<div class="hint" style="color:var(--warn)">${L(`无法刻：${esc(bad.join(' '))}（会被跳过）`, `Can't engrave: ${esc(bad.join(' '))} (skipped)`)}</div>` : '';
}

// 分格图 + 标签
function labelsEditor(it) {
  const mod = MODULES.BX;
  const p = { ...it.params, tab: it.params.hinge ? 'none' : it.params.tab };
  const lay = mod.layout(p);
  const W = 252, sc = (W - 12) / lay.W, H = lay.D * sc + 26;
  const X = (x) => 6 + (x + lay.W / 2) * sc, Y = (y) => 6 + (lay.D / 2 - y) * sc;
  let s = `<svg class="cellmap" viewBox="0 0 ${W} ${H}" style="aspect-ratio:${W}/${H}">`;
  s += `<rect x="6" y="6" width="${lay.W * sc}" height="${lay.D * sc}" rx="${3.75 * sc}" fill="var(--raised)" stroke="var(--cell-line)"/>`;
  for (const c of lay.cells) {
    const x = X(c.x0), y = Y(c.y1), w = (c.x1 - c.x0) * sc, hh = (c.y1 - c.y0) * sc;
    const inCell = matsIn(it.id, c.i + 1);
    s += `<rect class="c${S.hlCell === c.i ? ' hl' : ''}${S.matPick ? ' pick' : ''}" data-cell="${c.i}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="${Math.min(p.corner * sc, 4)}"/>`;
    if (inCell.length) s += `<circle class="mdot-svg" cx="${x + w - 5.5}" cy="${y + hh - 5.5}" r="2.8" style="fill:${catOf(inCell[0].cat).color}"><title>${esc(inCell.map((m) => `${m.value || m.id} ×${m.qty}`).join(L('、', ', ')))}</title></circle>`;
    if (p.tab !== 'none') {
      const td = Math.min(p.tabDepth, (c.y1 - c.y0) * 0.62) * sc;
      s += `<rect class="tab" x="${x + 1}" y="${p.tab === 'back' ? y + 1 : y + hh - td - 1}" width="${w - 2}" height="${td}" rx="2"/>`;
    }
    s += `<text class="n" x="${x + 4}" y="${y + hh - 4}">${c.i + 1}</text>`;
    const lab = (p.labels || [])[c.i];
    if (lab) {
      const fs = Math.max(7, Math.min(11, (w - 6) / Math.max(2, String(lab).length) * 1.6));
      s += `<text class="t" x="${x + w / 2}" y="${p.tab === 'front' ? y + hh - 6 : y + Math.min(hh / 2, 14)}" text-anchor="middle" style="font-size:${fs}px">${esc(String(lab).replace(/\|/g, ' '))}</text>`;
    }
  }
  s += `<text class="front" x="${W / 2}" y="${H - 6}" text-anchor="middle">${L('前 · 正面刻码一侧', 'Front · engraved code side')}</text></svg>`;
  const n = lay.cells.length;
  const inputs = lay.cells.map((c) => `<label class="field text${S.hlCell === c.i ? ' hl' : ''}" data-li="${c.i}"><span class="fl">${c.i + 1}</span><input data-k="label-${c.i}" data-label="${c.i}" value="${esc((p.labels || [])[c.i] || '')}" spellcheck="false" placeholder="—">${matTag(it.id, c.i + 1)}</label>`).join('');
  const lidId = p.hinge && S.project.items.find((c) => c.on === it.id && c.type === 'LD')?.id;
  return `${pickBanner(it)}${s}<div class="hint" style="margin:-2px 0 0;color:var(--text-3);font-size:11px">${L(`按小键盘顺序计数：前排左起为 1。${p.hinge ? '翻盖盒的标签刻在盖面上' : '标签刻在斜台上'}，| 换行。`, `Numpad order: front-left is 1. ${p.hinge ? 'Labels are engraved on the lid top' : 'Labels are engraved on the label shelf'}; | breaks a line.`)}${lidId ? ` <a class="link" data-goto="${lidId}">${L('选中盖子改前沿标题 →', 'Select the lid to edit its title →')}</a>` : ''}</div>
    <div class="labels">${inputs}</div>
    ${n > 1 ? `<div style="display:flex;gap:6px"><button class="btn line" data-act="labels-paste" style="flex:1;justify-content:center">${L('批量粘贴', 'Paste list')}</button><button class="btn line" data-act="labels-clear">${L('清空', 'Clear')}</button></div>` : ''}
    ${unsupportedHint((p.labels || []).join(''))}`;
}

// 定制凹槽编辑
function pocketsEditor(it) {
  const p = it.params;
  const W0 = p.gx * SYS.G - SYS.gap, D0 = p.gy * SYS.G - SYS.gap;
  const W = 252, sc = (W - 12) / W0, H = D0 * sc + 12;
  const X = (x) => 6 + (x + W0 / 2) * sc, Y = (y) => 6 + (D0 / 2 - y) * sc;
  let s = `<svg class="cellmap" viewBox="0 0 ${W} ${H}" style="aspect-ratio:${W}/${H}"><rect x="6" y="6" width="${W0 * sc}" height="${D0 * sc}" rx="${3.75 * sc}" fill="var(--raised)" stroke="var(--cell-line)"/>`;
  (p.pockets || []).forEach((k, i) => {
    const round = k.shape === 'circle' || k.shape === 'finger';
    const w = +k.w || 10, d = round ? w : +k.d || 10;
    const r = k.shape === 'slot' ? Math.min(w, d) / 2 : round ? w / 2 : +k.r || 1;
    const inP = matsIn(it.id, i + 1);
    const dot = inP.length ? `<circle class="mdot-svg" cx="${X(+k.x + w / 2) - 5}" cy="${Y(+k.y - d / 2) - 5}" r="2.8" style="fill:${catOf(inP[0].cat).color}"/>` : '';
    s += `<rect class="c${S.hlPocket === i ? ' hl' : ''}${S.matPick ? ' pick' : ''}" data-pocket="${i}" x="${X(+k.x - w / 2)}" y="${Y(+k.y + d / 2)}" width="${w * sc}" height="${d * sc}" rx="${r * sc}" style="${k.shape === 'finger' ? 'stroke-dasharray:3 2' : ''}"/>`;
    s += `<text class="n" x="${X(+k.x)}" y="${Y(+k.y) + 3}" text-anchor="middle">${i + 1}</text>${dot}`;
  });
  s += `</svg>`;
  const shapes = [['rect', L('矩形', 'Rect')], ['circle', L('圆', 'Circle')], ['slot', L('长圆', 'Slot')], ['finger', L('指槽', 'Finger')]];
  const rows = (p.pockets || []).map((k, i) => {
    const round = k.shape === 'circle' || k.shape === 'finger';
    const f = (key, short, unit) => `<label class="field"><span class="fl" data-scrub="pk-${i}-${key}">${short}</span><input data-k="pk-${i}-${key}" data-pk="${i}" data-pkk="${key}" value="${fmtNum(+k[key] || 0)}" inputmode="decimal"><span class="unit">${unit}</span></label>`;
    return `<div class="pocket${S.hlPocket === i ? ' hl' : ''}" data-pi="${i}">
      <div class="pocket-h"><span class="mono muted" style="width:14px;text-align:center">${i + 1}</span>
        <div class="seg">${shapes.map(([v, l]) => `<button data-pks="${i}" data-v="${v}" class="${k.shape === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="ibtn" data-pkdel="${i}" title="${L('删除', 'Delete')}">${ICON.x}</button></div>
      <div class="trio">${f('x', 'X', 'mm')}${f('y', 'Y', 'mm')}${f('depth', L('深', 'Dp'), 'mm')}</div>
      <div class="trio">${f('w', round ? '⌀' : 'W', 'mm')}${round ? '' : f('d', 'D', 'mm')}${k.shape === 'rect' ? f('r', 'R', 'mm') : ''}</div>
      ${k.shape !== 'finger' ? `<label class="field text"><input data-k="pk-${i}-label" data-pk="${i}" data-pkk="label" data-text="1" value="${esc(k.label || '')}" placeholder="${L('凹槽下方刻字（可空）', 'Text below the pocket (optional)')}" spellcheck="false"></label>` : ''}
    </div>`;
  }).join('');
  return `${pickBanner(it)}${s}<div class="pockets">${rows}</div><button class="btn line block" data-act="pk-add">${ICON.plus}${L('添加凹槽', 'Add pocket')}</button>`;
}

function infoSection(it) {
  const i = info(it.type, it.params);
  const m = S.meshes.get(it.id);
  const vol = m ? m.volume / 1000 : null;
  const units = L(`${it.size.gx} × ${it.size.gy} 格`, `${it.size.gx} × ${it.size.gy} units`);
  return `<div class="sec-h">${L('信息', 'Info')}</div><div class="sec-b">
    <dl class="info-grid">
      <dt>${L('外形', 'Size')}</dt><dd>${i.size.map((v) => +v.toFixed(2)).join(' × ')} mm</dd>
      <dt>${L('占位', 'Footprint')}</dt><dd>${it.type === 'BP' ? units : `${units} · ${it.address}`}</dd>
      <dt>${L('实体体积', 'Volume')}</dt><dd>${vol != null ? vol.toFixed(1) + ' cm³' : '…'}</dd>
      <dt>${L('PLA 上限', 'PLA max')}</dt><dd>${vol != null ? '≈ ' + Math.round(vol * 1.24) + ' g' : '…'}</dd>
      ${m ? `<dt>${L('网格', 'Mesh')}</dt><dd>${L(`${(m.indices.length / 3).toLocaleString()} 面`, `${(m.indices.length / 3).toLocaleString('en-US')} tris`)} · ${m.ms} ms</dd>` : ''}
    </dl>
    ${i.lines.map((l) => `<div class="note">${esc(l)}</div>`).join('')}
    ${issuesFor(it.id).map((w) => `<div class="warn">${esc(w)}</div>`).join('')}
  </div>`;
}
function renderInfoOnly() { const it = laid(S.sel); const el = $('#infoSec'); if (it && el) el.innerHTML = infoSection(it); renderPrint(); }

function projectPanel() {
  const items = S.laid;
  const plate = items.find((i) => i.type === 'BP');
  const used = items.filter((i) => !i.on && i.type !== 'BP').reduce((s, i) => s + i.size.gx * i.size.gy, 0);
  const total = plate ? plate.size.gx * plate.size.gy : 0;
  const vol = items.reduce((s, i) => s + (S.meshes.get(i.id)?.volume || 0), 0) / 1000;
  const cells = items.filter((i) => i.type === 'BX').reduce((s, i) => s + i.params.cols * i.params.rows, 0) + items.filter((i) => i.type === 'TP').reduce((s, i) => s + MODULES.TP.plan(i.params).slots.length, 0);
  const ov = overlaps(items);
  const rows = items.filter((i) => i.type !== 'BP').sort((a, b) => a.address.localeCompare(b.address, 'zh')).map((i) => `
    <tr data-goto="${i.id}"><td class="a">${esc(i.address.split('·')[1] || i.address)}</td><td>${esc(i.name || MODULES[i.type].name)}</td><td class="c">${esc(i.code)}</td></tr>`).join('');
  return `<div class="head">
      <div class="head-top"><span class="type-badge" style="background:var(--text);color:var(--panel)">${L('收纳', 'Set')}</span>
        <input class="head-name" data-k="projname" value="${esc(S.project.name)}" spellcheck="false"></div>
      ${S.project.note ? `<div class="muted" style="line-height:17px">${esc(S.project.note)}</div>` : ''}
    </div>
    <div class="sec"><div class="sec-h">${L('计数', 'Counts')}</div><div class="sec-b">
      <div class="stat-row">
        <div class="stat"><b>${used}<span style="font-size:11px;color:var(--text-3)">/${total}</span></b><span>${L('格已占用', 'units used')}</span></div>
        <div class="stat"><b>${cells}</b><span>${L('分格 / 槽位', 'slots')}</span></div>
        <div class="stat"><b>${Math.round(vol * 1.24)}</b><span>${L('g PLA 上限', 'g PLA max')}</span></div>
      </div>
      ${ov.map(([a, b]) => `<div class="warn">${L(`占位重叠：${esc(laid(a)?.address)} 与 ${esc(laid(b)?.address)}`, `Overlap: ${esc(laid(a)?.address)} and ${esc(laid(b)?.address)}`)}</div>`).join('')}
      ${projectWarnings(items, S.project).map((w) => `<div class="warn" data-goto="${w.id}" style="cursor:pointer">${esc(w.msg)}</div>`).join('')}
    </div></div>
    <div class="sec"><div class="sec-h">${L('打印机与底板', 'Printer & baseplate')}</div><div class="sec-b">
      ${(() => { const pr = printerOf(S.project); const [a, b] = maxPlate(pr); return `<button class="printer-card" data-act="wizard">
        <div class="pc-bed" style="aspect-ratio:${pr.bedW}/${pr.bedD}"></div>
        <div class="pc-txt"><b>Bambu Lab ${esc(pr.name)}</b><span>${pr.bedW}×${pr.bedD} · ${L(`最大 ${a}×${b} 格`, `max ${a} × ${b} units`)}</span></div>
        <span class="pc-go">${L('更换', 'Change')}</span></button>`; })()}
      ${plate?.params.mount === 'skadis' ? `<div class="note">${L('挂在 IKEA SKÅDIS 洞洞板上：挂架在打印页的分盘里', 'Hangs on an IKEA SKÅDIS pegboard: brackets are on the Print tab plates')}</div>` : ''}
    </div></div>
    ${themeSection()}
    <div class="sec"><div class="sec-h">${L('清单', 'Parts list')} <span class="acts"><button class="ibtn" data-act="csv" title="${L('导出 CSV', 'Export CSV')}">${ICON.dl}</button></span></div><div class="sec-b">
      <table class="bom">${rows || `<tr><td class="muted">${L('还没有零件', 'No parts yet')}</td></tr>`}</table>
    </div></div>
    ${matsSection()}
    <div class="sec"><div class="sec-h">${L('提示', 'Tips')}</div><div class="sec-b">
      <div class="note">${L('点选零件编辑参数；拖动零件按格吸附移动', 'Click a part to edit it; drag to move it, snapping to the grid')}</div>
      <div class="note">${L('顶部输入栗格码回车，直接生成或改写选中零件', 'Type a LiGrid code at the top and press Enter to create a part or rewrite the selected one')}</div>
      <div class="note">${L(`在 Claude Code 里描述需求，它会改 projects/${esc(S.name || '…')}.json，这里实时刷新`, `Describe what you need in Claude Code: it edits projects/${esc(S.name || '…')}.json and this view updates live`)}</div>
    </div></div>`;
}

// ── 右侧事件 ──
const pane = $('#paneDesign');
pane.addEventListener('click', (e) => {
  const t = e.target;
  const act = t.closest('[data-act]')?.dataset.act;
  const it = item(S.sel);
  if (act === 'del' && it) return removeItem(it.id);
  if (act === 'dup' && it) return duplicateItem(it.id);
  if (act === 'focus' && it) return viewer.view(viewer.viewKind || 'persp', it.id);
  if (act === 'copy' && it) { navigator.clipboard?.writeText(formatCode(it.type, it.params)); return toast(L('已复制栗格码', 'LiGrid code copied')); }
  if (act === 'csv') return exportCSV();
  if (act === 'wizard') return wizard.open();
  if (act === 'pick-cancel') return cancelPick();
  if (act === 'mats') return showMatsTab();
  if (act === 'mats-table') return mats.openTable();
  const mgo = t.closest('[data-mgo]');
  if (mgo) { e.preventDefault(); const m = (S.project.materials || []).find((x) => x.id === mgo.dataset.mgo); showMatsTab(); return revealMaterial(m); }
  if (act === 'add-lid' && it) return addItem('LD', {});
  if (act === 'theme') return setTheme(t.closest('[data-theme]').dataset.theme);
  if (act === 'snap-colors') { snapshot(true); const n = snapToOfficial(S.project.items); relayout({ build: false }); return toast(L(`${n} 个零件换成了最接近的拓竹官方色`, `${plural(n, 'part')} switched to the nearest official Bambu colour`), L('撤销', 'Undo'), undo); }
  if (act === 'snap-color' && it) return setProp(it.id, { color: nearestOfficial(it.color).hex });
  if (act === 'labels-clear' && it) return setParams(it.id, { labels: [] });
  if (act === 'labels-paste' && it) return pasteLabels(it);
  if (act === 'pk-add' && it) {
    const pk = [...(it.params.pockets || []), { shape: 'rect', x: 0, y: 0, w: 20, d: 14, depth: 8, r: 1.5, label: '' }];
    return setParams(it.id, { pockets: pk });
  }
  const goto = t.closest('[data-goto]');
  if (goto) return select(goto.dataset.goto);
  const b = t.closest('[data-bool]');
  if (b && it) return setParams(it.id, { [b.dataset.bool]: !it.params[b.dataset.bool] });
  const sel = t.closest('[data-sel]');
  if (sel && it) {
    const d = MODULES[it.type].params.find((x) => x.key === sel.dataset.sel);
    return setParams(it.id, { [d.key]: d.num ? Number(sel.dataset.v) : sel.dataset.v });
  }
  const sw = t.closest('[data-color]');
  if (sw && it) return setProp(it.id, { color: sw.dataset.color });
  const cell = t.closest('[data-cell]');
  if (cell && S.matPick && it) return assignMaterial(S.matPick, it.id, +cell.dataset.cell + 1);
  const pkPick = t.closest('[data-pocket]');
  if (pkPick && S.matPick && it) return assignMaterial(S.matPick, it.id, +pkPick.dataset.pocket + 1);
  if (cell) { S.hlCell = +cell.dataset.cell; renderRight(); $(`[data-label="${S.hlCell}"]`)?.focus(); return; }
  const pkc = t.closest('[data-pocket]');
  if (pkc) { S.hlPocket = +pkc.dataset.pocket; renderRight(); return; }
  const pks = t.closest('[data-pks]');
  if (pks && it) { const pk = structuredClone(it.params.pockets); pk[+pks.dataset.pks].shape = pks.dataset.v; return setParams(it.id, { pockets: pk }); }
  const pkd = t.closest('[data-pkdel]');
  if (pkd && it) { const pk = structuredClone(it.params.pockets); pk.splice(+pkd.dataset.pkdel, 1); S.hlPocket = null; return setParams(it.id, { pockets: pk }); }
});
pane.addEventListener('focusin', (e) => {
  if (e.target.dataset.k === 'name' || e.target.dataset.k === 'projname') snapshot(true);
  const li = e.target.dataset.label;
  if (li != null) { S.hlCell = +li; $$('.cellmap .c', pane).forEach((r) => r.classList.toggle('hl', r.dataset.cell === li)); $$('[data-li]', pane).forEach((r) => r.classList.toggle('hl', r.dataset.li === li)); }
  const pi = e.target.dataset.pk;
  if (pi != null) { S.hlPocket = +pi; $$('.cellmap .c', pane).forEach((r) => r.classList.toggle('hl', r.dataset.pocket === pi)); $$('.pocket', pane).forEach((r) => r.classList.toggle('hl', r.dataset.pi === pi)); }
});
// 文本：实时
pane.addEventListener('input', (e) => {
  const t = e.target;
  const it = item(S.sel);
  if (t.dataset.k === 'projname') { S.project.name = t.value; $('#projName').textContent = t.value || S.name; scheduleSave(); return; }
  if (!it) return;
  if (t.dataset.k === 'name') { it.name = t.value; renderLayers(); scheduleSave(); return; }
  if (t.dataset.label != null) {
    const labels = [...(it.params.labels || [])];
    const nCells = MODULES.BX.layout(it.params).cells.length;
    while (labels.length < nCells) labels.push('');
    labels[+t.dataset.label] = t.value;
    while (labels.length && !labels[labels.length - 1]) labels.pop();
    return setParams(it.id, { labels }, { render: false });
  }
  if (t.dataset.pk != null && t.dataset.text) {
    const pk = structuredClone(it.params.pockets); pk[+t.dataset.pk][t.dataset.pkk] = t.value;
    return setParams(it.id, { pockets: pk }, { render: false });
  }
  if (t.dataset.text) return setParams(it.id, { [t.dataset.k]: t.value }, { render: false });
  if (t.dataset.k === 'color') return setProp(it.id, { color: t.value }, { render: false });
});
// 数字：回车 / 失焦提交
pane.addEventListener('change', (e) => commitField(e.target));
pane.addEventListener('keydown', (e) => {
  const t = e.target;
  if (e.key === 'Enter' && t.tagName === 'INPUT') { commitField(t); t.select?.(); }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && t.dataset.k && !t.dataset.text && t.dataset.label == null) {
    e.preventDefault();
    stepField(t.dataset.k, (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1));
  }
});
function commitField(t) {
  const it = item(S.sel);
  const k = t.dataset.k;
  if (!it || !k || t.dataset.text || t.dataset.label != null || k === 'name' || k === 'projname' || k === 'color') return;
  if (k === 'on') {
    const on = t.value || null;
    const patch = { on };
    if (!on) { const plate = S.laid.find((i) => i.type === 'BP'); patch.at = firstFree(S.laid.filter((i) => i.id !== it.id), plate, it.params.gx || 1, it.params.gy || 1); }
    setProp(it.id, patch);
    if (on && it.type === 'LD') { const h2 = item(on); if (h2) setParams(it.id, { gx: h2.params.gx, gy: h2.params.gy }); }
    return;
  }
  if (k === 'col' || k === 'row') {
    let v = t.value.trim().toUpperCase();
    let n = k === 'col' ? (/^[A-Z]+$/.test(v) ? [...v].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0) - 1 : Number(v) - 1) : Number(v) - 1;
    if (!Number.isFinite(n)) return renderRight();
    const at = [...it.at]; at[k === 'col' ? 0 : 1] = Math.max(0, Math.round(n));
    return setProp(it.id, { at });
  }
  if (t.dataset.pk != null) {
    const pk = structuredClone(it.params.pockets);
    pk[+t.dataset.pk][t.dataset.pkk] = Number(t.value) || 0;
    return setParams(it.id, { pockets: pk });
  }
  const v = evalNum(t.value);
  if (v == null) return renderRight();
  setParams(it.id, { [k]: v });
}
function evalNum(s) {
  s = String(s).trim();
  if (!/^[\d.+\-*/() ]+$/.test(s)) return null;
  try { const v = Function(`"use strict";return (${s})`)(); return Number.isFinite(v) ? v : null; } catch { return null; }
}
function stepField(k, n) {
  const it = item(S.sel);
  if (!it) return;
  if (k === 'col' || k === 'row') { const at = [...it.at]; at[k === 'col' ? 0 : 1] = Math.max(0, at[k === 'col' ? 0 : 1] + Math.sign(n)); return setProp(it.id, { at }); }
  const m = k.match(/^pk-(\d+)-(\w+)$/);
  if (m) { const pk = structuredClone(it.params.pockets); pk[+m[1]][m[2]] = +((+pk[+m[1]][m[2]] || 0) + n * 0.5).toFixed(2); return setParams(it.id, { pockets: pk }); }
  const d = MODULES[it.type].params.find((x) => x.key === k);
  if (!d) return;
  const step = d.type === 'int' ? 1 : d.step || 0.1;
  setParams(it.id, { [k]: +(it.params[k] + n * step).toFixed(3) });
}
// Figma 式拖拽调值：按住字段左侧字母左右拖
pane.addEventListener('pointerdown', (e) => {
  const fl = e.target.closest('[data-scrub]');
  if (!fl) return;
  e.preventDefault();
  const k = fl.dataset.scrub;
  let acc = 0, lastX = e.clientX;
  fl.setPointerCapture(e.pointerId);
  document.body.style.cursor = 'ew-resize';
  snapshot(true);
  const move = (ev) => {
    acc += ev.clientX - lastX; lastX = ev.clientX;
    const stepPx = 7;
    while (Math.abs(acc) >= stepPx) { stepField(k, Math.sign(acc)); acc -= Math.sign(acc) * stepPx; }
  };
  const up = () => { fl.removeEventListener('pointermove', move); fl.removeEventListener('pointerup', up); document.body.style.cursor = ''; };
  fl.addEventListener('pointermove', move);
  fl.addEventListener('pointerup', up);
});
function pasteLabels(it) {
  const n = MODULES.BX.layout(it.params).cells.length;
  modal(`<div class="sheet" style="width:min(520px,calc(100vw - 48px))">
    <div class="sheet-h"><div><h2>${L('批量粘贴标签', 'Paste labels')}</h2><p>${L(`每行或用逗号分隔一个，按小键盘顺序（前排左起为 1）填入 ${n} 格`, `One per line or comma-separated, filled in numpad order (front-left is 1) into ${plural(n, 'compartment')}`)}</p></div><button class="ibtn" data-close>${ICON.x}</button></div>
    <div style="padding:16px 24px 20px;display:grid;gap:12px">
      <textarea id="pasteBox" rows="8" style="width:100%;resize:vertical;border:1px solid var(--line);border-radius:8px;padding:10px;font:13px/20px var(--mono);outline-color:var(--accent)" placeholder="0R, 10R, 100R, 1k&#10;4k7, 10k, 47k, 100k">${esc((it.params.labels || []).join(', '))}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn line" data-close>${L('取消', 'Cancel')}</button><button class="btn primary" id="pasteOk">${L('填入', 'Fill in')}</button></div>
    </div></div>`);
  $('#pasteBox').focus();
  $('#pasteOk').onclick = () => {
    const labels = $('#pasteBox').value.split(/[\n,，、\t]+/).map((s) => s.trim()).filter(Boolean).slice(0, n);
    closeModal();
    setParams(it.id, { labels });
  };
}

// ───────────────────────── 右侧：打印 ─────────────────────────
function renderPrint() { printUI.render($('#panePrint'), laid(S.sel)); }
$('#panePrint').addEventListener('click', (e) => printUI.onClick(e));
function exportAll3MF() { printUI.exportAll('3mf'); }

// 打印机 / 底板
function setPrinter(id) {
  snapshot(true);
  S.project.printer = id;
  try { localStorage.setItem('gewu.printer', id); } catch { /* 隐私模式 */ }
  relayout({ build: false });
  toast(L(`打印机：${printerOf(S.project).name}`, `Printer: ${printerOf(S.project).name}`), L('撤销', 'Undo'), undo);
}
function applyPlate({ printer, gx, gy, mount }) {
  snapshot(true);
  S.project.printer = printer;
  try { localStorage.setItem('gewu.printer', printer); } catch { /* 隐私模式 */ }
  const ex = S.project.items.find((i) => i.type === 'BP');
  const code = `BP-${gx}x${gy}`;
  if (ex) ex.params = normalize('BP', { ...ex.params, fit: false, gx, gy, mount });
  else S.project.items.unshift(normItem({ type: 'BP', code, params: { mount } }));
  relayout();
  const pl = S.project.items.find((i) => i.type === 'BP');
  toast(`${formatCode('BP', pl.params)} · ${printerOf(S.project).name}${mount === 'skadis' ? L(' · SKÅDIS 挂架已加进打印', ' · SKÅDIS brackets added to print') : ''}`, L('撤销', 'Undo'), undo);
}
const printUI = createPrint({ S, esc, ICON, toast, download, laid, select: (id) => select(id), setPrinter, openWizard: () => wizard.open() });
const wizard = createWizard({ S, esc, modal, closeModal, toast, applyPlate, bambuPrinter: () => printUI.bambu?.prefs?.printer || null });
const tour = createTour({ S, viewer, $, select: (id) => select(id) });

// ───────────────────────── 物料 ─────────────────────────
// 物料在 S.project.materials；in + cell 指向「哪个盒子的第几格」。点物料 → 选中盒子、掀开它的盖、点亮那一格
function curMatById(id) { return inventory(S.project.materials || [], S.laid).find((m) => m.id === id) || null; }
function curMat() { return S.mat ? inventory(S.project.materials || [], S.laid).find((m) => m.id === S.mat) || null : null; }
function matsIn(boxId, cell) { return (S.project.materials || []).filter((m) => m.in === boxId && (m.cell || 1) === cell); }
function showMatsTab() { $('.tabs[data-for="left"] [data-tab="mats"]').click(); }
function editMaterials(fn) { snapshot(true); fn(); scheduleSave(); mats.render(); shelf.render(); renderLayers(); renderRight(); }
function clearMat() {
  S.mat = null;
  viewer.mark(null);
  viewer.chipSel = null;
  viewer.dirty();
}
function revealMaterial(m) {
  if (!m) return;
  if (!m.in || !item(m.in)) return startPick(m);
  S.matPick = null;
  document.body.classList.remove('picking');
  if (S.sel !== m.in) select(m.in);
  S.mat = m.id;
  viewer.chipSel = m.id;
  S.open.add(m.in);
  renderLayers();
  const box = laid(m.in);
  const cells = cellsOf(box);
  const c = cells.find((x) => x.n === (m.cell || 1)) || cells[0];
  S.hlCell = box.type === 'BX' ? (m.cell || 1) - 1 : null;
  S.hlPocket = box.type === 'CU' ? (m.cell || 1) - 1 : null;
  renderRight();
  // 选中盒子时盖子已经掀开（syncOpen），这里点亮那一格
  viewer.mark(m.in, c?.rect || null, catOf(m.cat).color);
  mats.render();
}
function startPick(m) {
  if (!m) return;
  S.matPick = m.id;
  S.mat = m.id;
  viewer.mark(null);
  document.body.classList.add('picking');
  mats.render();
  renderRight();
  toast(L(`${m.value || m.id} 放哪一格？在 3D 里点那个格子，或者点右侧分格图。Esc 取消`, `Where does ${m.value || m.id} go? Click a compartment in 3D or on the map at right. Esc to cancel`));
}
function cancelPick() {
  S.matPick = null;
  document.body.classList.remove('picking');
  mats.render();
  renderRight();
}
// 3D 里点了一下：换算成盒子局部坐标，落在哪一格就放哪一格（点在隔板上取最近的一格）
function pickCell(id, pt) {
  if (!id) return cancelPick();
  const box = laid(boxOf(id));
  const cells = box ? cellsOf(box) : [];
  if (!cells.length || !pt) { toast(L('点一个分格盒、定制盒或编带架里的格子', 'Click a compartment in a divided bin, custom bin or tape holder')); return; }
  const lx = pt.x - box.pos.x, ly = pt.y - box.pos.y;
  const dist = (k) => Math.hypot(Math.max(k.rect.x0 - lx, 0, lx - k.rect.x1), Math.max(k.rect.y0 - ly, 0, ly - k.rect.y1));
  const c = cells.reduce((a, b) => (dist(b) < dist(a) ? b : a));
  assignMaterial(S.matPick, box.id, c.n);
}
function assignMaterial(mid, boxId, cell) {
  const m = (S.project.materials || []).find((x) => x.id === mid);
  const box = item(boxId);
  if (!m || !box) return;
  snapshot(true);
  const others = matsIn(boxId, cell).filter((x) => x.id !== mid);
  m.in = boxId;
  m.cell = cell;
  // 空着标签的格子顺手写上物料的值（翻盖盒会刻到盖面上）
  if (m.value && box.type === 'BX') {
    const labels = [...(box.params.labels || [])];
    if (!String(labels[cell - 1] || '').trim()) { while (labels.length < cell) labels.push(''); labels[cell - 1] = m.value; box.params = normalize('BX', { ...box.params, labels }); }
  }
  if (m.value && box.type === 'CU' && box.params.pockets?.[cell - 1] && !String(box.params.pockets[cell - 1].label || '').trim()) {
    const pk = structuredClone(box.params.pockets);
    pk[cell - 1].label = m.value;
    box.params = normalize('CU', { ...box.params, pockets: pk });
  }
  S.matPick = null;
  document.body.classList.remove('picking');
  relayout();
  revealMaterial(m);
  toast(`${m.value || m.id} → ${locOf(m, S.laid)}${others.length ? L(`，和 ${others.map((o) => o.value || o.id).join('、')} 同一格`, `, shared with ${others.map((o) => o.value || o.id).join(', ')}`) : ''}`, L('撤销', 'Undo'), undo);
}
function pickBanner(it) {
  const m = S.matPick && (S.project.materials || []).find((x) => x.id === S.matPick);
  if (!m) return '';
  const what = `<b>${esc(m.value || m.id)}</b>${m.pkg ? ` <small>${esc(m.pkg)}</small>` : ''}`;
  return `<div class="pick-banner"><i class="mdot" style="--c:${catOf(m.cat).color}"></i><span>${L(`把 ${what} 放进第几格？点下面的格子`, `Which compartment for ${what}? Click one below`)}</span><button class="ibtn" data-act="pick-cancel" title="${L('取消  Esc', 'Cancel  Esc')}">${ICON.x}</button></div>`;
}
function matTag(boxId, n) {
  const mm = matsIn(boxId, n);
  if (!mm.length) return '';
  const q = mm.reduce((s, m) => s + (+m.qty || 0), 0);
  return `<button class="ltag${mm.some((m) => m.id === S.mat) ? ' on' : ''}" data-mgo="${esc(mm[0].id)}" title="${esc(mm.map((m) => `${m.value || ''} ${m.pkg || ''} ×${m.qty} · ${m.id}`).join('\n'))}"><i style="--c:${catOf(mm[0].cat).color}"></i>${int(q)}${mm.length > 1 ? '+' : ''}</button>`;
}
function matsSection() {
  const all = inventory(S.project.materials || [], S.laid);
  if (!all.length) return `<div class="sec"><div class="sec-h">${L('物料', 'Parts')}</div><div class="sec-b">
    <div class="note">${L('给盒子的分格写上标签（10k、100n…），这里就会按格列出物料；选中一条可以填数量、型号、项目。', 'Label the compartments (10k, 100n…) and the parts are listed here by compartment. Select one to add quantity, part number and project.')}</div></div></div>`;
  const st = materialStats(all);
  const bar = st.cats.map((c) => `<i style="--c:${catOf(c.key).color};flex-grow:${c.kinds}" title="${esc(catOf(c.key).name)} ${L(`${c.kinds} 种`, c.kinds)}"></i>`).join('');
  const warns = materialWarnings(S.project.materials || [], S.laid);
  const unplaced = (S.project.materials || []).filter((m) => !locOf(m, S.laid)).length;
  return `<div class="sec"><div class="sec-h">${L('物料', 'Parts')} <span class="acts"><button class="ibtn" data-act="mats-table" title="${L('物料表 · 统计', 'Parts table · stats')}"><svg class="i" viewBox="0 0 16 16"><rect x="2.5" y="3" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M2.5 9.8h11M6.5 6.5V13"/></svg></button></span></div><div class="sec-b">
    <div class="stat-row">
      <div class="stat" data-act="mats" style="cursor:pointer"><b>${st.total.kinds}</b><span>${L('种物料', 'part types')}</span></div>
      <div class="stat"><b>${st.total.registered ? int(st.total.qty) : '—'}</b><span>${L(`件${st.total.slots ? ` · ${st.total.registered} 种有数` : ''}`, `pcs${st.total.slots ? ` · ${st.total.registered} counted` : ''}`)}</span></div>
      <div class="stat"><b>${st.total.amount ? `¥${st.total.amount < 1000 ? st.total.amount.toFixed(0) : int(Math.round(st.total.amount))}` : '—'}</b><span>${L('金额', 'value')}</span></div>
    </div>
    <div class="mt-bar sm">${bar}</div>
    <div class="mat-catline">${st.cats.map((c) => `<span><i style="--c:${catOf(c.key).color}"></i>${esc(catOf(c.key).name)} ${c.kinds}</span>`).join('')}</div>
    ${unplaced ? `<div class="warn" data-act="mats" style="cursor:pointer">${L(`还有 ${unplaced} 种没放进分格 →`, `${plural(unplaced, 'part')} not in a compartment yet →`)}</div>` : ''}
    ${warns.map((w) => `<div class="warn">${esc(w.msg)}</div>`).join('')}
  </div></div>`;
}
shelf = createShelf({
  S, $, esc,
  open: (n) => loadProject(n),
  create: () => newProject(),
  onChange: () => { mats?.render(); if (S.spread === 'all') refreshScene(); },
});
mats = createMaterials({
  S, $, esc, toast, modal, closeModal, download, undo, shelf,
  edit: editMaterials, reveal: revealMaterial, startPick,
  clear: () => { clearMat(); mats.render(); renderLayers(); renderRight(); },
  hover: (id) => viewer.hover(id),
  openProject: (n) => loadProject(n),
  selectBox: async (id, file) => { if (file && file !== S.name) await loadProject(file); if (item(id)) select(id); },
  showTab: showMatsTab,
});
shelf.refresh();
$('#btnTour').addEventListener('click', () => (tour.active ? tour.stop() : tour.start()));
printUI.getBambu();

function exportCSV() {
  const rows = [EN ? ['Position code', 'LiGrid code', 'Name', 'Compartments', 'Labels'] : ['位置码', '栗格码', '名称', '分格', '标签']];
  for (const i of S.laid) {
    if (i.type === 'BP') continue;
    const labels = i.type === 'BX' ? (i.params.labels || []).map((l, k) => `${k + 1}:${l}`).join(' ') : '';
    rows.push([i.address, i.code, i.name || MODULES[i.type].name, i.type === 'BX' ? i.params.cols * i.params.rows : '', labels]);
  }
  const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(new TextEncoder().encode(csv), `${S.project.name}_${L('清单', 'parts-list')}.csv`, 'text/csv');
}
function download(bytes, name, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name.replace(/[\\/:*?"<>|]/g, '_') });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ───────────────────────── 浮层 / 提示 ─────────────────────────
function toast(msg, action, fn) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<i class="t-dot"></i><span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { fn(); el.remove(); };
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220); }, action ? 6000 : 2400);
}
function modal(html) {
  const m = $('#modal');
  m.innerHTML = html;
  m.classList.remove('hidden');
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
function popover(anchor, html, onClick) {
  const p = $('#pop');
  p.innerHTML = html;
  const r = anchor.getBoundingClientRect();
  p.style.left = r.left + 'px';
  p.style.top = r.bottom + 6 + 'px';
  p.classList.remove('hidden');
  const off = (e) => { if (!p.contains(e.target) && e.target !== anchor) { p.classList.add('hidden'); document.removeEventListener('pointerdown', off); } };
  setTimeout(() => document.addEventListener('pointerdown', off), 0);
  p.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { p.classList.add('hidden'); document.removeEventListener('pointerdown', off); onClick(b.dataset.v); } };
}

$('#projBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const list = await (await fetch('/api/projects')).json();
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? L('刚刚', 'just now') : s < 3600 ? L(`${Math.round(s / 60)} 分钟前`, `${Math.round(s / 60)} min ago`) : s < 86400 ? L(`${Math.round(s / 3600)} 小时前`, `${Math.round(s / 3600)} h ago`) : L(`${Math.round(s / 86400)} 天前`, `${plural(Math.round(s / 86400), 'day')} ago`); };
  popover(btn, `<div class="pop-title">projects/</div>
    ${list.map((p) => `<button class="pi${p.name === S.name ? ' on' : ''}" data-v="open:${esc(p.name)}">${ICON.folder}<span>${esc(p.title)}</span><small>${ago(p.mtime)}</small></button>`).join('')}
    <hr><button class="pi" data-v="new">${ICON.plus}<span>${L('新建收纳', 'New set')}</span></button>`, (v) => {
    if (v === 'new') return newProject();
    loadProject(v.slice(5));
  });
});

$('#btnRules').addEventListener('click', showRules);
function showRules() {
  modal(`<div class="sheet">
    <div class="sheet-h"><div><h2>${L('栗格计数法', 'LiGrid counting rules')}</h2><p>${L('一个零件 = 一个栗格码；一个位置 = 一个位置码。说得出，就做得出。', 'One part = one LiGrid code; one place = one position code. If you can say it, you can print it.')}</p></div><button class="ibtn" data-close>${ICON.x}</button></div>
    <div class="rules">
      <div class="rule"><span class="k">${L('格 · G', 'Unit · G')}</span><div class="big">42<small>mm</small></div><p>${L('水平计数单位。宽、深都按格数说，1 格盒外形 41.5 mm，留 0.5 mm 缝。兼容 Gridfinity。', 'Horizontal unit. Width and depth are counted in units; a 1-unit bin measures 41.5 mm, leaving a 0.5 mm gap. Gridfinity compatible.')}</p></div>
      <div class="rule"><span class="k">${L('层 · H', 'Layer · H')}</span><div class="big">7<small>mm</small></div><p>${L('高度计数单位。3 层盒 = 21 mm 到口沿，另加 4 mm 堆叠唇。底座占 1 层，所以内腔深 = (层 − 1) × 7。', 'Height unit. A 3-layer bin is 21 mm to the rim, plus a 4 mm stacking lip. The base takes 1 layer, so cavity depth = (layers − 1) × 7.')}</p></div>
      <div class="rule"><span class="k">${L('分 · DIV', 'Divisions · DIV')}</span><div class="big">${L('列×行', 'C×R')}</div><p>${L('盒内分格按列 × 行计。4×2 就是左右 4 列、前后 2 行，共 8 格。', 'Compartments are counted as columns × rows. 4×2 means 4 columns left to right and 2 rows front to back: 8 compartments.')}</p></div>
      <div class="rule full"><span class="k">${L('栗格码 · CODE', 'LiGrid code')}</span>
        <div class="codeline"><span class="c1">BX</span><i>-</i><span class="c2">2x1x3</span><i>-</i><span class="c3">4x2</span><i>.</i><span class="c4">M</span></div>
        <div class="legend">
          <b class="k1">BX</b><span>${L('类型：BX 分格盒 · LD 盖子 · TP 编带架 · BP 底板 · CU 定制盒', 'Type: BX divided bin · LD lid · TP tape holder · BP baseplate · CU custom bin')}</span>
          <b class="k2">2x1x3</b><span>${L('宽 × 深 × 高：2 格 × 1 格 × 3 层（底板写 BP-5x4，或 BP-F230x180 按抽屉毫米尺寸补边）', 'Width × depth × height: 2 units × 1 unit × 3 layers (baseplates: BP-5x4, or BP-F230x180 to fill a drawer given in mm)')}</span>
          <b class="k3">4x2</b><span>${L('分格：4 列 × 2 行（编带架这里写编带宽度，如 TP-2x2x2-8）', 'Compartments: 4 columns × 2 rows (tape holders put the tape width here, e.g. TP-2x2x2-8)')}</span>
          <b class="k4">.M</b><span>${L('可选标记：H 翻盖合页（盒 BX.H 配盖 LD.H）· M 磁铁 · N 无堆叠唇 · P 无标签台 · S 叠放盖 · L 编带架加唇 · K 挂 IKEA SKÅDIS 洞洞板（底板）', 'Optional flags: H hinged lid (bin BX.H with lid LD.H) · M magnets · N no stacking lip · P no label shelf · S stacking lid · L tape holder lip · K hangs on an IKEA SKÅDIS pegboard (baseplate)')}</span>
        </div>
        <p>${L('每个盒子正面左下角都刻着自己的栗格码 —— 看一眼实物，就能复刻同一个零件。', 'Every bin has its own LiGrid code engraved at the lower left of its front. Read it off the real thing to print the same part again.')}</p>
      </div>
      <div class="rule wide"><span class="k">${L('位置码 · ADDRESS', 'Position code')}</span>
        <div style="display:flex;gap:20px;align-items:center">
          <div class="chess">
            <span></span>${['A', 'B', 'C', 'D', 'E'].map((c) => `<span>${c}</span>`).join('')}
            ${[4, 3, 2, 1].map((r) => `<span>${r}</span>${[0, 1, 2, 3, 4].map((c) => `<div class="sq${r === 1 && (c === 2 || c === 3) ? ' on' : ''}"></div>`).join('')}`).join('')}
          </div>
          <p>${L('棋盘记法：列 A、B、C… 从左往右，行 1、2、3… 从前往后。盒子的位置 = 它左前角所在格。<br><br>图中高亮的 2×1 盒子位于 <code>A·C1</code>（A 号底板，C 列第 1 行）。', 'Chess notation: columns A, B, C… left to right, rows 1, 2, 3… front to back. A bin\'s position is the unit under its front-left corner.<br><br>The highlighted 2×1 bin is at <code>A·C1</code> (baseplate A, column C, row 1).')}</p>
        </div></div>
      <div class="rule wide"><span class="k">${L('分格序 · INDEX', 'Compartment number')}</span>
        <div style="display:flex;gap:20px;align-items:center">
          <div class="numpad">${[5, 6, 7, 8, 1, 2, 3, 4].map((n) => `<div class="${n === 1 ? 'one' : ''}">${n}</div>`).join('')}</div>
          <p>${L('小键盘顺序：前排左起为 1，向右递增，再往后一排。<br><br>完整地址：<code>A·C1-6</code> = A 号底板 C1 盒子的第 6 格。', 'Numpad order: front-left is 1, counting to the right, then the next row back.<br><br>Full address: <code>A·C1-6</code> = compartment 6 of bin C1 on baseplate A.')}</p>
        </div></div>
    </div></div>`);
}

// ───────────────────────── 工具条 / 快捷键 ─────────────────────────
$('#toolbar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.view) { $$('[data-view]').forEach((x) => x.classList.toggle('on', x === b)); viewer.view(b.dataset.view, null); }
  if (b.dataset.flag === 'open') return toggleOpen();
  if (b.dataset.act === 'spread') return setSpread(S.spread ? null : e.shiftKey ? 'all' : 'set');
  if (b.dataset.flag) { const v = !viewer.flags[b.dataset.flag]; viewer.setFlag(b.dataset.flag, v); b.classList.toggle('on', v); if (b.dataset.flag === 'explode') refreshScene(); }
  if (b.dataset.act === 'fit') viewer.view(viewer.viewKind || 'persp', null);
  if (b.dataset.act === 'shot') { const a = document.createElement('a'); a.href = viewer.screenshot(); a.download = `${S.project.name}.png`; a.click(); }
});
const flagBtn = (f) => $(`[data-flag="${f}"]`);
// 开盖：选中的盒子自动掀开（盒子 + 直接盖在它上面的盖子；压在上面的零件由视口抬起来）。
// O：全部开盖 / 回到只开选中的。摊开时 O 把所有盖子合上 / 打开
function openGroup(id) {
  const box = boxOf(id);
  return new Set([box, ...S.project.items.filter((c) => c.on === box && c.type === 'LD').map((c) => c.id)]);
}
function syncOpen(render = true) {
  let open = false, only = null;
  const sel = item(S.sel);
  if (S.spread) open = !S.lidsShut;
  else if (S.openAll) open = true;
  else if (sel && sel.type !== 'LD' && ['BX', 'CU', 'TP'].includes(sel.type)) { open = true; only = openGroup(sel.id); }
  // 选中的是一摞里下面的盒子：压在上面的抬起来（全部开盖时也抬）
  const lift = open && !S.spread && sel && sel.type !== 'LD' ? sel.id : '';
  const same = viewer.flags.open === open && String([...(viewer.openOnly || [])]) === String([...(only || [])]) && !viewer.openOnly === !only && (viewer.liftFor ? [...viewer.liftFor][0] : '') === lift;
  viewer.openOnly = only;
  viewer.liftFor = lift ? new Set([lift]) : null;
  viewer.setFlag('open', open);
  flagBtn('open').classList.toggle('on', S.spread ? !S.lidsShut : S.openAll);
  if (render && !same) refreshScene();
}
function toggleOpen() {
  if (S.spread) S.lidsShut = !S.lidsShut;
  else S.openAll = !S.openAll;
  syncOpen();
}
viewer.on('viewfree', () => $$('[data-view]').forEach((x) => x.classList.remove('on')));
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  const mod = e.ctrlKey || e.metaKey;
  // 输入框里没改过内容时，Ctrl+Z 走应用级撤销（输入框刚重绘，浏览器自己的撤销栈是空的）
  const fresh = typing && document.activeElement.value === document.activeElement.defaultValue;
  if (mod && e.key.toLowerCase() === 'z') { if (typing && !fresh) return; e.preventDefault(); document.activeElement?.blur?.(); return e.shiftKey ? redo() : undo(); }
  if (mod && e.key.toLowerCase() === 'y') { if (typing && !fresh) return; e.preventDefault(); return redo(); }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); clearTimeout(S.saveTimer); return save(); }
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); return $('#codeInput').focus(); }
  if (typing) return;
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); if (S.sel) duplicateItem(S.sel); return; }
  if (e.key === 'Escape') {
    if (!$('#modal').classList.contains('hidden')) return closeModal();
    if (S.matPick) return cancelPick();
    if (S.mat) { clearMat(); mats.render(); return renderRight(); }
    if (!S.sel && S.spread) return setSpread(null);
    return select(null);
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) return removeItem(S.sel);
  if (e.shiftKey && e.code === 'Digit1') return viewer.view(viewer.viewKind || 'persp', null);
  if (e.shiftKey && e.code === 'Digit2') return viewer.view(viewer.viewKind || 'persp', S.sel);
  if (!mod && !e.shiftKey && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) return $(`[data-view="${{ Digit1: 'persp', Digit2: 'top', Digit3: 'front' }[e.code]}"]`).click();
  const k = e.key.toLowerCase();
  if (k === 'f' && !mod) return viewer.view(viewer.viewKind || 'persp', S.sel);
  if (k === 'o' && !mod) return toggleOpen();
  if (k === 't' && !mod) return setSpread(S.spread && !(e.shiftKey && S.spread === 'set') ? null : e.shiftKey ? 'all' : 'set');
  if (['e', 'x', 'm', 'r'].includes(k) && !mod) {
    const f = { e: 'explode', x: 'section', m: 'dims', r: 'rulers' }[k];
    flagBtn(f).click();
    return;
  }
  if (e.key === '/' || e.key === '?') return showRules();
  if (S.sel && e.key.startsWith('Arrow')) {
    const it = item(rootOf(S.sel));
    if (!it || it.type === 'BP' || it.on) return;
    e.preventDefault();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    setProp(it.id, { at: [Math.max(0, it.at[0] + d[0]), Math.max(0, it.at[1] + d[1])] }, { render: true });
  }
});
$$('.tabs').forEach((tabs) => tabs.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $$('button', tabs).forEach((x) => x.classList.toggle('on', x === b));
  const side = tabs.dataset.for;
  const panes = side === 'left' ? { layers: '#paneLayers', assets: '#paneAssets', mats: '#paneMats' } : { design: '#paneDesign', print: '#panePrint' };
  for (const [k, sel] of Object.entries(panes)) $(sel).classList.toggle('hidden', k !== b.dataset.tab);
}));
$('#btnExportAll').addEventListener('click', () => $('.tabs[data-for="right"] [data-tab="print"]').click());

// ───────────────────────── 启动 ─────────────────────────
renderAssets();
fetch('/api/hello').then((r) => r.json()).then((h) => { const b = $('.brand'); if (b) b.title = L(`栗格 LiGrid ${h.version}${h.exe ? ' · exe' : ''}
项目目录 ${h.projects}`, `LiGrid ${h.version}${h.exe ? ' · exe' : ''}
Projects folder ${h.projects}`); }).catch(() => {});
(async () => {
  const qs = new URLSearchParams(location.search);
  const q = qs.get('p');
  const list = await (await fetch('/api/projects')).json();
  let last = null;
  try { last = localStorage.getItem('gewu.last'); } catch { /* 隐私模式 */ }
  const pick = [q, last, list[0]?.name].find((n) => n && list.some((p) => p.name === n));
  if (pick) await loadProject(pick);
  else await newProject();
  const sel = qs.get('sel');
  if (sel && item(sel)) select(sel);
  const v = qs.get('view');
  if (v) setTimeout(() => viewer.view(v, S.sel, false), 60);
  if (qs.get('tab')) $(`.tabs [data-tab="${qs.get('tab')}"]`)?.click();
  if (qs.get('rules')) showRules();
  tour.auto(qs.get('tour')); // URL 在 loadProject 里会被改写，要用启动时读到的值
})();

// 打印页：分盘预览、预检、配件清单、一键用 Bambu Studio 打开
import { arrange, assignSlots, splitPlates, toBambu3MF, to3MF, toSTL, zipStore, colorDE, MATCH_DE } from '/src/core/export.js';
import { printerOf, PRINTERS, PALETTE, printerFromBambu } from '/src/core/constants.js';
import { overlaps, projectWarnings } from '/src/core/scene.js';
import { SYS } from '/src/core/index.js';
import { L, plural } from '/src/core/i18n.js';

const PLA = 1.24; // g/cm³
const pname = (q) => L(q.name, q.en || q.name);
const cname = (c) => { const q = PALETTE.find((x) => x.hex.toUpperCase() === String(c).toUpperCase()); return q ? pname(q) : c; };
// 装着的耗材叫什么：调色板里够接近的颜色名，否则给个粗略的色名
function loadedName(hex) {
  const near = PALETTE.map((q) => [q, colorDE(q.hex, hex)]).sort((a, b) => a[1] - b[1])[0];
  if (near && near[1] <= MATCH_DE) return pname(near[0]);
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510;
  if (mx - mn < 28) return l < 0.18 ? L('黑', 'black') : l > 0.86 ? L('白', 'white') : L('灰', 'grey');
  const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
  const stops = [[0, '红'], [0.55, '橙'], [1.1, '黄'], [2.4, '绿'], [3.3, '青'], [4.1, '蓝'], [4.8, '紫'], [5.6, '红']];
  let base = '红';
  for (const [v, nm] of stops) if (h >= v) base = nm;
  const en = { 红: 'red', 橙: 'orange', 黄: 'yellow', 绿: 'green', 青: 'cyan', 蓝: 'blue', 紫: 'purple' };
  if (l > 0.72 && mx - mn < 90) return base === '黄' || base === '橙' ? L('米白', 'cream') : L('浅' + base, 'light ' + en[base]);
  return L(base, en[base]);
}

// 网格体积 / 包围盒（按数组缓存）
const volCache = new WeakMap(), boxCache = new WeakMap();
function meshVol(m) {
  if (volCache.has(m.positions)) return volCache.get(m.positions);
  const P = m.positions, I = m.indices;
  let v = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  v = Math.abs(v / 6);
  volCache.set(m.positions, v);
  return v;
}
function meshBox(m) {
  if (boxCache.has(m.positions)) return boxCache.get(m.positions);
  const P = m.positions;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < P.length; k += 3) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); y0 = Math.min(y0, P[k + 1]); y1 = Math.max(y1, P[k + 1]); }
  const b = { x0, y0, x1, y1 };
  boxCache.set(m.positions, b);
  return b;
}

export function createPrint(ctx) {
  const { S, esc, ICON, toast, download, laid } = ctx;
  let bambu = null, bambuAt = 0, fetching = null;

  async function getBambu(force = false) {
    if (!force && bambu && Date.now() - bambuAt < 30000) return bambu;
    if (fetching) return fetching;
    fetching = fetch('/api/bambu').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
      bambu = j || { found: false }; bambuAt = Date.now(); fetching = null; return bambu;
    });
    return fetching;
  }

  // 项目 → 打印件列表（主体 + 附加件 × 数量）
  function collect(only = null) {
    const list = [], hidden = [], missing = [];
    for (const it of S.laid) {
      if (only && it.id !== only) continue;
      if (it.hidden && !only) { hidden.push(it); continue; }
      const m = S.meshes.get(it.id);
      if (!m) { missing.push(it); continue; }
      list.push({ name: `${it.address} ${it.code}${it.name ? ' ' + it.name : ''}`, ...m.print, color: it.color, id: it.id, tag: it.address.split('·')[1] || it.address, lid: it.type === 'LD' && !!it.on });
      for (const e of m.extras || []) for (let q = 0; q < e.qty; q++) {
        list.push({ name: `${it.address} ${e.name} ${q + 1}`, positions: e.positions, indices: e.indices, color: it.color, id: it.id, tag: L('挂架', 'Bracket') });
      }
    }
    return { list, hidden, missing };
  }

  function plan(only = null) {
    const { list, hidden, missing } = collect(only);
    const pr = printerOf(S.project);
    const packed = arrange(list, pr);
    assignSlots(packed, bambu?.prefs?.filaments);
    return { packed, hidden, missing, pr };
  }

  // 一盘的俯视小图
  function plateSVG(packed, k, pr, selId) {
    const [W, D] = [pr.bedW, pr.bedD];
    const [px, py] = packed.plateOrigin(k);
    const ex = pr.exclude;
    let s = `<svg class="plate-svg" viewBox="-3 -3 ${W + 6} ${D + 6}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
    s += `<rect class="bed" x="0" y="0" width="${W}" height="${D}" rx="6"/>`;
    for (let g = 42; g < W; g += 42) s += `<line class="bedgrid" x1="${g}" y1="0" x2="${g}" y2="${D}"/>`;
    for (let g = 42; g < D; g += 42) s += `<line class="bedgrid" x1="0" y1="${D - g}" x2="${W}" y2="${D - g}"/>`;
    if (ex) s += `<rect class="bedex" x="0" y="${D - ex[1]}" width="${ex[0]}" height="${ex[1]}"/>`;
    for (const o of packed) {
      if (o.plate !== k) continue;
      const b = meshBox(o);
      const x = o.offset[0] - px + b.x0, y = o.offset[1] - py + b.y0, w = b.x1 - b.x0, d = b.y1 - b.y0;
      // 字号按零件大小；窄的盖子去掉「盖」字（只留列行），改用右上角缺口表示；选中的零件描边
      const top = D - y - d, lid = !!o.lid;
      s += `<g class="part${selId && o.id === selId ? ' sel' : ''}"><rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="3" fill="${o.color}"/>`;
      if (lid) s += `<path d="M${(x + w - 10).toFixed(1)} ${top.toFixed(1)}h10v10z" class="lidmark"/>`;
      const tag = lid && w < 60 ? o.tag.match(/^[A-Z]+\d+/)?.[0] || o.tag : o.tag;
      const em = [...tag].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.62), 0);
      const fs = Math.min(W / 9, (w - 6) / Math.max(1, em), d * 0.62);
      if (fs >= W / 30) s += `<text x="${(x + w / 2).toFixed(1)}" y="${(top + d / 2).toFixed(1)}" font-size="${fs.toFixed(1)}" fill="${lum(o.color) > 0.55 ? '#1E1F22' : '#FFFFFF'}">${esc(tag)}</text>`;
      s += '</g>';
    }
    return s + '</svg>';
  }

  function accessories() {
    const pins = new Map(); let magnets = 0; let skadis = 0;
    for (const it of S.laid) {
      if (it.hidden) continue;
      const p = it.params;
      if (it.type === 'BX' && p.hinge) { const len = Math.round(p.gx * SYS.G - SYS.gap); pins.set(len, (pins.get(len) || 0) + 1); }
      if (p.magnets && ['BX', 'CU', 'TP', 'BP'].includes(it.type)) magnets += (it.size.gx * it.size.gy) * 4;
      if (it.type === 'BP' && p.mount === 'skadis') skadis++;
    }
    const rows = [];
    for (const [len, n] of [...pins].sort((a, b) => b[0] - a[0])) rows.push([L(`1.75 耗材销子 · ${len} mm`, `1.75 mm filament pin · ${len} mm`), `× ${n}`]);
    if (pins.size) rows.push([L('合计耗材', 'Filament total'), `${[...pins].reduce((s, [len, n]) => s + len * n, 0)} mm`]);
    if (magnets) rows.push([L('圆片磁铁 6×2 mm', 'Disc magnets 6×2 mm'), `× ${magnets}`]);
    if (skadis) rows.push([L('IKEA SKÅDIS 洞洞板', 'IKEA SKÅDIS pegboard'), L('挂架已在分盘里', 'Brackets are on the plates')]);
    return rows;
  }

  function preflight(p) {
    const out = [];
    if (p.missing.length) out.push({ lvl: 'wait', msg: L(`${p.missing.length} 个零件还在生成…`, `${plural(p.missing.length, 'part')} still generating…`) });
    for (const [a, b] of overlaps(S.laid)) out.push({ lvl: 'warn', msg: L(`占位重叠：${laid(a)?.address} ↔ ${laid(b)?.address}`, `Overlap: ${laid(a)?.address} ↔ ${laid(b)?.address}`), goto: a });
    for (const w of projectWarnings(S.laid, S.project)) out.push({ lvl: 'warn', msg: w.msg, goto: w.id });
    if (p.hidden.length) out.push({ lvl: 'info', msg: L(`${p.hidden.length} 个隐藏零件不导出：${p.hidden.map((i) => i.address).join('、')}`, `${plural(p.hidden.length, 'hidden part')} not exported: ${p.hidden.map((i) => i.address).join(', ')}`) });
    // AMS 现装 vs 本项目需要
    const loaded = p.packed.loaded || [];
    if (loaded.length && p.packed.length) {
      const need = new Map();
      for (const pl of p.packed.plateSlots || []) for (const x of pl) if (!x.match) need.set(x.color, x);
      const dots = (list, name) => list.map((c) => `<i class="dot" style="background:${c}" title="${esc(name(c))}"></i>`).join('');
      out.push(need.size
        ? { lvl: 'info', html: L(`AMS 现装 ${dots(loaded, loadedName)}，本项目另需 ${need.size} 色 ${dots([...need.keys()], cname)}。开打前按每盘的槽位换料`, `AMS has ${dots(loaded, loadedName)}; this project also needs ${plural(need.size, 'colour')} ${dots([...need.keys()], cname)}. Swap filament to match each plate's slots before printing`) }
        : { lvl: 'ok', html: L(`AMS 现装 ${dots(loaded, loadedName)} 正好够用，不用换料`, `AMS has ${dots(loaded, loadedName)}, enough for this project, no swaps needed`) });
    }
    const bp = bambu?.prefs?.printer && PRINTERS.find((x) => x.id === bambu.prefs.printer);
    if (bp && bp.id !== p.pr.id) out.push({ lvl: 'warn', msg: L(`Bambu Studio 当前选的是 ${bp.name}，项目按 ${p.pr.name} 分盘`, `Bambu Studio has the ${bp.name} selected; this project is split into plates for the ${p.pr.name}`), fix: bp.id, fixLabel: L(`改成 ${bp.name}`, `Switch to ${bp.name}`) });
    return out;
  }

  // 耗材槽：知道 AMS 里装了什么时分两种 —— 已装（够接近）/ 换成 xx
  function slotChips(slots, known) {
    return slots.map((s) => {
      const nm = esc(cname(s.color));
      const dot = `<i style="background:${s.color}"></i>`;
      const sl = `<b>${L(`槽 ${s.slot}`, `Slot ${s.slot}`)}</b>`;
      if (!known) return `<span class="slot" title="${L(`${nm} 用耗材槽 ${s.slot}`, `${nm} uses AMS slot ${s.slot}`)}">${dot}${sl}</span>`;
      if (s.match) return `<span class="slot ok" title="${L(`${nm}：槽 ${s.slot} 现装的${esc(loadedName(s.have))}够接近，直接用`, `${nm}: slot ${s.slot} has ${esc(loadedName(s.have))}, close enough to use as is`)}">${dot}${sl}<em>${L('已装', 'Loaded')}</em></span>`;
      return `<span class="slot swap" title="${L(`槽 ${s.slot} 现装${s.have ? esc(loadedName(s.have)) : '空'}，开打前换成${nm}`, `Slot ${s.slot} has ${s.have ? esc(loadedName(s.have)) : 'nothing'}; swap to ${nm} before printing`)}">${dot}${sl}<em>${L(`换成${nm}`, `→ ${nm}`)}</em></span>`;
    }).join('');
  }

  // ── 渲染 ──
  function render(el, it) {
    if (!bambu) getBambu().then(() => { if (!el.classList.contains('hidden')) render(el, laid(S.sel)); });
    let h = '';
    const p = plan();
    const { packed, pr } = p;
    const total = packed.length;
    const issues = preflight(p);
    const found = bambu?.found;
    const prefs = bambu?.prefs;
    // 头部：打印机 + Bambu 状态
    h += `<div class="sec"><div class="sec-h">${L('打印机', 'Printer')}</div><div class="sec-b">
      <button class="printer-card" data-pact="wizard" title="${L('更换打印机 / 底板', 'Change printer / baseplate')}">
        <div class="pc-bed" style="aspect-ratio:${pr.bedW}/${pr.bedD}"></div>
        <div class="pc-txt"><b>Bambu Lab ${esc(pr.name)}</b><span>${pr.bedW}×${pr.bedD} · ${L(`${total} 件 · ${packed.plates} 盘`, `${plural(total, 'part')} · ${plural(packed.plates, 'plate')}`)}</span></div>
        <span class="pc-go">${L('更换', 'Change')}</span>
      </button>
      <div class="bambu-line ${found ? 'ok' : ''}">
        <i></i><span>${bambu == null ? L('正在查找 Bambu Studio…', 'Looking for Bambu Studio…') : found ? `${L('已找到 Bambu Studio', 'Found Bambu Studio')}${prefs?.machine ? ' · ' + esc(prefs.machine.replace(/^Bambu Lab /, '').replace(/ 0\.4 nozzle$/, '')) : ''}` : L('没找到 Bambu Studio · 可下载 3MF 手动打开', 'Bambu Studio not found · download the 3MF and open it yourself')}</span>
        ${prefs?.filaments?.length ? `<span class="fil">${prefs.filaments.map((c, i) => `<i title="${L(`耗材 ${i + 1} ${c}`, `Filament ${i + 1} ${c}`)}" style="background:${c}"></i>`).join('')}</span>` : ''}
      </div>
    </div></div>`;
    // 预检
    h += `<div class="sec"><div class="sec-h">${L('预检', 'Preflight')}</div><div class="sec-b">${issues.some((x) => x.lvl === 'warn' || x.lvl === 'wait') ? '' : `<div class="pf ok"><i></i><span>${L('没有问题，可以开打', 'All clear, ready to print')}</span></div>`}${issues.length ? issues.map((x) => `<div class="pf ${x.lvl}" ${x.goto ? `data-goto="${x.goto}"` : ''}><i></i><span>${x.html || esc(x.msg)}</span>${x.fix ? `<button class="btn line sm" data-fixprinter="${x.fix}">${esc(x.fixLabel)}</button>` : ''}</div>`).join('') : ''}</div></div>`;
    // 分盘
    h += `<div class="sec"><div class="sec-h">${L('分盘', 'Plates')} <span class="muted">${L('每盘 ≤ 4 色 · 数字 = 耗材槽', '≤ 4 colours per plate · number = AMS slot')}</span></div><div class="sec-b plates">`;
    for (let k = 0; k < packed.plates; k++) {
      const objs = packed.filter((o) => o.plate === k);
      const g = objs.reduce((s, o) => s + meshVol(o), 0) / 1000 * PLA;
      h += `<div class="plate">
        ${plateSVG(packed, k, pr, it?.id)}
        <div class="plate-meta">
          <div class="plate-h"><b>${L(`第 ${k + 1} 盘`, `Plate ${k + 1}`)}</b><span>${L(`${objs.length} 件`, plural(objs.length, 'part'))} · ≤ ${Math.round(g)} g</span></div>
          <div class="slots">${slotChips(packed.plateSlots[k], !!packed.loaded?.length)}</div>
          <div class="plate-acts">
            <button class="btn ${k === 0 ? 'primary' : 'line'} sm" data-bambu="${k}" ${p.missing.length ? 'disabled' : ''}>${found ? L('在 Bambu 打开', 'Open in Bambu') : L('下载 3MF', 'Download 3MF')}</button>
            ${found ? `<button class="ibtn" data-dlplate="${k}" title="${L('下载这一盘（Bambu 3MF）', 'Download this plate (Bambu 3MF)')}">${ICON.dl}</button>` : ''}
          </div>
        </div>
      </div>`;
    }
    if (!total) h += `<div class="muted">${L('还没有可打印的零件', 'Nothing to print yet')}</div>`;
    h += `</div></div>`;
    if (it) h += itemSection(it);
    // 配件
    const acc = accessories();
    if (acc.length) h += `<div class="sec"><div class="sec-h">${L('配件', 'Hardware')}</div><div class="sec-b"><table class="acc">${acc.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div></div>`;
    // 全部导出
    h += `<div class="sec"><div class="sec-h">${L('导出文件', 'Export files')}</div><div class="sec-b">
      <div class="pair"><button class="btn line block" data-exp="all3mf">${ICON.dl}${L('全部 3MF', 'All 3MF')}</button><button class="btn line block" data-exp="allstl">${ICON.dl}STL .zip</button></div>
      <div class="note">${L(`全部 3MF 按热床排好 ${packed.plates} 盘、带颜色，PrusaSlicer / Orca 也能开；Bambu Studio 请用上面的「在 Bambu 打开」，一盘一个文件，沿用你在 Bambu 里的打印机、耗材和工艺`, `All 3MF is laid out on ${plural(packed.plates, 'plate')} for your bed, with colours, and opens in PrusaSlicer / Orca too. For Bambu Studio use Open in Bambu above: one file per plate, keeping the printer, filament and process you set in Bambu`)}</div>
    </div></div>`;
    el.innerHTML = h;
  }

  function itemSection(it) {
    const m = S.meshes.get(it.id);
    const tips = TIPS[it.type === 'LD' && it.params.style === 'hinge' ? 'LDH' : it.type === 'BP' && it.params.mount === 'skadis' ? 'BPK' : it.type] || [];
    const extra = m?.extras?.length ? `<div class="note">${L(`另有 ${m.extras.map((e) => `${e.name} × ${e.qty}`).join('、')}，一起导出`, `Also exports ${m.extras.map((e) => `${e.name} × ${e.qty}`).join(', ')}`)}</div>` : '';
    return `<div class="sec"><div class="sec-h">${L('选中的零件', 'Selected part')} <span class="muted">${esc(it.address)} · ${esc(it.code)}</span></div><div class="sec-b">
      <div class="pair"><button class="btn line block" data-exp="stl" ${m ? '' : 'disabled'}>${ICON.dl}STL</button><button class="btn line block" data-exp="3mf" ${m ? '' : 'disabled'}>${ICON.dl}3MF</button></div>
      ${extra}<div class="note">${L('打印姿态，底面贴热床；文件名含位置码。分盘小图里描边的就是它。', 'In print orientation, bottom on the bed; the file name includes the position code. It is outlined in the plate preview.')}</div>
      ${tips.length ? `<details class="tips"><summary>${L(`打印建议 · ${tips.length} 条`, `Print tips · ${tips.length}`)}</summary>${tips.map((t) => `<div class="note">${esc(t)}</div>`).join('')}</details>` : ''}
    </div></div>`;
  }

  // ── 动作 ──
  async function openPlate(k, dlOnly = false) {
    await getBambu();
    const p = plan();
    if (p.missing.length) return toast(L(`还有 ${p.missing.length} 个零件在生成，稍等片刻`, `${plural(p.missing.length, 'part')} still generating, give it a moment`));
    const plates = splitPlates(p.packed);
    const pl = plates[k];
    if (!pl) return;
    const nm = p.packed.plates > 1 ? L(`${S.project.name}_第${k + 1}盘`, `${S.project.name}_plate${k + 1}`) : S.project.name;
    const bytes = toBambu3MF(pl, { title: L(`${S.project.name} · 第 ${k + 1} 盘`, `${S.project.name} · Plate ${k + 1}`), app: bambu?.prefs?.version });
    if (dlOnly || !bambu?.found) { download(bytes, nm + '.3mf'); return toast(dlOnly ? L(`已下载第 ${k + 1} 盘`, `Downloaded plate ${k + 1}`) : L(`已下载第 ${k + 1} 盘 · 用 Bambu Studio 打开即可切片`, `Downloaded plate ${k + 1} · open it in Bambu Studio to slice`)); }
    try {
      const r = await fetch(`/api/bambu/open?name=${encodeURIComponent(nm)}`, { method: 'POST', body: bytes, headers: { 'X-GEWU': '1' } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      toast(L(`已在 Bambu Studio 打开第 ${k + 1} 盘 · 点「切片」再「打印」`, `Opened plate ${k + 1} in Bambu Studio · click Slice, then Print`));
    } catch (e) {
      download(bytes, nm + '.3mf');
      toast(L('没能直接唤起 Bambu Studio，已下载文件', "Couldn't launch Bambu Studio, downloaded the file instead"));
    }
  }

  function exportItem(it, kind) {
    const m = S.meshes.get(it.id);
    if (!m) return;
    const base = `${it.address.replace('·', '-')}_${it.code}${it.name ? '_' + it.name : ''}`;
    const extras = m.extras || [];
    if (kind === 'stl') {
      if (!extras.length) return download(toSTL(m.print.positions, m.print.indices, it.code), base + '.stl');
      const files = [[base + '.stl', toSTL(m.print.positions, m.print.indices, it.code)]];
      for (const e of extras) files.push([`${base}_${e.name}_x${e.qty}.stl`, toSTL(e.positions, e.indices, e.name)]);
      return download(zipStore(files), base + '.zip');
    }
    const p = plan(it.id);
    download(to3MF(p.packed, { title: it.code }), base + '.3mf');
  }

  function exportAll(kind) {
    const p = plan();
    if (p.missing.length) return toast(L(`还有 ${p.missing.length} 个零件在生成，稍等片刻`, `${plural(p.missing.length, 'part')} still generating, give it a moment`));
    if (kind === '3mf') {
      download(to3MF(p.packed, { title: S.project.name }), `${S.project.name}.3mf`);
      return toast(L(`已导出 ${p.packed.length} 件 · ${p.pr.name} 热床排成 ${p.packed.plates} 盘`, `Exported ${plural(p.packed.length, 'part')} · ${plural(p.packed.plates, 'plate')} on the ${p.pr.name} bed`));
    }
    const files = p.packed.map((o, i) => [`${String(i + 1).padStart(2, '0')}_${o.name.replace(/[\\/:*?"<>|\s·]+/g, '_')}.stl`, toSTL(o.positions, o.indices, o.name)]);
    download(zipStore(files), `${S.project.name}_STL.zip`);
  }

  function onClick(e) {
    const t = e.target;
    const b = t.closest('[data-bambu]');
    if (b) return openPlate(+b.dataset.bambu);
    const d = t.closest('[data-dlplate]');
    if (d) return openPlate(+d.dataset.dlplate, true);
    const ex = t.closest('[data-exp]')?.dataset.exp;
    if (ex === 'all3mf') return exportAll('3mf');
    if (ex === 'allstl') return exportAll('stl');
    if (ex === 'stl' || ex === '3mf') { const it = laid(S.sel); if (it) exportItem(it, ex); return; }
    const fx = t.closest('[data-fixprinter]');
    if (fx) return ctx.setPrinter(fx.dataset.fixprinter);
    if (t.closest('[data-pact="wizard"]')) return ctx.openWizard();
    const g = t.closest('[data-goto]');
    if (g) return ctx.select(g.dataset.goto);
  }

  return { render, onClick, getBambu, exportAll, get bambu() { return bambu; } };
}

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const TIPS = {
  BX: [
    L('层高 0.2 mm，外墙 3 圈（1.2 mm 外壁正好 3 线）', 'Layer height 0.2 mm, 3 walls (the 1.2 mm outer wall is exactly 3 lines)'),
    L('填充 15%，无需支撑', 'Infill 15%, no supports'),
    L('隔板 0.8 mm = 2 线，别用"薄壁检测"跳过', 'Dividers are 0.8 mm = 2 lines; don\'t let "detect thin walls" skip them'),
    L('标签为 0.6 mm 凹刻，0.4 喷嘴可清晰打出 ≥ 2.6 mm 字高', 'Labels are engraved 0.6 mm deep; a 0.4 nozzle prints text ≥ 2.6 mm tall cleanly'),
  ],
  LDH: [
    L('翻盖已自动翻转：盖面朝下打印，合页节朝上，无需支撑', 'The hinged lid is already flipped: lid top down, hinge knuckles up, no supports'),
    L('装配：盖子对准合页，剪一截 1.75 耗材从盒子侧面穿过全部节孔，两端剪平', 'Assembly: line the lid up with the hinge, push a piece of 1.75 mm filament through all knuckles from the side of the bin, trim both ends flush'),
    L('盒节孔 ⌀1.95 略紧、盖节孔 ⌀2.2 转动；太紧就用 2 mm 钻头通一下盒节孔', 'Bin knuckle holes are ⌀1.95 (snug), lid holes ⌀2.2 (turn freely); if too tight, run a 2 mm drill through the bin holes'),
    L('刻字显色：第 1–3 层一种颜色，第 4 层起换色', 'Coloured engraving: layers 1–3 in one colour, switch colour from layer 4'),
  ],
  LD: [
    L('平顶盖已自动翻转：顶面朝下打印，热床纹理就是盖面纹理', 'The flat lid is already flipped: top face down, so the bed texture becomes the lid top texture'),
    L('想让刻字显色：第 1–3 层用一种颜色，第 4 层起换色，凹字会透出第二色', 'For coloured engraving: print layers 1–3 in one colour and switch from layer 4; the engraved text shows the second colour'),
    L('无需支撑', 'No supports'),
  ],
  TP: [
    L('层高 0.2 mm，填充 10% 即可（实心块体）', 'Layer height 0.2 mm, 10% infill is enough (solid block)'),
    L('槽间隔片 0.9 mm，建议线宽 0.42 / 0.45', 'Slot dividers are 0.9 mm; line width 0.42 / 0.45 recommended'),
    L('无需支撑', 'No supports'),
  ],
  BP: [
    L('层高 0.2 mm，填充 15%', 'Layer height 0.2 mm, infill 15%'),
    L('首层加宽/防翘边：底板面积大，建议热床 60 ℃ 并清洁', 'Use a brim against warping: the baseplate is large, so set the bed to 60 ℃ and clean it'),
    L('磁吸底板需在磁铁孔封顶前暂停放磁铁（本底板磁铁孔开口朝上，可打完再压入）', 'Magnetic baseplates need a pause to insert magnets before the holes are closed over (these holes open upwards, so you can press them in after printing)'),
  ],
  BPK: [
    L('底板实心、底面朝下打印，无需支撑', 'Solid baseplate, printed bottom down, no supports'),
    L('挂架平躺打印：层线顺着受力方向，最结实；墙 3 圈、填充 40% 以上', 'Brackets print lying flat so the layer lines follow the load, strongest that way; 3 walls, infill 40% or more'),
    L('安装：挂钩对准洞洞板同一排的孔，水平插入后往下一落；再把底板从上往下压到挂架上', 'Mounting: line the hooks up with one row of pegboard holes, push in level and drop down; then press the baseplate down onto the brackets'),
    L('挂架间距是 40 mm 的整数倍，必须挂在同一排孔上', 'Bracket spacing is a multiple of 40 mm; they must hang on the same row of holes'),
  ],
  CU: [
    L('实心盒体：填充 10–15% 足够', 'Solid bin body: 10–15% infill is enough'),
    L('凹槽底部有 0.8 mm 圆角，无需支撑', 'Pockets have a 0.8 mm fillet at the bottom, no supports'),
  ],
};
export { printerFromBambu };

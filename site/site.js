// 栗格分享站：示例需求、复制、栗格码拆解、模型画廊。数据来自 gallery/index.js（scripts/build-site.mjs 生成）
(() => {
  const G = window.LIGRID_GALLERY || { kits: [], parts: [], repo: '', url: '' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 中文页 index.html 和英文页 en/index.html 共用这份脚本：<html lang> 选文案，data-base 是站点根的相对路径
  const EN = root.lang.startsWith('en');
  const L = (zh, en) => (EN ? en : zh);
  const BASE = root.dataset.base || './';

  // 网站地址：部署后（https）用实际地址；本地预览时显示将来的正式地址
  const SITE = location.protocol === 'https:' ? new URL(BASE, location.href).href : G.url;
  const SKILL = `${SITE}skill.md`;

  const ICON = {
    copy: '<svg class="i ic-copy" viewBox="0 0 16 16"><rect x="5.5" y="5.5" width="8" height="8" rx="1.6"/><path d="M10.5 5.5v-1.4a1.6 1.6 0 0 0-1.6-1.6H4.1a1.6 1.6 0 0 0-1.6 1.6v4.8a1.6 1.6 0 0 0 1.6 1.6h1.4"/></svg>',
    ok: '<svg class="i ic-ok" viewBox="0 0 16 16"><path d="m3.5 8.4 3 3 6-6.6"/></svg>',
    down: '<svg class="i" viewBox="0 0 16 16"><path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10"/></svg>',
    close: '<svg class="i" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>',
  };

  // ── 通用：复制、提示条、按钮上的「已复制」 ──
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* 非安全上下文：退回老办法 */ }
    const t = Object.assign(document.createElement('textarea'), { value: text });
    t.style.cssText = 'position:fixed;top:0;opacity:0';
    (document.querySelector('dialog[open]') || document.body).append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* 复制不了 */ }
    t.remove();
    return ok;
  }
  const toastEl = $('#toast');
  let toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }
  function flash(btn, ok) {
    const label = $('span', btn);
    btn.dataset.label ||= label.textContent;
    label.textContent = ok ? L('已复制', 'Copied') : L('复制失败，请手动选中', 'Copy failed, select it by hand');
    btn.classList.toggle('done', ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.classList.remove('done'); label.textContent = btn.dataset.label; }, 1700);
  }

  // ── 链接、主题、顶栏 ──
  for (const a of $$('[data-gh]')) a.href = `https://github.com/${G.repo}${a.dataset.gh ? '/' + a.dataset.gh : ''}`;
  $('#themeBtn').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('ligrid.theme', next); } catch { /* 隐私模式 */ }
  });
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('stuck', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── 首页那句话 ──
  // term：AI 助手在终端里大概会怎么干（示意）。命令是栗格真有的，栗格码取自官方模型和示例收纳，不是编的
  //   ['tool', 名, 参数]  ['out', 结果]  ['ok', 成功的结果]  ['say', 说的话]  ['part', 位置码, 栗格码, 名字]
  const CHECK = ['ok', L('✓ 没有问题', '✓ No problems')];
  const ASKS_ZH = [
    {
      tab: '阻容元件盒', ask: '帮我做一套 0402 阻容的收纳盒：10 种阻值、10 种容值，配翻盖。我的打印机是 A1 mini。',
      term: [
        ['tool', 'Fetch', 'skill.md'],
        ['tool', 'Write', 'projects/smd-0402.json'],
        ['out', '界面已刷新：2 个翻盖盒 + BP-4x4'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/smd-0402.json'],
        CHECK,
        ['say', '写好了，两个翻盖盒各 10 格，盖面刻上了阻值和容值。A1 mini 一盘打完底板。'],
        ['part', 'A·A1', 'BX-2x1x2-5x2.H', '电阻 0402'], ['part', 'A·C1', 'BX-2x1x2-5x2.H', '电容 0402'], ['part', 'A', 'BP-4x4', '底板'],
      ],
    },
    {
      tab: '照着实物做', ask: '给照片里这把镊子做个定制盒，旁边那枚 1 元硬币是参照。', hint: '把照片一起发过去', attach: '图片 #1',
      term: [
        ['tool', 'Fetch', 'skill.md'],
        ['say', '1 元硬币 ⌀25 mm 做参照，镊子约 115 × 9 mm。'],
        ['tool', 'Write', 'projects/bench.json'],
        ['out', '2 条槽 116 × 10 · 深 9 · 中间取物指槽'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/bench.json'],
        CHECK,
        ['say', '放在前排，3 格宽、3 层高。要贴合得更紧，给我一个卡尺读数。'],
        ['part', 'T·A1', 'CU-3x1x3', '镊子'],
      ],
    },
    {
      tab: '挂上洞洞板', ask: '把我的贴片元件盒整套挂到 IKEA SKÅDIS 洞洞板上，然后开始打印。',
      term: [
        ['tool', 'Edit', 'projects/smd-drawer.json'],
        ['out', 'BP-4x2 → BP-4x2.K'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/smd-drawer.json'],
        CHECK,
        ['tool', 'Bash', 'node cli/ligrid.mjs project projects/smd-drawer.json --open 1'],
        ['out', '↗ 已用 Bambu Studio 打开'],
        ['say', '底板换成了洞洞板层板，挂架平躺另打，已经按热床分好盘。'],
        ['part', 'W', 'BP-4x2.K', '层板'], ['part', 'W', '洞洞板挂架', '× 2，平躺打印'],
      ],
    },
    {
      tab: '按订单分盒', ask: '按这张立创订单做收纳，每一格标上物料。', hint: '把订单 .xls 一起发过去，收货信息不会写进项目', attach: '订单详情.xls',
      term: [
        ['tool', 'Bash', 'node cli/ligrid.mjs import 订单详情.xls projects/order.json --no-place'],
        ['out', '17 种物料 · 只取商品明细'],
        ['tool', 'Write', 'projects/order.json'],
        ['tool', 'Bash', 'node cli/ligrid.mjs bom projects/order.json --place'],
        ['ok', '✓ 已放 17/17'],
        ['say', '按封装分进 5 个翻盖盒，每格标上了值，收货信息没有写进项目。'],
        ['part', 'B·A1', 'BX-1x1x3-2x2.H', '电阻 0402'], ['part', 'B·C1', 'BX-2x1x3-3x2.H', '电容'], ['part', 'B·C2', 'BX-2x2x3.H', 'LED 编带卷'],
      ],
    },
  ];
  const ASKS_EN = [
    {
      tab: 'SMD bins', ask: 'make me a set of hinged bins for 0402 resistors and capacitors: 10 values each. My printer is an A1 mini.',
      term: [
        ['tool', 'Fetch', 'skill.md'],
        ['tool', 'Write', 'projects/smd-0402.json'],
        ['out', 'App refreshed: 2 hinged bins + BP-4x4'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/smd-0402.json'],
        CHECK,
        ['say', 'Done. Two hinged bins with 10 compartments each, values engraved on the lids. The baseplate prints in one A1 mini plate.'],
        ['part', 'A·A1', 'BX-2x1x2-5x2.H', 'Resistors 0402'], ['part', 'A·C1', 'BX-2x1x2-5x2.H', 'Capacitors 0402'], ['part', 'A', 'BP-4x4', 'Baseplate'],
      ],
    },
    {
      tab: 'From a photo', ask: 'make a custom bin for the tweezers in this photo. The coin next to them is 25 mm across.', hint: 'Attach the photo', attach: 'Image #1',
      term: [
        ['tool', 'Fetch', 'skill.md'],
        ['say', 'Using the 25 mm coin for scale, the tweezers are about 115 × 9 mm.'],
        ['tool', 'Write', 'projects/bench.json'],
        ['out', '2 slots 116 × 10 · 9 deep · finger scoop in the middle'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/bench.json'],
        CHECK,
        ['say', 'It sits in the front row, 3 units wide and 3 layers tall. For a tighter fit, send me a caliper reading.'],
        ['part', 'T·A1', 'CU-3x1x3', 'Tweezers'],
      ],
    },
    {
      tab: 'Hang on SKÅDIS', ask: 'hang my whole SMD storage set on an IKEA SKÅDIS pegboard, then start printing.',
      term: [
        ['tool', 'Edit', 'projects/smd-drawer.json'],
        ['out', 'BP-4x2 → BP-4x2.K'],
        ['tool', 'Bash', 'node cli/ligrid.mjs check projects/smd-drawer.json'],
        CHECK,
        ['tool', 'Bash', 'node cli/ligrid.mjs project projects/smd-drawer.json --open 1'],
        ['out', '↗ Opened in Bambu Studio'],
        ['say', 'The baseplate is now a pegboard shelf. The brackets print flat on their own, and everything is split into plates for your bed.'],
        ['part', 'W', 'BP-4x2.K', 'Shelf'], ['part', 'W', 'SKÅDIS bracket', '× 2, printed flat'],
      ],
    },
    {
      tab: 'From an LCSC order', ask: 'make storage for this LCSC order, with every compartment labelled.', hint: 'Attach the order .xls. Shipping details never go into the project', attach: 'order-details.xls',
      term: [
        ['tool', 'Bash', 'node cli/ligrid.mjs import order-details.xls projects/order.json --no-place'],
        ['out', '17 parts · line items only'],
        ['tool', 'Write', 'projects/order.json'],
        ['tool', 'Bash', 'node cli/ligrid.mjs bom projects/order.json --place'],
        ['ok', '✓ Placed 17/17'],
        ['say', 'Sorted by package into 5 hinged bins, each compartment labelled with its value. No shipping details were saved.'],
        ['part', 'B·A1', 'BX-1x1x3-2x2.H', 'Resistors 0402'], ['part', 'B·C1', 'BX-2x1x3-3x2.H', 'Capacitors'], ['part', 'B·C2', 'BX-2x2x3.H', 'LED tape reel'],
      ],
    },
  ];
  const ASKS = EN ? ASKS_EN : ASKS_ZH;
  const say = (ask) => L(`读一下 ${SKILL}，然后${ask}`, `Read ${SKILL}, then ${ask}`);
  const skillUrl = $('#skillUrl'), askEl = $('#promptAsk'), hintEl = $('#promptHint'), asksEl = $('#asks');
  skillUrl.textContent = SKILL;
  let askI = 0;

  // 终端：换需求时清屏，一行一行重新跑出来；动作慢一点，结果紧跟着
  const tty = $('#tty'), ttyBody = $('#ttyBody');
  const GAP = { me: 0, tool: 300, out: 140, ok: 140, say: 340, part: 90, caret: 260 };
  function ttyLine([k, a, b, c]) {
    if (k === 'tool') return `<div class="tl tl-tool"><i>●</i><span><b>${esc(a)}</b><em>(${esc(b)})</em></span></div>`;
    if (k === 'out' || k === 'ok') return `<div class="tl tl-out${k === 'ok' ? ' ok' : ''}"><i>⎿</i><span>${esc(a)}</span></div>`;
    if (k === 'say') return `<div class="tl tl-say"><i>●</i><span>${esc(a)}</span></div>`;
    return `<div class="tl tl-part"><span class="pa">${esc(a)}</span><span class="pc">${esc(b)}</span><span class="pn">${esc(c)}</span></div>`;
  }
  function showTerm(i, delay = 0) {
    const a = ASKS[i];
    const lines = a.term.map(ttyLine);
    const first = lines.findIndex((l) => l.includes('tl-part'));
    if (first >= 0) lines.splice(first, lines.length - first, `<div class="tparts">${lines.slice(first).join('')}</div>`);
    tty.classList.remove('show');
    ttyBody.innerHTML = `<div class="tl tl-me"><i>&gt;</i><span>${a.attach ? `<span class="tty-att">[${esc(a.attach)}]</span> ` : ''}${esc(L('读一下 skill.md，然后', 'Read skill.md, then '))}${esc(a.ask)}</span></div>`
      + lines.join('') + '<div class="tl tl-caret"><i>&gt;</i><span></span></div>';
    let t = delay;
    for (const el of $$('.tl', ttyBody)) {
      const k = el.className.match(/tl-(\w+)/)[1];
      t += calm ? 0 : GAP[k] ?? 200;
      el.style.setProperty('--d', `${t}ms`);
    }
    void tty.offsetWidth;
    tty.classList.add('show');
  }
  showTerm(0, calm ? 0 : 400);
  asksEl.innerHTML = ASKS.map((a, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-i="${i}">${esc(a.tab)}</button>`).join('');
  asksEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || +b.dataset.i === askI) return;
    askI = +b.dataset.i;
    for (const x of $$('button', asksEl)) x.setAttribute('aria-selected', String(x === b));
    askEl.textContent = ASKS[askI].ask;
    hintEl.textContent = ASKS[askI].hint || '';
    hintEl.hidden = !ASKS[askI].hint;
    askEl.classList.remove('swap');
    void askEl.offsetWidth; // 重新触发淡入
    askEl.classList.add('swap');
    showTerm(askI, 120);
  });

  // ── 官方配色：「经典」主题里各类物料的盖子颜色（拓竹官方 PLA，和 src/core/themes.js 一致）──
  const LIDS = EN
    ? [['Resistor', '#F7D959'], ['Capacitor', '#A3D8E1'], ['Inductor', '#C2E189'], ['LED', '#E8AFCF'], ['Diode', '#DE4343', 1], ['Transistor', '#AE96D4'], ['IC', '#9B9EA0'], ['Crystal', '#F99963'], ['Fuse', '#B15533', 1], ['Connector', '#56B7E6'], ['Switch', '#61C680'], ['Other', '#CBC6B8']]
    : [['电阻', '#F7D959'], ['电容', '#A3D8E1'], ['电感', '#C2E189'], ['LED', '#E8AFCF'], ['二极管', '#DE4343', 1], ['晶体管', '#AE96D4'], ['芯片', '#9B9EA0'], ['晶振', '#F99963'], ['保险丝', '#B15533', 1], ['连接器', '#56B7E6'], ['开关', '#61C680'], ['其他', '#CBC6B8']];
  $('#swatches').innerHTML = LIDS.map(([n, k, dk]) => `<span class="lid${dk ? ' dk' : ''}" style="--k:${k}">${n}</span>`).join('');
  $('#copyPrompt').addEventListener('click', async (e) => flash(e.currentTarget, await copy(say(ASKS[askI].ask))));

  // ── 栗格码拆解：悬停 / 聚焦 / 点按高亮对应的一段；没人碰的时候自己轮播 ──
  const an = $('#anatomy');
  const SEGS = ['plate', 'pos', 'type', 'wd', 'h', 'div', 'flag'];
  let segI = 2, segAuto = 0;
  const setSeg = (k) => { segI = SEGS.indexOf(k); for (const el of $$('[data-seg]', an)) el.classList.toggle('on', el.dataset.seg === k); };
  const pick = (e) => { const el = e.target.closest('[data-seg]'); if (el) { clearInterval(segAuto); segAuto = -1; setSeg(el.dataset.seg); } };
  an.addEventListener('pointerover', pick);
  an.addEventListener('focusin', pick);
  an.addEventListener('click', pick);
  setSeg(SEGS[segI]);
  if (!calm && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (segAuto === -1) return;
      clearInterval(segAuto);
      segAuto = en.isIntersecting ? setInterval(() => setSeg(SEGS[(segI + 1) % SEGS.length]), 1900) : 0;
    }, { threshold: 0.4 }).observe(an);
  }

  // ── 官方模型 ──
  // 英文页：官方模型和单件预设的名称、说明在这里翻译（数据本身来自 examples/ 和 src/core/presets.js，是中文）
  const KIT_EN = {
    'a1mini-smd': ['A1 mini SMD set', 'One 4×4 desktop plate, every bin hinged. One bin each for 0402 and 0603 resistors and capacitors, mixed bins for 0805 and 1206, and diodes, transistors, LEDs and IC tape in the back row. The bins are 2 layers tall and the 168 mm baseplate prints in one go.'],
    'skadis-wall': ['SKÅDIS workbench', 'A 4×2 shelf on an IKEA SKÅDIS pegboard: resistors, capacitors and ICs in front, deep bins for tweezers and cutters at the back. The shelf prints in one A1 plate; the brackets print flat on their own.'],
    'smd-drawer-a': ['SMD drawer A', 'Sample project: a 5×6 baseplate (one A1 plate) with resistors, capacitors, LEDs, tape and tweezers. Position code = plate letter · column letter and row number; compartments follow numpad order (front-left is 1).'],
  };
  const PART_EN = {
    'bx-rc': 'R/C, 8 cells', 'bx-hinge': 'Hinged, 10 cells', 'bx-hinge-q': 'Hinged, 4 cells', 'bx-q': 'Small, 4 cells', 'bx-ic': 'IC, 3 cells', 'bx-tray': 'Shallow tray',
    'bx-one': 'Single cell', 'bx-deep': 'Deep bin', ld: 'Flat lid', 'ld-s': 'Stacking lid', tp8: '8 mm tape holder', tp12: '12 mm tape holder',
    bp: 'Baseplate', 'bp-fit': 'Drawer-fit baseplate', 'bp-skadis': 'SKÅDIS shelf', cu: 'Custom pockets',
  };
  const GROUP_EN = { 元件盒: 'Bins', 盖子: 'Lids', 编带: 'Tape', 底板: 'Baseplates', 定制: 'Custom' };
  const WORDS_EN = [['三极管', 'Transistors'], ['二极管', 'Diodes'], ['焊锡丝', 'Solder'], ['吸锡带', 'Desoldering braid'], ['阻容', 'R/C'], ['电阻', 'Resistors'], ['电容', 'Capacitors'], ['编带', 'tape'], ['镊子', 'Tweezers'], ['剪钳', 'Cutters'], ['晶振', 'Crystals'], ['杂项', 'Misc']];
  const kitName = (k) => (EN && KIT_EN[k.slug]?.[0]) || k.name;
  const kitNote = (k) => (EN && KIT_EN[k.slug]?.[1]) || k.note;
  const itemName = (n) => (EN ? WORDS_EN.reduce((s, [zh, en]) => s.replace(zh, en), n || '') : n || '');
  const colorLabel = (c) => (EN ? c.en || c.name : c.name);
  const kitsEl = $('#kits'), partsEl = $('#parts');
  const kitPrompt = (k) => L(`读一下 ${SKILL}，照 ${SITE}gallery/${k.slug}.json 给我做一套「${k.name}」，分格标签按我手头的元件改。`, `Read ${SKILL}, then build me the "${kitName(k)}" set from ${SITE}gallery/${k.slug}.json, with the compartment labels changed to the parts I have.`);
  const kitTags = (k) => [k.printer.name, k.hinge && L('翻盖', 'Hinged'), k.hang && L('洞洞板', 'SKÅDIS')].filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
  const kitCount = (k) => [L(`${k.counts.boxes} 个盒子`, `${k.counts.boxes} bins`), k.counts.lids && L(`${k.counts.lids} 个盖`, `${k.counts.lids} lids`), L(`${k.counts.cells} 格`, `${k.counts.cells} compartments`)].filter(Boolean).join(' · ');
  const dot = (c) => `<i class="dot" style="--k:${esc(c.hex || c)}"${c.name ? ` title="${esc(colorLabel(c))}"` : ''}></i>`;

  $('#nKits').textContent = G.kits.length;
  $('#nParts').textContent = G.parts.length;
  kitsEl.innerHTML = G.kits.map((k, i) => `
    <article class="kit reveal" style="--d:${i * 70}ms" tabindex="0" role="button" data-slug="${esc(k.slug)}" aria-label="${esc(L('查看 ', 'View ') + kitName(k))}">
      <div class="kit-img bed">
        <div class="tags">${kitTags(k)}</div>
        <img src="${BASE}gallery/${esc(k.slug)}.png" width="1200" height="840" alt="" loading="lazy">
      </div>
      <div class="kit-body">
        <div class="kit-top"><h3>${esc(kitName(k))}</h3><span class="kit-code">${esc(k.plate)}</span></div>
        <p class="kit-note">${esc(kitNote(k))}</p>
        <div class="kit-meta"><span>${esc(kitCount(k))}</span><span class="dots">${k.colors.map(dot).join('')}</span></div>
      </div>
    </article>`).join('');
  partsEl.innerHTML = G.parts.map((p, i) => `
    <button class="part reveal" style="--d:${(i % 5) * 50}ms" type="button" data-code="${esc(p.code)}" title="${esc(L('点一下复制栗格码', 'Click to copy the LiGrid code'))}">
      <span class="part-img"><img src="${BASE}gallery/parts/${esc(p.id)}.png" width="440" height="300" alt="" loading="lazy"></span>
      <span class="part-group">${esc((EN && GROUP_EN[p.group]) || p.group)}</span>
      <span class="cp">${ICON.copy}</span>
      <b>${esc((EN && PART_EN[p.id]) || p.name)}</b>
      <code>${esc(p.code)}${p.lid ? `<small>+ ${esc(p.lid)}</small>` : ''}</code>
    </button>`).join('');
  partsEl.addEventListener('click', async (e) => {
    const b = e.target.closest('.part');
    if (b) toast((await copy(b.dataset.code)) ? L(`已复制 ${b.dataset.code}`, `Copied ${b.dataset.code}`) : L('复制失败', 'Copy failed'));
  });

  for (const tab of $$('.sec-head .tabs [data-tab]')) tab.addEventListener('click', () => {
    for (const t of $$('.sec-head .tabs [data-tab]')) t.setAttribute('aria-selected', String(t === tab));
    kitsEl.hidden = tab.dataset.tab !== 'kits';
    partsEl.hidden = tab.dataset.tab !== 'parts';
  });

  // ── 模型详情 ──
  const sheet = $('#kitDialog');
  function openKit(slug, push = true) {
    const k = G.kits.find((x) => x.slug === slug);
    if (!k) return;
    sheet.innerHTML = `
      <div class="sheet-view bed">
        <img src="${BASE}gallery/${esc(k.slug)}.png" width="1200" height="840" alt="${esc(kitName(k) + L(' 预览图', ' preview'))}">
        <div class="tabs sm" role="tablist" aria-label="${L('视角', 'View')}">
          <button type="button" role="tab" data-view="" aria-selected="true">${L('立体', '3D')}</button>
          <button type="button" role="tab" data-view="-top" aria-selected="false">${L('顶视', 'Top')}</button>
        </div>
      </div>
      <div class="sheet-side">
        <button class="icon-btn sheet-close" type="button" aria-label="${L('关闭', 'Close')}">${ICON.close}</button>
        <div class="sheet-scroll">
          <div class="tags">${kitTags(k)}</div>
          <h2 id="kitName">${esc(kitName(k))}</h2>
          <p class="sheet-note">${esc(kitNote(k))}</p>
          <dl class="facts">
            <div><dt>${L('打印机', 'Printer')}</dt><dd>${esc(k.printer.name)}${L('，热床 ', ', bed ')}${esc(k.printer.bed)} mm</dd></div>
            <div><dt>${L('底板', 'Baseplate')}</dt><dd class="mono">${esc(k.plate)}</dd></div>
            <div><dt>${L('内容', 'Contents')}</dt><dd>${esc(kitCount(k))}${k.counts.labels ? L(`，${k.counts.labels} 格写了标签`, `, ${k.counts.labels} labelled`) : ''}</dd></div>
            <div><dt>${L('耗材', 'Filament')}</dt><dd class="swatches">${k.colors.map((c) => `<span>${dot(c.hex)}${esc(colorLabel(c))}</span>`).join('')}</dd></div>
          </dl>
          <h4>${L('零件清单', 'Parts')}<span>${k.parts.length}</span></h4>
          <table class="plist"><tbody>${k.parts.map((p) => `
            <tr><td><span class="addr">${esc(p.addr)}</span></td><td><span class="code">${dot(p.color)}${esc(p.code)}</span></td><td>${esc(itemName(p.name))}</td></tr>`).join('')}
          </tbody></table>
        </div>
        <div class="sheet-actions">
          <button class="btn primary lg" type="button" data-act="copy">${ICON.copy}${ICON.ok}<span>${L('复制给 AI', 'Copy for your AI')}</span></button>
          <a class="btn line lg" href="${BASE}gallery/${esc(k.slug)}.json" download="${esc(k.slug)}.json">${ICON.down}${L('下载项目文件', 'Download project file')}</a>
        </div>
      </div>`;
    sheet.dataset.slug = slug;
    if (!sheet.open) sheet.showModal();
    $('.sheet-scroll', sheet).scrollTop = 0;
    if (push) history.replaceState(null, '', `#kit=${slug}`);
  }
  sheet.addEventListener('click', async (e) => {
    if (e.target === sheet || e.target.closest('.sheet-close')) return sheet.close();
    const view = e.target.closest('[data-view]');
    if (view) {
      for (const t of $$('[data-view]', sheet)) t.setAttribute('aria-selected', String(t === view));
      $('.sheet-view img', sheet).src = `${BASE}gallery/${sheet.dataset.slug}${view.dataset.view}.png`;
    }
    const act = e.target.closest('[data-act="copy"]');
    if (act) flash(act, await copy(kitPrompt(G.kits.find((x) => x.slug === sheet.dataset.slug))));
  });
  sheet.addEventListener('close', () => { if (location.hash.startsWith('#kit=')) history.replaceState(null, '', location.pathname + location.search); });
  kitsEl.addEventListener('click', (e) => { const c = e.target.closest('.kit'); if (c) openKit(c.dataset.slug); });
  kitsEl.addEventListener('keydown', (e) => {
    const c = e.target.closest('.kit');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openKit(c.dataset.slug); }
  });
  const fromHash = () => { const m = location.hash.match(/^#kit=([\w-]+)$/); if (m) openKit(m[1], false); };
  window.addEventListener('hashchange', fromHash);
  fromHash();

  // ── 进场 ──
  const reveals = $$('.reveal');
  $$('.flow li').forEach((el) => el.style.setProperty('--d', `${[...el.parentElement.children].indexOf(el) * 80}ms`));
  if (calm || !('IntersectionObserver' in window)) reveals.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((list) => {
      for (const en of list) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  }
})();

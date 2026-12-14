// BX 分格盒 —— 元器件 / 小零件主力盒
import { SYS } from '../constants.js';
import { binShell, binDims, split1D, outerSides, pocket, tabWedge, frontCode, finish } from './_bin.js';
import { fitText } from '../font.js';
import { boxHinge, hingeSegs, HG } from './_hinge.js';
import { L, plural } from '../i18n.js';

export const BX = {
  type: 'BX',
  name: L('分格盒', 'Divided bin'),
  en: 'Divided bin',
  desc: L('按格数生成的分格收纳盒，带标签斜台、舀口、堆叠唇；可配盖子密封，或做成翻盖合页盒，适合贴片元件。',
    'A bin sized in grid units and split into compartments, with label shelves, scoops and a stacking lip. Seal it with a lid or make it a hinged-lid bin. Made for SMD parts.'),
  params: [
    { key: 'gx', label: L('宽', 'Width'), short: 'W', unit: L('格', 'units'), type: 'int', min: 1, max: 8, def: 2, group: L('尺寸', 'Size') },
    { key: 'gy', label: L('深', 'Depth'), short: 'D', unit: L('格', 'units'), type: 'int', min: 1, max: 8, def: 1, group: L('尺寸', 'Size') },
    { key: 'gz', label: L('高', 'Height'), short: 'H', unit: L('层', 'layers'), type: 'int', min: 2, max: 20, def: 3, group: L('尺寸', 'Size') },
    { key: 'cols', label: L('列', 'Columns'), short: '↔', unit: L('列', 'cols'), type: 'int', min: 1, max: 16, def: 4, group: L('分格', 'Compartments') },
    { key: 'rows', label: L('行', 'Rows'), short: '↕', unit: L('行', 'rows'), type: 'int', min: 1, max: 16, def: 2, group: L('分格', 'Compartments') },
    { key: 'labels', label: L('分格标签', 'Compartment labels'), type: 'labels', def: [], group: L('分格', 'Compartments') },
    { key: 'tab', label: L('标签台', 'Label shelf'), type: 'select', options: [['back', L('后', 'Back')], ['front', L('前', 'Front')], ['none', L('无', 'None')]], def: 'back', group: L('标签', 'Labels'), when: (p) => !p.hinge },
    { key: 'tabDepth', label: L('台深', 'Shelf depth'), short: 'T', unit: 'mm', type: 'float', min: 4, max: 16, step: 0.5, def: 7.5, group: L('标签', 'Labels'), when: (p) => p.tab !== 'none' && !p.hinge },
    { key: 'engrave', label: L('标签刻字', 'Engrave labels'), type: 'bool', def: true, group: L('标签', 'Labels'), when: (p) => p.tab !== 'none' && !p.hinge },
    { key: 'sideCode', label: L('正面刻字', 'Engrave front'), type: 'bool', def: true, group: L('标签', 'Labels') },
    { key: 'front', label: L('正面内容', 'Front text'), type: 'select', options: [['auto', L('自动', 'Auto')], ['addr', L('位置码 + 内容', 'Position')], ['code', L('栗格码', 'LiGrid code')]], def: 'auto', group: L('标签', 'Labels'), when: (p) => p.sideCode,
      hint: L('自动：底板开了「整套叠放」就刻位置码和盖面标题（如 B·A1 R 0402，叠起来从正面认），否则刻栗格码',
        'Auto: if the baseplate has "Stack sets" on, engrave the position code and lid title (e.g. B·A1 R 0402, readable from the front when stacked); otherwise the LiGrid code') },
    { key: 'scoop', label: L('舀口', 'Scoop'), short: 'S', unit: 'mm', type: 'float', min: 0, max: 20, step: 0.5, def: 6, group: L('腔体', 'Cavity') },
    { key: 'fillet', label: L('底圆角', 'Floor fillet'), short: 'F', unit: 'mm', type: 'float', min: 0, max: 4, step: 0.1, def: 1.2, group: L('腔体', 'Cavity') },
    { key: 'corner', label: L('竖圆角', 'Corner'), short: 'R', unit: 'mm', type: 'float', min: 0.2, max: 4, step: 0.1, def: 1.2, group: L('腔体', 'Cavity') },
    { key: 'wall', label: L('外壁', 'Wall'), short: '┃', unit: 'mm', type: 'float', min: 0.95, max: 3, step: 0.05, def: 1.2, group: L('腔体', 'Cavity') },
    { key: 'div', label: L('隔板', 'Divider'), short: '│', unit: 'mm', type: 'float', min: 0.6, max: 3, step: 0.05, def: 0.8, group: L('腔体', 'Cavity') },
    { key: 'hinge', label: L('翻盖合页', 'Hinged lid'), type: 'bool', def: false, group: L('结构', 'Structure'),
      hint: L('后沿做合页，配 LD.H 翻盖；标签刻在盖子上。销子用一截 1.75 耗材', 'Hinge along the back edge for an LD.H lid; labels are engraved on the lid. The pin is a piece of 1.75 mm filament') },
    { key: 'lip', label: L('堆叠唇', 'Stacking lip'), type: 'bool', def: true, group: L('结构', 'Structure'), when: (p) => !p.hinge },
    { key: 'seal', label: L('盖子密封', 'Lid seal'), type: 'bool', def: true, group: L('结构', 'Structure'), when: (p) => p.lip && !p.hinge,
      hint: L('隔板略高出口沿 0.25mm，配合 LD 盖子把每格独立封住，0402 也不串格', 'Dividers stand 0.25 mm above the rim, so an LD lid seals each compartment and even 0402 parts stay put') },
    { key: 'magnets', label: L('底部磁铁', 'Magnets'), type: 'bool', def: false, group: L('结构', 'Structure'), hint: L('每格 4 个 6×2mm 磁铁', 'Four 6×2 mm magnets per unit') },
  ],
  flags: { H: ['hinge', true], M: ['magnets', true], N: ['lip', false], P: ['tab', 'none'] },

  layout(p) {
    const { W, D, zRim } = binDims(p.gx, p.gy, p.gz, p.lip);
    const wall = p.wall;
    const inner = { x0: -W / 2 + wall, x1: W / 2 - wall, y0: -D / 2 + wall, y1: D / 2 - wall };
    const xs = split1D(inner.x0, inner.x1, p.cols, p.div);
    const ys = split1D(inner.y0, inner.y1, p.rows, p.div);
    const cells = [];
    // 计数：小键盘顺序 —— 前排左起为 1，向右递增，再向后一排
    ys.forEach(([y0, y1], r) => xs.forEach(([x0, x1], c) => cells.push({ i: cells.length, c, r, x0, x1, y0, y1 })));
    return { W, D, zRim, inner, cells };
  },

  build(M, p, ctx = {}) {
    // 翻盖：不要堆叠唇，隔板顶与口沿齐平（盖板直接压在上面，每格封死）；口沿内侧加 45° 承台
    const s = binShell(M, p.hinge ? { ...p, lip: false, tDiv: 0 } : { ...p });
    if (p.hinge) s.ch = HG.ledge;
    const { zRim } = s.dims;
    const { cells, inner } = this.layout(p);
    const zDiv = zRim + s.tDiv;
    // 翻盖时后沿让给合页，标签改刻在盖子上
    const tab = p.hinge ? 'none' : p.tab; // 翻盖盒：标签刻在盖面上
    const tabSide = tab === 'back' ? 'b' : tab === 'front' ? 'f' : null;
    const scoopSide = tabSide === 'b' ? 'f' : tabSide === 'f' ? 'b' : 'f';
    const textCuts = [];

    for (const cell of cells) {
      const sides = outerSides(cell, { ...inner });
      s.cuts.push(pocket(M, {
        ...cell, z0: inner.z0 ?? SYS.baseH, z1: zDiv,
        rc: p.corner, rf: p.fillet, rs: p.scoop, scoop: p.scoop > 0 ? scoopSide : null,
        ch: s.ch, chSides: sides,
      }));
      if (tabSide) {
        const tw = tabWedge(M, cell, tabSide, zDiv, p.tabDepth, SYS.baseH);
        if (tw) {
          s.addsAfter.push(tw.solid);
          const label = (p.labels || [])[cell.i];
          if (p.engrave && label && String(label).trim()) {
            // 靠外壁处被堆叠唇遮挡的部分不可见，排字时让开
            const sL = sides.l ? s.ch : 0, sR = sides.r ? s.ch : 0;
            const sB = (tabSide === 'b' && sides.b) || (tabSide === 'f' && sides.f) ? s.ch : 0;
            const vis = tw.dt - sB;
            const boxW = cell.x1 - cell.x0 - sL - sR - 1.6;
            const boxD = vis - 1.3;
            const tp = fitText(String(label), boxW, boxD, { maxHeight: 5.5, minHeight: 2.6, minStroke: 0.55 });
            if (tp && tp.polys.length) {
              const cy = tw.yb - tw.k * (sB + vis / 2);
              const cx = (cell.x0 + sL + cell.x1 - sR) / 2;
              textCuts.push(
                M.CrossSection.ofPolygons(tp.polys, 'NonZero').extrude(0.61).translate([cx, cy, zDiv - 0.6]),
              );
            }
          }
        }
      }
    }
    s.cutsAfter.push(...textCuts);
    if (p.hinge) boxHinge(M, s);
    if (p.sideCode) s.cutsAfter.push(frontCode(M, s, p._front || ctx.code || '', p._front ? { height: 4, fallback: p._frontShort } : {}));
    return { model: finish(M, s) };
  },

  info(p) {
    const { W, D, zRim, zTop } = binDims(p.gx, p.gy, p.gz, p.lip && !p.hinge);
    const { cells } = this.layout(p);
    const c = cells[0];
    const n = p.cols * p.rows, cw = (c.x1 - c.x0).toFixed(1), cd = (c.y1 - c.y0).toFixed(1);
    const depth = (p.gz * SYS.H - SYS.baseH).toFixed(1);
    const lines = [
      L(`${n} 格 · 每格 ${cw}×${cd} mm`, `${plural(n, 'compartment')} · ${cw}×${cd} mm each`),
      L(`内腔深 ${depth} mm`, `Inside depth ${depth} mm`),
    ];
    if (p.hinge) {
      const k = hingeSegs(W).n, lid = `LD-${p.gx}x${p.gy}.H`, pin = Math.round(W);
      lines.push(L(`翻盖合页 ${k} 节，配 ${lid}；销子：1.75 耗材剪 ${pin} mm`, `Hinge: ${plural(k, 'knuckle')}, lid ${lid}; pin: 1.75 mm filament cut to ${pin} mm`));
    }
    return {
      size: [W, D, p.hinge ? zRim + HG.T : zTop],
      lines,
      warnings: (c.x1 - c.x0 < 6 || c.y1 - c.y0 < 6) ? [L('分格小于 6mm，镊子不好夹取', 'Compartments under 6 mm are hard to reach with tweezers')] : [],
    };
  },
};

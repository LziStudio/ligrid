// BP 底板 —— 抽屉 / 桌面的定位网格（Gridfinity 兼容）
import { SYS } from '../constants.js';
import { hullRings, insetRing, union } from '../geom.js';
import { SK, skadisXs, bracketCS, bracketAt, bracketPrint, grooveCuts, boardGhost, skadisInfo } from './_skadis.js';
import { L, plural } from '../i18n.js';

// 单个插座切刀：轮廓底部在 zBase+0.35，竖直通孔段从 zOpen 开始
export function socketCutter(M, cx, cy, zBase, zOpen, grow = 0) {
  const G = SYS.G, r = SYS.plate.rOut;
  const R = (inset, z) => insetRing(G, G, r, inset + grow, z, cx, cy);
  const [[i0, z0], [i1, z1], [i2, z2], [i3, z3]] = SYS.plate.socket;
  const over = 0.3;
  const parts = [
    hullRings(M, [R(i0, zBase + z0), R(i1, zBase + z1)]),
    hullRings(M, [R(i1, zBase + z1), R(i2, zBase + z2)]),
    hullRings(M, [R(i2, zBase + z2), R(i3 - over, zBase + z3 + over)]),
  ];
  if (zOpen < zBase + z0) parts.push(hullRings(M, [R(i0, zOpen), R(i0, zBase + z0 + 0.001)]));
  return M.Manifold.union(parts);
}

export function plateDims(p) {
  const G = SYS.G;
  let Wt, Dt, gx, gy;
  if (p.fit) {
    Wt = Math.max(G, p.fitW - 0.5);
    Dt = Math.max(G, p.fitD - 0.5);
    gx = Math.max(1, Math.floor(Wt / G));
    gy = Math.max(1, Math.floor(Dt / G));
  } else {
    gx = p.gx; gy = p.gy; Wt = gx * G; Dt = gy * G;
  }
  // 洞洞板款：实心底（底面要开挂架槽）；带磁铁时再加厚，磁铁孔不碰槽
  const sk = p.mount === 'skadis';
  const fz = sk ? (p.magnets ? SK.floor + 1.8 : SK.floor) : p.magnets ? 3.2 : 0;
  return { Wt, Dt, gx, gy, fz, h: SYS.plate.h + fz, sk };
}

export const BP = {
  type: 'BP',
  name: L('底板', 'Baseplate'),
  en: 'Baseplate',
  desc: L('放进抽屉或摆在桌面的定位网格。可按格数生成，也可输入抽屉内尺寸自动补边。',
    'The grid that holds bins in place, in a drawer or on a desk. Size it in units, or enter the inside size of a drawer and the edges are filled in.'),
  params: [
    { key: 'fit', label: L('按抽屉尺寸', 'Fit to drawer'), type: 'bool', def: false, group: L('尺寸', 'Size'),
      hint: L('输入抽屉内净尺寸，自动算格数并在四周补实心边', 'Enter the inside size of the drawer: the unit count is worked out and solid edges fill the rest') },
    { key: 'gx', label: L('宽', 'Width'), short: 'W', unit: L('格', 'units'), type: 'int', min: 1, max: 12, def: 5, group: L('尺寸', 'Size'), when: (p) => !p.fit },
    { key: 'gy', label: L('深', 'Depth'), short: 'D', unit: L('格', 'units'), type: 'int', min: 1, max: 12, def: 4, group: L('尺寸', 'Size'), when: (p) => !p.fit },
    { key: 'fitW', label: L('抽屉宽', 'Drawer width'), short: 'W', unit: 'mm', type: 'float', min: 42, max: 600, step: 0.5, def: 230, group: L('尺寸', 'Size'), when: (p) => p.fit },
    { key: 'fitD', label: L('抽屉深', 'Drawer depth'), short: 'D', unit: 'mm', type: 'float', min: 42, max: 600, step: 0.5, def: 180, group: L('尺寸', 'Size'), when: (p) => p.fit },
    { key: 'dh', label: L('限高', 'Drawer height'), short: 'H', unit: 'mm', type: 'float', min: 0, max: 600, step: 1, def: 0, group: L('尺寸', 'Size'), when: (p) => p.mount !== 'skadis',
      hint: L('抽屉内高（抽屉底到上一层底面）。盒子叠起来超高会提示；0 = 不检查', 'Inside height of the drawer (its floor to the underside of the one above). Stacks that are too tall get a warning; 0 = no check') },
    { key: 'mount', label: L('安装', 'Mount'), type: 'select', options: [['desk', L('桌面 / 抽屉', 'Desk / drawer')], ['skadis', L('SKÅDIS 洞洞板', 'Pegboard')]], def: 'desk', group: L('结构', 'Structure'),
      hint: L('洞洞板：实心底板 + 平躺打印的挂架，挂在宜家 SKÅDIS 上', 'Pegboard: a solid baseplate plus brackets printed flat, hung on an IKEA SKÅDIS') },
    { key: 'magnets', label: L('磁铁', 'Magnets'), type: 'bool', def: false, group: L('结构', 'Structure'), hint: L('加 3.2mm 底层，每格 4 个 6×2mm 磁铁位', 'Adds a 3.2 mm bottom layer with four 6×2 mm magnet holes per unit') },
    { key: 'stack', label: L('整套叠放', 'Stack sets'), type: 'bool', def: false, group: L('结构', 'Structure'), when: (p) => p.mount !== 'skadis',
      hint: L('这套会和别的收纳一套压一套：盒子正面改刻位置码 + 内容（叠起来从正面认），并检查顶面是否齐平',
        'This set stacks on top of other storage sets: bin fronts get the position code + title (readable from the front when stacked), and the tops are checked for being level') },
    { key: 'letter', label: L('底板编号', 'Letter'), type: 'text', def: 'A', group: L('计数', 'Numbering'), hint: L('位置码前缀，例如 A·B2-3', 'Position code prefix, e.g. A·B2-3') },
  ],
  flags: { M: ['magnets', true], K: ['mount', 'skadis'] },

  build(M, p) {
    const d = plateDims(p);
    const { Wt, Dt, gx, gy, fz, h } = d;
    const c = 0.5; // 底边倒角，抵消象脚
    const body = hullRings(M, [
      insetRing(Wt, Dt, SYS.plate.rOut, c, 0),
      insetRing(Wt, Dt, SYS.plate.rOut, 0, c),
      insetRing(Wt, Dt, SYS.plate.rOut, 0, h),
    ]);
    const cuts = [];
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
      const cx = (i - (gx - 1) / 2) * SYS.G, cy = (j - (gy - 1) / 2) * SYS.G;
      // 插座底：普通款通孔；有磁铁时停在磁铁孔顶（孔朝上敞开，磁铁才压得进去）；洞洞板款实心
      cuts.push(socketCutter(M, cx, cy, fz, p.magnets ? fz - 0.2 : d.sk ? fz : -1));
      if (p.magnets) {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          cuts.push(M.Manifold.cylinder(SYS.magnet.h + 0.01, SYS.magnet.d / 2, SYS.magnet.d / 2, 28)
            .translate([cx + sx * SYS.magnet.off, cy + sy * SYS.magnet.off, fz - 0.2 - SYS.magnet.h]));
        }
      }
    }
    if (!d.sk) return { model: body.subtract(union(M, cuts)) };
    // 洞洞板款：底面开槽 + 挂架（另出打印件）+ 洞洞板示意
    const xs = skadisXs(Wt);
    cuts.push(...grooveCuts(M, Wt, Dt, xs));
    const shelf = body.subtract(union(M, cuts));
    const cs = bracketCS(M, Dt);
    const yFace = Dt / 2 + SK.back;
    const brackets = union(M, xs.map((x) => bracketAt(M, cs, x, yFace)));
    return {
      model: shelf,
      display: shelf.add(brackets),
      ghost: boardGhost(M, Wt, Dt, xs, d.h),
      extras: [{ name: L('洞洞板挂架', 'Pegboard bracket'), model: bracketPrint(M, cs), qty: xs.length }],
    };
  },

  info(p) {
    const d = plateDims(p);
    const warnings = [];
    if (d.Wt > SYS.bed || d.Dt > SYS.bed) {
      const a = Math.ceil(d.Wt / SYS.bed), b = Math.ceil(d.Dt / SYS.bed);
      warnings.push(L(`超出 ${SYS.bed}mm 热床，建议拆成 ${a}×${b} 块`, `Larger than the ${SYS.bed} mm bed; split it into ${a} × ${b} pieces`));
    }
    const n = d.gx * d.gy;
    const lines = [L(`${d.gx}×${d.gy} = ${n} 格`, `${d.gx} × ${d.gy} = ${plural(n, 'unit')}`)];
    if (p.stack) lines.push(L('整套叠放：上一套的底板直接压在这套的盖子上，盒子要一样高；正面刻位置码 + 内容',
      "Stack sets: the next set's baseplate sits right on these lids, so all bins must be the same height; fronts get the position code + title"));
    if (p.dh > 0) lines.push(L(`抽屉限高 ${+p.dh.toFixed(1)} mm：叠放超高会在提醒里列出`, `Drawer height ${+p.dh.toFixed(1)} mm: stacks that are too tall are listed in the warnings`));
    if (p.fit) {
      const ex = ((d.Wt - d.gx * SYS.G) / 2).toFixed(1), ey = ((d.Dt - d.gy * SYS.G) / 2).toFixed(1);
      lines.push(L(`四周补边 ${ex} / ${ey} mm`, `Edge fill ${ex} / ${ey} mm`));
    }
    if (d.sk) {
      const k = skadisInfo(d.Wt, d.Dt);
      const holes = k.gap / SK.pitch;
      lines.push(L(`挂 IKEA SKÅDIS：${k.n} 个挂架${k.n > 1 ? `，间距 ${k.gap} mm（${holes} 个孔距）` : ''}，挂在同一排孔上`,
        `Hangs on IKEA SKÅDIS: ${plural(k.n, 'bracket')}${k.n > 1 ? ` in one row of holes, ${k.gap} mm apart (${plural(holes, 'hole pitch', 'hole pitches')})` : ''}`));
      lines.push(L(`挂架平躺打印，厚 ${SK.T} mm，长 ${k.L.toFixed(0)} mm；从孔里水平插入再下落 5.5 mm 钩住`,
        `Brackets print flat, ${SK.T} mm thick and ${k.L.toFixed(0)} mm long. Push each one straight into a hole, then let it drop 5.5 mm to hook on`));
      lines.push(L('先挂挂架，再把底板从上往下放，槽卡住挂架上沿', 'Hang the brackets first, then lower the baseplate onto them so its grooves catch their top edges'));
    }
    return { size: [d.Wt, d.Dt, d.h], lines, warnings };
  },
};

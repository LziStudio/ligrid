// 组件库预设（界面左侧"组件"面板 + 缩略图）
import { L } from './i18n.js';

export const PRESETS = [
  { id: 'bx-rc', group: L('元件盒', 'Bins'), name: L('阻容八格', 'R/C, 8 cells'), code: 'BX-2x1x3-4x2', params: { labels: ['0R', '10R', '100R', '1k', '4k7', '10k', '47k', '100k'] } },
  { id: 'bx-hinge', group: L('元件盒', 'Bins'), name: L('翻盖十格', 'Hinged, 10 cells'), code: 'BX-2x1x3-5x2.H', lid: { code: 'LD-2x1.H', color: '#F7D959' }, params: { labels: ['0R', '10R', '100R', '1k', '2k2', '4k7', '10k', '22k', '47k', '100k'] } },
  { id: 'bx-hinge-q', group: L('元件盒', 'Bins'), name: L('翻盖四格', 'Hinged, 4 cells'), code: 'BX-1x1x3-2x2.H', lid: { code: 'LD-1x1.H', color: '#E8AFCF' } },
  { id: 'bx-q', group: L('元件盒', 'Bins'), name: L('小四格', 'Small, 4 cells'), code: 'BX-1x1x3-2x2' },
  { id: 'bx-ic', group: L('元件盒', 'Bins'), name: L('IC 三格', 'IC, 3 cells'), code: 'BX-2x1x3-3x1', params: { tabDepth: 9 } },
  { id: 'bx-tray', group: L('元件盒', 'Bins'), name: L('浅托盘', 'Shallow tray'), code: 'BX-2x1x2-3x2' },
  { id: 'bx-one', group: L('元件盒', 'Bins'), name: L('单格盒', 'Single cell'), code: 'BX-1x1x3' },
  { id: 'bx-deep', group: L('元件盒', 'Bins'), name: L('深盒', 'Deep bin'), code: 'BX-2x1x6-2x1' },
  { id: 'ld', group: L('盖子', 'Lids'), name: L('平顶盖', 'Flat lid'), code: 'LD-2x1', params: { text: 'SMD' } },
  { id: 'ld-s', group: L('盖子', 'Lids'), name: L('叠放盖', 'Stacking lid'), code: 'LD-2x1.S' },
  { id: 'tp8', group: L('编带', 'Tape'), name: L('8mm 编带架', '8 mm tape holder'), code: 'TP-2x2x2-8' },
  { id: 'tp12', group: L('编带', 'Tape'), name: L('12mm 编带架', '12 mm tape holder'), code: 'TP-1x2x3-12' },
  { id: 'bp', group: L('底板', 'Baseplates'), name: L('底板', 'Baseplate'), code: 'BP-5x4' },
  { id: 'bp-fit', group: L('底板', 'Baseplates'), name: L('按抽屉补边', 'Drawer-fit baseplate'), code: 'BP-F230x180' },
  { id: 'bp-skadis', group: L('底板', 'Baseplates'), name: L('洞洞板层板', 'SKÅDIS shelf'), code: 'BP-3x2.K', view: { az: 125, el: 16 } },
  { id: 'cu', group: L('定制', 'Custom'), name: L('定制凹槽', 'Custom pockets'), code: 'CU-2x1x3' },
];

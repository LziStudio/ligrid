// 界面语言：zh（默认）| en。中文和英文就地写两份：L('中文', 'English')，不另建词条表。
// 术语对照见 docs/i18n.md（栗格码、位置码、格 / 层这些词英文版要统一）。
//
// 语言在加载时定一次，切换语言 = 存起来再刷新页面（模块顶层的常量也要跟着换）：
//   浏览器 / WebView：?lang=en → localStorage「ligrid.lang」→ 浏览器语言（zh* 用中文，其他用英文）
//   构建线程（worker）：只看自己网址上的 ?lang=（main.js 建 worker 时带上）
//   Node（命令行、服务、自检）：环境变量 LIGRID_LANG=en，否则中文，输出保持稳定
const KEY = 'ligrid.lang';
const pick = (v) => (/^en/i.test(String(v || '')) ? 'en' : /^zh/i.test(String(v || '')) ? 'zh' : '');

function detect() {
  const g = globalThis;
  const inBrowser = typeof g.document !== 'undefined' || (typeof g.WorkerGlobalScope !== 'undefined' && g instanceof g.WorkerGlobalScope);
  if (!inBrowser) return pick(g.process?.env?.LIGRID_LANG) || 'zh';
  try {
    const q = pick(new URLSearchParams(g.location?.search || '').get('lang'));
    if (q) return q;
  } catch { /* 没有 location */ }
  if (typeof g.document === 'undefined') return 'zh'; // worker 只认网址
  try {
    const s = pick(g.localStorage?.getItem(KEY));
    if (s) return s;
  } catch { /* 隐私模式 */ }
  return pick(g.navigator?.language) || 'zh';
}

export const LANG = detect();
export const EN = LANG === 'en';
/** 当前语言的那一份 */
export const L = (zh, en) => (EN ? en : zh);
/** 英文的单复数：plural(3, 'part') → "3 parts"；中文不需要，配合 L 用：L(`${n} 个零件`, plural(n, 'part')) */
export const plural = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;

/** 换语言：记住选择，刷新页面 */
export function setLang(lang) {
  const v = pick(lang) || 'zh';
  try { globalThis.localStorage?.setItem(KEY, v); } catch { /* 隐私模式 */ }
  const u = new URL(globalThis.location.href);
  u.searchParams.delete('lang'); // 网址上的 ?lang= 优先级最高，要去掉才能换过去
  globalThis.location.replace(u.href);
}

/**
 * 静态 HTML 里的英文：写在 data-en（文字）/ data-en-title / data-en-placeholder / data-en-aria-label 属性上，
 * 英文界面启动时换进去。data-en 只放在「只有文字」的元素上（带图标的按钮把文字包进 <span data-en>）。
 */
export function applyDom(root = globalThis.document) {
  if (!EN || !root) return;
  const doc = root.ownerDocument || root;
  if (doc.documentElement) doc.documentElement.lang = 'en';
  for (const el of root.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  for (const [attr, key] of [['title', 'enTitle'], ['placeholder', 'enPlaceholder'], ['aria-label', 'enAriaLabel']]) {
    for (const el of root.querySelectorAll(`[data-en-${attr}]`)) el.setAttribute(attr, el.dataset[key]);
  }
}

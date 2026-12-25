// Jellyfish Chess：路由與共用介面。每個功能（對弈、戰術…）是一個模組，負責右側面板與棋盤要顯示什麼。
import { Chess } from '../vendor/chessjs/chess.js';
import { Board } from './board.js';
import { engine as sharedEngine } from './engine.js';
import { prefs, setPref } from './store.js';
import { sfx, setSfx } from './sfx.js';
export { capturedBy, renderMoves, el, download, copy, today, uciList, applyUci, pvToSan } from './ui.js';
import { capturedBy, el, act } from './ui.js';
import play from './play.js';
import analysis from './analysis.js';
import tactics from './tactics.js';
import openings from './openings.js';
import endgames from './endgames.js';
import my from './my.js';
import insights from './insights.js';
import drill from './drill.js';

const MODULES = { play, tactics, analysis, openings, endgames, insights, drill, my };
const $ = s => document.querySelector(s);
const WIDE = matchMedia('(min-width: 1200px)');
const NARROW = matchMedia('(max-width: 900px)');

export const app = {
  board: null, panel: $('#panel'), left: $('#panel-left'), tools: $('#tools'), main: $('#main'), wide: $('#wide'), cue: $('#cue'),
  ctl: null, route: null, params: {},
  engine: sharedEngine(),
  game: new Chess(),      // 目前棋盤顯示的局面（由各模組換掉）

  /** 模組設定棋盤要怎麼互動 */
  use(ctl) {
    this.ctl = ctl;
    this.board.sel = null;
    this.board.setArrows([]);
    this.board.setMarks({});
    this.board.render();
  },
  setGame(g) { this.game = g; this.board.sel = null; this.board.render(); },
  go(route, params = {}) {
    this.pending = params;
    if (location.hash.slice(1) === route) this.mount(route);
    else location.hash = route;
  },
  mount(route) {
    if (!MODULES[route]) route = 'play';
    const prev = this.route && MODULES[this.route];
    if (prev && prev.unmount) prev.unmount();
    this.route = route;
    const params = this.pending || {}; this.pending = null;
    for (const a of document.querySelectorAll('.cx-nav a')) {
      if (a.dataset.route === route || (route === 'drill' && a.dataset.route === 'insights')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    this.left.innerHTML = ''; this.panel.innerHTML = ''; this.tools.innerHTML = ''; this.wide.innerHTML = ''; this.wide.hidden = true;
    this.main.classList.remove('sticky-panel', 'dash');
    this.main.classList.toggle('no-board', !!MODULES[route].noBoard);
    this.cue.innerHTML = ''; this.cue.hidden = true; this._dock = null;
    this.result(null);
    this.evalbar(null);
    this.players(null);
    this.ctl = null;
    document.title = `${MODULES[route].title} - Jellyfish Chess 西洋棋`;
    MODULES[route].mount(this, params);
    if (!MODULES[route].noBoard) this.tools.append(act('⚙', '設定', { id: 'btn-settings', class: 'icon', title: '棋盤設定（音效、座標、顏色）', onclick: () => this.settings() }));
    window.scrollTo(0, 0);   // 換到另一頁（例如健檢的「開始」按鈕）一律從最上面開始，不用自己往上滑
  },

  // ── 電腦版（≥1200px）棋盤放中間：右邊 panel 的卡片照高度分一半到左邊 ──
  // 模組照樣只 append 到 app.panel；這裡只搬 DOM 節點（參照不變）。只在卡片增減、跨過斷點時重分，
  // 內容變長變短不重分（不然卡片會左右跳）。左邊在前、右邊在後＝原本的順序。
  balance() {
    const L = this.left, P = this.panel;
    if (!L) return;
    this._mo.disconnect();
    const all = [...L.children, ...P.children];
    const wide = WIDE.matches && !this.main.classList.contains('no-board');
    this.main.classList.toggle('split', wide);
    if (!wide) { if (L.children.length) P.prepend(...all); }
    else {
      P.prepend(...all);   // 先放回同一欄量高度
      const h = all.map(c => c.offsetHeight), total = h.reduce((a, b) => a + b, 0);
      let sum = 0, k = 0;
      while (k < all.length - 1 && sum + h[k] / 2 <= total / 2) sum += h[k++];
      if (k === 0 && all.length > 1) k = 1;
      L.append(...all.slice(0, k));
    }
    this._mo.observe(P, { childList: true }); this._mo.observe(L, { childList: true });
  },

  // ── 手機（≤900px）：這一頁的狀態（cue）和主要按鈕（acts）搬到棋盤正下方，不用往下捲 ──
  // 模組照樣把它們放進自己的卡片，再呼叫 app.dock({ cue, acts })；電腦版會搬回原位（用註解節點記位置）。
  // cue 沒有放進卡片的（例如分析的一行摘要）就只在手機出現。
  dock(o) {
    this._dock = Object.entries(o).filter(([, e]) => e).map(([where, e]) => {
      let home = null;
      if (e.parentNode) { home = document.createComment(where); e.before(home); }
      return { where, e, home };
    });
    this.applyDock();
  },
  applyDock() {
    if (!this._dock) return;
    const on = NARROW.matches;
    for (const { where, e, home } of [...this._dock].reverse()) {
      if (on) (where === 'cue' ? this.cue : this.tools).prepend(e);
      else if (home) home.after(e);
      else e.remove();
    }
    this.cue.hidden = !on || !this.cue.childElementCount;
  },

  // ── 終局／過關的視窗：蓋在棋盤上，可以關掉看最後的局面 ──
  result(o) {
    const box = $('#result'); if (!box) return;
    clearTimeout(this._rt); box.hidden = true; box.innerHTML = '';
    if (!o) return;
    this._rt = setTimeout(() => {          // 等最後一步滑完再出現
      const close = () => { box.hidden = true; };
      const card = el('div', { class: 'result-card ' + (o.cls || ''), role: 'dialog', 'aria-label': o.title },
        el('button', { type: 'button', class: 'result-x', 'aria-label': '關閉，看棋盤', onclick: close }, '✕'),
        el('div', { class: 'result-ico', 'aria-hidden': 'true' }, o.icon || ''),
        el('b', { class: 'result-title' }, o.title), o.sub ? el('p', {}, o.sub) : null,
        el('div', { class: 'result-btns' }, (o.buttons || []).map((b, i) => el('button', { type: 'button', class: 'btn' + (i ? '' : ' primary'), id: b.id, onclick: () => { close(); b.run(); } }, b.label))));
      box.append(card); box.hidden = false;
      box.onclick = e => { if (e.target === box) close(); };
    }, o.delay ?? 700);
  },

  // ── 棋盤設定 ──
  applyPrefs() {
    const p = prefs(), b = $('#board');
    b.classList.toggle('no-coords', !p.coords);
    b.classList.toggle('no-dots', !p.legal);
    document.documentElement.dataset.skin = p.skin || 'wood';
    setSfx(p.sfx);
  },
  settings() {
    const p = prefs();
    const sw = (k, label, note) => {
      const i = el('input', { type: 'checkbox', id: 'set-' + k, checked: !!p[k], onchange: () => { setPref(k, i.checked); this.applyPrefs(); if (k === 'sfx' && i.checked) sfx('move'); } });
      return el('label', { class: 'set-row' }, el('span', {}, el('b', {}, label), el('small', {}, note)), i);
    };
    const skins = el('div', { class: 'skins', role: 'group', 'aria-label': '棋盤顏色' });
    for (const [k, t] of [['wood', '木頭'], ['green', '綠色'], ['blue', '藍色'], ['purple', '紫色']]) {
      skins.append(el('button', { type: 'button', 'data-skin': k, 'aria-pressed': String((p.skin || 'wood') === k), onclick: () => {
        setPref('skin', k); this.applyPrefs();
        skins.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.skin === k)));
      } }, el('i', { 'aria-hidden': 'true' }), t));
    }
    const keys = el('p', { class: 'small muted keys-help' });
    for (const [k, t] of [['← →', '前後看棋步'], ['F', '翻轉棋盤'], ['H', '提示'], ['N', '下一題']]) keys.append(el('span', { class: 'kbd' }, k), ` ${t}　`);
    keys.append('在棋盤上按右鍵拖曳可以畫箭頭，點一下是圈格子。');
    return this.dialog({ title: '棋盤設定', body: el('div', {}, sw('sfx', '音效', '落子、吃子、將軍、答對答錯'), sw('coords', '座標', '棋盤邊的 a～h、1～8'), sw('legal', '可以走的格子', '點棋子時標出能走到哪'),
      el('b', { class: 'set-h' }, '棋盤顏色'), skins, keys), ok: '好', cancel: null });
  },

  // ── 棋盤上下的玩家列（名稱＋吃掉的子） ──
  players(o) {
    const top = $('#p-top'), bot = $('#p-bottom');
    if (!o) { top.innerHTML = ''; bot.innerHTML = ''; return; }
    const g = this.game;
    const flipped = this.board.flipped;
    const [tc, bc] = flipped ? ['w', 'b'] : ['b', 'w'];
    const caps = capturedBy(g);
    const fill = (el, c) => {
      el.className = 'player' + (g.turn() === c && !g.isGameOver() ? ' turn' : '');
      el.innerHTML = '';
      const dot = document.createElement('span'); dot.className = 'dot ' + c;
      const who = document.createElement('span'); who.className = 'who'; who.textContent = (c === 'w' ? o.white : o.black) || (c === 'w' ? '白方' : '黑方');
      const cp = document.createElement('span'); cp.className = 'caps';
      for (const t of caps[c].list) {
        const im = document.createElement('img'); im.src = new URL(`../pieces/${c === 'w' ? 'b' : 'w'}${t.toUpperCase()}.svg`, import.meta.url).href; im.alt = '';
        cp.appendChild(im);
      }
      if (o.caps === false) { el.append(dot, who); return; }
      if (caps[c].adv > 0) { const b = document.createElement('b'); b.textContent = '+' + caps[c].adv; cp.appendChild(b); }
      el.append(dot, who, cp);
      if (o.clocks) { const k = document.createElement('span'); k.className = 'clock'; k.dataset.c = c; k.textContent = '–'; el.appendChild(k); }   // 時間由對弈頁每 0.2 秒更新
    };
    fill(top, tc); fill(bot, bc);
  },

  // ── 評估條 ──
  evalbar(score, flip) {
    const el = $('#evalbar');
    if (score === null) { el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('flip', !!this.board.flipped);
    let pct = 50, txt = '';
    if (score) {
      if (score.mate !== undefined) { pct = score.mate > 0 ? 100 : (score.mate < 0 ? 0 : 50); txt = (score.mate > 0 ? 'M' : '-M') + Math.abs(score.mate); }
      else { const cp = Math.max(-1000, Math.min(1000, score.cp)); pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1); txt = Math.abs(score.cp) >= 100000 ? '#' : (score.cp / 100).toFixed(1); }
    }
    el.style.setProperty('--pct', pct + '%');
    el.querySelector('span').textContent = txt;
  },

  /** action = { label, run }：在訊息右邊放一個按鈕（例如「接回上一盤」） */
  toast(msg, ms = 2200, action) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    if (action) t.append(el('button', { type: 'button', class: 'btn sm primary', onclick: () => { t.hidden = true; action.run(); } }, action.label));
    clearTimeout(this._tt); this._tt = setTimeout(() => { t.hidden = true; }, ms);
  },

  /** 簡單的對話框：fields = [{name,label,type:'textarea'|'text',value,placeholder}]，回傳值或 null */
  dialog({ title, body, fields = [], ok = '確定', cancel = '取消', extra }) {
    const d = $('#dlg');
    d.innerHTML = '';
    const form = document.createElement('form'); form.method = 'dialog';
    const h = document.createElement('h2'); h.textContent = title; form.appendChild(h);
    if (body) { const p = document.createElement('div'); p.className = 'small muted prose'; if (typeof body === 'string') p.textContent = body; else p.appendChild(body); form.appendChild(p); }
    const inputs = {};
    for (const f of fields) {
      const l = document.createElement('label'); l.className = 'field'; l.style.marginTop = '8px';
      const b = document.createElement('b'); b.textContent = f.label; l.appendChild(b);
      const i = document.createElement(f.type === 'textarea' ? 'textarea' : 'input');
      if (f.type !== 'textarea') i.type = 'text';
      i.name = f.name; i.value = f.value || ''; if (f.placeholder) i.placeholder = f.placeholder;
      if (f.rows) i.rows = f.rows;
      l.appendChild(i); form.appendChild(l); inputs[f.name] = i;
    }
    if (extra) form.appendChild(extra);
    const row = document.createElement('div'); row.className = 'row';
    if (cancel) { const c = document.createElement('button'); c.className = 'btn'; c.value = 'cancel'; c.textContent = cancel; row.appendChild(c); }
    const o = document.createElement('button'); o.className = 'btn primary'; o.value = 'ok'; o.textContent = ok; row.appendChild(o);
    form.appendChild(row); d.appendChild(form);
    return new Promise(res => {
      d.onclose = () => {
        if (d.returnValue !== 'ok') return res(null);
        const out = {}; for (const [k, i] of Object.entries(inputs)) out[k] = i.value; res(out);
      };
      d.returnValue = '';
      d.showModal();
      const first = form.querySelector('textarea, input'); if (first) first.focus();
    });
  },
  confirm(title, body, ok = '確定') { return this.dialog({ title, body, ok }).then(r => r !== null); },
};

// ── 啟動 ──
function start() {
  app.board = new Board($('#board'), {
    getGame: () => app.game,
    canMove: c => (app.ctl && app.ctl.canMove ? app.ctl.canMove(c) : false),
    onMove: m => (app.ctl && app.ctl.onMove ? app.ctl.onMove(m) : false),
  });
  $('#board').append(el('div', { class: 'result', id: 'result', hidden: true }));
  app.applyPrefs();
  let raf = 0;
  app._mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => app.balance()); });
  WIDE.addEventListener('change', () => app.balance());
  NARROW.addEventListener('change', () => app.applyDock());
  // 鍵盤快捷鍵：F 翻轉；其他交給目前這一頁的 key()（回傳 true 代表有處理）。焦點在輸入框、棋盤格子上或開著視窗時不管
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const M = MODULES[app.route]; if (!M || M.noBoard) return;
    if (e.key === 'f' || e.key === 'F') { const b = app.tools.querySelector('[data-flip]'); if (b) b.click(); return; }
    if (M.key && M.key(e)) e.preventDefault();
  });
  app._mo.observe(app.panel, { childList: true });
  window.addEventListener('hashchange', () => app.mount(location.hash.slice(1).split('?')[0]));
  app.mount(location.hash.slice(1).split('?')[0] || 'play');
  // 離線：Service Worker 把已經載入過的檔案（含引擎）留一份
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.jfkChess = app;     // 測試與除錯用
}
start();

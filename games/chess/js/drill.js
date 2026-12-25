// 錯題特訓：把你在匯入對局裡犯過的大錯、錯誤變成練習題。回到當時的局面，找出更好的一步。
// 只要走完的勝率跟最佳走法差不多（差 6% 以內）就算對，不用跟引擎一模一樣。紀錄存在 IndexedDB meta 的 'drill'。
import { Chess } from '../vendor/chessjs/chess.js';
import { db } from './store.js';
import { el, act, pvToSan, applyUci } from './ui.js';
import { sfx } from './sfx.js';
import { whitePov, winChance } from './engine.js';
import { gameReport, MOTIF, PHASE_NAME } from './insights-core.js';

let app, ui = {};
const S = { items: [], stats: { id: 'drill', items: {} }, motif: 'all', cur: null, g: null, wrong: 0, busy: false, done: false, revealed: false, tok: 0 };
const NAME = { p: '兵', n: '馬', b: '象', r: '車', q: '后', k: '王' };
const fmtDay = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const keyOf = it => it.rec.id + '#' + it.e.ply;
const myWin = (s, me) => (me === 'w' ? winChance(s) : 1 - winChance(s));
const done = r => Array.isArray(r.evals) && r.evals.length === r.plies + 1 && r.evals.every(Boolean);

async function loadItems() {
  const recs = (await db.all('imports').catch(() => [])).filter(r => r.me && done(r));
  const items = [];
  for (const r of recs) {
    let rep; try { rep = gameReport(r); } catch (e) { continue; }
    for (const e of rep.errors) if (e.bestUci) items.push({ rec: r, e });
  }
  S.items = items;
  const st = await db.get('meta', 'drill').catch(() => null);
  if (st && st.items) S.stats = st;
}
function pool() { return S.items.filter(it => S.motif === 'all' || it.e.motif === S.motif); }
const learned = it => { const s = S.stats.items[keyOf(it)]; return !!(s && s.last === 'ok'); };
// 間隔複習：S.stats.n 是總共答了幾題。答錯的題至少隔 FAIL_GAP 題才再出；答對的隔得越來越久（8、16、32…題）
export const FAIL_GAP = 6;
const OK_GAP = streak => 8 * 2 ** Math.max(0, streak - 1);
const RECENT = 4;   // 最近出過的幾題不馬上再出（題目不夠多時會放寬）
function pickNext() {
  const all = pool();
  if (!all.length) return null;
  const n = S.stats.n || 0;
  const recent = (S.stats.recent || []).slice(-Math.min(RECENT, all.length - 1));
  let list = all.filter(it => it !== S.cur && !recent.includes(keyOf(it)));
  if (!list.length) list = all.filter(it => it !== S.cur);
  if (!list.length) list = all;
  const st = it => S.stats.items[keyOf(it)];
  const due = it => { const s = st(it); return s ? (s.due ?? 0) : 0; };
  const ready = list.filter(it => due(it) <= n);
  if (!ready.length) { list.sort((a, b) => due(a) - due(b)); return list[0]; }   // 都還沒到時間：出最快到期的
  const rank = it => { const s = st(it); return !s ? 1 : s.last === 'fail' ? 0 : 2; };   // 到期的錯題先，再來沒做過的，最後才是練會的
  ready.sort((a, b) => rank(a) - rank(b) || b.e.drop - a.e.drop);
  const best = rank(ready[0]);
  const same = ready.filter(it => rank(it) === best).slice(0, 5);
  return same[Math.floor(Math.random() * same.length)];
}
function setStatus(t, cls) { ui.status.className = 'status' + (cls ? ' ' + cls : ''); ui.status.textContent = t; }

function start(it) {
  S.tok++;
  S.cur = it; S.wrong = 0; S.done = false; S.revealed = false; S.busy = false;
  if (!it) {
    app.setGame(new Chess()); app.board.setLast(null); app.board.setArrows([]); app.board.setMarks({});
    ui.title.textContent = '錯題特訓';
    ui.ctx.textContent = '';
    setStatus(S.items.length ? '這一類沒有錯題了，換一類看看。' : '還沒有錯題。先到「健檢」匯入並分析你的對局，大錯和錯誤會自動變成練習題。', 'warn');
    ui.explain.style.visibility = 'hidden';
    renderHead(); return;
  }
  const { rec, e } = it;
  S.g = new Chess(e.fen);
  app.board.setFlipped(rec.me === 'b');
  app.setGame(S.g); app.board.setArrows([]); app.board.setMarks({});
  app.board.setLast(e.prevUci ? { from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4) } : null);
  app.board.render();
  const opp = rec.me === 'w' ? rec.black : rec.white;
  app.players({ white: rec.me === 'w' ? '你' : opp, black: rec.me === 'b' ? '你' : opp });
  const no = Math.ceil(e.ply / 2) + (e.ply % 2 ? '.' : '…');
  ui.title.textContent = `第 ${no} 步・${PHASE_NAME[e.phase]}`;
  ui.ctx.textContent = `vs ${opp}・${fmtDay(rec.date)}・你執${rec.me === 'w' ? '白' : '黑'}・當時是${e.cls === 'blunder' ? '大錯 ??' : '錯誤 ?'}，勝率掉了 ${Math.round(e.drop * 100)}%`;
  setStatus(`輪到你（${rec.me === 'w' ? '白' : '黑'}）：當時你在這裡走錯了，這次找出更好的一步`, '');
  ui.explain.style.visibility = 'hidden';
  renderHead();
}

function renderHead() {
  const all = S.items, n = all.filter(learned).length;
  ui.count.textContent = all.length ? `錯題 ${all.length} 題，練會 ${n} 題` : '';
  ui.bar.style.width = all.length ? (n / all.length * 100).toFixed(1) + '%' : '0';
  ui.chips.innerHTML = '';
  const counts = {}; for (const it of all) counts[it.e.motif] = (counts[it.e.motif] || 0) + 1;
  const chip = (k, label) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(S.motif === k), onclick: () => { S.motif = k; start(pickNext()); } }, label);
  ui.chips.append(chip('all', `全部（${all.length}）`));
  for (const k of Object.keys(MOTIF)) if (counts[k]) ui.chips.append(chip(k, `${MOTIF[k].name}（${counts[k]}）`));
}

async function onMove(m) {
  if (!S.cur || S.busy || S.done) return false;
  const { rec, e } = S.cur;
  const before = S.g.fen();
  let mv; try { mv = S.g.move(m); } catch (err) { return false; }
  const u = mv.from + mv.to + (mv.promotion || '');
  app.board.setLast(mv); app.board.render();
  let ok = u === e.bestUci, why = '';
  if (!ok && u === e.uci) why = '這就是你當時走的那一步！';
  else if (!ok) {
    // 不是引擎的第一選擇：算一下這步走完的勝率，差不多就算對
    S.busy = true; setStatus(`檢查 ${mv.san}…`, '');
    const tok = S.tok;
    const c = new Chess(S.g.fen());
    let wa;
    if (c.isCheckmate()) wa = 1;
    else {
      const r = await app.engine.go({ fen: c.fen(), depth: 12, multipv: 1, skill: 20 });
      if (tok !== S.tok) return true;
      const l = r.lines[0];
      wa = l ? myWin(whitePov(l.score, c.turn()), rec.me) : 0.5;
    }
    S.busy = false;
    ok = wa >= e.wb - 0.06;
    if (!ok) why = `走完勝率剩 ${Math.round(wa * 100)}%（最好的走法是 ${Math.round(e.wb * 100)}%）`;
  }
  if (ok) { app.board.setMarks({ [mv.to]: 'good' }); finish(true, mv.san, u === e.bestUci); return true; }
  S.wrong++;
  app.board.setMarks({ [mv.to]: 'bad' }); app.board.render();
  setStatus(`✗ ${mv.san} 不夠好。${why}`, 'bad'); sfx('bad');
  S.busy = true;
  const tok = S.tok;
  setTimeout(() => {
    if (tok !== S.tok) return;
    S.g.load(before); app.setGame(S.g); app.board.setMarks({});
    app.board.setLast(e.prevUci ? { from: e.prevUci.slice(0, 2), to: e.prevUci.slice(2, 4) } : null); app.board.render();
    S.busy = false;
    if (S.wrong >= 3) reveal();
    else if (S.wrong === 1) hint();
  }, 900);
  return true;
}
function hint() {
  if (!S.cur || S.done) return;
  const { e } = S.cur;
  const p = S.g.get(e.bestUci.slice(0, 2));
  app.board.setMarks({ [e.bestUci.slice(0, 2)]: 'hint' });
  setStatus(`💡 提示：${MOTIF[e.motif].hint}。可以動 ${e.bestUci.slice(0, 2)} 的${NAME[p.type]}。`, 'warn');
  S.hinted = true;
}
function reveal() { if (!S.cur || S.done) return; S.revealed = true; finish(false); }

async function finish(solved, san, exact) {
  S.done = true;
  const { rec, e } = S.cur;
  const clean = solved && S.wrong === 0 && !S.revealed;
  if (solved) sfx('good');
  // 棋盤回到題目局面，畫出：紅＝當時你走的、綠＝最佳
  S.g = new Chess(e.fen); app.setGame(S.g); app.board.setLast(null);
  app.board.setArrows([{ from: e.uci.slice(0, 2), to: e.uci.slice(2, 4), color: 'rgba(239,68,68,0.85)' }, { from: e.bestUci.slice(0, 2), to: e.bestUci.slice(2, 4), color: 'rgba(34,197,94,0.9)' }]);
  app.board.setMarks({}); app.board.render();
  setStatus(solved ? (clean ? `✓ 答對了！${san}${exact ? '' : '（也是好棋）'}` : `✓ 解出來了：${san}（有走錯過，隔幾題後會再出現）`) : `答案是 ${e.best}，隔幾題後會再出現`, solved ? (clean ? 'good' : 'warn') : 'warn');
  const refute = pvToSan(e.fenAfter, e.refute, 5);
  const line = pvToSan(e.fen, e.line, 6);
  ui.explain.innerHTML = '';
  ui.explain.append(
    el('p', {}, el('b', { style: 'color:#ef4444' }, '紅色箭頭'), `＝當時你走的 ${e.san}：`, el('b', {}, MOTIF[e.motif].name), `。${MOTIF[e.motif].desc}。`),
    refute ? el('p', { class: 'mono small' }, '對手接下來可以：' + refute) : null,
    el('p', {}, el('b', { style: 'color:#22c55e' }, '綠色箭頭'), `＝最佳 ${e.best}。`),
    line ? el('p', { class: 'mono small' }, '接下來大概會這樣：' + line) : null,
    el('p', { class: 'small muted' }, MOTIF[e.motif].lesson));
  ui.explain.style.visibility = 'visible';
  const k = keyOf(S.cur);
  const s = S.stats.items[k] || { tries: 0, ok: 0 };
  s.tries++; if (clean) s.ok++; s.last = clean ? 'ok' : 'fail'; s.date = new Date().toISOString();
  S.stats.n = (S.stats.n || 0) + 1;
  s.streak = clean ? (s.streak || 0) + 1 : 0;
  s.due = S.stats.n + (clean ? OK_GAP(s.streak) : FAIL_GAP);
  S.stats.items[k] = s;
  S.stats.recent = [...(S.stats.recent || []).filter(x => x !== k), k].slice(-RECENT);
  await db.put('meta', S.stats).catch(() => {});
  if (clean && window.jfkPetCheer) window.jfkPetCheer('自己的錯題答對了！下次實戰就不會再犯');
  renderHead();
}

export default {
  id: 'drill', title: '錯題特訓',
  key(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') { start(pickNext()); return true; }
    if (k === 'h' && !S.busy) { hint(); return true; }
    return false;
  },
  async mount(a, params) {
    app = a; ui = {};
    window.jfkChessDrill = S;   // 測試用
    ui.title = el('h2', { id: 'dr-title', style: 'margin:0' }, '錯題特訓');
    ui.ctx = el('p', { class: 'small muted', id: 'dr-ctx', style: 'min-height:2.8em;margin:4px 0 8px' });
    ui.status = el('div', { class: 'status', id: 'dr-status' }, '載入中…');
    ui.explain = el('div', { class: 'prose small', id: 'dr-explain', style: 'visibility:hidden;min-height:11em;margin-top:10px;line-height:1.6' });
    ui.count = el('b', { id: 'dr-count' });
    ui.bar = el('div');
    ui.chips = el('div', { class: 'chips', id: 'dr-chips', style: 'margin-top:8px' });
    const acts = el('div', { class: 'acts' }, act('💡', '提示', { id: 'dr-hint', title: '提示（H）', onclick: hint }), act('👁', '看答案', { id: 'dr-reveal', onclick: reveal }),
      act('⏭', '下一題', { id: 'dr-next', class: 'primary', title: '下一題（N）', onclick: () => start(pickNext()) }));
    app.panel.append(
      el('div', { class: 'card' },
        el('div', { class: 'row spread' }, ui.title, el('button', { type: 'button', class: 'btn sm', onclick: () => app.go('insights') }, '← 回健檢')),
        ui.ctx, ui.status,
        el('div', { class: 'row', style: 'margin-top:10px' }, acts,
          el('button', { type: 'button', class: 'btn sm', id: 'dr-game', onclick: () => { if (S.cur) app.go('analysis', { pgn: S.cur.rec.pgn, evals: S.cur.rec.evals, flip: S.cur.rec.me === 'b', ply: S.cur.e.ply - 1 }); } }, '看整盤')),
        ui.explain),
      el('div', { class: 'card' },
        el('div', { class: 'row spread' }, el('h2', { style: 'margin:0' }, '你的錯題本'), ui.count),
        el('div', { class: 'progress', style: 'margin-top:8px' }, ui.bar), ui.chips,
        el('p', { class: 'small muted', style: 'margin-top:8px;line-height:1.6' }, '題目都是你自己在實戰犯過的錯。第一次就答對才算「練會」；答錯或看答案的題目會隔幾題再出，答對的隔得更久（越熟隔越久）。不一定要走跟引擎一樣的步，只要差不多好就算對。')));
    app.tools.append(act('⇅', '翻轉', { 'data-flip': '', title: '翻轉棋盤（F）', onclick: () => app.board.flip() }));
    app.dock({ cue: ui.status, acts });
    app.use({ canMove: c => !!S.cur && !S.busy && !S.done && c === S.cur.rec.me, onMove });
    await loadItems();
    if (app.route !== 'drill') return;
    S.motif = params.motif && MOTIF[params.motif] ? params.motif : 'all';
    if (!pool().length) S.motif = 'all';
    start(pickNext());
  },
  unmount() { S.tok++; S.busy = false; app.engine.stop(); },
};

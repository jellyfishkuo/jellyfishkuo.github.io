// 健檢：把在 Lichess、Chess.com 或其他地方下過的棋匯入，用 Stockfish 一盤一盤分析，
// 再合起來看你都輸在哪、哪種錯最常犯、哪個階段最弱，給改善建議。全部在瀏覽器裡算，資料存在 IndexedDB 的 imports。
import { Chess } from '../vendor/chessjs/chess.js';
import { db, prefs, setPref } from './store.js';
import { el } from './ui.js';
import { gameLine, evaluateGame } from './review.js';
import { splitPgn, parseGame, outcomeOf, guessName, gameReport, aggregate, advise, dailyMenu, lossBreakdown, skills, verdict, TC_NAME, END_NAME, PHASE_NAME, MOTIF, openingFamily } from './insights-core.js';
import { miniBoard, radar, winCurve, trend } from './mini.js';

let app, ui = {};
const S = { recs: [], reports: new Map(), running: false, tok: 0, src: 'lichess', fTc: 'all', fColor: 'all', cur: null, lock: null };
const MAX_MONTHS = 3;   // Chess.com 至少往回翻幾個月的封存（盤數多時多翻一些）
const done = r => Array.isArray(r.evals) && r.evals.length === r.plies + 1 && r.evals.every(Boolean);
const fmtDay = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const opp = r => (r.me === 'w' ? r.black : r.white);
const pct = x => Math.round(x * 100) + '%';
const OUT = { win: '勝', loss: '負', draw: '和' };

function report(r) {
  if (!r.me || !done(r)) return null;
  const key = r.id + ':' + r.depth;
  let rep = S.reports.get(key);
  if (!rep) { try { rep = gameReport(r); } catch (e) { rep = null; } S.reports.set(key, rep); }
  return rep;
}

// ── 匯入 ──
async function fetchLichess(name, max) {
  const u = `https://lichess.org/api/games/user/${encodeURIComponent(name)}?max=${max}&clocks=true&opening=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`;
  const res = await fetch(u, { headers: { Accept: 'application/x-chess-pgn' } });
  if (res.status === 404) throw new Error(`Lichess 找不到「${name}」這個帳號`);
  if (res.status === 429) throw new Error('Lichess 說抓太快了，等一分鐘再試');
  if (!res.ok) throw new Error(`Lichess 回應 ${res.status}`);
  return splitPgn(await res.text());
}
async function fetchChessCom(name, max, onMonth) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}`;
  const res = await fetch(base + '/games/archives');
  if (res.status === 404) throw new Error(`Chess.com 找不到「${name}」這個帳號`);
  if (!res.ok) throw new Error(`Chess.com 回應 ${res.status}`);
  const months = ((await res.json()).archives || []).slice().reverse();
  const out = [];
  for (const [i, m] of months.entries()) {
    if (out.length >= max || i >= Math.max(MAX_MONTHS, Math.ceil(max / 10))) break;
    if (onMonth) onMonth(m.split('/').slice(-2).join('/'));
    const r = await fetch(m);
    if (!r.ok) continue;
    const games = ((await r.json()).games || []).filter(g => g.rules === 'chess' && g.pgn).reverse();
    for (const g of games) { if (out.length >= max) break; out.push(g.pgn); }
  }
  return out;
}
/** 存進 IndexedDB；同一盤（同網址或同棋步）不重複，已分析的結果保留 */
async function importTexts(texts, names, source) {
  let recs = [], bad = 0;
  for (const t of texts) { try { recs.push(parseGame(t, names, source)); } catch (e) { bad++; } }
  let guessed = null;
  if (recs.some(r => !r.me)) {
    guessed = !names.length ? guessName(recs) : null;
    if (guessed) recs = recs.map(r => (r.me ? r : { ...r, me: r.white.toLowerCase() === guessed.toLowerCase() ? 'w' : r.black.toLowerCase() === guessed.toLowerCase() ? 'b' : null }));
  }
  let added = 0, dup = 0;
  const now = new Date().toISOString();
  for (const r of recs) {
    const old = S.recs.find(x => x.id === r.id);
    if (old) { dup++; if (!old.me && r.me) { old.me = r.me; await db.put('imports', old); } continue; }
    const rec = { ...r, added: now, depth: 0, evals: null };
    await db.put('imports', rec); S.recs.push(rec); added++;
  }
  return { added, dup, bad, guessed, noMe: recs.filter(r => !r.me).length };
}
function say(msg, kind = '') { if (!ui.status) return; ui.status.textContent = msg; ui.status.className = 'small ' + (kind || 'muted'); }

async function doFetch(kind) {
  const inp = kind === 'lichess' ? ui.liName : ui.ccName;
  const name = inp.value.trim();
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(name)) { say('帳號只能有英文、數字、底線和減號', 'bad'); inp.focus(); return; }
  setPref(kind === 'lichess' ? 'importLichess' : 'importChesscom', name);
  const max = +ui.max.value;
  const site = kind === 'lichess' ? 'Lichess' : 'Chess.com';
  say(`正在從 ${site} 抓 ${name} 最近 ${max} 盤…`);
  ui.fetchBtns.forEach(b => { b.disabled = true; });
  try {
    const texts = kind === 'lichess' ? await fetchLichess(name, max) : await fetchChessCom(name, max, m => say(`正在從 Chess.com 抓 ${m} 的對局…`));
    if (!texts.length) { say(`${site} 上找不到 ${name} 的對局`, 'bad'); return; }
    const r = await importTexts(texts, [name], kind);
    say(`抓到 ${texts.length} 盤：新增 ${r.added} 盤${r.dup ? `、${r.dup} 盤之前匯入過` : ''}${r.bad ? `、${r.bad} 盤不是一般西洋棋所以略過` : ''}。`, 'good');
    afterImport(r.added);
  } catch (e) {
    say((e instanceof TypeError ? `連不到 ${site}（網路斷線或被擋住）` : e.message), 'bad');
  } finally { ui.fetchBtns.forEach(b => { b.disabled = false; }); }
}
async function doPaste(text) {
  const texts = splitPgn(text);
  if (!texts.length) { say('沒有讀到棋譜，請貼上 PGN', 'bad'); return; }
  const names = ui.myName.value.split(/[,，\s]+/).filter(Boolean);
  if (names.length) setPref('importNames', names.join(', '));
  const r = await importTexts(texts, names, 'pgn');
  let msg = `讀到 ${texts.length} 盤：新增 ${r.added} 盤${r.dup ? `、${r.dup} 盤之前匯入過` : ''}${r.bad ? `、${r.bad} 盤讀不懂所以略過` : ''}。`;
  if (r.guessed) msg += `你沒填名字，猜你是「${r.guessed}」（出現在最多盤）。`;
  if (r.noMe) msg += `有 ${r.noMe} 盤不知道你是哪一方，在下面的清單選一下。`;
  say(msg, r.added || r.dup ? 'good' : 'bad');
  if (r.added) ui.paste.value = '';
  afterImport(r.added);
}
function afterImport(added) {
  renderList(); renderReport(); renderRun();
  if (added && !S.running) runQueue();
}

// ── 批次分析 ──
function todo() { return S.recs.filter(r => r.me && !done(r)).sort((a, b) => (b.date || '').localeCompare(a.date || '')); }
async function runQueue() {
  if (S.running) { S.running = false; S.tok++; app.engine.stop(); renderRun(); return; }
  const tok = ++S.tok;
  S.running = true;
  const alive = () => S.running && tok === S.tok;
  const depth = +ui.depth.value; setPref('importDepth', depth);
  try { if (navigator.wakeLock) S.lock = await navigator.wakeLock.request('screen'); } catch (e) { S.lock = null; }
  renderRun();
  let n = 0;
  while (alive()) {
    const r = todo()[0];
    if (!r) break;
    S.cur = { r, i: 0, n: r.plies + 1, phase: 'eval' };
    renderRun();
    const g = new Chess(); g.loadPgn(r.pgn);
    const { fens, moves } = gameLine(g);
    if (!r._partial || r._partialDepth !== depth) { r._partial = []; r._partialDepth = depth; }
    const evals = await evaluateGame(app.engine, fens, moves, { depth, evals: r._partial, alive, onProgress: (i, total, phase) => { S.cur = { r, i, n: total, phase }; renderProgress(); } });
    if (!evals) break;
    r.evals = evals.map(e => e && { score: e.score, best: e.best, pv: (e.pv || []).slice(0, 6), depth: e.depth });
    r.depth = depth; delete r._partial; delete r._partialDepth;
    const { _partial, _partialDepth, ...save } = r;
    await db.put('imports', save);
    n++;
    renderList(); renderReport();
  }
  if (tok === S.tok) S.running = false;
  S.cur = null;
  try { if (S.lock) await S.lock.release(); } catch (e) { /* ignore */ }
  S.lock = null;
  renderRun();
  if (n && !todo().length && app.route === 'insights') app.toast('全部分析完了，往下看報告');
}
function renderRun() {
  if (!ui.runBtn) return;
  const total = S.recs.length, need = todo().length, ok = S.recs.filter(r => r.me && done(r)).length;
  ui.count.textContent = total ? `已匯入 ${total} 盤，分析好 ${ok} 盤${need ? `，還有 ${need} 盤` : ''}` : '還沒有匯入對局';
  ui.runBtn.textContent = S.running ? '暫停分析' : need ? `分析 ${need} 盤` : '都分析好了';
  ui.runBtn.disabled = !S.running && !need;
  ui.runBtn.classList.toggle('primary', !S.running && need > 0);
  renderProgress();
}
function renderProgress() {
  if (!ui.bar) return;
  const c = S.cur;
  if (!S.running || !c) {
    ui.bar.style.width = S.recs.length ? (S.recs.filter(r => r.me && done(r)).length / Math.max(1, S.recs.filter(r => r.me).length) * 100).toFixed(1) + '%' : '0';
    ui.prog.textContent = todo().length && !S.running ? '按「分析」開始；分析中請停在這一頁（換頁會暫停，回來再按一次就接著做）。' : '';
    return;
  }
  ui.bar.style.width = (c.i / Math.max(1, c.n) * 100).toFixed(1) + '%';
  ui.prog.textContent = `正在分析 vs ${opp(c.r)}（${fmtDay(c.r.date)}）：${c.phase === 'eval' ? `第 ${c.i} / ${c.n} 個局面` : `複查失誤 ${c.i} / ${c.n}`}`;
}

// ── 對局清單 ──
function renderList() {
  if (!ui.list) return;
  const box = ui.list; box.innerHTML = '';
  if (!S.recs.length) { box.append(el('p', { class: 'small muted' }, '匯入之後，對局會列在這裡。')); return; }
  const rows = S.recs.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  for (const r of rows) {
    const oc = outcomeOf(r) || 'ongoing', rep = report(r);
    const meta = [r.me ? `你執${r.me === 'w' ? '白' : '黑'}` : '不知道你是哪一方', TC_NAME[r.tc.cls], openingFamily(r.opening), fmtDay(r.date)].filter(Boolean).join('・');
    const right = rep ? `準確度 ${Math.round(rep.acc)}%・大錯 ${rep.counts.blunder}・錯誤 ${rep.counts.mistake}` : (r.me ? (S.cur && S.cur.r === r ? '分析中…' : '還沒分析') : '');
    const who = el('div', { class: 'grow' }, el('b', {}, r.me ? `vs ${opp(r)}` : `${r.white} vs ${r.black}`), el('span', {}, meta), right ? el('span', { style: 'display:block' }, right) : null);
    const btns = [];
    if (!r.me) {
      for (const c of ['w', 'b']) btns.push(el('button', { type: 'button', class: 'btn sm', onclick: async () => { r.me = c; const { _partial, _partialDepth, ...save } = r; await db.put('imports', save); afterImport(1); } }, `我是${c === 'w' ? '白' : '黑'}`));
    } else btns.push(el('button', { type: 'button', class: 'btn sm', onclick: () => openGame(r) }, '看棋局'));
    btns.push(el('button', { type: 'button', class: 'btn sm danger', 'aria-label': '刪除這盤', onclick: async () => { await db.del('imports', r.id); S.recs = S.recs.filter(x => x !== r); renderList(); renderReport(); renderRun(); } }, '✕'));
    box.append(el('div', { class: 'item game ' + oc }, el('span', { class: 'res ' + oc }, OUT[oc] || '?'), who, ...btns));
  }
}
/** 一條建議的詳細做法：原因、檢查表、目標、你自己的例子、練習菜單 */
function planDetail(t, A, open) {
  const d = t.detail;
  const box = el('details', { class: 'plan-detail' }); if (open) box.open = true;
  box.append(el('summary', {}, '詳細怎麼練'));
  box.append(el('p', { class: 'small', style: 'line-height:1.7' }, el('b', {}, '為什麼會這樣：'), d.why));
  box.append(el('p', { class: 'small', style: 'margin:6px 0 2px' }, el('b', {}, '下棋時這樣想：')), el('ol', { class: 'check-list' }, ...d.steps.map(x => el('li', {}, x))));
  if (d.goal && d.goal.now > 0) {
    const g = d.goal, max = Math.max(g.now, g.target) || 1;
    box.append(el('div', { class: 'goal' }, el('b', { class: 'small' }, `目標：${g.label}`),
      el('div', { class: 'goal-row' }, el('span', { class: 'small muted' }, '現在'), el('div', { class: 'progress' }, el('div', { style: `width:${Math.round(g.now / max * 100)}%;background:#ef4444` })), el('span', { class: 'mono small' }, `${g.now} ${g.unit}`)),
      el('div', { class: 'goal-row' }, el('span', { class: 'small muted' }, '目標'), el('div', { class: 'progress' }, el('div', { style: `width:${Math.round(g.target / max * 100)}%;background:#22c55e` })), el('span', { class: 'mono small' }, `${g.target} ${g.unit}`))));
  }
  const ex = A.errors.filter(e => (d.motifs.length ? d.motifs.includes(e.motif) : d.phase ? e.phase === d.phase : false)).slice(0, 3);
  if (ex.length) {
    box.append(el('p', { class: 'small', style: 'margin:8px 0 4px' }, el('b', {}, '你自己的例子：'), '（紅＝你走的，綠＝該走的；點棋盤看整盤）'));
    box.append(el('div', { class: 'ex-grid' }, ...ex.map(e => {
      const arrows = [{ from: e.uci.slice(0, 2), to: e.uci.slice(2, 4), color: '#ef4444' }];
      if (e.bestUci) arrows.push({ from: e.bestUci.slice(0, 2), to: e.bestUci.slice(2, 4), color: '#22c55e' });
      const no = Math.ceil(e.ply / 2) + (e.ply % 2 ? '.' : '…');
      return el('button', { type: 'button', class: 'ex', title: '看整盤', onclick: () => openGame(e.rec, e.ply - 1) },
        miniBoard(e.fen, { flip: e.rec.me === 'b', arrows, label: `你走 ${e.san}，該走 ${e.best || ''}` }),
        el('span', { class: 'small' }, `${no} ${e.san} → ${e.best || '?'}`));
    })));
  }
  box.append(el('p', { class: 'small', style: 'margin:8px 0 4px' }, el('b', {}, '練習菜單：')));
  box.append(el('div', { class: 'list' }, ...d.menu.map(m => el('div', { class: 'row spread menu-row' },
    el('span', { class: 'small' }, (m.minutes ? `${m.minutes} 分鐘・` : '') + m.text),
    m.route ? el('button', { type: 'button', class: 'btn sm', onclick: () => app.go(m.route, m.params) }, '去練 →') : null))));
  return box;
}
function openGame(r, ply) {
  const p = { pgn: r.pgn, flip: r.me === 'b' };
  if (done(r)) p.evals = r.evals;
  if (ply !== undefined) p.ply = ply;
  app.go('analysis', p);
}

// ── 報告 ──
function bar(label, v, max, txt, color) {
  return el('div', { class: 'bar-row' }, el('span', {}, label), el('div', { class: 'progress' }, el('div', { style: `width:${max ? Math.round(v / max * 100) : 0}%${color ? ';background:' + color : ''}` })), el('span', { class: 'mono small' }, txt));
}
function filtered() {
  return S.recs.filter(r => r.me && (S.fTc === 'all' || r.tc.cls === S.fTc) && (S.fColor === 'all' || r.me === S.fColor));
}
function renderReport() {
  if (!ui.report) return;
  const box = ui.report; box.innerHTML = '';
  const withMe = S.recs.filter(r => r.me);
  if (!withMe.length) return;
  // 篩選：時制、執白執黑
  const tcs = [...new Set(withMe.map(r => r.tc.cls))];
  if (S.fTc !== 'all' && !tcs.includes(S.fTc)) S.fTc = 'all';
  const seg = (opts, cur, set) => el('div', { class: 'seg' }, ...opts.map(([v, label]) => el('button', { type: 'button', 'aria-pressed': String(cur === v), onclick: () => { set(v); renderReport(); } }, label)));
  box.append(el('div', { class: 'card full ins-filter' },
    el('h2', {}, '健檢報告 ', el('small', {}, 'Report')),
    el('div', { class: 'row', style: 'gap:8px' },
      tcs.length > 1 ? seg([['all', '全部時制'], ...tcs.map(c => [c, TC_NAME[c]])], S.fTc, v => { S.fTc = v; }) : null,
      seg([['all', '白黑都算'], ['w', '執白'], ['b', '執黑']], S.fColor, v => { S.fColor = v; }))));
  const recs = filtered();
  const reports = new Map(recs.map(r => [r.id, report(r)]).filter(x => x[1]));
  const A = aggregate(recs, reports);
  if (!A.games) { box.append(el('div', { class: 'card full' }, el('p', { class: 'small muted' }, '這個篩選條件下沒有對局。'))); return; }

  const tips = advise(A).slice(0, 5);
  const V = verdict(A);
  const lb = lossBreakdown(A);
  const drillN = A.errors.filter(e => e.bestUci).length;
  const COLORS = { hanging: '#ef4444', allowMate: '#b91c1c', missedMate: '#f97316', missedTactic: '#f59e0b', punish: '#eab308', positional: '#a855f7', small: '#94a3b8' };

  // ── 診斷：一眼看出最大的問題 ──
  const vc = el('div', { class: 'card diag', id: 'ins-verdict' });
  vc.append(el('h2', {}, '🩺 診斷結果 ', el('small', {}, `${A.games} 盤・分析 ${A.analysed} 盤`)));
  if (V && V.drift) {
    vc.append(el('p', { class: 'diag-head' }, '你最常輸在：', el('b', { style: 'color:#f59e0b' }, '一點一點被拉開')),
      el('p', { class: 'small', style: 'margin:2px 0 10px;line-height:1.6' }, `你流失的勝率有 ${pct(V.drift.share)} 來自「小失誤累積」：沒有一步是大錯，但很多步都不是好棋，對手就慢慢領先。` + (V.top ? `大錯裡最傷的是「${V.top.name}」（${pct(V.top.share)}）。` : '') + '這種情況要練的是「每步都想清楚計畫」：先看對手想幹嘛，再找能改善最差那個子的走法。'));
  } else if (V && V.top) {
    vc.append(el('p', { class: 'diag-head' }, '你最常輸在：', el('b', { style: `color:${COLORS[V.top.key]}` }, V.top.name)),
      el('p', { class: 'small', style: 'margin:2px 0 10px;line-height:1.6' }, `你在棋盤上流失的勝率，有 ${pct(V.top.share)} 是因為「${V.top.name}」：${MOTIF[V.top.key].desc}。`));
  } else if (A.analysed) vc.append(el('p', { class: 'diag-head' }, '分析過的對局沒有大錯，表現很穩！'));
  else vc.append(el('p', { class: 'small muted' }, '分析完對局後，這裡會告訴你最常輸在哪裡。'));
  if (lb.length) {
    vc.append(el('p', { class: 'small muted', style: 'margin:0 0 4px' }, '勝率都流失到哪裡（越長越傷）：'),
      el('div', { class: 'stack', role: 'img', 'aria-label': lb.map(r => `${r.name} ${pct(r.share)}`).join('、') }, ...lb.map(r => el('span', { style: `flex:${r.share};background:${COLORS[r.key]}`, title: `${r.name} ${pct(r.share)}` }))),
      el('div', { class: 'legend' }, ...lb.map(r => el('span', {}, el('i', { style: `background:${COLORS[r.key]}` }), `${r.name} ${pct(r.share)}`))));
  }
  const vs = (label, mine, theirs, fmt, lowerBetter) => {
    const bad = mine !== null && theirs !== null && (lowerBetter ? mine > theirs * 1.15 + 0.05 : mine < theirs - 2);
    return el('div', { class: 'stat' }, el('b', {}, el('span', { style: bad ? 'color:#ef4444' : '' }, mine === null ? '—' : fmt(mine)), el('span', { class: 'vs' }, ' vs ', theirs === null ? '—' : fmt(theirs))), el('span', {}, label));
  };
  vc.append(el('div', { class: 'stats', id: 'ins-overview', style: 'margin-top:10px' },
    el('div', { class: 'stat' }, el('b', { class: 'wdl' }, el('span', { class: 'w' }, `${A.w} 勝`), ' ', el('span', { class: 'd' }, `${A.d} 和`), ' ', el('span', { class: 'l' }, `${A.l} 負`)), el('span', {}, `得分 ${pct((A.w + A.d / 2) / A.games)}`)),
    vs('準確度：你 vs 對手', A.acc, A.oppAcc, v => Math.round(v) + '%'),
    vs('每盤大錯：你 vs 對手', A.analysed ? A.counts.blunder / A.analysed : null, A.analysed ? A.opp.blunder / A.analysed : null, v => v.toFixed(1), true),
    vs('每盤錯誤：你 vs 對手', A.analysed ? A.counts.mistake / A.analysed : null, A.analysed ? A.opp.mistake / A.analysed : null, v => v.toFixed(1), true)));
  if (A.inLoss.n) vc.append(el('p', { class: 'small', style: 'margin-top:8px;line-height:1.6' }, `輸掉的 ${A.inLoss.n} 盤裡，你平均每盤 ${(A.inLoss.me / A.inLoss.n).toFixed(1)} 次大錯，對手只有 ${(A.inLoss.opp / A.inLoss.n).toFixed(1)} 次。` + (A.inLoss.me > A.inLoss.opp ? '你不是被對手下贏，多半是自己送掉的：把大錯減少，就會少輸很多盤。' : '')));
  if (V && V.weakest) vc.append(el('p', { class: 'small', style: 'margin-top:4px;line-height:1.6' }, `最弱的能力是「${V.weakest.name}」（${V.weakest.v} 分）` + (V.strongest && V.strongest.v > V.weakest.v ? `，最強的是「${V.strongest.name}」（${V.strongest.v} 分）。` : '。')));
  if (A.analysed < 5) vc.append(el('p', { class: 'small muted', style: 'margin-top:4px' }, `目前只分析了 ${A.analysed} 盤，結論還不太準；分析 10 盤以上會比較可靠。`));
  if (drillN) vc.append(el('button', { type: 'button', class: 'btn primary big', id: 'ins-drill', style: 'margin-top:10px;width:100%', onclick: () => app.go('drill', V && V.top ? { motif: V.top.key } : {}) }, `🎯 用自己的失誤練習（${drillN} 題）`));
  box.append(vc);

  // ── 能力雷達 ──
  if (A.analysed) {
    const sk = skills(A);
    const weak = sk.filter(x => x.v !== null && x.v < 50).sort((x, y) => x.v - y.v);
    box.append(el('div', { class: 'card', id: 'ins-radar' }, el('h2', {}, '能力雷達 ', el('small', {}, '100 分最好，虛線是 50 分')),
      radar(sk),
      el('div', { class: 'list', style: 'margin-top:6px' }, ...(weak.length ? weak : sk.filter(x => x.v !== null).sort((x, y) => x.v - y.v).slice(0, 2)).map(x =>
        el('p', { class: 'small', style: 'margin:0;line-height:1.6' }, el('b', { style: x.v < 50 ? 'color:#ef4444' : '' }, `${x.name} ${x.v} 分`), `：${x.tip}`)))));
  }

  // ── 改善計畫 ──
  const tl = el('div', { class: 'list plan-grid', id: 'ins-advice' });
  if (!tips.length) tl.append(el('p', { class: 'small muted' }, A.analysed ? '目前沒有特別突出的弱點，繼續保持！多分析幾盤會看得更清楚。' : '分析完對局後，這裡會列出你最需要加強的地方。'));
  tips.forEach((t, i) => tl.append(el('div', { class: 'item plan', style: 'flex-direction:column;align-items:stretch;gap:6px' },
    el('b', {}, el('span', { class: 'plan-no' }, i + 1), t.title),
    el('p', { class: 'small', style: 'margin:0;line-height:1.6' }, t.body),
    t.detail ? planDetail(t, A, i === 0) : null,
    t.actions.length ? el('div', { class: 'row' }, ...t.actions.map((a, j) => el('button', { type: 'button', class: 'btn sm' + (j === 0 ? ' primary' : ''), onclick: () => app.go(a.route, a.params) }, a.label + ' →'))) : null)));
  // 今天練什麼＋下一盤記得：放在改善計畫前面，一眼看到該做的事
  if (tips.length) {
    const menu = dailyMenu(tips);
    const mins = menu.reduce((x, m) => x + (m.minutes || 0), 0);
    box.append(el('div', { class: 'card', id: 'ins-menu' }, el('h2', {}, '📅 今天的訓練菜單 ', el('small', {}, `大約 ${mins} 分鐘`)),
      el('div', { class: 'list' }, ...menu.map((m, i) => el('div', { class: 'menu-row' },
        el('span', { class: 'plan-no' }, i + 1),
        el('div', { class: 'grow', style: 'min-width:0;flex:1' }, el('b', { class: 'small', style: 'display:block' }, m.text), el('span', { class: 'small muted' }, `${m.minutes ? m.minutes + ' 分鐘・' : ''}針對：${m.why}`)),
        m.route ? el('button', { type: 'button', class: 'btn sm primary', onclick: () => app.go(m.route, m.params) }, '開始 →') : null))),
      el('p', { class: 'small muted', style: 'margin-top:6px' }, '每天照這個做，一兩週後再匯入新的對局，看下面的目標數字有沒有下降。')));
    const check = tips.slice(0, 3).map(t => t.detail && t.detail.steps[0]).filter(Boolean);
    box.append(el('div', { class: 'card', id: 'ins-checklist' }, el('h2', {}, '✅ 下一盤開始前看一眼'),
      el('p', { class: 'small muted', style: 'margin:0 0 6px' }, '照你最常犯的錯挑出來的三件事，下棋時每一步都想一次：'),
      el('ol', { class: 'check-list' }, ...check.map(x => el('li', {}, x))),
      el('p', { class: 'small muted', style: 'margin-top:6px' }, '對手每走一步：先問「他想幹嘛？」，再想自己要走什麼。')));
  }
  box.append(el('div', { class: 'card full' }, el('h2', {}, '改善計畫 ', el('small', {}, '照順序練，第 1 項最划算；點「詳細怎麼練」看完整做法')), tl));

  // ── 每盤輸棋的關鍵一步 ──
  if (A.keys.length) {
    const grid = el('div', { class: 'key-grid', id: 'ins-keys' });
    for (const k of A.keys.slice(0, 6)) {
      const no = Math.ceil(k.ply / 2) + (k.ply % 2 ? '.' : '…');
      const arrows = [{ from: k.uci.slice(0, 2), to: k.uci.slice(2, 4), color: '#ef4444' }];
      if (k.bestUci) arrows.push({ from: k.bestUci.slice(0, 2), to: k.bestUci.slice(2, 4), color: '#22c55e' });
      grid.append(el('div', { class: 'key-card' },
        miniBoard(k.fen, { flip: k.rec.me === 'b', arrows, label: `你走 ${k.san}，最佳 ${k.best || ''}` }),
        el('div', { class: 'key-txt' },
          el('b', {}, `vs ${opp(k.rec)}・${fmtDay(k.rec.date)}`),
          el('p', { class: 'small', style: 'margin:2px 0' }, `第 ${no} 步你走 `, el('b', { style: 'color:#ef4444' }, k.san), k.best ? ['，該走 ', el('b', { style: 'color:#22c55e' }, k.best)] : '', `。勝率 ${pct(k.wb)} → ${pct(Math.max(0, k.wb - k.drop))}`),
          el('p', { class: 'small muted', style: 'margin:0' }, `${MOTIF[k.motif].name}・${PHASE_NAME[k.phase]}${k.low ? '・時間快用完' : ''}`),
          winCurve(k.curve, k.ply),
          el('div', { class: 'row', style: 'margin-top:4px' }, el('button', { type: 'button', class: 'btn sm', onclick: () => openGame(k.rec, k.ply - 1) }, '看整盤')))));
    }
    box.append(el('div', { class: 'card full' }, el('h2', {}, '每盤輸棋的關鍵一步 ', el('small', {}, '紅＝你走的，綠＝該走的')),
      el('p', { class: 'small muted', style: 'margin:0 0 8px' }, '每盤輸棋找出「從還有機會變成快輸了」的那一步。小曲線是那盤你的勝率，紅線就是那一步。'), grid));
  }

  // ── 趨勢 ──
  if (A.accList.length >= 3) {
    const L = A.accList, recent = L.slice(-5), older = L.slice(0, -5);
    const avg = xs => xs.reduce((s2, r) => s2 + r.acc, 0) / xs.length;
    box.append(el('div', { class: 'card', id: 'ins-trend' }, el('h2', {}, '有沒有進步 ', el('small', {}, '每盤準確度')),
      trend(L),
      el('p', { class: 'small muted', style: 'margin-top:4px' }, '點的顏色：綠＝贏、紅＝輸、灰＝和；灰線是對手的準確度，粗的淡青線是最近 5 盤的平均。'),
      older.length ? el('p', { class: 'small', style: 'margin-top:4px' }, `最近 5 盤平均 ${Math.round(avg(recent))}%，之前 ${Math.round(avg(older))}%：${avg(recent) >= avg(older) + 2 ? '有進步 👍' : avg(recent) <= avg(older) - 2 ? '最近有點退步，回頭看看改善計畫' : '差不多'}。`) : null));
  }

  // 都輸在哪
  if (A.l) {
    const ends = Object.entries(A.end).sort((a, b) => b[1] - a[1]);
    box.append(el('div', { class: 'card' }, el('h2', {}, '輸棋是怎麼輸的 ', el('small', {}, `${A.l} 盤`)),
      el('div', { class: 'list', id: 'ins-ends' }, ...ends.map(([k, v]) => bar(END_NAME[k] || k, v, A.l, `${v} 盤`, '#ef4444'))),
      A.lossesAnalysed ? el('p', { class: 'small muted', style: 'margin-top:8px;line-height:1.6' },
        `分析過的 ${A.lossesAnalysed} 盤輸棋裡：${A.oneBlunderLoss} 盤是原本還有機會、被一步大錯輸掉的。` + (A.nonWinsAnalysed ? `沒贏的 ${A.nonWinsAnalysed} 盤裡，有 ${A.thrown} 盤曾經大幅領先。` : '')) : null));
  }

  if (A.analysed) {
    // 哪個階段出錯
    const pr = Object.keys(PHASE_NAME).map(p => [p, A.phase[p].n ? A.phase[p].err / A.phase[p].n * 10 : 0]);
    const pmax = Math.max(0.5, ...pr.map(x => x[1]));
    box.append(el('div', { class: 'card' }, el('h2', {}, '哪個階段最容易出錯'),
      el('p', { class: 'small muted', style: 'margin-bottom:6px' }, '每 10 步你自己的棋，出現幾次大錯或錯誤（開局＝前 10 回合，殘局＝馬象車后加起來剩 6 個以下）。'),
      el('div', { class: 'list', id: 'ins-phase' }, ...pr.map(([p, v]) => bar(PHASE_NAME[p], v, pmax, A.phase[p].n ? v.toFixed(1) : '—', '#f59e0b'))),
      A.errTotal && A.lowTimeErr ? el('p', { class: 'small muted', style: 'margin-top:8px' }, `有 ${A.lowTimeErr} 次失誤（${pct(A.lowTimeErr / A.errTotal)}）是在時間快用完時犯的。`) : null));
    // 失誤類型
    const ms = Object.entries(A.motifs).sort((a, b) => b[1] - a[1]);
    const mmax = Math.max(1, ...ms.map(x => x[1]));
    box.append(el('div', { class: 'card' }, el('h2', {}, '常犯的錯 ', el('small', {}, `${A.errTotal} 次大錯＋錯誤`)),
      ms.length ? el('div', { class: 'list', id: 'ins-motifs' }, ...ms.map(([k, v]) => el('div', {}, bar(MOTIF[k].name, v, mmax, `${v} 次`, '#a855f7'), el('p', { class: 'small muted', style: 'margin:2px 0 6px' }, MOTIF[k].desc))))
        : el('p', { class: 'small muted' }, '分析過的對局裡沒有大錯或錯誤，很棒！')));
    // 最痛的幾步
    const top = A.errors.slice(0, 8);
    if (top.length) box.append(el('div', { class: 'card full' }, el('h2', {}, '最痛的幾步 ', el('small', {}, '點進去看當時該怎麼走')),
      el('div', { class: 'list worst-grid', id: 'ins-worst' }, ...top.map(e => {
        const no = Math.ceil(e.ply / 2) + (e.ply % 2 ? '.' : '…');
        return el('div', { class: 'item' },
          el('span', { class: 'tag ' + e.cls, style: 'padding:2px 6px;border-radius:6px;font-weight:900' }, e.cls === 'blunder' ? '??' : '?'),
          el('div', { class: 'grow' },
            el('b', {}, `${no} ${e.san}${e.best ? `，該走 ${e.best}` : ''}`),
            el('span', {}, `${MOTIF[e.motif].name}・${PHASE_NAME[e.phase]}・勝率掉 ${pct(e.drop)}${e.low ? '・時間快用完' : ''}`),
            el('span', { style: 'display:block' }, `vs ${opp(e.rec)}・${fmtDay(e.rec.date)}`)),
          el('button', { type: 'button', class: 'btn sm', onclick: () => openGame(e.rec, e.ply - 1) }, '看這步'));
      }))));
  }

  // 開局
  const ops = [...A.openings.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  box.append(el('div', { class: 'card' }, el('h2', {}, '開局成績'),
    el('div', { class: 'list', id: 'ins-openings' }, ...ops.map(o => {
      const s = o.pts / o.n;
      return el('div', { class: 'item' },
        el('span', { class: 'res ' + (s >= 0.6 ? 'win' : s <= 0.4 ? 'loss' : 'draw'), style: 'width:auto;min-width:3.2em;padding:0 6px;border-radius:999px;font-size:0.78rem' }, pct(s)),
        el('div', { class: 'grow' }, el('b', {}, o.name), el('span', {}, `你執${o.color === 'w' ? '白' : '黑'}・${o.n} 盤${o.accN ? `・準確度 ${Math.round(o.acc / o.accN)}%・每盤 ${(o.err / o.accN).toFixed(1)} 次失誤` : ''}`)));
    })),
    el('p', { class: 'small muted', style: 'margin-top:6px' }, '圓圈是得分（贏 1 分、和 0.5 分）。')));
  // 執白執黑
  const cw = A.color.w, cb = A.color.b;
  box.append(el('div', { class: 'card' }, el('h2', {}, '執白和執黑'),
    el('div', { class: 'list' },
      bar('執白', cw.n ? cw.pts / cw.n : 0, 1, cw.n ? pct(cw.pts / cw.n) : '—'),
      bar('執黑', cb.n ? cb.pts / cb.n : 0, 1, cb.n ? pct(cb.pts / cb.n) : '—')),
    el('p', { class: 'small muted', style: 'margin-top:6px' }, `得分率：執白 ${cw.n} 盤、執黑 ${cb.n} 盤。`)));
}

export default {
  id: 'insights', title: '健檢', noBoard: true,
  async mount(a) {
    app = a;
    const p = prefs();
    const root = app.panel;
    ui = {};
    ui.liName = el('input', { type: 'text', id: 'ins-li-name', placeholder: 'Lichess 帳號', value: p.importLichess || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    ui.ccName = el('input', { type: 'text', id: 'ins-cc-name', placeholder: 'Chess.com 帳號', value: p.importChesscom || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    ui.max = el('select', { id: 'ins-max', 'aria-label': '抓幾盤', style: 'width:auto' }, ...[10, 20, 50, 100].map(n => el('option', { value: n, selected: n === (p.importMax || 20) }, `最近 ${n} 盤`)));
    ui.max.onchange = () => setPref('importMax', +ui.max.value);
    const liBtn = el('button', { type: 'button', class: 'btn primary', id: 'ins-li-go', onclick: () => doFetch('lichess') }, '抓對局');
    const ccBtn = el('button', { type: 'button', class: 'btn primary', id: 'ins-cc-go', onclick: () => doFetch('chesscom') }, '抓對局');
    ui.fetchBtns = [liBtn, ccBtn];
    ui.liName.onkeydown = e => { if (e.key === 'Enter') doFetch('lichess'); };
    ui.ccName.onkeydown = e => { if (e.key === 'Enter') doFetch('chesscom'); };
    ui.paste = el('textarea', { id: 'ins-pgn', rows: 5, placeholder: '貼上一盤或很多盤 PGN（從別的網站「下載／匯出 PGN」）', 'aria-label': 'PGN' });
    ui.myName = el('input', { type: 'text', id: 'ins-me', placeholder: '你在棋譜裡的名字（可以留空，會自動猜）', value: p.importNames || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const file = el('input', { type: 'file', accept: '.pgn,.txt,text/plain', multiple: true, hidden: true, id: 'ins-file' });
    file.onchange = async () => { let t = ''; for (const f of file.files) t += (await f.text()) + '\n\n'; file.value = ''; if (t.trim()) doPaste(t); };
    const panes = {
      lichess: el('div', { class: 'row', style: 'gap:8px' }, el('label', { class: 'field grow', style: 'flex:1 1 160px' }, el('b', {}, 'Lichess 帳號'), ui.liName), ui.max, liBtn),
      chesscom: el('div', { class: 'row', style: 'gap:8px' }, el('label', { class: 'field grow', style: 'flex:1 1 160px' }, el('b', {}, 'Chess.com 帳號'), ui.ccName), ccBtn),
      pgn: el('div', {}, ui.paste,
        el('label', { class: 'field', style: 'margin-top:8px' }, el('b', {}, '你的名字（好幾個帳號用逗號分開）'), ui.myName),
        el('div', { class: 'row', style: 'margin-top:8px' },
          el('button', { type: 'button', class: 'btn primary', id: 'ins-pgn-go', onclick: () => doPaste(ui.paste.value) }, '匯入'),
          el('button', { type: 'button', class: 'btn', onclick: () => file.click() }, '開啟 .pgn 檔'), file)),
    };
    // 「最近幾盤」兩個網站共用；切到 Chess.com 時把選單搬過去
    const tabs = el('div', { class: 'seg', role: 'tablist', style: 'margin-bottom:10px' });
    const paneBox = el('div', { id: 'ins-pane' });
    const show = k => {
      S.src = k; setPref('importSrc', k);
      for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.k === k));
      if (k === 'chesscom') panes.chesscom.insertBefore(ui.max, ccBtn); else if (k === 'lichess') panes.lichess.insertBefore(ui.max, liBtn);
      paneBox.innerHTML = ''; paneBox.append(panes[k]);
    };
    for (const [k, label] of [['lichess', 'Lichess'], ['chesscom', 'Chess.com'], ['pgn', '貼上 PGN']]) tabs.append(el('button', { type: 'button', 'data-k': k, onclick: () => show(k) }, label));
    ui.status = el('p', { class: 'small muted', id: 'ins-status', style: 'min-height:3.2em;margin:8px 0 0' });
    const side = el('aside', { class: 'ins-side' });
    side.append(el('div', { class: 'card' },
      el('h2', {}, '棋譜健檢 ', el('small', {}, '匯入在別的地方下的棋，找出弱點')),
      el('p', { class: 'small muted', style: 'margin-bottom:10px;line-height:1.6' }, '輸入帳號就能抓公開的對局，或貼上 PGN。Stockfish 會在你的裝置上一盤一盤分析，最後告訴你：都輸在哪、最常犯哪種錯、哪個階段最弱，以及可以怎麼練。棋譜只存在這個瀏覽器。'),
      tabs, paneBox, ui.status));
    show(['lichess', 'chesscom', 'pgn'].includes(p.importSrc) ? p.importSrc : 'lichess');

    ui.depth = el('select', { id: 'ins-depth', 'aria-label': '分析深度', style: 'width:auto' }, ...[[8, '快速（深度 8）'], [10, '標準（深度 10）'], [12, '仔細（深度 12）'], [14, '很仔細（深度 14）']].map(([d, t]) => el('option', { value: d, selected: d === (p.importDepth || 10) }, t)));
    ui.depth.onchange = () => setPref('importDepth', +ui.depth.value);
    ui.runBtn = el('button', { type: 'button', class: 'btn', id: 'ins-run', onclick: runQueue }, '分析');
    ui.count = el('b', { id: 'ins-count' });
    ui.bar = el('div'); ui.prog = el('p', { class: 'small muted', id: 'ins-progress', style: 'min-height:3.2em;margin:6px 0 0' });
    side.append(el('div', { class: 'card' },
      el('div', { class: 'row spread', style: 'margin-bottom:8px' }, ui.count, el('div', { class: 'row' }, ui.depth, ui.runBtn)),
      el('div', { class: 'progress' }, ui.bar), ui.prog));

    ui.list = el('div', { class: 'list', id: 'ins-games', style: 'max-height:340px;overflow:auto' });
    side.append(el('div', { class: 'card' },
      el('div', { class: 'row spread' }, el('h2', { style: 'margin:0' }, '匯入的對局'),
        el('button', { type: 'button', class: 'btn sm danger', onclick: async () => {
          if (!S.recs.length || !(await app.confirm('刪除所有匯入的對局？', '分析結果也會一起刪掉。', '全部刪除'))) return;
          if (S.running) runQueue();
          await db.clear('imports'); S.recs = []; S.reports.clear(); renderList(); renderReport(); renderRun();
        } }, '全部刪除')),
      el('div', { style: 'margin-top:8px' }, ui.list)));
    ui.report = el('div', { id: 'ins-report', class: 'ins-report' });
    // 電腦版：左邊是匯入、分析進度、對局清單（固定在畫面上），右邊是兩欄的報告
    root.append(el('div', { class: 'ins-layout' }, side, ui.report));
    app.main.classList.add('dash');

    S.recs = await db.all('imports').catch(() => []);
    if (app.route !== 'insights') return;
    renderList(); renderReport(); renderRun();
  },
  unmount() { app.main.classList.remove('dash'); if (S.running) { S.running = false; S.tok++; app.engine.stop(); } S.cur = null; try { if (S.lock) S.lock.release(); } catch (e) { /* ignore */ } S.lock = null; ui = {}; },
};

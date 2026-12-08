// 棋譜健檢的計算部分（不碰畫面，Node 也能跑）：拆 PGN、認出你是哪一方、整理每盤的失誤，再把很多盤合起來找弱點、給建議。
import { Chess } from '../vendor/chessjs/chess.js';
import { winChance } from './engine.js';
import { classify, gameLine, reconcile } from './review.js';
import { detectOpening } from './ui.js';

// ── 拆開一個檔案裡的很多盤 ──
/** 一份文字裡可能有好幾盤：遇到「棋步後面又出現標頭」就是下一盤 */
export function splitPgn(text) {
  const out = []; let cur = []; let inMoves = false;
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const l = raw.trim();
    if (/^\[[A-Za-z0-9_]+\s+"/.test(l)) {
      if (inMoves) { out.push(cur.join('\n')); cur = []; inMoves = false; }
      cur.push(l);
    } else if (l) { inMoves = true; cur.push(raw); } else cur.push('');
  }
  if (inMoves) out.push(cur.join('\n'));
  return out.map(s => s.trim()).filter(Boolean);
}

// ── 時制 ──
export const TC_NAME = { bullet: '子彈棋', blitz: '快棋', rapid: '快速棋', classical: '慢棋', corr: '通訊棋', unknown: '沒標時制' };
/** "180+2" → {base:180, inc:2, cls:'blitz'}（跟 Lichess 一樣用「基本時間 + 40 × 加秒」分類） */
export function parseTC(s) {
  if (!s || s === '?') return { base: 0, inc: 0, cls: 'unknown' };
  if (s === '-' || s.includes('/')) return { base: 0, inc: 0, cls: 'corr' };
  const m = /^(\d+)(?:\+(\d+))?$/.exec(s.trim());
  if (!m) return { base: 0, inc: 0, cls: 'unknown' };
  const base = +m[1], inc = +(m[2] || 0), est = base + 40 * inc;
  return { base, inc, cls: est < 180 ? 'bullet' : est < 480 ? 'blitz' : est < 1500 ? 'rapid' : 'classical' };
}

// ── 怎麼結束的 ──
export const END_NAME = { mate: '被將死', resign: '認輸', time: '超時', abandon: '離線／棄賽', draw: '和棋', unknown: '其他' };
export function endOf(h, g) {
  const t = (h.Termination || '') + ' ' + (h.Event || '');
  if (g.isCheckmate()) return 'mate';
  if (/time|超時/i.test(h.Termination || '')) return 'time';
  if (/abandon|disconnect/i.test(t)) return 'abandon';
  if ((h.Result || '') === '1/2-1/2') return 'draw';
  if (/^(1-0|0-1)$/.test(h.Result || '')) return /checkmate/i.test(t) ? 'mate' : 'resign';
  return 'unknown';
}

// ── 開局名稱 ──
/** Lichess 有 Opening 標頭；Chess.com 只有 ECOUrl（.../openings/Italian-Game-Two-Knights-Defense-4.Ng5...） */
export function openingOf(h, sans) {
  if (h.Opening && h.Opening !== '?') return h.Opening;
  if (h.ECOUrl) {
    const slug = decodeURIComponent(h.ECOUrl.split('/openings/')[1] || '');
    const words = [];
    for (const w of slug.split('-')) { if (/^\d|\.\.\./.test(w) || !w) break; words.push(w); }
    if (words.length) return words.join(' ');
  }
  const d = detectOpening(sans);
  return d ? d.o.name : '';
}
/** 開局的「大類」：Sicilian Defense: Alapin Variation → Sicilian Defense */
export function openingFamily(name) {
  if (!name) return '其他';
  const s = name.split(/[:,]/)[0].trim();
  const w = s.split(/\s+/);
  const k = w.findIndex(x => /^(Defen[cs]e|Game|Opening|Attack|Gambit|Countergambit|System)$/i.test(x));
  return k >= 0 ? w.slice(0, k + 1).join(' ') : s;
}

// ── 讀一盤 ──
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function isoDate(d, t) {
  const m = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(d || '');
  if (!m) return '';
  const tm = /^\d{2}:\d{2}:\d{2}$/.test(t || '') ? t : '12:00:00';
  return `${m[1]}-${m[2]}-${m[3]}T${tm}Z`;
}
const clkSec = c => { const m = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(c || ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };

/**
 * 解析一盤 PGN。names：你在各網站的帳號（不分大小寫）。讀不懂或不是標準西洋棋會丟錯誤。
 * 回傳要存進 IndexedDB imports 的資料（還沒有 evals）。
 */
export function parseGame(pgn, names = [], source = 'pgn') {
  const g = new Chess();
  g.loadPgn(pgn);
  const h = g.getHeaders();
  if (h.Variant && !/^(standard|from position)$/i.test(h.Variant)) throw new Error('不是一般西洋棋（' + h.Variant + '）');
  const hist = g.history({ verbose: true });
  if (hist.length < 2) throw new Error('棋步太少');
  const sans = hist.map(m => m.san);
  const low = names.map(s => String(s).trim().toLowerCase()).filter(Boolean);
  const W = h.White || '?', B = h.Black || '?';
  const me = low.includes(W.toLowerCase()) ? 'w' : low.includes(B.toLowerCase()) ? 'b' : null;
  const result = h.Result || '*';
  // 每一步走完後的剩餘時間（秒）：clk[ply]，ply 從 1 開始
  let clk = null;
  const cm = new Map(g.getComments().map(c => [c.fen, c.comment]));
  if (cm.size) {
    const c = new Chess(hist[0].before);
    clk = [null];
    for (const m of hist) { c.move(m.san); clk.push(clkSec(cm.get(c.fen()))); }
    if (!clk.some(x => x !== null)) clk = null;
  }
  const url = /^https?:\/\//.test(h.Link || '') ? h.Link : /^https?:\/\//.test(h.Site || '') ? h.Site : '';
  const date = isoDate(h.UTCDate || h.Date, h.UTCTime || h.StartTime);
  const startStd = !h.FEN || h.FEN.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w');
  return {
    id: url ? 'u:' + url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/(white|black)$/, '') : 'h:' + hash([W, B, date, sans.join(' ')].join('|')),
    source, url, date, white: W, black: B, whiteElo: +h.WhiteElo || null, blackElo: +h.BlackElo || null,
    me, result, end: endOf(h, g), tc: parseTC(h.TimeControl), opening: startStd ? openingOf(h, sans) : '', plies: hist.length, clk, pgn,
  };
}
/** 從你的角度：win／loss／draw／null */
export function outcomeOf(r) {
  if (!r.me) return null;
  if (r.result === '1/2-1/2') return 'draw';
  if (r.result === '1-0') return r.me === 'w' ? 'win' : 'loss';
  if (r.result === '0-1') return r.me === 'b' ? 'win' : 'loss';
  return null;
}
/** 貼上的棋譜沒說你是誰時：出現在最多盤的名字（至少一半的盤都有他）就是你 */
export function guessName(recs) {
  const n = new Map();   // 不分大小寫：小寫 → [原本的寫法, 盤數]
  for (const r of recs) for (const p of new Set([r.white, r.black].map(x => (x || '').toLowerCase()))) {
    if (!p || p === '?') continue;
    const orig = r.white.toLowerCase() === p ? r.white : r.black;
    const e = n.get(p) || [orig, 0]; e[1]++; n.set(p, e);
  }
  let best = null;
  for (const e of n.values()) if (!best || e[1] > best[1]) best = e;
  if (best && [...n.values()].filter(e => e[1] === best[1]).length > 1) return null;   // 兩個人一樣多（例如都是同兩個人在下）就猜不出來
  return best && best[1] >= Math.max(2, Math.ceil(recs.length / 2)) ? best[0] : null;
}

// ── 一盤的健檢 ──
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function matBal(fen, me) {
  let s = 0;
  for (const ch of fen.split(' ')[0]) { const t = ch.toLowerCase(); if (VAL[t] === undefined) continue; const white = ch !== t; s += (white === (me === 'w') ? 1 : -1) * VAL[t]; }
  return s;
}
/** 沿著引擎的主變化走幾步，回傳子力差（偶數步結束，交換做完再算） */
function balAfter(fen, pv, me, plies = 4) {
  const c = new Chess(fen); const seq = [matBal(fen, me)];
  for (const u of (pv || []).slice(0, plies)) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; } seq.push(matBal(c.fen(), me)); }
  const L = seq.length - 1;
  return seq[L >= 4 ? 4 : L >= 2 ? 2 : L];
}
export const PHASE_NAME = { opening: '開局', middlegame: '中局', endgame: '殘局' };
/** 大子（馬象車后，兩邊加起來）剩 6 個以下＝殘局；前 10 回合＝開局；其他＝中局 */
export function phaseOf(fen, plyIndex) {
  const pieces = (fen.split(' ')[0].match(/[nbrqNBRQ]/g) || []).length;
  if (pieces <= 6) return 'endgame';
  return plyIndex < 20 ? 'opening' : 'middlegame';
}
export const MOTIF = {
  hanging: { name: '掉子', desc: '走完之後，對手幾步內就能白吃你的子（漏看對手的攻擊）',
    hint: '先檢查：你的子有沒有站在被攻擊、又沒人保護的格子', lesson: '養成習慣：按下去之前看一眼「這個格子有沒有被對手攻擊？我走開後，原本被保護的子還安全嗎？」' },
  allowMate: { name: '沒看到對手的殺棋', desc: '走完之後對手有強迫將死',
    hint: '先看對手有哪些將軍的走法，你要擋住威脅', lesson: '每一步先把對手所有能將軍的走法看一遍，特別是王旁邊的格子和底線。' },
  missedMate: { name: '錯過自己的殺棋', desc: '本來有強迫將死，卻沒走',
    hint: '你有一連串將軍可以將死對方，先試試會將軍的走法', lesson: '輪到你時第一件事：看所有將軍的走法。將死就在將軍裡面。' },
  punish: { name: '沒抓住對手的失誤', desc: '對手上一步剛走錯，你沒有馬上處罰他',
    hint: '對手上一步留下了漏洞：看看他什麼子沒人保護', lesson: '對手每走一步就問：「他這步之後，什麼子沒人保護？王是不是變危險了？」' },
  missedTactic: { name: '錯過吃子機會', desc: '本來有一步可以贏子，卻沒看到',
    hint: '這裡有一步可以贏子：找將軍、吃子、同時攻擊兩個目標', lesson: '照順序找：將軍 → 吃子 → 威脅（Checks、Captures、Threats）。' },
  positional: { name: '局面判斷', desc: '沒有馬上丟子，但走到明顯比較差的局面',
    hint: '想想哪個子位置最差、怎麼讓它活起來，或對手最想走哪裡', lesson: '沒有戰術時，問自己：哪個子最沒用？對手的計畫是什麼？先擋住對手的計畫，再改善自己的子。' },
};
const myWin = (s, me) => (me === 'w' ? winChance(s) : 1 - winChance(s));
/** 每一步的準確度（Lichess 的公式，勝率用 0～100） */
export const moveAcc = drop => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop * 100) - 3.1669));
function sanOf(fen, uci) { if (!uci) return null; try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch (e) { return null; } }
/** 時間壓力門檻（秒）：基本時間的 10%，至少 10 秒、最多 60 秒 */
export const lowTime = tc => (tc && tc.base ? Math.min(60, Math.max(10, tc.base * 0.1)) : 0);

/** rec 要有 me 和完整的 evals（每個局面一筆，白方觀點）。回傳這盤的統計，失誤附上類型。 */
export function gameReport(rec) {
  const g = new Chess(); g.loadPgn(rec.pgn);
  const { fens, moves } = gameLine(g);
  const ev = reconcile(rec.evals.map(e => e && { ...e }), moves), me = rec.me, k = me === 'w' ? 1 : -1, opp = me === 'w' ? 'b' : 'w';
  const rep = { n: 0, accSum: 0, counts: { blunder: 0, mistake: 0, inaccuracy: 0 }, phase: {}, errors: [], maxWin: 0, lowTimeMoves: 0, lowTimeErr: 0, motifs: {},
    lossBy: {}, smallLoss: 0, opp: { n: 0, accSum: 0, blunder: 0, mistake: 0 }, curve: ev.map(e => (e ? myWin(e.score, me) : null)) };
  for (const p of Object.keys(PHASE_NAME)) rep.phase[p] = { n: 0, loss: 0, err: 0, accSum: 0 };
  const lt = lowTime(rec.tc);
  moves.forEach((m, i) => {
    if (!ev[i] || !ev[i + 1]) return;
    if (m.color !== me) {   // 對手的這一步：只算準確度和失誤數，拿來跟你比
      const od = Math.max(0, myWin(ev[i + 1].score, me) - myWin(ev[i].score, me));
      const oc = classify(ev[i].score, ev[i + 1].score, opp, ev[i].best, m.uci);
      rep.opp.n++; rep.opp.accSum += moveAcc(od);
      if (oc && (oc.key === 'blunder' || oc.key === 'mistake')) rep.opp[oc.key]++;
      return;
    }
    const before = ev[i].score, after = ev[i + 1].score;
    const wb = myWin(before, me), wa = myWin(after, me), drop = Math.max(0, wb - wa);
    const c = classify(before, after, me, ev[i].best, m.uci);
    const phase = phaseOf(fens[i], i);
    const clk = rec.clk ? rec.clk[i + 1] : null;
    const low = lt && clk !== null && clk !== undefined && clk < lt;
    rep.n++; rep.accSum += moveAcc(drop);
    rep.phase[phase].n++; rep.phase[phase].loss += drop; rep.phase[phase].accSum += moveAcc(drop);
    if (i >= 6) rep.maxWin = Math.max(rep.maxWin, wa);
    if (low) rep.lowTimeMoves++;
    if (c && rep.counts[c.key] !== undefined) rep.counts[c.key]++;
    if (!c || (c.key !== 'blunder' && c.key !== 'mistake')) { rep.smallLoss += drop; return; }
    rep.phase[phase].err++;
    if (low) rep.lowTimeErr++;
    // 失誤類型：先看殺棋，再看子力，最後才算「局面判斷」
    let motif = 'positional';
    const bm = before.mate !== undefined ? before.mate * k : null, am = after.mate !== undefined ? after.mate * k : null;
    const b0 = matBal(fens[i], me);
    if (am !== null && am < 0 && !(bm !== null && bm < 0)) motif = 'allowMate';
    else if (bm !== null && bm > 0 && !(am !== null && am > 0)) motif = 'missedMate';
    else if (b0 - balAfter(fens[i + 1], ev[i + 1].pv, me) >= 2) motif = 'hanging';
    else if (i >= 1 && ev[i - 1] && (() => { const oc = classify(ev[i - 1].score, ev[i].score, opp, ev[i - 1].best, moves[i - 1].uci); return oc && (oc.key === 'blunder' || oc.key === 'mistake'); })()) motif = 'punish';
    else if (balAfter(fens[i], ev[i].pv, me) - b0 >= 2) motif = 'missedTactic';
    rep.motifs[motif] = (rep.motifs[motif] || 0) + 1;
    rep.lossBy[motif] = (rep.lossBy[motif] || 0) + drop;
    rep.errors.push({ ply: i + 1, san: m.san, uci: m.uci, best: sanOf(fens[i], ev[i].best), bestUci: ev[i].best, cls: c.key, drop, wb, phase, motif, clk, low: !!low, fen: fens[i],
      prevUci: i ? moves[i - 1].uci : null, refute: ev[i + 1].pv || [], line: ev[i].pv || [], fenAfter: fens[i + 1] });
  });
  rep.acc = rep.n ? rep.accSum / rep.n : null;
  // 一步就輸掉：原本還有機會（勝率 ≥ 40%），一步掉到 25% 以下
  rep.oneBlunder = rep.errors.some(e => e.cls === 'blunder' && e.wb >= 0.4 && e.wb - e.drop <= 0.25);
  rep.oppAcc = rep.opp.n ? rep.opp.accSum / rep.opp.n : null;
  // 轉捩點：從「還有機會」掉到「快輸了」的那一步；沒有的話就是掉最多的那一步
  rep.key = rep.errors.find(e => e.wb >= 0.4 && e.wb - e.drop < 0.3) || rep.errors.slice().sort((a, b) => b.drop - a.drop)[0] || null;
  return rep;
}

// ── 很多盤合起來 ──
export function aggregate(recs, reports) {
  const A = { games: 0, w: 0, d: 0, l: 0, color: { w: { n: 0, pts: 0 }, b: { n: 0, pts: 0 } }, end: {}, tc: {}, openings: new Map(),
    analysed: 0, moves: 0, accSum: 0, counts: { blunder: 0, mistake: 0, inaccuracy: 0 }, phase: {}, motifs: {}, lowTimeMoves: 0, lowTimeErr: 0, errTotal: 0,
    thrown: 0, oneBlunderLoss: 0, nonWinsAnalysed: 0, lossesAnalysed: 0, errors: [], accList: [],
    lossBy: {}, smallLoss: 0, opp: { n: 0, accSum: 0, blunder: 0, mistake: 0 }, inLoss: { me: 0, opp: 0, n: 0 }, ahead: 0, aheadWon: 0, clocked: 0, keys: [] };
  for (const p of Object.keys(PHASE_NAME)) A.phase[p] = { n: 0, loss: 0, err: 0, accSum: 0 };
  for (const r of recs) {
    const oc = outcomeOf(r); if (!oc) continue;
    const pts = oc === 'win' ? 1 : oc === 'draw' ? 0.5 : 0;
    A.games++; A[oc[0]]++;
    A.color[r.me].n++; A.color[r.me].pts += pts;
    if (oc === 'loss') A.end[r.end] = (A.end[r.end] || 0) + 1;
    A.tc[r.tc.cls] = (A.tc[r.tc.cls] || 0) + 1;
    const fam = openingFamily(r.opening) + (r.me === 'w' ? '|w' : '|b');
    const o = A.openings.get(fam) || { name: openingFamily(r.opening), color: r.me, n: 0, pts: 0, acc: 0, accN: 0, err: 0, sample: r };
    o.n++; o.pts += pts;
    const rep = reports.get(r.id);
    if (rep) {
      if (rep.acc !== null) { o.acc += rep.acc; o.accN++; }
      o.err += rep.counts.blunder + rep.counts.mistake;
      A.analysed++; A.moves += rep.n; A.accSum += rep.accSum;
      if (rep.acc !== null) A.accList.push({ date: r.date, acc: rep.acc, oppAcc: rep.oppAcc, blunders: rep.counts.blunder, oc });
      for (const kk of Object.keys(A.counts)) A.counts[kk] += rep.counts[kk];
      for (const p of Object.keys(PHASE_NAME)) for (const f of ['n', 'loss', 'err', 'accSum']) A.phase[p][f] += rep.phase[p][f];
      for (const [mk, v] of Object.entries(rep.lossBy)) A.lossBy[mk] = (A.lossBy[mk] || 0) + v;
      A.smallLoss += rep.smallLoss;
      for (const f of ['n', 'accSum', 'blunder', 'mistake']) A.opp[f] += rep.opp[f];
      if (oc === 'loss') { A.inLoss.n++; A.inLoss.me += rep.counts.blunder; A.inLoss.opp += rep.opp.blunder; if (rep.key) A.keys.push({ ...rep.key, rec: r, curve: rep.curve }); }
      if (rep.maxWin >= 0.75) { A.ahead++; if (oc === 'win') A.aheadWon++; }
      if (r.clk) A.clocked++;
      for (const [m, c] of Object.entries(rep.motifs)) A.motifs[m] = (A.motifs[m] || 0) + c;
      A.lowTimeMoves += rep.lowTimeMoves; A.lowTimeErr += rep.lowTimeErr; A.errTotal += rep.errors.length;
      if (oc !== 'win') { A.nonWinsAnalysed++; if (rep.maxWin >= 0.75) A.thrown++; }
      if (oc === 'loss') { A.lossesAnalysed++; if (rep.oneBlunder) A.oneBlunderLoss++; }
      for (const e of rep.errors) A.errors.push({ ...e, rec: r });
    }
    A.openings.set(fam, o);
  }
  A.acc = A.moves ? A.accSum / A.moves : null;
  A.oppAcc = A.opp.n ? A.opp.accSum / A.opp.n : null;
  A.errors.sort((x, y) => y.drop - x.drop);
  A.accList.sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  A.keys.sort((x, y) => (y.rec.date || '').localeCompare(x.rec.date || ''));
  return A;
}

/** 勝率都流失到哪裡：每種失誤掉的勝率加起來（小失誤合成一類），由大到小。share 是占全部流失的比例 */
export function lossBreakdown(A) {
  const rows = Object.entries(A.lossBy).map(([k, v]) => ({ key: k, name: MOTIF[k].name, v }));
  if (A.smallLoss > 0) rows.push({ key: 'small', name: '小失誤累積', v: A.smallLoss });
  const tot = rows.reduce((s, r) => s + r.v, 0);
  return rows.map(r => ({ ...r, share: tot ? r.v / tot : 0 })).sort((a, b) => b.v - a.v);
}

/**
 * 能力雷達：每一項 0～100（越高越好），樣本不夠的給 null。rate 都換成「每 100 步你自己的棋出現幾次」。
 */
export function skills(A) {
  const per100 = c => (A.moves ? (c || 0) / A.moves * 100 : 0);
  const exp = (r, k) => Math.round(100 * Math.exp(-r / k));
  const ph = p => (A.phase[p].n >= 12 ? Math.round(Math.max(0, Math.min(100, (A.phase[p].accSum / A.phase[p].n - 50) * 2))) : null);
  const m = A.motifs, ok = A.moves >= 40;
  let time = null;
  if (A.clocked >= 3 || (A.end.time || 0) > 0) {   // 沒有時間紀錄、也沒超時輸過，就不打分數
    const tl = A.l ? (A.end.time || 0) / A.l : 0, le = A.errTotal ? A.lowTimeErr / A.errTotal : 0;
    time = Math.round(100 - Math.min(100, tl * 70 + le * 60));
  }
  return [
    { key: 'safety', name: '不掉子', v: ok ? exp(per100(m.hanging), 3) : null, tip: '走完之後子會不會被白吃' },
    { key: 'defense', name: '防殺棋', v: ok ? exp(per100(m.allowMate), 1) : null, tip: '有沒有看到對手的殺棋威脅' },
    { key: 'vision', name: '戰術眼力', v: ok ? exp(per100((m.missedTactic || 0) + (m.missedMate || 0) + (m.punish || 0)), 3) : null, tip: '看到自己的吃子、殺棋機會、處罰對手的失誤' },
    { key: 'opening', name: '開局', v: ph('opening'), tip: '前 10 回合的準確度' },
    { key: 'middlegame', name: '中局', v: ph('middlegame'), tip: '中局的準確度' },
    { key: 'endgame', name: '殘局', v: ph('endgame'), tip: '殘局的準確度' },
    { key: 'convert', name: '收尾', v: A.ahead >= 2 ? Math.round(A.aheadWon / A.ahead * 100) : null, tip: '大幅領先（勝率 > 75%）的盤，最後有沒有贏' },
    { key: 'time', name: '時間管理', v: time, tip: '有沒有超時、時間快用完時會不會亂走' },
  ];
}

/** 一句話診斷：最傷的原因＋最弱的能力 */
export function verdict(A) {
  if (!A.analysed) return null;
  const all = lossBreakdown(A);
  const lb = all.filter(r => r.key !== 'small');
  const sk = skills(A).filter(x => x.v !== null).sort((a, b) => a.v - b.v);
  // 小失誤累積占一半以上：不是輸在大錯，而是一點一點被拉開
  const drift = all[0] && all[0].key === 'small' && all[0].share >= 0.5 ? all[0] : null;
  return { top: lb[0] || null, drift, weakest: sk[0] || null, strongest: sk.length > 1 ? sk[sk.length - 1] : null };
}

/**
 * 依統計排出最需要改善的幾件事。每一條：{key, score（越大越嚴重）, title, body, actions:[{label, route, params}]}
 * 盤數太少時不下結論（每一條都有最少樣本）。
 */
export function advise(A) {
  const out = [];
  const G = Math.max(1, A.analysed);
  const pct = x => Math.round(x * 100) + '%';
  const m = A.motifs;
  const hang = m.hanging || 0, mates = m.allowMate || 0, missed = (m.missedTactic || 0) + (m.missedMate || 0), punish = m.punish || 0;
  if (A.analysed && hang >= 2) out.push({ key: 'hanging', score: hang / G * 3, title: '常常掉子：走完被對手白吃',
    body: `分析的 ${A.analysed} 盤裡，有 ${hang} 次是你走完之後，對手幾步內就能吃到你的子。這通常不是不會下，是按下去之前沒有檢查。每一步走之前花 3 秒做「安全檢查」：① 我要走的格子有沒有被對手攻擊？有沒有自己人保護？② 這個子走開以後，它原本保護的子還安全嗎？③ 對手上一步想幹嘛？`,
    actions: [{ label: '練自己掉子的局面', route: 'drill', params: { motif: 'hanging' } }, { label: '練防守戰術', route: 'tactics', params: { filter: 'defense' } }] });
  if (A.analysed && mates >= 1) out.push({ key: 'allowMate', score: mates / G * 4, title: '沒看到對手的殺棋',
    body: `有 ${mates} 次你走完之後，對手可以強迫將死你。每一步先把對手「所有能將軍的走法」看一遍；王前面的兵不要隨便推，底線要留一個讓王逃的空格。`,
    actions: [{ label: '練自己漏看殺棋的局面', route: 'drill', params: { motif: 'allowMate' } }, { label: '練殺王題（學會看殺法）', route: 'tactics', params: { filter: 'mate' } }] });
  if (A.analysed && missed >= 2) out.push({ key: 'missed', score: missed / G * 2.2, title: '錯過贏子或殺棋的機會',
    body: `有 ${missed} 次你本來有一步可以贏子${m.missedMate ? `（其中 ${m.missedMate} 次是可以將死）` : ''}，卻走了別的。輪到你的時候，先照順序找一遍：將軍 → 吃子 → 威脅（Checks、Captures、Threats），再決定要不要走普通的好棋。`,
    actions: [{ label: '練自己錯過的機會', route: 'drill', params: { motif: (m.missedTactic || 0) >= (m.missedMate || 0) ? 'missedTactic' : 'missedMate' } }, { label: '練雙重攻擊', route: 'tactics', params: { filter: 'fork' } }] });
  if (A.analysed && punish >= 2) out.push({ key: 'punish', score: punish / G * 2, title: '對手走錯時沒有抓住',
    body: `有 ${punish} 次對手剛走錯（引擎判斷是 Mistake 以上），你下一步卻沒有處罰他，優勢又溜走了。對手每走一步，先問自己：「他這步之後，什麼子沒人保護？王是不是變危險了？他原本守的格子還有人守嗎？」`,
    actions: [{ label: '練自己沒抓住的局面', route: 'drill', params: { motif: 'punish' } }, { label: '練消除保護者', route: 'tactics', params: { filter: 'defender' } }] });
  const timeLoss = A.end.time || 0;
  const lowShare = A.errTotal ? A.lowTimeErr / A.errTotal : 0;
  if ((A.l >= 3 && timeLoss / A.l >= 0.25) || (A.errTotal >= 6 && lowShare >= 0.3)) out.push({ key: 'time', score: Math.max(timeLoss / Math.max(1, A.l), lowShare) * 2.5, title: '時間不夠用',
    body: `${timeLoss ? `輸的 ${A.l} 盤裡有 ${timeLoss} 盤是超時。` : ''}${A.errTotal ? `大錯和錯誤裡，有 ${pct(lowShare)} 發生在時間快用完的時候。` : ''}開局用熟悉的走法走快一點，把時間留給複雜的中局；剩不到一分鐘就選簡單、安全的走法；或改下有加秒的時制（例如 3+2、10+5）。`,
    actions: [{ label: '跟電腦下（可以設時間）', route: 'play', params: {} }] });
  // 哪個階段最容易出錯：每 10 步出幾次錯
  const rate = p => (A.phase[p].n ? A.phase[p].err / A.phase[p].n * 10 : 0);
  const ph = Object.keys(PHASE_NAME).filter(p => A.phase[p].n >= 15);
  if (ph.length >= 2) {
    const worst = ph.reduce((a, b) => (rate(b) > rate(a) ? b : a));
    const others = ph.filter(p => p !== worst);
    const avg = others.reduce((s, p) => s + rate(p), 0) / others.length;
    if (rate(worst) >= 0.4 && rate(worst) >= avg * 1.4) {
      const txt = `${PHASE_NAME[worst]}平均每 10 步出錯 ${rate(worst).toFixed(1)} 次，其他階段是 ${avg.toFixed(1)} 次。`;
      if (worst === 'opening') {
        const worstOp = [...A.openings.values()].filter(o => o.n >= 2).sort((a, b) => b.err / b.n - a.err / a.n)[0];
        out.push({ key: 'phase', phase: 'opening', score: rate(worst) / 2, title: '開局就開始吃虧', body: txt + '開局不用背很多，記住三件事：搶中央、快出子（馬和象先出、不要同一個子走兩次）、早點入堡。挑一兩個開局練熟就好。' + (worstOp ? `最常出錯的開局是「${worstOp.name}」（你執${worstOp.color === 'w' ? '白' : '黑'}）。` : ''),
          actions: [{ label: '去開局頁', route: 'openings', params: openingParams(worstOp) }] });
      } else if (worst === 'endgame') out.push({ key: 'phase', phase: 'endgame', score: rate(worst) / 2, title: '殘局容易出錯', body: txt + '殘局子少，每一步的影響很大：王要出來幫忙、兵往前推、車放在兵的後面。先把基本殘局（王兵對王、車殘局）練到不用想。',
        actions: [{ label: '練殘局', route: 'endgames', params: {} }] });
      else out.push({ key: 'phase', phase: 'middlegame', score: rate(worst) / 2, title: '中局容易出錯', body: txt + '中局戰術最多。每步走之前，先看雙方有沒有將軍、吃子、威脅，再想計畫；戰術題每天做幾題，看殺法和雙重攻擊的眼力會變快。',
        actions: [{ label: '做戰術題', route: 'tactics', params: { filter: 'all' } }] });
    }
  }
  if (A.nonWinsAnalysed >= 3 && A.thrown >= 2 && A.thrown / A.nonWinsAnalysed >= 0.2) out.push({ key: 'thrown', score: A.thrown / A.nonWinsAnalysed * 2.5, title: '領先了卻沒贏',
    body: `沒贏的 ${A.nonWinsAnalysed} 盤裡，有 ${A.thrown} 盤你曾經大幅領先（勝率超過 75%）。領先的時候：多換子（尤其是換后，子越少多出來的子越有用）、先擋掉對手的反擊再進攻、不要為了吃遠方的小兵讓王變危險。`,
    actions: [{ label: '練殘局（把優勢收掉）', route: 'endgames', params: {} }] });
  if (A.lossesAnalysed >= 3 && A.oneBlunderLoss / A.lossesAnalysed >= 0.4) out.push({ key: 'oneBlunder', score: A.oneBlunderLoss / A.lossesAnalysed * 2, title: '常常一步就輸掉',
    body: `輸的 ${A.lossesAnalysed} 盤裡，有 ${A.oneBlunderLoss} 盤原本還有機會，是被「一步大錯」直接輸掉的。只要把大錯減少，成績就會明顯進步：下面「最痛的幾步」點進去看，想想當時漏看了什麼。`, actions: [] });
  const cw = A.color.w, cb = A.color.b;
  if (cw.n >= 5 && cb.n >= 5) {
    const sw = cw.pts / cw.n, sb = cb.pts / cb.n;
    if (Math.abs(sw - sb) >= 0.2) {
      const weak = sw < sb ? '白' : '黑';
      out.push({ key: 'color', score: Math.abs(sw - sb) * 2, title: `執${weak}明顯比較弱`, body: `執白得分 ${pct(sw)}（${cw.n} 盤），執黑得分 ${pct(sb)}（${cb.n} 盤）。可以把執${weak}時最常遇到的開局練熟，開局順了，後面也比較好下。`,
        actions: [{ label: '去開局頁', route: 'openings', params: {} }] });
    }
  }
  const badOp = [...A.openings.values()].filter(o => o.name !== '其他' && o.n >= 3 && o.pts / o.n <= 0.35).sort((a, b) => a.pts / a.n - b.pts / b.n)[0];
  if (badOp) out.push({ key: 'opening', score: (0.5 - badOp.pts / badOp.n) * 2, title: `「${badOp.name}」成績不好`, body: `你執${badOp.color === 'w' ? '白' : '黑'}下這個開局 ${badOp.n} 盤，得分只有 ${pct(badOp.pts / badOp.n)}。可以去開局頁看這個開局的主要想法，或換一個比較熟的走法。`,
    actions: [{ label: '去開局頁', route: 'openings', params: openingParams(badOp) }] });
  out.sort((a, b) => b.score - a.score);
  for (const it of out) it.detail = detailFor(it, A);
  return out;
}
function openingParams(o) {
  if (!o || !o.sample) return {};
  try { const g = new Chess(); g.loadPgn(o.sample.pgn); const d = detectOpening(g.history()); return d ? { id: d.o.id } : {}; } catch (e) { return {}; }
}

/**
 * 每一條建議的「詳細怎麼練」：為什麼會這樣、下棋時的檢查表、練習菜單（每天幾分鐘）、可以量的目標、用哪幾種失誤當例子。
 * 目標用「每盤幾次」：現在的數字砍一半（至少降到門檻以下），練一兩週後回來重新匯入就看得出有沒有進步。
 */
export function detailFor(it, A) {
  const G = Math.max(1, A.analysed);
  const per = n => +(n / G).toFixed(2);
  const goal = (label, now, unit = '次／盤') => ({ label, now, target: +(Math.max(0, now / 2)).toFixed(2), unit });
  const m = A.motifs;
  const D = {
    hanging: () => ({
      why: '掉子幾乎都是「只想著自己要做什麼」：想好計畫就直接走，沒有回頭看對手能不能吃。快棋、時間少、局面複雜時特別容易發生。',
      steps: ['走之前把手放開，先問：這個子走到的格子，對手有幾個子在攻擊？我有幾個子在保護？攻擊比保護多就不要走。', '再看「走開後」：這個子原本保護誰？走開以後那個子還安全嗎？', '看對手上一步：他的子現在多攻擊了哪些格子？', '吃子之前算到底：我吃、他吃回來、我再吃…最後誰多？'],
      menu: [{ text: '錯題特訓：只練「掉子」這類', minutes: 10, route: 'drill', params: { motif: 'hanging' } }, { text: '戰術題：防守戰術', minutes: 10, route: 'tactics', params: { filter: 'defense' } }, { text: '跟電腦下一盤慢棋（不計時），每步都做一次安全檢查', minutes: 15, route: 'play', params: {} }],
      goal: goal('掉子', per(m.hanging || 0)), motifs: ['hanging'],
    }),
    allowMate: () => ({
      why: '被將死通常是王身邊的防守被拆掉，或底線沒有逃跑的格子（底線殺）。專心攻擊時最容易忘記自己的王。',
      steps: ['每一步先看對手「所有」能將軍的走法，每一個都想一下我要怎麼應。', '底線有沒有讓王逃的空格？沒有的話找機會推一個王前兵（例如 h3 / h6）。', '對手的后和車／象對準我的王時，先防守再進攻。', '不要隨便推王前面的兵，那是王的牆。'],
      menu: [{ text: '錯題特訓：只練「沒看到對手的殺棋」', minutes: 10, route: 'drill', params: { motif: 'allowMate' } }, { text: '戰術題：殺王（先學會殺法，才看得到別人怎麼殺你）', minutes: 10, route: 'tactics', params: { filter: 'mate' } }],
      goal: goal('被對手抓到殺棋', per(m.allowMate || 0)), motifs: ['allowMate'],
    }),
    missed: () => ({
      why: '錯過機會是因為沒有「找」：看到一步還不錯的棋就走了，沒有先檢查有沒有更強的強迫走法。',
      steps: ['輪到你時，照順序列出：所有將軍 → 所有吃子 → 所有能威脅對方大子的走法。', '每一個都往下想一步：對手被迫怎麼應？應完之後我能不能吃到東西？', '對手的子有沒有「沒人保護」的？有的話一定有戰術。', '找不到強迫走法，再去想計畫。'],
      menu: [{ text: '錯題特訓：只練「錯過的機會」', minutes: 10, route: 'drill', params: { motif: (m.missedTactic || 0) >= (m.missedMate || 0) ? 'missedTactic' : 'missedMate' } }, { text: '戰術題：雙重攻擊', minutes: 10, route: 'tactics', params: { filter: 'fork' } }, { text: '戰術題：殺王', minutes: 5, route: 'tactics', params: { filter: 'mate' } }],
      goal: goal('錯過贏子／殺棋', per((m.missedTactic || 0) + (m.missedMate || 0))), motifs: ['missedTactic', 'missedMate'],
    }),
    punish: () => ({
      why: '對手走錯之後通常只有一兩步能處罰他，錯過就沒了。常見原因是照自己原本的計畫走，沒注意對手剛剛留下的漏洞。',
      steps: ['對手每走一步，先看「他剛剛那個子原本在保護什麼」：現在那個東西是不是沒人顧了？', '他的王是不是變危險了（兵推上去、子離開）？', '他剛走的子本身安不安全？可不可以直接吃？', '感覺對手走得怪怪的時候，多想 30 秒。'],
      menu: [{ text: '錯題特訓：只練「沒抓住對手的失誤」', minutes: 10, route: 'drill', params: { motif: 'punish' } }, { text: '戰術題：消除保護者', minutes: 10, route: 'tactics', params: { filter: 'defender' } }],
      goal: goal('沒抓住對手失誤', per(m.punish || 0)), motifs: ['punish'],
    }),
    time: () => ({
      why: '時間不夠時大腦只能憑感覺走，失誤率會暴增。通常是開局或某一步想太久，後面就沒時間了。',
      steps: ['開局前 8～10 步用熟悉的走法，不要每步都想很久。', '設定一個「一步最多想多久」的上限（例如 10 分鐘棋：最多 1 分鐘）。', '剩下不到 1/10 的時間：只走安全、簡單的棋，先保證不掉子。', '對手時間少的時候，把局面弄複雜一點，讓他去想。'],
      menu: [{ text: '改下有加秒的時制（3+2、10+5），先習慣看時鐘', minutes: 0 }, { text: '戰術題限時做（每題 30 秒內決定）', minutes: 10, route: 'tactics', params: { filter: 'all' } }],
      goal: { label: '時間快用完時出的錯', now: A.errTotal ? Math.round(A.lowTimeErr / A.errTotal * 100) : 0, target: 15, unit: '%' }, motifs: [],
    }),
    phase: () => {
      const ph = it.phase;
      const rateNow = A.phase[ph] && A.phase[ph].n ? +(A.phase[ph].err / A.phase[ph].n * 10).toFixed(2) : 0;
      const base = { goal: { label: `${PHASE_NAME[ph]}每 10 步出錯`, now: rateNow, target: +(rateNow / 2).toFixed(2), unit: '次' }, motifs: [], phase: ph };
      if (ph === 'opening') return { ...base,
        why: '開局吃虧多半不是不會走，而是不懂每一步在幹嘛：同一個子走兩次、太早出后、忘記入堡，或對手走出書上沒有的步就亂掉了。',
        steps: ['前 10 步只做三件事：佔中央、把馬和象出出來、入堡。', '不要在開局吃「送上門的兵」，除非你確定對手拿不回來。', '對手走出你不認得的步：問自己「他在威脅什麼？」，沒有威脅就照原則出子。', '白黑各挑一個開局就好，練到熟。'],
        menu: [{ text: '開局頁：選一個開局，跟著練主線', minutes: 10, route: 'openings', params: {} }, { text: '分析頁：每盤對局看前 10 步，找出第一個離開原則的地方', minutes: 10, route: 'analysis', params: {} }] };
      if (ph === 'endgame') return { ...base,
        why: '殘局子少，每一步的影響都很大；很多人中局下得很好，殘局卻不知道王要出來、兵要推。',
        steps: ['進殘局第一件事：王走到中央。', '有通路兵（前面沒有對手的兵擋）就推，車放在兵的後面。', '多一個子時就換子，換到只剩簡單殘局。', '先學會基本殘局：王兵對王（對位）、車殘局的盧塞納和斐利道爾局面。'],
        menu: [{ text: '殘局頁：每天練 2～3 個基本殘局', minutes: 15, route: 'endgames', params: {} }, { text: '錯題特訓：挑殘局的錯題（看題目上方寫「殘局」）', minutes: 10, route: 'drill', params: {} }] };
      return { ...base,
        why: '中局選擇最多、戰術最多，最容易看漏。通常是沒有固定的思考順序，想到什麼就走什麼。',
        steps: ['每步固定順序：對手想幹嘛 → 我有沒有將軍／吃子／威脅 → 我最差的子在哪、怎麼改善。', '不知道走什麼時：把最沒用的子移到更好的位置。', '換子前想一下：換完之後誰的子比較好？', '對手攻擊時先防守，不要急著反擊。'],
        menu: [{ text: '戰術題（混合題型）', minutes: 15, route: 'tactics', params: { filter: 'all' } }, { text: '錯題特訓', minutes: 10, route: 'drill', params: {} }] };
    },
    thrown: () => ({
      why: '領先之後放鬆，或想要贏得更漂亮而冒險，給了對手反擊機會。',
      steps: ['領先時第一個念頭是「換子」，特別是換后。', '先看對手有沒有反擊手段（將軍、威脅），擋掉再進攻。', '不要為了吃遠方的兵讓王或子離開防守位置。', '把多出來的子轉換成簡單殘局。'],
      menu: [{ text: '殘局頁：練把優勢收掉', minutes: 10, route: 'endgames', params: {} }, { text: '跟電腦從優勢局面下完（分析頁「從這個局面跟電腦下」）', minutes: 10, route: 'analysis', params: {} }],
      goal: { label: '大幅領先卻沒贏的比例', now: A.nonWinsAnalysed ? Math.round(A.thrown / Math.max(1, A.ahead) * 100) : 0, target: 20, unit: '%' }, motifs: [],
    }),
    oneBlunder: () => ({
      why: '一步大錯就輸，代表平常其實下得不差，只是缺少「最後檢查」。',
      steps: ['每步按下去前：「這步走完，對手最強的回應是什麼？」', '特別注意對手的將軍和吃子。', '局面越緊張，越要多想 10 秒。'],
      menu: [{ text: '錯題特訓（全部）', minutes: 15, route: 'drill', params: {} }],
      goal: goal('大錯', per(A.counts.blunder)), motifs: ['hanging', 'allowMate'],
    }),
    color: () => ({
      why: '兩種顏色成績差很多，通常是其中一邊的開局沒準備。',
      steps: ['看下面「開局成績」，找出比較弱那一色最常遇到的開局。', '只練那一個開局的主線和最常見的 2 個變化。'],
      menu: [{ text: '開局頁', minutes: 10, route: 'openings', params: {} }], goal: null, motifs: [],
    }),
    opening: () => ({
      why: '同一個開局一直輸，代表那個開局的想法還不熟，或對手有固定的應法你沒準備。',
      steps: ['在開局頁找到這個開局，看主線每一步「為什麼」。', '把你輸掉的那幾盤打開，找出你第一次離開主線的地方。', '練熟之後再回來下，或暫時換一個開局。'],
      menu: [{ text: '開局頁', minutes: 10, route: 'openings', params: it.actions && it.actions[0] ? it.actions[0].params : {} }], goal: null, motifs: [],
    }),
  };
  const f = D[it.key];
  return f ? f() : null;
}

/** 每天的訓練菜單：取前三個建議的第一項練習，大約 20～30 分鐘 */
export function dailyMenu(tips) {
  const out = [];
  for (const t of tips.slice(0, 3)) {
    const d = t.detail; if (!d) continue;
    for (const x of d.menu) { if (out.length >= 4) break; if (x.minutes && !out.some(o => o.text === x.text)) { out.push({ ...x, why: t.title }); break; } }
  }
  // 不到三項就從同一批建議補其他練習，湊成 20～30 分鐘
  for (const t of tips.slice(0, 3)) for (const x of (t.detail ? t.detail.menu : [])) {
    if (out.length >= 3) break;
    if (x.minutes && !out.some(o => o.text === x.text)) out.push({ ...x, why: t.title });
  }
  if (!out.some(o => o.route === 'drill')) out.unshift({ text: '錯題特訓：複習自己犯過的錯', minutes: 5, route: 'drill', params: {}, why: '從自己的失誤學最快' });
  return out;
}

// 棋譜健檢的計算部分（不碰畫面，Node 也能跑）：拆 PGN、認出你是哪一方、整理每盤的失誤，再把很多盤合起來找弱點、給建議。
import { Chess } from '../vendor/chessjs/chess.js';
import { winChance } from './engine.js';
import { classify, gameLine } from './review.js';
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
  hanging: { name: '掉子', desc: '走完之後，對手幾步內就能白吃你的子（漏看對手的攻擊）' },
  allowMate: { name: '沒看到對手的殺棋', desc: '走完之後對手有強迫將死' },
  missedMate: { name: '錯過自己的殺棋', desc: '本來有強迫將死，卻沒走' },
  punish: { name: '沒抓住對手的失誤', desc: '對手上一步剛走錯，你沒有馬上處罰他' },
  missedTactic: { name: '錯過吃子機會', desc: '本來有一步可以贏子，卻沒看到' },
  positional: { name: '局面判斷', desc: '沒有馬上丟子，但走到明顯比較差的局面' },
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
  const ev = rec.evals, me = rec.me, k = me === 'w' ? 1 : -1, opp = me === 'w' ? 'b' : 'w';
  const rep = { n: 0, accSum: 0, counts: { blunder: 0, mistake: 0, inaccuracy: 0 }, phase: {}, errors: [], maxWin: 0, lowTimeMoves: 0, lowTimeErr: 0, motifs: {} };
  for (const p of Object.keys(PHASE_NAME)) rep.phase[p] = { n: 0, loss: 0, err: 0 };
  const lt = lowTime(rec.tc);
  moves.forEach((m, i) => {
    if (m.color !== me || !ev[i] || !ev[i + 1]) return;
    const before = ev[i].score, after = ev[i + 1].score;
    const wb = myWin(before, me), wa = myWin(after, me), drop = Math.max(0, wb - wa);
    const c = classify(before, after, me, ev[i].best, m.uci);
    const phase = phaseOf(fens[i], i);
    const clk = rec.clk ? rec.clk[i + 1] : null;
    const low = lt && clk !== null && clk !== undefined && clk < lt;
    rep.n++; rep.accSum += moveAcc(drop);
    rep.phase[phase].n++; rep.phase[phase].loss += drop;
    if (i >= 6) rep.maxWin = Math.max(rep.maxWin, wa);
    if (low) rep.lowTimeMoves++;
    if (c && rep.counts[c.key] !== undefined) rep.counts[c.key]++;
    if (!c || (c.key !== 'blunder' && c.key !== 'mistake')) return;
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
    rep.errors.push({ ply: i + 1, san: m.san, best: sanOf(fens[i], ev[i].best), cls: c.key, drop, wb, phase, motif, clk, low: !!low, fen: fens[i] });
  });
  rep.acc = rep.n ? rep.accSum / rep.n : null;
  // 一步就輸掉：原本還有機會（勝率 ≥ 40%），一步掉到 25% 以下
  rep.oneBlunder = rep.errors.some(e => e.cls === 'blunder' && e.wb >= 0.4 && e.wb - e.drop <= 0.25);
  return rep;
}

// ── 很多盤合起來 ──
export function aggregate(recs, reports) {
  const A = { games: 0, w: 0, d: 0, l: 0, color: { w: { n: 0, pts: 0 }, b: { n: 0, pts: 0 } }, end: {}, tc: {}, openings: new Map(),
    analysed: 0, moves: 0, accSum: 0, counts: { blunder: 0, mistake: 0, inaccuracy: 0 }, phase: {}, motifs: {}, lowTimeMoves: 0, lowTimeErr: 0, errTotal: 0,
    thrown: 0, oneBlunderLoss: 0, nonWinsAnalysed: 0, lossesAnalysed: 0, errors: [], accList: [] };
  for (const p of Object.keys(PHASE_NAME)) A.phase[p] = { n: 0, loss: 0, err: 0 };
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
      if (rep.acc !== null) A.accList.push({ date: r.date, acc: rep.acc });
      for (const kk of Object.keys(A.counts)) A.counts[kk] += rep.counts[kk];
      for (const p of Object.keys(PHASE_NAME)) { A.phase[p].n += rep.phase[p].n; A.phase[p].loss += rep.phase[p].loss; A.phase[p].err += rep.phase[p].err; }
      for (const [m, c] of Object.entries(rep.motifs)) A.motifs[m] = (A.motifs[m] || 0) + c;
      A.lowTimeMoves += rep.lowTimeMoves; A.lowTimeErr += rep.lowTimeErr; A.errTotal += rep.errors.length;
      if (oc !== 'win') { A.nonWinsAnalysed++; if (rep.maxWin >= 0.75) A.thrown++; }
      if (oc === 'loss') { A.lossesAnalysed++; if (rep.oneBlunder) A.oneBlunderLoss++; }
      for (const e of rep.errors) A.errors.push({ ...e, rec: r });
    }
    A.openings.set(fam, o);
  }
  A.acc = A.moves ? A.accSum / A.moves : null;
  A.errors.sort((x, y) => y.drop - x.drop);
  return A;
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
    actions: [{ label: '練防守戰術', route: 'tactics', params: { filter: 'defense' } }, { label: '隨機戰術題', route: 'tactics', params: { filter: 'all' } }] });
  if (A.analysed && mates >= 1) out.push({ key: 'allowMate', score: mates / G * 4, title: '沒看到對手的殺棋',
    body: `有 ${mates} 次你走完之後，對手可以強迫將死你。每一步先把對手「所有能將軍的走法」看一遍；王前面的兵不要隨便推，底線要留一個讓王逃的空格。`,
    actions: [{ label: '練殺王題（學會看殺法）', route: 'tactics', params: { filter: 'mate' } }, { label: '練防守戰術', route: 'tactics', params: { filter: 'defense' } }] });
  if (A.analysed && missed >= 2) out.push({ key: 'missed', score: missed / G * 2.2, title: '錯過贏子或殺棋的機會',
    body: `有 ${missed} 次你本來有一步可以贏子${m.missedMate ? `（其中 ${m.missedMate} 次是可以將死）` : ''}，卻走了別的。輪到你的時候，先照順序找一遍：將軍 → 吃子 → 威脅（Checks、Captures、Threats），再決定要不要走普通的好棋。`,
    actions: [{ label: '練雙重攻擊', route: 'tactics', params: { filter: 'fork' } }, { label: '練殺王', route: 'tactics', params: { filter: 'mate' } }] });
  if (A.analysed && punish >= 2) out.push({ key: 'punish', score: punish / G * 2, title: '對手走錯時沒有抓住',
    body: `有 ${punish} 次對手剛走錯（引擎判斷是 Mistake 以上），你下一步卻沒有處罰他，優勢又溜走了。對手每走一步，先問自己：「他這步之後，什麼子沒人保護？王是不是變危險了？他原本守的格子還有人守嗎？」`,
    actions: [{ label: '練消除保護者', route: 'tactics', params: { filter: 'defender' } }] });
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
        out.push({ key: 'phase', score: rate(worst) / 2, title: '開局就開始吃虧', body: txt + '開局不用背很多，記住三件事：搶中央、快出子（馬和象先出、不要同一個子走兩次）、早點入堡。挑一兩個開局練熟就好。' + (worstOp ? `最常出錯的開局是「${worstOp.name}」（你執${worstOp.color === 'w' ? '白' : '黑'}）。` : ''),
          actions: [{ label: '去開局頁', route: 'openings', params: openingParams(worstOp) }] });
      } else if (worst === 'endgame') out.push({ key: 'phase', score: rate(worst) / 2, title: '殘局容易出錯', body: txt + '殘局子少，每一步的影響很大：王要出來幫忙、兵往前推、車放在兵的後面。先把基本殘局（王兵對王、車殘局）練到不用想。',
        actions: [{ label: '練殘局', route: 'endgames', params: {} }] });
      else out.push({ key: 'phase', score: rate(worst) / 2, title: '中局容易出錯', body: txt + '中局戰術最多。每步走之前，先看雙方有沒有將軍、吃子、威脅，再想計畫；戰術題每天做幾題，看殺法和雙重攻擊的眼力會變快。',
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
  const badOp = [...A.openings.values()].filter(o => o.n >= 3 && o.pts / o.n <= 0.35).sort((a, b) => a.pts / a.n - b.pts / b.n)[0];
  if (badOp) out.push({ key: 'opening', score: (0.5 - badOp.pts / badOp.n) * 2, title: `「${badOp.name}」成績不好`, body: `你執${badOp.color === 'w' ? '白' : '黑'}下這個開局 ${badOp.n} 盤，得分只有 ${pct(badOp.pts / badOp.n)}。可以去開局頁看這個開局的主要想法，或換一個比較熟的走法。`,
    actions: [{ label: '去開局頁', route: 'openings', params: openingParams(badOp) }] });
  out.sort((a, b) => b.score - a.score);
  return out;
}
function openingParams(o) {
  if (!o || !o.sample) return {};
  try { const g = new Chess(); g.loadPgn(o.sample.pgn); const d = detectOpening(g.history()); return d ? { id: d.o.id } : {}; } catch (e) { return {}; }
}

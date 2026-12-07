// 健檢用的小圖：迷你棋盤（附箭頭）、能力雷達、勝率小曲線、準確度趨勢。全部是 SVG 字串組出來的，不放使用者輸入。
const NS = 'http://www.w3.org/2000/svg';
const PIECE = t => new URL(`../pieces/${t}.svg`, import.meta.url).href;
function svg(vb, cls, label) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', vb); if (cls) s.setAttribute('class', cls);
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); }
  return s;
}
const sqXY = (sq, flip) => { const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return flip ? [7 - f, r] : [f, 7 - r]; };

/** 迷你棋盤：arrows = [{from, to, color}]，marks = {e4: 'rgba(..)'} */
export function miniBoard(fen, { flip = false, arrows = [], marks = {}, label = '' } = {}) {
  const s = svg('0 0 80 80', 'mini-board', label);
  const out = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out.push(`<rect x="${x * 10}" y="${y * 10}" width="10" height="10" fill="${(x + y) % 2 ? '#b07b4f' : '#ecd3a5'}"/>`);
  for (const [sq, c] of Object.entries(marks)) { const [x, y] = sqXY(sq, flip); out.push(`<rect x="${x * 10}" y="${y * 10}" width="10" height="10" fill="${c}"/>`); }
  const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const sq = String.fromCharCode(97 + f) + (8 - r);
      const [x, y] = sqXY(sq, flip);
      const t = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
      out.push(`<image href="${PIECE(t)}" x="${x * 10}" y="${y * 10}" width="10" height="10"/>`);
      f++;
    }
  });
  arrows.forEach((a, i) => {
    const [x1, y1] = sqXY(a.from, flip), [x2, y2] = sqXY(a.to, flip);
    const cx1 = x1 * 10 + 5, cy1 = y1 * 10 + 5, cx2 = x2 * 10 + 5, cy2 = y2 * 10 + 5;
    const L = Math.hypot(cx2 - cx1, cy2 - cy1) || 1, ux = (cx2 - cx1) / L, uy = (cy2 - cy1) / L;
    const ex = cx2 - ux * 3.2, ey = cy2 - uy * 3.2;
    out.push(`<line x1="${cx1}" y1="${cy1}" x2="${ex}" y2="${ey}" stroke="${a.color}" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/>`);
    out.push(`<polygon points="${cx2},${cy2} ${ex - uy * 2.6},${ey + ux * 2.6} ${ex + uy * 2.6},${ey - ux * 2.6}" fill="${a.color}" opacity="0.9"/>`);
  });
  s.innerHTML = out.join('');
  return s;
}

/** 能力雷達：items = [{name, v(0~100 或 null)}] */
export function radar(items) {
  const n = items.length, R = 100, C = 170;
  const s = svg('0 0 340 270', 'radar', '能力雷達圖：' + items.map(i => `${i.name} ${i.v === null ? '資料不足' : i.v}`).join('、'));
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [C + Math.cos(a) * r, 135 + Math.sin(a) * r]; };
  const out = [];
  for (const k of [0.25, 0.5, 0.75, 1]) out.push(`<polygon points="${items.map((_, i) => pt(i, R * k).join(',')).join(' ')}" style="fill:none;stroke:var(--c-line)" stroke-width="1"/>`);
  items.forEach((_, i) => { const [x, y] = pt(i, R); out.push(`<line x1="${C}" y1="135" x2="${x}" y2="${y}" style="stroke:var(--c-line)" stroke-width="1"/>`); });
  // 及格線（50 分）
  out.push(`<polygon points="${items.map((_, i) => pt(i, R * 0.5).join(',')).join(' ')}" style="fill:none;stroke:var(--c-muted)" stroke-width="1" stroke-dasharray="3 3"/>`);
  out.push(`<polygon points="${items.map((it, i) => pt(i, R * (it.v ?? 50) / 100).join(',')).join(' ')}" fill="rgba(6,182,212,0.28)" stroke="#06b6d4" stroke-width="2"/>`);
  items.forEach((it, i) => {
    const [x, y] = pt(i, R * (it.v ?? 50) / 100);   // 資料不足的放在 50 分，不讓形狀凹進去
    if (it.v !== null) out.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="${it.v < 50 ? '#ef4444' : '#06b6d4'}"/>`);
    const [lx, ly] = pt(i, R + 22);
    const anchor = Math.abs(lx - C) < 8 ? 'middle' : lx > C ? 'start' : 'end';
    const dx = anchor === 'start' ? -6 : anchor === 'end' ? 6 : 0;
    out.push(`<text x="${lx + dx}" y="${ly}" text-anchor="${anchor}" font-size="12.5" font-weight="700" style="fill:${it.v !== null && it.v < 50 ? '#ef4444' : 'var(--c-text)'}">${it.name}</text>`);
    out.push(`<text x="${lx + dx}" y="${ly + 14}" text-anchor="${anchor}" font-size="11" style="fill:var(--c-muted)">${it.v === null ? '資料不足' : it.v}</text>`);
  });
  s.innerHTML = out.join('');
  return s;
}

/** 一盤棋你的勝率曲線（0～1），mark = 轉捩點那一步（ply） */
export function winCurve(curve, mark) {
  const s = svg('0 0 200 50', 'win-curve', '這盤你的勝率變化');
  s.setAttribute('preserveAspectRatio', 'none');
  const n = curve.length, x = i => (n > 1 ? i / (n - 1) * 200 : 0), y = v => 48 - v * 46;
  const pts = curve.map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean);
  const out = [`<line x1="0" y1="25" x2="200" y2="25" style="stroke:var(--c-line)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`];
  out.push(`<polygon points="0,48 ${pts.join(' ')} 200,48" fill="rgba(6,182,212,0.18)"/>`);
  out.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="#06b6d4" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`);
  if (mark !== undefined && curve[mark] !== null && curve[mark - 1] !== null) out.push(`<line x1="${x(mark)}" y1="${y(curve[mark - 1])}" x2="${x(mark)}" y2="${y(curve[mark])}" stroke="#ef4444" stroke-width="3" vector-effect="non-scaling-stroke"/>`);
  s.innerHTML = out.join('');
  return s;
}

/** 準確度趨勢：rows = [{acc, oppAcc, oc}]，依時間排好 */
export function trend(rows) {
  const W = 320, H = 130, P = 22, n = rows.length;
  const s = svg(`0 0 ${W} ${H}`, 'trend', '每盤準確度：青色是你，灰色是對手');
  const x = i => P + (n > 1 ? i / (n - 1) * (W - P - 8) : (W - P) / 2), y = v => 8 + (100 - v) / 60 * (H - 30);   // 顯示 40～100%
  const cl = v => Math.max(40, Math.min(100, v));
  const out = [];
  for (const v of [100, 80, 60, 40]) out.push(`<line x1="${P}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--c-line)" stroke-width="1"/><text x="${P - 4}" y="${y(v) + 4}" text-anchor="end" font-size="9" style="fill:var(--c-muted)">${v}</text>`);
  const line = (k, color, w) => { const p = rows.map((r, i) => (r[k] === null || r[k] === undefined ? null : `${x(i)},${y(cl(r[k]))}`)).filter(Boolean); if (p.length > 1) out.push(`<polyline points="${p.join(' ')}" fill="none" stroke="${color}" stroke-width="${w}"/>`); };
  line('oppAcc', '#94a3b8', 1.2);
  // 你的：移動平均（最近 5 盤）讓趨勢看得出來
  const ma = rows.map((_, i) => { const xs = rows.slice(Math.max(0, i - 4), i + 1).map(r => r.acc); return { acc: xs.reduce((a, b) => a + b, 0) / xs.length }; });
  if (n >= 5) { const p = ma.map((r, i) => `${x(i)},${y(cl(r.acc))}`); out.push(`<polyline points="${p.join(' ')}" fill="none" stroke="#06b6d4" stroke-width="2.6" opacity="0.55"/>`); }
  line('acc', '#06b6d4', 1.4);
  rows.forEach((r, i) => out.push(`<circle cx="${x(i)}" cy="${y(cl(r.acc))}" r="3.2" fill="${r.oc === 'win' ? '#22c55e' : r.oc === 'loss' ? '#ef4444' : '#94a3b8'}"/>`));
  out.push(`<text x="${P}" y="${H - 4}" font-size="9" style="fill:var(--c-muted)">← 比較早</text><text x="${W - 4}" y="${H - 4}" text-anchor="end" font-size="9" style="fill:var(--c-muted)">最近 →</text>`);
  s.innerHTML = out.join('');
  return s;
}

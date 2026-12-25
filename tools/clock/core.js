// 魔錶模型（跟 games/clock.html 的 #region core 同一份）
// 每一面 9 個小鐘，編號照九宮格：0 1 2／3 4 5／6 7 8。數字 0～11，0 就是 12 點。
// 針 0～3＝左上、右上、左下、右下。狀態 { f: 正面, b: 背面（翻過去看到的樣子）, p: 四根針從正面看有沒有凸起 }
const QUAD = [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]];   // 每根針旁邊的 4 個小鐘
const CORNER = [0, 2, 6, 8];                                             // 每根針（輪子）那一角的小鐘
const MIRP = [1, 0, 3, 2], MIRC = [2, 1, 0, 5, 4, 3, 8, 7, 6];           // 翻面之後左右對調
const m12 = v => ((v % 12) + 12) % 12;
const newClock = () => ({ f: Array(9).fill(0), b: Array(9).fill(0), p: [true, true, true, true] });
const cloneClock = s => ({ f: s.f.slice(), b: s.b.slice(), p: s.p.slice() });
// 從某一面看，四根針的樣子；另一面看到的剛好相反（這面凸起，那面就凹下去）
const pinsOf = (s, side) => side ? MIRP.map(i => !s.p[i]) : s.p.slice();
const setPins = (s, side, up) => { s.p = side ? MIRP.map(i => !up[i]) : up.slice(); };
// 從某一面看：凸起的針旁邊的小鐘全部一起動，角落那幾個會帶著另一面反方向走
function unionOf(up) { const u = new Set(); up.forEach((on, i) => { if (on) QUAD[i].forEach(d => u.add(d)); }); return u; }
function turnUp(s, side, k) {
    const up = pinsOf(s, side), a = side ? s.b : s.f, o = side ? s.f : s.b;
    unionOf(up).forEach(d => { a[d] = m12(a[d] + k); });
    up.forEach((on, i) => { if (on) o[MIRC[CORNER[i]]] = m12(o[MIRC[CORNER[i]]] - k); });
}
// 轉某一個輪子：它的針凸著就是轉這一面；針按下去的，其實是在轉另一面
function turnWheel(s, side, i, k) { if (pinsOf(s, side)[i]) turnUp(s, side, k); else turnUp(s, 1 - side, -k); }
const isSolved = s => s.f.every(v => !v) && s.b.every(v => !v);
const sameDials = (a, b) => a.f.every((v, i) => v === b.f[i]) && a.b.every((v, i) => v === b.b[i]);
const bitsOf = m => [0, 1, 2, 3].map(i => !!(m >> i & 1));
function applyStep(s, st, k = st.k) { setPins(s, st.side, bitsOf(st.up)); turnUp(s, st.side, k); return s; }

// ── 新手解法：每一步都是「中間去追一個小鐘」──
// up 是凸起的針（二進位：1 左上、2 右上、4 左下、8 右下），to 是要追的小鐘（'12'＝轉到 12 點）
const CROSS = [{ to: 7, up: 3 }, { to: 5, up: 5 }, { to: 1, up: 12 }, { to: 3, up: 10 }];
const CORNERS = [{ to: 0, up: 14 }, { to: 2, up: 13 }, { to: 8, up: 7 }, { to: 6, up: 11 }];
const METHOD = [
    ...CROSS.map(c => ({ part: 0, side: 0, ...c })),
    ...CROSS.map(c => ({ part: 1, side: 1, ...c })), { part: 1, side: 1, to: '12', up: 15 },
    ...CORNERS.map(c => ({ part: 2, side: 0, ...c })), { part: 2, side: 0, to: '12', up: 15 }
];
// 把任何狀態解成 14 步（k＝要轉幾格，−5～6；0 就是本來就對齊了，可以跳過）
function planClock(st) {
    const s = cloneClock(st);
    return METHOD.map(m => {
        const a = m.side ? s.b : s.f, d = m12((m.to === '12' ? 0 : a[m.to]) - a[4]), step = { ...m, k: d > 6 ? d - 12 : d };
        applyStep(s, step); return step;
    });
}

// ── 最少幾步：一步＝選一面、選哪幾根針凸起、轉幾格。順序不影響結果，所以可以用查表湊 ──
const MOVES = [];
for (const side of [0, 1]) for (let up = 1; up < 16; up++) MOVES.push({ side, up });
const vecOf = s => [...s.f, s.b[1], s.b[3], s.b[4], s.b[5], s.b[7]];      // 背面四個角跟著正面，只要記 14 個數字
const keyOf = v => v.reduce((a, x) => a * 12 + x, 0);                     // 12^14 < 2^53，一個數字就放得下
let T1 = null, T2 = null;
function buildTables() {      // T1：一步做得到的 330 種；T2：兩步做得到的約 5 萬種
    if (T2) return;
    T1 = new Map(); T2 = new Map();
    const one = [];
    MOVES.forEach(m => { for (let k = 1; k < 12; k++) { const v = vecOf(applyStep(newClock(), m, k)), e = { v, ms: [{ ...m, k: k > 6 ? k - 12 : k }] }; one.push(e); T1.set(keyOf(v), e); } });
    for (let i = 0; i < one.length; i++) for (let j = i + 1; j < one.length; j++) {
        if (one[i].ms[0].side === one[j].ms[0].side && one[i].ms[0].up === one[j].ms[0].up) continue;
        const v = one[i].v.map((x, n) => (x + one[j].v[n]) % 12), k = keyOf(v);
        if (!T2.has(k)) T2.set(k, { v, ms: [one[i].ms[0], one[j].ms[0]] });
    }
}
// 4 步以內的最少步解；超過 lim 步回傳 null
function minSolve(s, lim = 4) {
    buildTables();
    const need = vecOf(s).map(x => (12 - x) % 12), k = keyOf(need), left = e => need.map((x, i) => (x - e.v[i] + 12) % 12);
    if (!k) return [];
    if (T1.has(k)) return T1.get(k).ms;
    if (lim >= 2 && T2.has(k)) return T2.get(k).ms;
    for (const [n, T] of [[3, T1], [4, T2]]) if (lim >= n) for (const e of T.values()) { const r = T2.get(keyOf(left(e))); if (r) return [...e.ms, ...r.ms]; }
    return null;
}
// 剛好要 n 步的題目（一定比對過，不會有更短的解）
function makePuzzle(n, rnd = Math.random) {
    for (;;) {
        const s = newClock();
        for (let i = 0; i < n; i++) applyStep(s, MOVES[Math.floor(rnd() * MOVES.length)], 1 + Math.floor(rnd() * 11));
        const best = minSolve(s, n); if (best && best.length === n) { s.p = [true, true, true, true]; return { s, best }; }
    }
}
// 每日一題：日期（20261225）當亂數種子，每個人同一天拿到同一題；週一二 2 步、週三到週五 3 步、週末 4 步
const DAY_STEPS = [4, 2, 2, 3, 3, 3, 4];
function makeDaily(ymd, weekday) {
    let a = ymd >>> 0;
    const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { lv: DAY_STEPS[weekday], ...makePuzzle(DAY_STEPS[weekday], rnd) };
}
// 完整打亂：照比賽的記號，正面 9 個動作、翻面（y2）、背面 5 個動作
const WCA = [['UR', 2], ['DR', 8], ['DL', 4], ['UL', 1], ['U', 3], ['R', 10], ['D', 12], ['L', 5], ['ALL', 15]];
function makeScramble() {
    const s = newClock(), out = [], go = (side, [n, up]) => { const k = Math.floor(Math.random() * 12) - 5; applyStep(s, { side, up }, k); out.push(n + Math.abs(k) + (k < 0 ? '-' : '+')); };
    WCA.forEach(w => go(0, w)); out.push('y2'); WCA.slice(4).forEach(w => go(1, w));
    s.p = [true, true, true, true];
    return { s, text: out.join(' ') };
}

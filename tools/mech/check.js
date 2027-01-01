// 檢查機械推理（games/mech.html 的 #region core）每種題目的答案，用跟頁面不同的算法再算一次。
// 用法：node tools/mech/check.js（約 5 秒）
const fs = require('fs'), path = require('path');
const page = fs.readFileSync(path.join(__dirname, '../../games/mech.html'), 'utf8');
const core = page.slice(page.indexOf('// #region core'), page.indexOf('// #endregion'));
const M = new Function(core + '\nreturn { GEN, seeded, gearR, meshError, pulleyLayout, LINKS, BW, buildRun, U, TEETH, SIZE, TAU };')();
const N = +process.argv[2] || 1500, fails = {}, seen = {};
const bad = (k, m) => { (fails[k] = fails[k] || []).push(m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const val = (q, i) => parseFloat(q.opts[i]);

const TEST = {
    // 從座標重新找誰跟誰咬在一起，再用「鬆弛」的方式解轉速：解得出非零的就會轉，解不出就是卡住
    gear(q, b) {
        const g = q.gears, n = g.length, E = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(g[i].x - g[j].x, g[i].y - g[j].y), s = M.gearR(g[i].t) + M.gearR(g[j].t); if (near(d, s, 1e-6)) E.push([i, j]); else if (d < s + 10) b('沒咬合的兩個齒輪太近'); }
        if (E.length !== q.edges.length) b('咬合的數目不對');
        // 齒數 × 轉速在每條咬合上要相反：把每個齒輪塗成 +／−，全部 2^n 種都試
        let good = []; for (let m = 0; m < 1 << n; m++) { const s = i => m >> i & 1; if (E.every(([i, j]) => s(i) !== s(j))) good.push(m); }
        const ans = !good.length ? 2 : (() => { const m = good.find(m => (m >> q.from & 1) === (q.dir > 0 ? 1 : 0)); return m >> q.to & 1 ? 0 : 1; })();
        if (ans !== q.ans) b('答案不對');
        for (const [i, j] of q.edges) if (M.meshError(g[i], g[j]) > 0.06) b('齒沒有對準 ' + M.meshError(g[i], g[j]).toFixed(3));
        for (const o of g) if (o.x - M.gearR(o.t) < 2 || o.x + M.gearR(o.t) > 358 || o.y - M.gearR(o.t) < 2 || o.y + M.gearR(o.t) > 258) b('超出畫面');
    },
    ratio(q, b) {      // 一個齒一個齒地推
        const t = q.gears.map(g => g.t); let teeth = t[0] * q.N, turns;
        if (q.shaft) turns = teeth / t[1] * t[2] / t[3]; else turns = teeth / t[t.length - 1];
        if (!near(turns, val(q, q.ans))) b('圈數不對'); if (new Set(q.opts).size !== 4) b('選項重複');
        for (const [i, j] of q.edges) { const d = Math.hypot(q.gears[i].x - q.gears[j].x, q.gears[i].y - q.gears[j].y); if (!near(d, (t[i] + t[j]) * q.m / 2)) b('沒咬住'); if (M.meshError(q.gears[i], q.gears[j]) > 1e-6) b('齒沒有對準'); }
    },
    belt(q, b) {      // 皮帶每一點速度一樣：拿切點的速度向量來驗證
        q.belts.forEach(e => {
            const A = q.sh[e.a], B = q.sh[e.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), k = Math.acos((e.r1 + (e.x ? 1 : -1) * e.r2) / d);
            if (!(d > e.r1 + e.r2 + 4)) b('輪子太近');
            const a1 = th - k, a2 = e.x ? a1 + Math.PI : a1, v = (w, r, a) => [-w * r * Math.sin(a), w * r * Math.cos(a)], p = v(q.w[e.a], e.r1, a1), s = v(q.w[e.b], e.r2, a2);
            if (!near(p[0], s[0]) || !near(p[1], s[1])) b('皮帶兩端速度不一樣');
        });
        const v = q.w.map(Math.abs); if (q.fast ? v[q.ans] !== Math.max(...v) : (q.w[q.w.length - 1] > 0 ? 0 : 1) !== q.ans) b('答案不對');
    },
    lever(q, b) {      // 12 格全部試，只有一格平衡
        const ok = []; for (let p = -6; p <= 6; p++) if (p && !q.put.some(o => o.p === p) && q.put.reduce((a, o) => a + o.p * o.w, p * q.w) === 0) ok.push(p);
        if (ok.length !== 1 || ok[0] !== q.at) b('平衡的格子不是剛好一格');
    },
    relay(q, b) {      // 每根桿子真的繞支點轉一個小角度
        let y = q.d[0]; q.L.forEach((l, i) => { const k = y / (l.a - l.p); y = k * (l.b - l.p); if (!near(y, q.d[i + 1])) b('位移不對'); if (i && l.y === q.L[i - 1].y) b('高度一樣'); if (l.p < 15 || l.p > 345) b('支點超出畫面'); });
        if ((y < 0 ? 0 : 1) !== q.ans) b('答案不對');
    },
    pulley(q, b) {      // 繩子總長不變：箱子升高 1，照每一段的兩端算手要走多少
        const { X, tops, bots, low } = M.pulleyLayout(q.n, q.up), last = X.length - 1, len = (lift, hand) => X.reduce((a, _, i) => { const up = i === last && q.up ? hand : 0, dn = i === last && !q.up ? hand : 200 - lift; return a + Math.abs(dn - up); }, 0);
        const h0 = 100, L = len(0, h0); let lo = -300, hi = 300; const f = m => len(1, h0 + (q.up ? -m : m)) - L; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; f(m) > 0 === f(hi) > 0 ? hi = m : lo = m; }
        if (!near(lo, q.n, 1e-4)) b('拉的長度不對 ' + lo + ' ' + q.n);
        if (tops.length + bots.length !== X.length - 1) b('滑輪數不對'); if (low !== (q.n % 2 === 0)) b('繩頭位置不對');
        if (!near(val(q, q.ans), q.len ? q.h * lo : q.kg / lo, 1e-3)) b('答案不對'); if (new Set(q.opts).size !== 4) b('選項重複');
    },
    press(q, b) { const v = val(q, q.ans); if (new Set(q.opts).size !== 4) b('選項重複'); if (q.dist ? !near(q.a * q.d, q.b * v) : !near((q.hide === 'L' ? v : q.L) / q.a, (q.hide === 'R' ? v : q.R) / q.b)) b('答案不對'); },
    stack(q, b) {      // 每一層都算力矩：以下面那塊的左右兩角當支點，上面的重量不能把它翻過去
        const falls = q.cols.map(c => c.xs.some((x, i) => { const up = c.xs.slice(i + 1); return up.length && (up.reduce((a, u) => a + (u - (x + M.BW / 2)), 0) > 0 || up.reduce((a, u) => a + (u - (x - M.BW / 2)), 0) < 0); }));
        const want = q.odd === 'fall'; if (falls.filter(f => f === want).length !== 1 || falls[q.ans] !== want) b('答案不對');
    },
    link(q, b) {      // 走一圈，看到圓心的距離、有沒有轉整圈、是不是一直線
        const P = Array.from({ length: 360 }, (_, i) => M.LINKS[q.kind].f(i / 360 * M.TAU, q.pt).P); if (P.some(p => p.some(v => !isFinite(v) || v < 8 || v > 352))) b('算不出來或超出畫面');
        // 找最合的圓（解 x²+y²+Dx+Ey+F=0 的最小平方）
        const mx = P.reduce((a, p) => a + p[0], 0) / 360, my = P.reduce((a, p) => a + p[1], 0) / 360; let xx = 0, yy = 0, xy = 0, xz = 0, yz = 0, zz = 0;
        for (const p of P) { const x = p[0] - mx, y = p[1] - my, z = x * x + y * y; xx += x * x; yy += y * y; xy += x * y; xz += x * z; yz += y * z; zz += z; }
        const tr = xx + yy, det = xx * yy - xy * xy, small = (tr - Math.sqrt(Math.max(0, tr * tr - 4 * det))) / 2; let kind;
        if (small / tr < 1e-6) kind = 1; else {
            const cx = (xz * yy - yz * xy) / det / 2, cy = (yz * xx - xz * xy) / det / 2, R = P.map(p => Math.hypot(p[0] - mx - cx, p[1] - my - cy)), r = R.reduce((a, v) => a + v, 0) / 360, off = Math.max(...R.map(v => Math.abs(v - r))) / r;
            if (off < 1e-4) { const A = P.map(p => Math.floor((Math.atan2(p[1] - my - cy, p[0] - mx - cx) + Math.PI) / M.TAU * 12)); kind = new Set(A.filter(a => a < 12)).size === 12 ? 0 : 2; } else { kind = 3; if (Math.sqrt(small / (tr - small)) > 0.75) b('扁圈不夠扁，會跟圓搞混'); }
        }
        if (kind !== q.ans) b(`${q.kind}-${q.pt} 應該是 ${kind}`);
    },
    brace(q, b) {      // 剛性矩陣：秩 = 2 × 接點數 − 3 才是真的不會變形
        const id = (r, c) => r * (q.C + 1) + c, V = (q.R + 1) * (q.C + 1), rank = on => {
            const E = []; for (let r = 0; r <= q.R; r++) for (let c = 0; c <= q.C; c++) { if (c < q.C) E.push([id(r, c), id(r, c + 1), 1, 0]); if (r < q.R) E.push([id(r, c), id(r + 1, c), 0, 1]); } on.forEach(k => { const r = Math.floor(k / q.C), c = k % q.C; E.push([id(r, c), id(r + 1, c + 1), 1, 1]); });
            const A = E.map(([a, b2, x, y]) => { const v = new Array(2 * V).fill(0); v[2 * a] = -x; v[2 * a + 1] = -y; v[2 * b2] = x; v[2 * b2 + 1] = y; return v; }); let k = 0;
            for (let c = 0; c < 2 * V && k < A.length; c++) { let p = k; for (let i = k; i < A.length; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; if (Math.abs(A[p][c]) < 1e-9) continue; [A[k], A[p]] = [A[p], A[k]]; for (let i = k + 1; i < A.length; i++) { const f = A[i][c] / A[k][c]; if (f) for (let j = c; j < 2 * V; j++) A[i][j] -= f * A[k][j]; } k++; } return k;
        }, full = 2 * V - 3, free = [...Array(q.R * q.C).keys()].filter(c => !q.given.includes(c));
        if (rank([...q.given, ...q.sol]) !== full || q.sol.length !== q.need) b('解答會歪');
        const pick = (s, k) => k ? s.flatMap((x, i) => pick(s.slice(i + 1), k - 1).map(r => [x, ...r])) : [[]];
        for (const s of pick(free, q.need - 1)) if (rank([...q.given, ...s]) === full) b('少一根也可以');
        if (!pick(free, q.need).some(s => rank([...q.given, ...s]) < full)) q.easy = true;
        const on = [...q.given, ...pick(free, q.need)[0]], conn = new Set(braceG(q.R, q.C, on)).size === 1; if (conn !== (rank(on) === full)) b('判定跟剛性矩陣不一致');
    },
    water(q, b) {      // 一滴一滴倒：每杯高 1，水位到了最低的洞就從那裡流走
        const lv = q.cups.map(() => 0); for (let n = 0; n < 5000; n++) { let i = 0; for (;;) { const o = q.cups[i].out.filter(p => !p.block && lv[i] >= p.h - 1e-9).sort((a, c) => a.h - c.h)[0]; if (!o) break; i = o.to; } lv[i] += 0.01; if (lv[i] >= 1) { if (i !== q.ans) b('先滿的不是答案'); return; } } b('沒有杯子會滿');
    },
    build(q, b) {      // 解答真的接得起來、沒用超過；中級以上還要有「接得到但方向相反」的走法
        const r = M.buildRun(q, q.sol), use = s => Object.values(q.sol).filter(x => x === s).length; if (!r.ok) b('解答不對'); if (M.buildRun(q, {}).on) b('不用放就接好了'); if (use('S') > q.tray.S || use('L') > q.tray.L) b('用超過了');
        for (const [i, j] of r.edges) if (M.meshError(r.gears[i], r.gears[j]) > 1e-6) b('齒沒有對準');
        let wrong = 0; const put = {}, left = { ...q.tray }, go = i => { if (i === q.pegs.length) { const t = M.buildRun(q, put); if (t.on && !t.ok && !t.jam) wrong++; return; } go(i + 1); for (const s of 'SL') if (left[s]) { left[s]--; put[i] = s; if (!M.buildRun(q, put).clash) go(i + 1); delete put[i]; left[s]++; } }; if (q.ask.includes('不用全部') && (seen.b = (seen.b || 0) + 1) < 200) { go(0); if (!wrong) b('沒有方向相反的陷阱'); }
        if (q.pegs.some(p => p.x < 1 || p.x > 17 || p.y < 1 || p.y > 12)) b('釘子超出畫面');
    },
};
const braceG = new Function(core + '\nreturn braceGroups;')();
const t0 = Date.now();
for (const k in M.GEN) for (const lv of [1, 2, 3]) {
    const rnd = M.seeded(lv * 1000 + k.length), hist = {}, n = k === 'brace' ? N / 5 : N;
    for (let i = 0; i < n; i++) { let q; try { q = M.GEN[k](lv, rnd); TEST[k](q, m => bad(k + lv, m)); } catch (e) { bad(k + lv, e.message); continue; } if (q.opts) { hist[q.ans] = (hist[q.ans] || 0) + 1; if (!q.why) bad(k + lv, '沒有解說'); } }
    if (process.argv[3]) console.log(k, lv, JSON.stringify(hist));
}
const ks = Object.keys(fails); ks.forEach(k => console.log('✗', k, fails[k].length, '個，例如', [...new Set(fails[k])].slice(0, 3).join('／')));
console.log(ks.length ? '有錯' : `全部正確：12 種 × 3 難度，各 ${N} 題（鐵架 ${N / 5} 題），${((Date.now() - t0) / 1000).toFixed(1)} 秒`); process.exit(ks.length ? 1 : 0);

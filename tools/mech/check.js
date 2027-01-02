// 檢查機械推理（games/mech.html 的 #region core）每種題目的答案，用跟頁面不同的算法再算一次。
// 用法：node tools/mech/check.js（約 30 秒；後面可以加一個數字改題數）
const fs = require('fs'), path = require('path');
const page = fs.readFileSync(path.join(__dirname, '../../games/mech.html'), 'utf8');
const core = page.slice(page.indexOf('// #region core'), page.indexOf('// #endregion'));
const M = new Function(core + '\nreturn { GEN, seeded, gearR, meshError, pulleyLayout, LINKS, BW, buildRun, U, TEETH, SIZE, TAU, DRUM, BELT_R, curveGap, canJoin, bx, BL, BN, EYE, SOLID };')();
const N = +process.argv[2] || 1500, fails = {}, seen = {};
const bad = (k, m) => { (fails[k] = fails[k] || []).push(m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const val = (q, i) => parseFloat(q.opts[i]), sgn = (q, i) => (/[↻⬆]/.test(q.opts[i]) ? 1 : -1) * parseFloat(q.opts[i].slice(1));      // 魔王題的選項前面有方向
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const TEST = {
    // 從座標重新找誰跟誰咬在一起，再用「鬆弛」的方式解轉速：解得出非零的就會轉，解不出就是卡住
    gear(q, b) {
        const g = q.gears, n = g.length, E = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(g[i].x - g[j].x, g[i].y - g[j].y), s = M.gearR(g[i].t) + M.gearR(g[j].t); if (near(d, s, 1e-6)) E.push([i, j]); else if (d < s + 10) b('沒咬合的兩個齒輪太近'); }
        if (E.length !== q.edges.length) b('咬合的數目不對');
        if (q.count || q.free) {      // 從紅色開始塗兩種顏色；拿掉一個之後再塗一次
            const paint = cut => { const c = new Array(n).fill(0); c[q.from] = 1; for (let again = true; again;) { again = false; for (const [i, j] of E) if (i !== cut && j !== cut) { if (c[i] && c[i] === c[j]) return null; if (c[i] && !c[j]) { c[j] = -c[i]; again = true; } if (c[j] && !c[i]) { c[i] = -c[j]; again = true; } } } return c; };
            if (q.count) { const c = paint(-1); if (!c || c.includes(0)) b('不會全部轉'); else if (c.filter(v => v === q.dir).length !== val(q, q.ans)) b('個數不對'); if (q.opts.some(o => parseFloat(o) > n)) b('選項比齒輪還多'); }
            else { if (paint(-1)) b('本來就沒卡住'); const ok = g.map((_, k) => k !== q.from && k !== q.to && (paint(k) || [])[q.to] ? k : -1).filter(k => k >= 0); if (ok.length !== 1 || ok[0] !== q.ans) b('該拿掉的不是剛好一個'); if (q.w[q.to] === 0) b('藍色沒轉'); }
        } else {
        // 齒數 × 轉速在每條咬合上要相反：把每個齒輪塗成 +／−，全部 2^n 種都試
        let good = []; for (let m = 0; m < 1 << n; m++) { const s = i => m >> i & 1; if (E.every(([i, j]) => s(i) !== s(j))) good.push(m); }
        const ans = !good.length ? 2 : (() => { const m = good.find(m => (m >> q.from & 1) === (q.dir > 0 ? 1 : 0)); return m >> q.to & 1 ? 0 : 1; })();
        if (ans !== q.ans) b('答案不對');
        }
        for (const [i, j] of q.edges) if (M.meshError(g[i], g[j]) > (q.free ? 0.1 : 0.06)) b('齒沒有對準 ' + M.meshError(g[i], g[j]).toFixed(3));
        for (const o of g) if (o.x - M.gearR(o.t) < 2 || o.x + M.gearR(o.t) > 358 || o.y - M.gearR(o.t) < 2 || o.y + M.gearR(o.t) > 258) b('超出畫面');
    },
    ratio(q, b) {      // 一個齒一個齒地推
        const t = q.gears.map(g => g.t); let teeth = t[0] * q.N, turns;
        if (t.length > 3) { for (let i = 1; i < t.length - 1; i += 2) teeth = teeth / t[i] * t[i + 1]; turns = teeth / t[t.length - 1]; } else turns = teeth / t[t.length - 1];
        if (!near(turns, val(q, q.ans))) b('圈數不對'); q.edges.forEach(([i, j]) => { if (!near(t[i] * q.turns[i], -t[j] * q.turns[j])) b('動畫的圈數不對'); }); q.pairs.forEach(([i, j]) => { if (q.turns[i] !== q.turns[j] || q.gears[i].x !== q.gears[j].x) b('同軸沒有一起轉'); });
        for (const [i, j] of q.edges) { const d = Math.hypot(q.gears[i].x - q.gears[j].x, q.gears[i].y - q.gears[j].y); if (!near(d, (t[i] + t[j]) * q.m / 2)) b('沒咬住'); if (M.meshError(q.gears[i], q.gears[j]) > 1e-6) b('齒沒有對準'); }
    },
    belt(q, b) {      // 皮帶每一點速度一樣：拿切點的速度向量來驗證
        q.belts.forEach(e => {
            const A = q.sh[e.a], B = q.sh[e.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), k = Math.acos((e.r1 + (e.x ? 1 : -1) * e.r2) / d);
            if (!(d > e.r1 + e.r2 + 4)) b('輪子太近');
            const a1 = th - k, a2 = e.x ? a1 + Math.PI : a1, v = (w, r, a) => [-w * r * Math.sin(a), w * r * Math.cos(a)], p = v(q.w[e.a], e.r1, a1), s = v(q.w[e.b], e.r2, a2);
            if (!near(p[0], s[0]) || !near(p[1], s[1])) b('皮帶兩端速度不一樣');
        });
        const v = q.w.map(Math.abs); if (q.num) { const N = +q.ask.match(/<b>(\d+) 圈/)[1]; if (!near(q.w[3] * N, sgn(q, q.ans))) b('圈數不對'); } else if (q.fast ? v[q.ans] !== Math.max(...v) : (q.w[q.w.length - 1] > 0 ? 0 : 1) !== q.ans) b('答案不對');
    },
    lever(q, b) {      // 所有放法全部試：一箱的時候只有一格會平衡，兩箱的時候答案要真的會平衡、不能太好矇到
        const free = []; for (let p = -6; p <= 6; p++) if (p && !q.put.some(o => o.p === p)) free.push(p); const T = q.put.reduce((a, o) => a + o.p * o.w, 0), ways = []; for (const p of free) if (q.boxes.length === 1) { if (T + p * q.boxes[0] === 0) ways.push([p]); } else for (const r of free) if (r !== p && T + p * q.boxes[0] + r * q.boxes[1] === 0) ways.push([p, r]);
        if (!ways.some(w => w.join() === q.sol.join())) b('解答不會平衡'); if (ways.length > (q.boxes.length === 1 ? 1 : 3)) b('平衡的放法太多');
    },
    relay(q, b) {      // 每根桿子真的繞支點轉一個小角度
        let y = q.d[0]; q.L.forEach((l, i) => { const k = y / (l.a - l.p); y = k * (l.b - l.p); if (!near(y, q.d[i + 1])) b('位移不對'); if (i && l.y === q.L[i - 1].y) b('高度一樣'); if (l.p < 15 || l.p > 345) b('支點超出畫面'); });
        if (q.long) { if (!near(y / q.d[0] * q.ds[0], -sgn(q, q.ans)) || (q.ds[0] > 0) !== q.ask.includes('下壓')) b('答案不對'); q.L.forEach(l => { if (!near(Math.abs((l.b - l.p) / (l.a - l.p)), l.n / l.m)) b('長度的比不對'); }); } else if ((y < 0 ? 0 : 1) !== q.ans) b('答案不對');
    },
    pulley(q, b) {      // 繩子總長不變：箱子升高 1，照每一段的兩端算手要走多少
        if (q.chain) { let d = 1; for (let i = 0; i < q.chain; i++) { const len = (y, end) => y + Math.abs(y - end); let e = 0; while (len(500 - d, 300 - e) > len(500, 300) + 1e-9) e -= 0.5; while (len(500 - d, 300 - e) < len(500, 300) - 1e-9) e += 0.5; d = e; } if (!near(val(q, q.ans), q.len ? q.h * d : q.kg / d)) b('答案不對'); return; }      // 一條一條繩子找右端要升多少，長度才不變
        const { X, tops, bots, low } = M.pulleyLayout(q.n, q.up), last = X.length - 1, len = (lift, hand) => X.reduce((a, _, i) => { const up = i === last && q.up ? hand : 0, dn = i === last && !q.up ? hand : 200 - lift; return a + Math.abs(dn - up); }, 0);
        const h0 = 100, L = len(0, h0); let lo = -300, hi = 300; const f = m => len(1, h0 + (q.up ? -m : m)) - L; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; f(m) > 0 === f(hi) > 0 ? hi = m : lo = m; }
        if (!near(lo, q.n, 1e-4)) b('拉的長度不對 ' + lo + ' ' + q.n);
        if (tops.length + bots.length !== X.length - 1) b('滑輪數不對'); if (low !== (q.n % 2 === 0)) b('繩頭位置不對');
        if (!near(val(q, q.ans), q.len ? q.h * lo : q.kg / lo, 1e-3)) b('答案不對'); if (new Set(q.opts).size !== 4) b('選項重複');
    },
    press(q, b) { const v = val(q, q.ans); if (q.p) { const [a, m, c] = q.p; if (q.dist ? !near(a * q.d, m * v + c * v) : !(q.F.every((f, i) => near(f / q.p[i], q.F[0] / a)) && v === q.F[q.want] && new Set([q.want, q.know, q.third]).size === 3)) b('答案不對'); return; } if (new Set(q.opts).size !== 4) b('選項重複'); if (q.dist ? !near(q.a * q.d, q.b * v) : !near((q.hide === 'L' ? v : q.L) / q.a, (q.hide === 'R' ? v : q.R) / q.b)) b('答案不對'); },
    stack(q, b) {
        if (q.tree) return TREE(q, b);      // 每一層都算力矩：以下面那塊的左右兩角當支點，上面的重量不能把它翻過去
        const falls = q.cols.map(c => c.xs.some((x, i) => { const up = c.xs.slice(i + 1), m = e => up.reduce((a, u, j) => a + (u - e) * c.ws[i + 1 + j], 0); return up.length && (m(x + M.BW / 2) > 0 || m(x - M.BW / 2) < 0); }));
        const want = q.odd === 'fall'; if (falls.filter(f => f === want).length !== 1 || falls[q.ans] !== want) b('答案不對');
    },
    link(q, b) {      // 走一圈，看到圓心的距離、有沒有轉整圈、是不是一直線
        const J = Array.from({ length: 360 }, (_, i) => M.LINKS[q.kind].f(i / 360 * M.TAU, q.pt, q)), P = J.map(j => j.P); if (P.some(p => p.some(v => !isFinite(v) || v < 8 || v > 352))) b('算不出來或超出畫面');
        if (q.kind === 'four') {      // 每根桿子轉一圈長度都不能變；選項裡只有一條是真的軌跡
            for (const k of [j => dist(j.O, j.A), j => dist(j.A, j.S), j => dist(j.S, j.Q), j => dist(j.A, j.P), j => dist(j.S, j.P)]) { const v = J.map(k); if (Math.max(...v) - Math.min(...v) > 1e-6) b('桿子的長度變了'); } if (J.some((j, i) => dist(j.P, J[(i + 1) % 360].P) > 12)) b('軌跡跳了一下');
            q.curves.forEach((c, i) => { const me = c.every(p => P.some(r => dist(p, r) < 1)); if (me !== (i === q.ans)) b('曲線選項不對'); if (i !== q.ans && M.curveGap(c, P) < 0.04) b('有一條太像'); }); return;
        }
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
    brace(q, b) {
        if (q.rope) return ROPES(q, b);      // 剛性矩陣：秩 = 2 × 接點數 − 3 才是真的不會變形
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
        let wrong = 0; const put = {}, left = { ...q.tray }, go = i => { if (i === q.pegs.length) { const t = M.buildRun(q, put); if (t.on && !t.ok && !t.jam) wrong++; return; } go(i + 1); for (const s of 'SL') if (left[s]) { left[s]--; put[i] = s; if (!M.buildRun(q, put).clash) go(i + 1); delete put[i]; left[s]++; } }; const big = q.pegs.length > 8 ? 'B' : 'b'; if (q.ask.includes('不用全部') && (seen[big] = (seen[big] || 0) + 1) < (big === 'B' ? 60 : 200)) { go(0); if (!wrong) b('沒有方向相反的陷阱'); }
        if (q.pegs.some(p => p.x < 1 || p.x > 17 || p.y < 1 || p.y > 12)) b('釘子超出畫面');
    },
    planet(q, b) {      // 咬合的地方兩邊速度要一樣：太陽那點算出行星自轉多快，再看外圈那點對不對
        const { S, P, R, w } = q, arm = S + P, spin = (w.c * arm - w.s * S) / P; if (S + 2 * P !== R || (S + R) % 3) b('裝不進去'); if (!near(w.c * arm + spin * P, w.r * R)) b('外圈的速度對不上'); if (q.fix ? w[q.fix] !== 0 : w.r !== q.two) b('固定的那個在動');
        if (!near(sgn(q, q.ans), w[q.to])) b('答案不對'); const arr = 2 * Math.sin(Math.PI / 3) * arm; if (arr < 2 * P + 2.4) b('行星互相撞到');
    },
    combo(q, b) {      // 用接觸點的速度一個一個推；箱子看繩子離開輪子那一點往上還是往下
        const w = [q.dir], R = M.BELT_R, at = (c, x, y, v) => [-v * (y - c.y), v * (x - c.x)];
        q.links.forEach(l => {
            const A = q.g[l.a], B = q.g[l.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), ra = M.gearR(A.t, 4), rb = M.gearR(B.t, 4); let P, Q;
            if (l.kind === 'gear') { if (!near(d, ra + rb)) b('沒咬住'); if (M.meshError(A, B) > 1e-6) b('齒沒有對準'); P = Q = [A.x + dx / d * ra, A.y + dy / d * ra]; } else { if (d < ra + rb + 8) b('皮帶兩端的齒輪太近'); const th = Math.atan2(dy, dx) + (l.kind === 'cross' ? Math.acos(2 * R / d) : Math.PI / 2), o = l.kind === 'cross' ? -1 : 1; P = [A.x + R * Math.cos(th), A.y + R * Math.sin(th)]; Q = [B.x + o * R * Math.cos(th), B.y + o * R * Math.sin(th)]; }
            const v = at(A, ...P, w[l.a]), u = at(B, ...Q, 1), k = (v[0] * u[0] + v[1] * u[1]) / (u[0] ** 2 + u[1] ** 2); w[l.b] = k; if (!near(k, q.w[l.b])) b('轉速不對');
        });
        const up = q.load.map(o => at(q.g[o.i], o.x, q.g[o.i].y, w[o.i])[1] < 0), want = q.ask.includes('會往上'); if (up.filter(u => u === want).length !== 1 || up[q.ans] !== want) b('答案不對'); if (q.load.some((o, i) => o.x < 18 || o.x > 342 || (i && o.x - q.load[i - 1].x < 34))) b('箱子擠在一起');
    },
    mobile(q, b) {      // 每根桿子用底下所有箱子算力矩；再把答案換掉，就不會平衡
        const sum = o => o.arm ? sum(o.kids[0]) + sum(o.kids[1]) : o.w, bad = o => o.arm && (sum(o.kids[0]) * o.arm[0] !== sum(o.kids[1]) * o.arm[1] || bad(o.kids[0]) || bad(o.kids[1])); if (bad(q.root)) b('沒有平衡'); if (val(q, q.ans) !== q.want.w || q.known === q.want) b('答案不對'); q.leaf.forEach(l => { if (!(l.w >= 1) || l.w % 1) b('重量不是整數'); });
        const old = q.want.w; q.opts.forEach((_, i) => { if (i !== q.ans) { q.want.w = val(q, i); if (!bad(q.root)) b('別的答案也平衡'); } }); q.want.w = old; q.all.forEach(o => { if (o.x < 14 || o.x > 346) b('超出畫面'); });
    },
    truss(q, b) {      // 接點法：每個接點的力加起來是 0，未知數是桿子的力和支撐的力，直接解聯立
        const n = q.nodes.length, m = q.bars.length, A = Array.from({ length: 2 * n }, () => new Array(m + q.fix.length + 1).fill(0)); if (m + q.fix.length !== 2 * n) return b('桿子數不對');
        q.bars.forEach(([i, j], k) => { const d = dist(q.nodes[i], q.nodes[j]); for (const a of [0, 1]) { const c = (q.nodes[j][a] - q.nodes[i][a]) / d; A[2 * i + a][k] = c; A[2 * j + a][k] = -c; } }); q.fix.forEach((d, k) => { A[d][m + k] = 1; }); q.loads.forEach(i => { A[2 * i + 1][2 * n] = -(q.wt ? q.wt[q.loads.indexOf(i)] : 1); });
        for (let c = 0; c < 2 * n; c++) { let p = c; for (let i = c; i < 2 * n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; if (Math.abs(A[p][c]) < 1e-9) return b('架子會垮');[A[c], A[p]] = [A[p], A[c]]; for (let i = 0; i < 2 * n; i++) if (i !== c && A[i][c]) { const f = A[i][c] / A[c][c]; for (let j = c; j <= 2 * n; j++) A[i][j] -= f * A[c][j]; } }
        const F = q.bars.map((_, k) => A[k][2 * n] / A[k][k]), c = F.map(f => Math.abs(f) < 1e-7 ? 0 : Math.sign(f)); if (c.some((v, i) => v !== q.cls[i])) b('拉壓不對'); if (q.val || q.most) { if (F.some((f, i) => !near(f, q.F[i], 1e-5))) b('力的大小不對'); if (q.most) { if (F.some((f, i) => i !== q.ans && Math.abs(f) > Math.abs(F[q.ans]) * 0.9)) b('不是最用力的'); } else if (!near(F[q.me], (q.opts[q.ans][0] === '拉' ? 1 : -1) * parseFloat(q.opts[q.ans].slice(1)), 1e-6)) b('答案不對'); return; }
        if (q.me < 0 ? c.filter(v => !v).length !== val(q, q.ans) : [1, -1, 0][q.ans] !== c[q.me]) b('答案不對');
        if (q.me >= 0) { const [i, j] = q.bars[q.me], e = k => q.nodes[k].map((v, a) => v + q.u[2 * k + a] * 1e-6), g = dist(e(i), e(j)) - dist(q.nodes[i], q.nodes[j]); if (c[q.me] && Math.sign(g) !== c[q.me]) b('剪斷的動畫方向不對'); }
    },
    force(q, b) { return TEST.truss(q, b); },
    spare(q, b) {      // 用一般的高斯消去法重算「有沒有綁緊」；會晃的那幾種，再確認晃的時候每根桿子長度真的不變
        const n = q.nodes.length, row = ([i, j]) => { const v = new Array(2 * n).fill(0), x = q.nodes[j][0] - q.nodes[i][0], y = q.nodes[j][1] - q.nodes[i][1], d = Math.hypot(x, y); v[2 * i] = -x / d; v[2 * i + 1] = -y / d; v[2 * j] = x / d; v[2 * j + 1] = y / d; return v.slice(4); }, firm = E => { const r = rankOf(E.map(row)); return r === 2 * (n - 2); };
        q.picks.forEach((p, i) => { const E = q.kind === 'add' ? [...q.bars, p] : q.bars.filter((_, k) => k !== p), f = firm(E), mv = q.moves[i]; if (f !== !mv) b('穩不穩判斷錯'); if (mv) { if (E.some(([u, v]) => Math.abs((mv[v][0] - mv[u][0]) * (q.nodes[v][0] - q.nodes[u][0]) + (mv[v][1] - mv[u][1]) * (q.nodes[v][1] - q.nodes[u][1])) > 1e-5)) b('晃的時候桿子變長了'); if (mv[0].some(Boolean) || mv[1].some(Boolean)) b('釘住的點在動'); } if ((q.kind === 'keep' ? !f : f) !== (i === q.ans)) b('答案不對'); });
        if (q.nodes.some(p => p[0] < 20 || p[0] > 340 || p[1] < 30 || p[1] > 225) || q.nodes.some((p, i) => q.nodes.some((r, j) => j < i && dist(p, r) < 30))) b('接點太近或超出畫面');
    },
    bend(q, b) {      // 不切小段，直接寫出整條樑的公式（左邊出發，遇到一個力就多一項），解幾個未知數
        const F = q.load.map(l => [l.x, l.p]), L = M.BL, wl = q.wall.includes(0), wr = q.wall.includes(L), plus = (x, a, k) => x > a || (x === a && !k) ? (x - a) ** k : 0, U = [...(wl ? ['M0', 'V0'] : ['c0', 'c1']), ...q.sup.map((_, i) => 'R' + i), ...q.hinge.map((_, i) => 'T' + i)];
        const term = (u, x, d) => { const P = (n, f) => d > n ? 0 : x ** (n - d) * f; if (u === 'c0') return d ? 0 : 1; if (u === 'c1') return d === 0 ? x : d === 1 ? 1 : 0; if (u === 'M0') return [x * x / 2, x, 1, 0][d]; if (u === 'V0') return [x ** 3 / 6, x * x / 2, x, 1][d]; const k = +u.slice(1); if (u[0] === 'R') { const a = q.sup[k]; return [plus(x, a, 3) / 6, plus(x, a, 2) / 2, plus(x, a, 1), x >= a ? 1 : 0][d]; } const a = q.hinge[k]; return d ? d === 1 && x > a ? 1 : 0 : plus(x, a, 1); };
        const load = (x, d) => F.reduce((s, [a, p]) => s + p * [plus(x, a, 3) / 6, plus(x, a, 2) / 2, plus(x, a, 1), x >= a ? 1 : 0][d], 0), C = [...q.sup.map(x => [x, 0]), ...q.hinge.map(x => [x, 2]), ...(wr ? [[L, 0], [L, 1]] : [[L, 2], [L, 3]])], A = C.map(([x, d]) => [...U.map(u => term(u, x, d)), -load(x, d)]); if (A.length !== U.length) return b('未知數不對'); const X = solveSq(A); if (!X) return b('樑會垮');
        const at = (x, d) => U.reduce((s, u, i) => s + X[i] * term(u, x, d), 0) + load(x, d), y = q.y.map((_, i) => at(i / M.BN, 0)), m = Math.max(...y.map(Math.abs)); if (y.some((v, i) => Math.abs(v / m - q.y[i]) > 1e-5)) b('彎的樣子不對');
        if (q.snap) { const mo = q.pts.map(x => Math.abs(at(x, 2))); if (mo.some((v, i) => !near(v, q.m[i], 1e-4))) b('彎矩不對'); if (mo.some((v, i) => i !== q.ans && v > mo[q.ans] * 0.9)) b('最先斷的不是答案'); let all = 0; for (let x = 0; x <= L; x += 0.25) all = Math.max(all, Math.abs(at(x, 2))); if (all > mo[q.ans] + 1e-6) b('別的地方更彎'); }
        else q.curves.forEach((c, i) => { const d = Math.max(...c.map((v, k) => Math.abs(v - y[k] / m))); if (i === q.ans ? d > 1e-5 : d < 0.4) b('曲線選項不對'); });
    },
    bridge(q, b) {      // 參考答案：每根都接得起來、根數剛好，用接點法算力
        const E = q.sol.map(k => k.split('-').map(Number)), ids = [...new Set([...q.base, ...E.flat()])], at = new Map(ids.map((n, i) => [n, i])), m = ids.length - 2, P = ids.map(n => M.bx(q, n)); if (E.some(([u, v]) => !M.canJoin(q, u, v) || u >= v)) b('有接不起來的桿子'); if (E.length !== 2 * m || E.length > q.K) b('根數不對'); if (q.hang.some(n => !at.has(n) || q.rock.includes(n)) || q.base.some(n => q.rock.includes(n))) b('重物或支撐的位置不對');
        if (E.some(([u, v], i) => E.some(([r, t], j) => j < i && M.bx(q, u)[0] + M.bx(q, v)[0] === M.bx(q, r)[0] + M.bx(q, t)[0] && M.bx(q, u)[1] + M.bx(q, v)[1] === M.bx(q, r)[1] + M.bx(q, t)[1]))) b('兩根交叉');
        const A = Array.from({ length: 2 * m }, () => new Array(2 * m + 1).fill(0)); E.forEach(([u, v], k) => { const i = at.get(u), j = at.get(v), d = dist(P[i], P[j]); for (const a of [0, 1]) { const c = (P[j][a] - P[i][a]) / d; if (i > 1) A[2 * i - 4 + a][k] = c; if (j > 1) A[2 * j - 4 + a][k] = -c; } }); q.hang.forEach(n => { A[2 * at.get(n) - 3][2 * m] = -q.P; }); const F = solveSq(A); if (!F) return b('參考答案會晃'); if (q.lim && Math.max(...F.map(Math.abs)) > q.lim + 1e-6) b('參考答案會斷');
    },
    cubes(q, b) {      // 把積木放進三維陣列重算；看得到的程度用一小步一小步往眼睛走來確認
        const { nx, ny, H } = q, on = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < H && A[z][y][x], A = Array.from({ length: H }, () => Array.from({ length: ny }, () => new Array(nx).fill(0))), a = parseFloat(q.opts[q.ans]), all = nx * ny * H;
        if (q.kind === 'hole') { for (const l of A) for (const r of l) r.fill(1); const [f, r, t] = q.F; for (let i = 0; i < q.N; i++) { f.forEach(([x, z]) => { A[z][i][x] = 0; }); r.forEach(([y, z]) => { A[z][y][i] = 0; }); t.forEach(([x, y]) => { A[i][y][x] = 0; }); } } else q.C.forEach(([x, y, z]) => { A[z][y][x] = 1; });
        const lay = A.map(l => l.flat().reduce((x, y) => x + y, 0)), n = lay.reduce((x, y) => x + y, 0); if (n !== q.C.length || q.C.some(([x, y, z]) => !A[z][y][x])) b('畫的積木跟題目不一樣'); let ans = n, by = lay;
        if (q.kind === 'fill') { ans = all - n; by = lay.map(v => nx * ny - v); if (q.more.length !== ans) b('要補的積木不對'); } if (q.kind === 'paint') { by = lay.map(() => 0); for (let z = 0; z < H; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (A[z][y][x] && !on(x + 1, y, z) + !on(x - 1, y, z) + !on(x, y + 1, z) + !on(x, y - 1, z) + !on(x, y, z + 1) + !on(x, y, z - 1) === q.f) by[z]++; ans = by.reduce((x, y) => x + y, 0); }
        if (ans !== a) b('答案不對'); if (String(by) !== String(q.lay)) b('每一層的數字不對'); if (q.opts.some(o => !/^[1-9]\d* 塊$/.test(o))) b('選項不是正整數'); if (q.kind !== 'hole') CLEAR((x, y) => A.filter(l => l[y][x]).length, nx, ny, b);
    },
    views(q, b) {      // 一塊一塊投影；「最多、最少」用一排一排推的方法把所有疊法都算進去
        const shot = (h, s) => { const S = new Set(); h.forEach((n, i) => { const x = i % 3, y = (i - x) / 3; for (let z = 0; z < n; z++) S.add({ front: [x, z], back: [2 - x, z], right: [y, z], left: [2 - y, z], top: [x, y] }[s].join()); }); return Array.from({ length: 9 }, (_, i) => S.has([i % 3, Math.floor(i / 3)].join()) ? 1 : 0).join(''); }, same = (v, h, s) => v.on.join('') === shot(h, s), T = ['front', 'right', 'top'];
        if (q.kind === 'see') { q.picks.forEach((v, i) => { if (same(v, q.h, q.side) !== (i === q.ans)) b('答案不對'); }); return CLEAR((x, y) => q.h[y * 3 + x], 3, 3, b); }
        if (q.kind === 'pile') return q.picks.forEach((h, i) => { if (T.every((s, j) => same(q.views[j], h, s)) !== (i === q.ans)) b('答案不對'); CLEAR((x, y) => h[y * 3 + x], 3, 3, b); });
        if (!T.every((s, j) => same(q.views[j], q.h, s))) b('畫出來的例子跟三張圖不合'); const V = q.views, tall = (v, c) => [0, 1, 2].filter(r => v.on[r * 3 + c]).length, F = [0, 1, 2].map(c => tall(V[0], c)), G = [0, 1, 2].map(c => tall(V[1], c)); let S = new Map([[0, [0, 0]]]);
        for (let y = 0; y < 3; y++) { const N = new Map(); for (let k = 0; k < 64; k++) { const r = [k % 4, (k >> 2) % 4, k >> 4]; if (Math.max(...r) !== G[y] || r.some((v, x) => v > F[x] || (v > 0) !== !!V[2].on[y * 3 + x])) continue; const hit = r.reduce((m, v, x) => m | (v === F[x]) << x, 0), sum = r[0] + r[1] + r[2]; for (const [m, [lo, hi]] of S) { const o = N.get(m | hit) || [99, 0]; N.set(m | hit, [Math.min(o[0], lo + sum), Math.max(o[1], hi + sum)]); } } S = N; }
        const [lo, hi] = S.get(7), a = parseFloat(q.opts[q.ans]); if (a !== (q.want === 'min' ? lo : hi)) b('答案不對'); if (q.h.reduce((x, y) => x + y, 0) !== a) b('例子的塊數不對');
    },
    fold(q, b) {      // 反過來想：拿一個正方體在紙底下滾，滾到哪格，那一格就包住朝上的那一面，記下四個角是哪四個頂點
        const V = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]), stamp = P => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => P.findIndex(p => p[2] === 1 && p[0] === x && p[1] === y)), G = { '1,0': ([x, y, z]) => [-z, y, x], '-1,0': ([x, y, z]) => [z, y, -x], '0,1': ([x, y, z]) => [x, -z, y], '0,-1': ([x, y, z]) => [x, z, -y] };      // 左上、右上、右下、左下
        const wrap = cells => { const out = cells.map(() => null), go = (i, P) => { out[i] = stamp(P); for (const d in G) { const [dx, dy] = d.split(',').map(Number), j = cells.findIndex(c => c[0] === cells[i][0] + dx && c[1] === cells[i][1] + dy); if (j >= 0 && !out[j]) go(j, P.map(G[d])); } }; go(0, V); return out; }, side = s => s.slice().sort().join(''), good = cells => new Set(wrap(cells).map(side)).size === 6;
        if (q.kind === 'net') return q.picks.forEach((c, i) => { if (good(c) !== (q.good === (i === q.ans))) b('折不折得成判斷錯'); }); const S = wrap(q.cells); if (!good(q.cells)) return b('這張紙折不成');
        if (q.kind === 'opp') { const to = S.findIndex(s => s.every(v => !S[q.me].includes(v))); if (q.lab[to] !== q.opts[q.ans]) b('對面不對'); return; }
        if (q.kind === 'edge') { const two = e => { const s = S[e.i], k = { '1,0': [1, 2], '-1,0': [0, 3], '0,1': [0, 1], '0,-1': [2, 3] }[e.d.join()]; return k.map(i => s[i]).sort().join(); }; q.list.forEach((e, i) => { if ((two(e) === two(q.red)) !== (i === q.ans)) b('黏在一起的邊不對'); }); return; }
        const W = []; for (const a of [0, 1, 2]) for (const c of [0, 1, 2]) if (a !== c) for (let g = 0; g < 4; g++) { const d = 3 - a - c, s = g & 1 ? 1 : -1, t = g & 2 ? 1 : -1, u = ((c - a + 3) % 3 === 1 ? 1 : -1) * s * t; W.push(p => { const o = [0, 0, 0]; o[a] = s * p[0]; o[c] = t * p[1]; o[d] = u * p[2]; return o.join(); }); }      // 24 種擺法
        const FACE = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]], can = L => W.some(w => L.every((f, k) => { const [n, r, u] = FACE[k], sq = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => n.map((v, i) => v + r[i] * x + u[i] * y).join()), i = q.sign.findIndex(s => s.k === f.s.k), at = S[i].map(v => w(V[v])); return [0, 1, 2, 3].some(t => t % f.s.turn === 0 && at.every((p, j) => p === sq[(j + f.o + t) % 4])); })); q.picks.forEach((p, i) => { if (can(p.L) !== ((i === q.ans) !== q.not)) b('盒子的圖案不對'); });
    },
    dice(q, b) {      // 只記上、下、前、後、左、右六個數字，滾一次換一次
        const at = (R, d) => { const p = [[1, [0, 0, 1]], [6, [0, 0, -1]], [2, [0, -1, 0]], [5, [0, 1, 0]], [3, [1, 0, 0]], [4, [-1, 0, 0]]].find(([, n]) => R.every((r, i) => Math.abs(r[0] * n[0] + r[1] * n[1] + r[2] * n[2] - d[i]) < 1e-9)); return p[0]; }; let [u, f, r] = [[0, 0, 1], [0, -1, 0], [1, 0, 0]].map(d => at(q.Rs[0], d)), sum = 0, hand = { 1: [2, 3], 2: [3, 1], 3: [1, 2] }, x = q.path[0]; if (hand[u] && f === hand[u][0] && r !== hand[u][1]) b('骰子左右相反');
        q.go.forEach((d, i) => { [u, f, r] = { E: [7 - r, f, u], W: [r, f, 7 - u], N: [f, 7 - u, r], S: [7 - f, u, r] }[d]; sum += 7 - u; if (u !== q.tops[i + 1]) b('中間的點數不對'); const y = q.path[i + 1]; if (Math.abs(y[0] - x[0]) + Math.abs(y[1] - x[1]) !== 1 || y[0] < 0 || y[1] < 0 || y[0] >= q.BW || y[1] >= q.BH) b('路線不對'); x = y; }); if (new Set(q.path.map(String)).size !== q.path.length) b('路線重複'); if (parseFloat(q.opts[q.ans]) !== { top: u, front: f, right: r, sum }[q.want]) b('答案不對');
    },
    turn(q, b) {      // 從原本的樣子開始，一直往兩個方向轉 90°，把所有擺法收集起來
        const key = C => { const m = [0, 1, 2].map(i => Math.min(...C.map(c => c[i]))); return C.map(c => c.map((v, i) => v - m[i]).join('')).sort().join(' '); }, all = C => { const S = new Map(), go = D => { const k = key(D); if (S.has(k)) return; S.set(k, D); go(D.map(([x, y, z]) => [-y, x, z])); go(D.map(([x, y, z]) => [x, -z, y])); }; go(C); return S; }, near = C => { const S = new Set(C.map(String)), go = c => { if (!S.delete(String(c))) return; for (const i of [0, 1, 2]) for (const d of [-1, 1]) go(c.map((v, j) => v + (i === j ? d : 0))); }; go(C[0]); return !S.size; };
        if (q.picks.some(p => p.C.length !== q.C.length || !near(p.C))) b('選項塊數不同或斷開'); const me = all(q.C); q.picks.forEach((p, i) => { if (me.has(key(p.C)) !== (i === q.ans)) b('答案不對'); if (!me.has(key(p.C)) && q.picks.some((r, j) => j < i && all(r.C).has(key(p.C)))) b('選項重複'); });
        if (q.kind === 'fill') { const [X, Y, Z] = q.box, A = new Set(q.A.map(String)); if (q.A.length + q.C.length !== X * Y * Z || q.C.some(c => A.has(String(c)))) b('缺口不對'); const mine = all(q.A); q.picks.forEach((p, i) => { if (i === q.ans) return; for (const D of all(p.C).values()) { const m = [0, 1, 2].map(j => Math.min(...D.map(c => c[j]))), s = [0, 1, 2].map(j => Math.max(...D.map(c => c[j])) - m[j]); for (let x = 0; x + s[0] < X; x++) for (let y = 0; y + s[1] < Y; y++) for (let z = 0; z + s[2] < Z; z++) { const on = new Set(D.map(c => [c[0] - m[0] + x, c[1] - m[1] + y, c[2] - m[2] + z].join())), rest = []; for (let k = 0; k < X * Y * Z; k++) { const c = [k % X, Math.floor(k / X) % Y, Math.floor(k / X / Y)]; if (!on.has(c.join())) rest.push(c); } if (mine.has(key(rest))) return b('錯的選項換個放法也補得滿'); } } }); }
    },
    slice(q, b) {      // 在刀面上撒格子點，數有幾個落在立體裡面，跟切面的面積比；邊數從「刀子真的劃過幾個面」算
        const S = M.SOLID[q.s], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], sub = (a, c) => a.map((v, i) => v - c[i]), X3 = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], HS = S.F.map(f => { const n = X3(sub(S.P[f[1]], S.P[f[0]]), sub(S.P[f[2]], S.P[f[1]])); return [n, dot(n, S.P[f[0]])]; }), P = q.X.P, area = F => Math.abs(F.reduce((s, p, i) => { const r = F[(i + 1) % F.length]; return s + p[0] * r[1] - p[1] * r[0]; }, 0)) / 2, edge = F => F.map((p, i) => dist(p, F[(i + 1) % F.length]));
        if ([...P, ...q.pts].some(p => Math.abs(dot(p, q.n) - q.d) > 1e-6)) b('點不在刀面上'); if (P.some(p => HS.some(([n, d]) => dot(p, n) > d + 1e-6) || !HS.some(([n, d]) => Math.abs(dot(p, n) - d) < 1e-6))) b('切面的角不在表面');
        const e1 = (v => v.map(x => x / Math.hypot(...v)))(X3(q.n, Math.abs(q.n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), e2 = X3(q.n, e1), st = 0.06; let hit = 0; for (let x = -2.1 + 0.01; x < 2.1; x += st) for (let y = -2.1 + 0.013; y < 2.1; y += st) { const p = [0, 1, 2].map(i => q.n[i] * q.d + e1[i] * x + e2[i] * y); if (HS.every(([n, d]) => dot(p, n) <= d)) hit++; } const a = area(q.X.flat); if (Math.abs(hit * st * st - a) > 0.05 * a + 0.05) b('切面的大小不對 ' + a.toFixed(2) + ' ' + (hit * st * st).toFixed(2));
        if (!q.line) { const sg = S.P.map(p => { const v = dot(p, q.n) - q.d; return Math.abs(v) < 1e-9 ? 0 : Math.sign(v); }), cut = f => f.some(i => sg[i] > 0) && f.some(i => sg[i] < 0); let m = S.F.filter(cut).length; S.F.forEach((f, k) => f.forEach((v, i) => { const w = f[(i + 1) % f.length]; if (!sg[v] && !sg[w] && !cut(f)) { const o = S.F.find((g, j) => j !== k && g.includes(v) && g.includes(w)); if (!cut(o) && v < w) m++; } })); if (m !== P.length) b('邊數不對'); if (q.kind === 'name' && q.opts[q.ans] !== ['三角形', '四邊形', '五邊形', '六邊形'][m - 3]) b('答案不對'); if (q.pts.length !== 3) b('沒有三個點'); }
        if (q.curves) { const sig = F => { const A = Math.sqrt(area(F)); let D = 0, lo = 9; F.forEach(p => F.forEach(r => { D = Math.max(D, dist(p, r)); })); F.forEach((p, k) => { const r = F[(k + 1) % F.length], l = dist(p, r); lo = Math.min(lo, Math.max(...F.map(x => Math.abs((r[0] - p[0]) * (x[1] - p[1]) - (r[1] - p[1]) * (x[0] - p[0])) / l))); }); const c = [0, 1].map(k => F.reduce((v, p) => v + p[k], 0) / F.length), far = F.map(p => dist(p, c) / A).sort((x, y) => x - y); return [edge(F).reduce((x, y) => x + y, 0) / A, D / A, lo / A, far[0], far[far.length - 1], edge(F).reduce((x, y) => Math.max(x, y), 0) / A]; }, me = sig(q.X.flat); q.curves.forEach((F, i) => { const g = Math.max(...sig(F).map((v, j) => Math.abs(v - me[j]))); if (i === q.ans ? g > 1e-6 : g < 0.02) b('形狀選項不對或太像'); }); }
    },
};
// 每一直條的頂面（空的是地板）要看得到：從頂面 49 個點一小步一小步往眼睛走，路上沒有碰到積木
function CLEAR(h, nx, ny, b) { const v = M.EYE[2]; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let see = 0; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { let p = [x + i / 8, y + j / 8, h(x, y)], ok = true; while (ok && p[2] < 5) { p = p.map((c, k) => c + v[k] * 0.06); const a = Math.floor(p[0]), c = Math.floor(p[1]); if (a >= 0 && c >= 0 && a < nx && c < ny && p[2] < h(a, c) - 0.03) ok = false; } if (ok) see++; } if (see < 9) return b('有一格被擋住，看不出來有幾塊'); } }
function TREE(q, b) {      // 從最上面往下傳：每一塊把自己和上面的重量，從一個點壓到下面那塊；那個點要在碰到的範圍裡
    const T = q.tree, mid = i => (T[i].l + T[i].r) / 2, stands = w => { let ok = true; const push = i => { let f = i === q.me ? w : T[i].w, m = f * mid(i); T.forEach((c, j) => { if (c.on === i) { const [g, x] = push(j); f += g; m += g * x; } }); const p = T[i].on < 0 ? T[i] : T[T[i].on], x = m / f; if (x < Math.max(T[i].l, p.l) - 1e-9 || x > Math.min(T[i].r, p.r) + 1e-9) ok = false; return [f, x]; }; push(0); return ok; };
    const ok = []; for (let w = 1; w <= 60; w++) if (stands(w)) ok.push(w); const a = parseFloat(q.opts[q.ans]); if ((q.want === 'max' ? ok[ok.length - 1] : ok[0]) !== a) b('答案不對'); if (stands(q.over)) b('多 1 公斤沒有倒');
    T.forEach((c, i) => { if (c.on >= 0 && (T[c.on].y !== c.y - 1 || Math.min(c.r, T[c.on].r) - Math.max(c.l, T[c.on].l) < 1)) b('沒有疊在一起'); T.forEach((d, j) => { if (j !== i && j !== c.on && d.y === c.y - 1 && Math.min(c.r, d.r) > Math.max(c.l, d.l)) b('一塊壓到兩塊'); if (j < i && d.y === c.y && Math.min(c.r, d.r) > Math.max(c.l, d.l)) b('積木疊在一起'); }); if (c.l < -13 || c.r > 13) b('超出畫面'); });
}
function ROPES(q, b) {      // 每一排歪 0 或 1，全部的組合都試：只要有一種不是全部一樣、又沒有繩子要變長，就會歪
    const n = q.R + q.C, len = (v, on) => { const c = v >> 1, r = Math.floor(c / q.C), k = c % q.C, t = 0.1, a = (on >> r & 1) * t, h = (on >> (q.R + k) & 1) * t, D = [-Math.sin(a), Math.cos(a)], R = [Math.cos(h), Math.sin(h)]; return v % 2 ? dist(R, D) : Math.hypot(R[0] + D[0], R[1] + D[1]); }, moves = put => { for (let s = 1; s < (1 << n) - 1; s++) if (put.every(v => len(v, s) < Math.SQRT2 + 1e-9)) return true; return false; };
    if (moves([...q.given, ...q.sol])) b('解答會歪'); q.sol.forEach(v => { if (!moves([...q.given, ...q.sol.filter(x => x !== v)])) b('少一條也可以'); }); if (new Set([...q.given, ...q.sol].map(v => v >> 1)).size !== 2 * q.R) b('同一格綁了兩條');
}
function rankOf(A) { A = A.map(r => r.slice()); let k = 0; for (let c = 0; A.length && c < A[0].length && k < A.length; c++) { let p = k; for (let i = k; i < A.length; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; if (Math.abs(A[p][c]) < 1e-7) continue;[A[k], A[p]] = [A[p], A[k]]; for (let i = k + 1; i < A.length; i++) { const f = A[i][c] / A[k][c]; if (f) for (let j = c; j < A[i].length; j++) A[i][j] -= f * A[k][j]; } k++; } return k; }
function solveSq(A) { const n = A.length; for (let c = 0; c < n; c++) { let p = c; for (let i = c; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; if (Math.abs(A[p][c]) < 1e-8) return null;[A[c], A[p]] = [A[p], A[c]]; for (let i = 0; i < n; i++) if (i !== c && A[i][c]) { const f = A[i][c] / A[c][c]; for (let j = c; j <= n; j++) A[i][j] -= f * A[c][j]; } } return A.map((r, i) => r[n] / r[i]); }
const braceG = new Function(core + '\nreturn braceGroups;')();
const t0 = Date.now(), ONE = process.env.MECH_LV;
if (!ONE) {      // 四個難度各開一個程序一起跑
    Promise.all([1, 2, 3, 4, 5].map(lv => new Promise(ok => require('child_process').spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, MECH_LV: lv }, stdio: 'inherit' }).on('close', ok)))).then(c => { const bad = c.some(x => x); console.log(bad ? '有錯' : `全部正確：26 種 × 4 難度＋13 種地獄，各 ${N} 題（轉方向、切一刀 ${N / 3} 題，鐵架和搭橋 ${N / 5} 題，魔王鐵架 ${N / 50} 題），${((Date.now() - t0) / 1000).toFixed(1)} 秒`); process.exit(bad ? 1 : 0); });
} else {
for (const k in M.GEN) for (const lv of [+ONE]) {
    if (lv === 5 && !['force', 'spare', 'bend', 'bridge', 'truss', 'stack', 'brace', 'cubes', 'views', 'fold', 'dice', 'turn', 'slice'].includes(k)) continue;
    const rnd = M.seeded(lv * 1000 + k.length), hist = {}, n = k === 'brace' ? lv === 4 ? N / 50 : N / 5 : k === 'bridge' ? N / 5 : ['turn', 'slice'].includes(k) ? N / 3 : N;
    for (let i = 0; i < n; i++) { let q; try { q = M.GEN[k](lv, rnd); TEST[k](q, m => bad(k + lv, m)); } catch (e) { bad(k + lv, e.message); continue; } if (q.opts) { hist[q.ans] = (hist[q.ans] || 0) + 1; if (!q.why) bad(k + lv, '沒有解說'); if (new Set(q.opts).size !== q.opts.length || !(q.ans in q.opts)) bad(k + lv, '選項重複'); } }
    if (process.argv[3]) console.log(k, lv, JSON.stringify(hist));
}
const ks = Object.keys(fails); ks.forEach(k => console.log('✗', k, fails[k].length, '個，例如', [...new Set(fails[k])].slice(0, 3).join('／')));
process.exit(ks.length ? 1 : 0);
}

// 檢查魔錶模型和解法：node tools/clock/check.js（約 10 秒）
const fs = require('fs'), path = require('path');
const page = fs.readFileSync(path.join(__dirname, '../../games/clock.html'), 'utf8'), a = page.indexOf('// #region core');
const inPage = page.slice(page.indexOf('\n', a) + 1, page.indexOf('// #endregion', a)).split('\n').map(l => l.replace(/^ {4}/, '')).join('\n').trim();
const core = fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8').trim();
const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
ok(inPage === core, '頁面的 core 跟 tools/clock/core.js 不一樣');
eval(core + `;
const rnd = n => Math.floor(Math.random() * n);
const rndState = () => { const s = newClock(); s.f = s.f.map(() => rnd(12)); s.b = s.b.map(() => rnd(12)); CORNER.forEach(c => { s.b[MIRC[c]] = m12(-s.f[c]); }); s.p = s.p.map(() => !!rnd(2)); return s; };
// 角落永遠互相對應；翻過去看再轉，跟從這面看一樣；動作順序對調結果相同
for (let i = 0; i < 4000; i++) {
    const s = rndState(), t = cloneClock(s), k = rnd(12), w = rnd(4), sd = rnd(2);
    turnWheel(s, sd, w, k); ok(CORNER.every(c => m12(s.f[c] + s.b[MIRC[c]]) === 0), '角落沒有互相對應');
    turnWheel(t, 1 - sd, MIRP[w], -k); ok(sameDials(s, t), '兩面看同一個輪子結果不同');
    const x = rndState(), y = cloneClock(x), m = MOVES[rnd(30)], n = MOVES[rnd(30)]; applyStep(applyStep(x, m, 3), n, 5); applyStep(applyStep(y, n, 5), m, 3); ok(sameDials(x, y), '順序會影響結果');
}
// 新手解法：任何狀態 14 步以內一定解完，而且每一步都不會弄亂前面做好的
let sum = 0, mx = 0;
for (let i = 0; i < 20000; i++) {
    const s = rndState(), plan = planClock(s); let n = 0;
    plan.forEach((st, j) => {
        applyStep(s, st); if (st.k) n++;
        const A = st.side ? s.b : s.f;
        if (j < 4) ok(CROSS.slice(0, j + 1).every(c => s.f[c.to] === s.f[4]), '正面十字散掉');
        else if (j < 8) ok(CROSS.slice(0, j - 3).every(c => s.b[c.to] === s.b[4]), '背面十字散掉');
        if (j >= 4) ok([1, 3, 5, 7].every(d => s.f[d] === s.f[4]), '正面十字被弄亂');
        if (j >= 8) ok([1, 3, 4, 5, 7].every(d => s.b[d] === 0), '背面十字沒在 12');
        if (j >= 9 && j < 13) ok(CORNERS.slice(0, j - 8).every(c => s.f[c.to] === s.f[4]), '角落散掉');
    });
    ok(isSolved(s), '沒解完'); sum += n; mx = Math.max(mx, n);
}
// 打亂用的 14 個動作互相獨立（每種狀態剛好一種組合）：行列式跟 12 互質
const rows = [...WCA.map(w => [0, w[1]]), ...WCA.slice(4).map(w => [1, w[1]])].map(([side, up]) => vecOf(applyStep(newClock(), { side, up }, 1)).map(v => v === 11 ? -1 : v));
const det = M => { M = M.map(r => r.map(BigInt)); let d = 1n, sg = 1n, prev = 1n; const n = M.length; for (let c = 0; c < n - 1; c++) { let p = c; while (p < n && !M[p][c]) p++; if (p === n) return 0n; if (p !== c) { [M[p], M[c]] = [M[c], M[p]]; sg = -sg; } for (let r = c + 1; r < n; r++) for (let q = c + 1; q < n; q++) M[r][q] = (M[r][q] * M[c][c] - M[r][c] * M[c][q]) / prev; prev = M[c][c]; } return sg * M[n - 1][n - 1]; };
const d = det(rows), dm = det(METHOD.map(m => vecOf(applyStep(newClock(), m, 1)).map(v => v === 11 ? -1 : v)));
ok(d % 2n && d % 3n, '打亂動作不獨立 ' + d); ok(dm % 2n && dm % 3n, '解法動作不獨立 ' + dm);
// 最少步：查表的結果真的解得開；1、2 步的題目用整顆魔錶暴力試過，沒有更短的
const t0 = Date.now(); buildTables(); const tb = Date.now() - t0;
for (let n = 1; n <= 4; n++) for (let i = 0; i < (n < 4 ? 60 : 25); i++) {
    const { s, best } = makePuzzle(n); ok(best.length === n, '步數不對'); const c = cloneClock(s); best.forEach(m => applyStep(c, m)); ok(isSolved(c), '最少步解沒解開');
    if (n === 2) ok(!MOVES.some(m => { for (let k = 1; k < 12; k++) if (isSolved(applyStep(cloneClock(s), m, k))) return true; }), '2 步題其實 1 步就好');
    if (n === 3 && i < 6) ok(!MOVES.some(m => { for (let k = 1; k < 12; k++) { const a = applyStep(cloneClock(s), m, k); if (MOVES.some(q => { for (let j = 1; j < 12; j++) if (isSolved(applyStep(cloneClock(a), q, j))) return true; })) return true; } }), '3 步題其實 2 步就好');
}
// 每日一題：同一天每次都一樣、步數照星期幾、一年裡不會一直重複
const seen = new Set();
for (let i = 0; i < 60; i++) {
    const d = new Date(2026, 11, 25 + i * 6), ymd = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), x = makeDaily(ymd, d.getDay()), y = makeDaily(ymd, d.getDay());
    ok(JSON.stringify(x) === JSON.stringify(y), '同一天的題目不一樣 ' + ymd); ok(x.lv === DAY_STEPS[d.getDay()] && x.best.length === x.lv, '每日一題步數不對 ' + ymd); seen.add(JSON.stringify(x.s));
}
ok(seen.size > 57, '每日一題重複太多 ' + seen.size);
console.log('新手解法平均', (sum / 20000).toFixed(2), '步，最多', mx, '步；行列式', String(d), String(dm), '；T1', T1.size, 'T2', T2.size, '建表', tb, 'ms；狀態數', String(12n ** 14n));
`);
console.log(bad.length ? 'FAIL ' + [...new Set(bad)].join('；') : 'OK');
process.exit(bad.length ? 1 : 0);

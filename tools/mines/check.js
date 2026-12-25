// 檢查踩地雷的出題與推理：node tools/mines/check.js（約 20 秒，四件事同時跑）
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const core = fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8').trim(), bad = [], ok = (c, m) => { if (!c) bad.push(m); };
if (isMainThread) {
    const page = fs.readFileSync(path.join(__dirname, '../../games/minesweeper.html'), 'utf8'), a = page.indexOf('// #region core');
    ok(page.slice(page.indexOf('\n', a) + 1, page.indexOf('// #endregion', a)).split('\n').map(l => l.replace(/^ {4}/, '')).join('\n').trim() === core, '頁面的 core 跟 tools/mines/core.js 不一樣');
    let left = 4; const T = Date.now();
    for (const job of [0, 1, 2, 3]) new Worker(__filename, { workerData: job }).on('message', m => { bad.push(...m.bad); console.log(m.text); }).on('error', e => bad.push(String(e))).on('exit', () => { if (--left) return; console.log(((Date.now() - T) / 1000).toFixed(0) + ' 秒', bad.length ? 'FAIL ' + [...new Set(bad)].slice(0, 8).join('；') : 'OK'); process.exit(bad.length ? 1 : 0); });
} else eval(core + `;
let text = '';
if (workerData < 3) {      // 每種難度：題號做得出同一盤；亂開安全的格子玩到一半，一定還推得出下一步，而且推出來的都對
    const lv = workerData, L = LEVELS[lv], nb = neighbors(L.W, L.H), want = [300, 200, 50][lv]; let steps = 0, n = 0, seed = 1 + lv * 1000, long = 0;
    for (; n < want; seed++) {
        const b = tryBoard(lv, seed); if (!b) continue; n++; const again = tryBoard(lv, seed), mines = b.num.filter(v => v < 0).length;
        ok(again && again.num.join() === b.num.join() && again.start === b.start, '同一個題號做出不同的盤面'); ok(mines === L.M && b.num[b.start] === 0, '雷數或起點不對');
        ok(b.num.every((v, i) => v < 0 || v === nb[i].filter(j => b.num[j] < 0).length), '數字不對'); ok(lv === 0 ? !b.used[2] && !b.used[3] : b.used[lv + 1] > 0, '難度不對');
        const kn = new Int8Array(L.W * L.H); openFrom(b.start, b.num, kn, nb);
        for (;;) {
            if (b.num.every((v, i) => v < 0 || kn[i] === OPEN)) break; const d = deduce(b.num, kn, L.W, L.H, L.M, 3, true); steps++;
            if (!d || (!d.safe.length && !d.mine.length)) { ok(false, L.name + ' 玩到一半推不出來 ' + seed); break; }
            if (!d.safe.every(i => b.num[i] >= 0 && !kn[i]) || !d.mine.every(i => b.num[i] < 0 && !kn[i])) { ok(false, L.name + ' 推錯了 ' + seed + ' ' + d.kind); break; }
            if (d.kind === 'suppose') long = Math.max(long, d.chain.length);
            d.mine.forEach(i => { kn[i] = MINE; }); d.safe.forEach(i => openFrom(i, b.num, kn, nb));
            if (Math.random() < 0.15) { const s = b.num.map((v, i) => v >= 0 && kn[i] !== OPEN ? i : -1).filter(i => i >= 0); if (s.length) openFrom(s[Math.floor(Math.random() * s.length)], b.num, kn, nb); }      // 玩家可能先開了別的
        }
    }
    text = L.name + '：' + n + ' 盤、' + steps + ' 步都推得出來而且都對，平均每 ' + ((seed - 1 - lv * 1000) / n).toFixed(1) + ' 盤收一盤' + (long ? '，假設看看最長 ' + long + ' 格' : '');
} else {      // 小盤面用暴力法：把所有可能的地雷擺法都列出來，推出「一定」的格子要在每一種擺法都成立
    let n = 0, c = 0, stuck = 0, hard = 0;
    for (let s = 1; s <= 1500; s++) {
        const W = 5, H = 5, N = 25, nb = neighbors(W, H), rnd = seeded(s), M = 4 + Math.floor(rnd() * 4), mine = new Uint8Array(N); for (let k = 0; k < M;) { const i = Math.floor(rnd() * N); if (!mine[i]) { mine[i] = 1; k++; } }
        const num = countAround(mine, nb), z = num.indexOf(0); if (z < 0) continue; const kn = new Int8Array(N); openFrom(z, num, kn, nb);
        const unk = [...kn.keys()].filter(i => kn[i] !== OPEN); if (unk.length > 15) continue; n++;
        const fits = (now) => { const all = []; for (let m = 0; m < 1 << unk.length; m++) { let bits = 0; for (let x = m; x; x &= x - 1) bits++; if (bits !== M) continue; const t = new Uint8Array(N); unk.forEach((u, q) => { t[u] = m >> q & 1; }); if (now.every((k, i) => k !== OPEN || nb[i].reduce((a, j) => a + t[j], 0) === num[i]) && now.every((k, i) => k !== OPEN || !t[i])) all.push(t); } return all; };
        for (;;) {
            const all = fits(kn), d = deduce(num, kn, W, H, M, 3, true); if (!all.some(t => t.join() === mine.join())) { ok(false, '暴力法少了真正的擺法'); break; }
            if (!d) { const sure = unk.some(u => kn[u] === UNK && (all.every(t => t[u]) || all.every(t => !t[u]))); if (kn.includes(UNK)) { stuck++; if (sure) hard++; } break; }
            c++; if (!d.safe.every(i => all.every(t => !t[i])) || !d.mine.every(i => all.every(t => t[i]))) { ok(false, '推出來的不是每種擺法都成立 ' + s + ' ' + d.kind); break; }
            d.mine.forEach(i => { kn[i] = MINE; }); d.safe.forEach(i => openFrom(i, num, kn, nb));
        }
    }
    ok(n > 100, '暴力法的盤面太少 ' + n); text = '暴力法：' + n + ' 個 5×5、' + c + ' 步都是真的一定；' + stuck + ' 盤卡住（要猜的那種，出題時會丟掉），其中 ' + hard + ' 盤要更難的推法';
}
parentPort.postMessage({ bad, text });
`);

// 三種難度都是 2:3 的盤面，換難度時版面不會跳。tier 是這一盤最難會用到哪一種推法
const LEVELS = [
    { name: '簡單', W: 8, H: 12, M: 14, tier: 1 },
    { name: '普通', W: 10, H: 15, M: 27, tier: 2 },
    { name: '困難', W: 12, H: 18, M: 45, tier: 3 },
];
const UNK = 0, OPEN = 1, MINE = 2, SAFE = 3;      // 推理時每一格的狀態：不知道／已翻開／推出是雷／推出安全但還沒翻
const nbCache = {};
function neighbors(W, H) {
    const key = W + 'x' + H; if (nbCache[key]) return nbCache[key];
    return nbCache[key] = Array.from({ length: W * H }, (_, i) => {
        const x = i % W, y = (i - x) / W, out = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if ((dx || dy) && a >= 0 && b >= 0 && a < W && b < H) out.push(b * W + a); }
        return out;
    });
}
// 可以指定種子的亂數（mulberry32）：同一個題號永遠是同一盤
function seeded(a) {
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const countAround = (mine, nb) => nb.map((ns, i) => mine[i] ? -1 : ns.reduce((a, j) => a + mine[j], 0));

// 一個翻開的數字：旁邊還有哪些不知道的格子、還差幾顆雷
function clue(i, num, kn, nb) {
    const cells = []; let need = num[i];
    for (const j of nb[i]) if (kn[j] === UNK) cells.push(j); else if (kn[j] === MINE) need--;
    return { i, cells, need };
}
function allClues(num, kn, nb) {
    const out = [];
    for (let i = 0; i < kn.length; i++) if (kn[i] === OPEN && num[i] > 0) { const c = clue(i, num, kn, nb); if (c.cells.length) out.push(c); }
    return out;
}
// 第 1 種推法：只看一個數字（或只看剩下幾顆雷）
function rule1(clues, num, kn, mines) {
    for (const c of clues) {
        if (c.need === 0) return { tier: 1, kind: 'full', at: [c.i], safe: c.cells, mine: [] };
        if (c.need === c.cells.length) return { tier: 1, kind: 'all', at: [c.i], known: num[c.i] - c.need, safe: [], mine: c.cells };
    }
    const rest = []; let left = mines; for (let i = 0; i < kn.length; i++) if (kn[i] === UNK) rest.push(i); else if (kn[i] === MINE) left--;
    if (rest.length && left === 0) return { tier: 1, kind: 'none-left', at: [], safe: rest, mine: [] };
    if (rest.length && left === rest.length) return { tier: 1, kind: 'rest-all', at: [], safe: [], mine: rest };
    return null;
}
// 第 2 種推法：兩個數字相減。A 比 B 多出來的雷，剛好等於「只有 A 摸得到」的格數，那幾格就全是雷，「只有 B 摸得到」的全安全
function rule2(clues, nb, W) {
    const at = new Map(clues.map(c => [c.i, c]));
    for (const a of clues) {
        const x = a.i % W, y = (a.i - x) / W;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (x + dx < 0 || x + dx >= W || y + dy < 0) continue;
            const b = at.get((y + dy) * W + x + dx); if (!b || b === a) continue;
            const onlyA = a.cells.filter(c => !b.cells.includes(c)); if (onlyA.length === a.cells.length || a.need - b.need !== onlyA.length) continue;
            const onlyB = b.cells.filter(c => !a.cells.includes(c)); if (!onlyA.length && !onlyB.length) continue;
            return { tier: 2, kind: 'minus', at: [a.i, b.i], both: a.cells.filter(c => b.cells.includes(c)), safe: onlyB, mine: onlyA, need: [a.need, b.need] };
        }
    }
    return null;
}
// 第 3 種推法：先假設這格是雷（或不是雷），照第 1 種推法一直推，推到有數字湊不出來，就知道假設錯了
function assume(cell, isMine, num, kn, nb, lim) {
    const k = Int8Array.from(kn), why = new Map([[cell, -1]]), order = [cell]; k[cell] = isMine ? MINE : SAFE;
    for (let q = 0; q < order.length; q++) {
        for (const i of nb[order[q]]) {
            if (k[i] !== OPEN) continue; const c = clue(i, num, k, nb);
            if (c.need < 0 || c.need > c.cells.length) {      // 湊不出來：往回找出真的有用到的那幾步
                const used = new Set(), back = n => { for (const j of nb[n]) if (why.has(j) && !used.has(j)) { used.add(j); if (why.get(j) >= 0) backAt(j); } }, backAt = j => { const n = why.get(j); for (const m of nb[n]) if (why.has(m) && order.indexOf(m) < order.indexOf(j) && why.get(m) !== n && !used.has(m)) { used.add(m); if (why.get(m) >= 0) backAt(m); } };
                back(i); used.add(cell);
                return { bad: i, over: c.need < 0, chain: order.filter(o => used.has(o) && o !== cell).map(o => ({ cell: o, mine: k[o] === MINE, by: why.get(o) })) };
            }
            if (!c.cells.length || (c.need && c.need !== c.cells.length)) continue;
            for (const j of c.cells) { k[j] = c.need ? MINE : SAFE; why.set(j, i); order.push(j); }
            if (order.length > lim) return null;
        }
    }
    return null;
}
function rule3(clues, num, kn, nb, shortest) {
    const seen = new Set(); let best = null;
    for (const c of clues) for (const cell of c.cells) {
        if (seen.has(cell)) continue; seen.add(cell);
        for (const m of [true, false]) {
            const r = assume(cell, m, num, kn, nb, 40); if (!r) continue;
            const d = { tier: 3, kind: 'suppose', at: [r.bad], ...r, cell, guess: m, safe: m ? [cell] : [], mine: m ? [] : [cell] };
            if (!shortest) return d; if (!best || d.chain.length < best.chain.length) best = d;
        }
    }
    return best;
}
// 下一個推得出來的東西；maxTier 是最多用到第幾種推法
function deduce(num, kn, W, H, mines, maxTier = 3, shortest = false) {
    const nb = neighbors(W, H), clues = allClues(num, kn, nb);
    return rule1(clues, num, kn, mines) || (maxTier > 1 && rule2(clues, nb, W)) || (maxTier > 2 && rule3(clues, num, kn, nb, shortest)) || null;
}
// 翻開一格；是 0 就把旁邊一起翻開。回傳這次翻開的格子
function openFrom(i, num, kn, nb) {
    const out = [], st = [i];
    while (st.length) { const c = st.pop(); if (kn[c] === OPEN) continue; kn[c] = OPEN; out.push(c); if (num[c] === 0) for (const j of nb[c]) if (kn[j] !== OPEN) st.push(j); }
    return out;
}
// 從起點開始照推法解，解得完就回傳每種推法用了幾次；卡住回傳 null（卡住＝得用猜的）
function solve(num, start, W, H, mines, maxTier = 3) {
    const nb = neighbors(W, H), kn = new Int8Array(W * H), used = [0, 0, 0, 0]; openFrom(start, num, kn, nb);
    for (;;) {
        const d = deduce(num, kn, W, H, mines, maxTier); if (!d) break;
        used[d.tier]++; d.mine.forEach(i => { kn[i] = MINE; }); d.safe.forEach(i => openFrom(i, num, kn, nb));
    }
    return kn.every((k, i) => k === OPEN || num[i] < 0) ? used : null;
}
// 出題：亂放地雷，解得完而且剛好要用到這個難度的推法才收，不行就換下一個題號。所以收下來的題號，下次一次就做得出來
function tryBoard(lv, seed) {
    const { W, H, M, tier } = LEVELS[lv], nb = neighbors(W, H), N = W * H, rnd = seeded(seed * 3 + lv);
    const start = Math.floor(rnd() * N), ban = new Set([start, ...nb[start]]), mine = new Uint8Array(N);
    for (let n = 0; n < M;) { const i = Math.floor(rnd() * N); if (!mine[i] && !ban.has(i)) { mine[i] = 1; n++; } }
    const num = countAround(mine, nb), used = solve(num, start, W, H, M, tier);
    return used && (tier === 1 || used[tier] >= (tier === 2 ? 2 : 1)) ? { lv, seed, W, H, M, start, num, used } : null;
}

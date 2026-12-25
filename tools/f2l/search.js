// 用 IDA* 找每一種 F2L 情況的最短解（只要求十字＋四個槽回家，上層不管）
const C = require('./core.js');
const ALLM = []; for (const f of 'RUFLBD') for (const s of ['', "'", '2']) ALLM.push(f + s);
const PIECES = [[1,-1,1],[1,0,1],[0,-1,1],[1,-1,0],[-1,-1,1],[-1,0,1],[1,-1,-1],[1,0,-1],[-1,-1,-1],[-1,0,-1],[0,-1,-1],[-1,-1,0]];
// 每顆的 24 種狀態
const key = (p, m) => JSON.stringify([p, m]);
const PS = PIECES.map(h => {
    const st = [], idx = new Map();
    const start = { p: h.slice(), m: [[1,0,0],[0,1,0],[0,0,1]] };
    const q = [start]; idx.set(key(start.p, start.m), 0); st.push(start);
    while (q.length) { const s = q.shift(); for (const mvn of ALLM) { const c = [{ h, p: s.p.slice(), m: s.m }]; C.applyAlg(c, mvn); const k = key(c[0].p, c[0].m); if (!idx.has(k)) { idx.set(k, st.length); st.push({ p: c[0].p, m: c[0].m }); q.push(st[st.length - 1]); } } }
    const T = ALLM.map(mvn => st.map(s => { const c = [{ h, p: s.p.slice(), m: s.m }]; C.applyAlg(c, mvn); return idx.get(key(c[0].p, c[0].m)); }));
    return { st, idx, T };
});
const NP = PIECES.length;
function buildDB(group, moves) {
    const size = 24 ** group.length, db = new Int8Array(size).fill(-1);
    const enc = a => a.reduce((s, v) => s * 24 + v, 0);
    let fr = [group.map(() => 0)]; db[0] = 0; let d = 0;
    while (fr.length) { const nf = []; d++; for (const a of fr) for (const mi of moves) { const b = a.map((v, j) => PS[group[j]].T[mi][v]); const e = enc(b); if (db[e] < 0) { db[e] = d; nf.push(b); } } fr = nf; }
    return { group, db, enc };
}
function solve(state, moveNames, maxD = 14) {
    const moves = moveNames.map(n => ALLM.indexOf(n));
    const DBS = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [0, 1, 6, 7], [0,1,4,5]].map(g => buildDB(g, moves));
    const h = s => Math.max(...DBS.map(D => { const v = D.db[D.enc(D.group.map(j => s[j]))]; return v < 0 ? 99 : v; }));
    const sols = [];
    for (let lim = h(state); lim <= maxD; lim++) {
        const path = [];
        const dfs = (s, g, last) => {
            const hv = h(s); if (g + hv > lim) return;
            if (hv === 0) { if (s.every(v => v === 0)) sols.push(path.map(i => ALLM[i]).join(' ')); return; }
            for (const mi of moves) {
                const f = ALLM[mi][0]; if (last && last[0] === f) continue;
                if (last && ((last[0] === 'L' && f === 'R') || (last[0] === 'D' && f === 'U') || (last[0] === 'B' && f === 'F'))) continue;
                path.push(mi); dfs(s.map((v, j) => PS[j].T[mi][v]), g + 1, ALLM[mi]); path.pop();
            }
        };
        dfs(state, 0, '');
        if (sols.length) return { len: lim, sols };
    }
    return { len: -1, sols };
}
module.exports = { PS, solve, ALLM, PIECES };

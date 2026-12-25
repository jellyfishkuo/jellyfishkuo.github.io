const C = require('./core.js');
const CO = [1, -1, 1], ED = [1, 0, 1];
function sigOf(cs) {
    const s = [];
    for (let k = 0; k < 4; k++) {
        const t = C.cloneCube(cs); for (let i = 0; i < k; i++) C.applyAlg(t, 'U');
        const a = C.find(t, CO), b = C.find(t, ED);
        s.push(JSON.stringify([a.p, a.m, b.p, b.m]));
    }
    return s.sort()[0];
}
function caseOf(alg) {   // 回傳 {ok, sig}
    const cs = C.newCube(); C.applyAlg(cs, C.invertAlg(alg));
    // 其他三個槽、十字要完好
    const ok = cs.every(c => {
        const key = c.h.join();
        if (c.h[1] === 1) return true;
        if (key === CO.join() || key === ED.join()) return true;
        if (c.h.filter(v => v).length === 1) return true;
        return C.isHome(c);
    });
    return { ok, sig: sigOf(cs), solved: C.f2lDone(cs) };
}
module.exports = { sigOf, caseOf, CO, ED };
if (require.main === module) {
    // 列舉全部 41 種
    const all = new Set();
    // 用 BFS 在 <R,U,F> 走幾步收集所有 sig（只要 F2L 其他部分完好）
    const moves = ["R", "R'", "R2", "U", "U'", "U2", "F", "F'", "F2"];
    let frontier = [''];
    const seen = new Set();
    for (let d = 0; d <= 7; d++) {
        const nf = [];
        for (const a of frontier) {
            if (a) { const r = caseOf(a); if (r.ok && !r.solved) all.add(r.sig); }
            if (d < 7) for (const m of moves) { const last = a.split(' ').pop(); if (last && last[0] === m[0]) continue; nf.push((a + ' ' + m).trim()); }
        }
        frontier = nf; if (frontier.length > 400000) break;
    }
    console.log('classes found', all.size);
}

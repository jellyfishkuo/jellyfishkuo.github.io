// #region core —— 魔術方塊的模型（網頁與 node 測試共用；網頁裡有同一份）
// 座標：x 往右(R)、y 往上(U)、z 往前(F)。每顆小方塊記「原本的位置 h」「現在的位置 p」「轉了多少 m（3×3 整數矩陣）」
const FACES = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1] };
function rotMat(axis, q) {              // 繞 axis 轉 q 個 90 度（右手定則，q=1 是逆時針）
    const c = [1, 0, -1, 0][((q % 4) + 4) % 4], s = [0, 1, 0, -1][((q % 4) + 4) % 4];
    if (axis === 0) return [[1, 0, 0], [0, c, -s], [0, s, c]];
    if (axis === 1) return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}
function mul(a, b) { const r = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i][j] += a[i][k] * b[k][j]; return r; }
function mv(a, v) { return [0, 1, 2].map(i => a[i][0] * v[0] + a[i][1] * v[1] + a[i][2] * v[2]); }
function newCube() {
    const cs = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue;
        cs.push({ h: [x, y, z], p: [x, y, z], m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
    }
    return cs;
}
function cloneCube(cs) { return cs.map(c => ({ h: c.h, p: c.p.slice(), m: c.m.map(r => r.slice()) })); }
// 一步的格式：{ axis, layers:[要轉的那幾層的座標], q:轉幾個 90 度(右手定則) }
function parseMove(tok) {
    const mm = /^([RLUDFBrludfbMESxyz])(2|'|2'|)$/.exec(tok);
    if (!mm) return null;
    const f = mm[1], suf = mm[2];
    let axis, layers, dir;   // dir：順時針（從那一面看）對應右手定則的正負
    const up = f.toUpperCase();
    if (FACES[up] && f === up) { [axis, dir] = FACES[up]; layers = [dir]; dir = -dir; }
    else if (FACES[up]) { [axis, dir] = FACES[up]; layers = [dir, 0]; dir = -dir; }
    else if (f === 'M') { axis = 0; layers = [0]; dir = 1; }        // 跟 L 同方向
    else if (f === 'E') { axis = 1; layers = [0]; dir = 1; }        // 跟 D 同方向
    else if (f === 'S') { axis = 2; layers = [0]; dir = -1; }       // 跟 F 同方向
    else { axis = { x: 0, y: 1, z: 2 }[f]; layers = [-1, 0, 1]; dir = -1; }
    const n = suf === '2' || suf === "2'" ? 2 : 1;
    const q = suf === "'" ? -dir : dir * n;
    return { tok, axis, layers, q, turns: suf === "'" ? -1 : n };
}
function parseAlg(s) { return s.trim().split(/\s+/).filter(Boolean).map(t => { const m = parseMove(t.replace('’', "'")); if (!m) throw new Error('看不懂的轉法：' + t); return m; }); }
function applyMove(cs, m) {
    const R = rotMat(m.axis, m.q);
    for (const c of cs) if (m.layers.includes(c.p[m.axis])) { c.p = mv(R, c.p); c.m = mul(R, c.m); }
    return cs;
}
function applyAlg(cs, s) { for (const m of parseAlg(s)) applyMove(cs, m); return cs; }
function invertAlg(s) {
    return s.trim().split(/\s+/).filter(Boolean).reverse().map(t => t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : t + "'").join(' ');
}
function mirrorAlg(s) {   // 以 FR 那條對角線鏡射：R↔F、L↔B，方向相反
    const sw = { R: 'F', F: 'R', L: 'B', B: 'L', U: 'U', D: 'D' };
    return s.trim().split(/\s+/).filter(Boolean).map(t => {
        const f = sw[t[0]], suf = t.slice(1);
        return f + (suf === "'" ? '' : suf === '2' ? '2' : "'");
    }).join(' ');
}
function find(cs, h) { return cs.find(c => c.h[0] === h[0] && c.h[1] === h[1] && c.h[2] === h[2]); }
function isHome(c) { return c.p.every((v, i) => v === c.h[i]) && c.m.every((r, i) => r.every((v, j) => v === (i === j ? 1 : 0))); }
// 第一層＋第二層都好了嗎（中心不算，上層不管）
function f2lDone(cs) { return cs.every(c => c.h[1] === 1 || (c.h.filter(v => v).length === 1) || isHome(c)); }
// #endregion
if (typeof module !== 'undefined') module.exports = { newCube, cloneCube, parseAlg, applyMove, applyAlg, invertAlg, mirrorAlg, find, isHome, f2lDone, mv, rotMat };

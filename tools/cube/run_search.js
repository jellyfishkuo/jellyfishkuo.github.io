const C = require('./core.js'); const S = require('./search.js'); const K = require('./classify.js');
// 列舉 150 種 corner/edge 狀態
const cPS = S.PS[0], ePS = S.PS[1];
const classes = new Map();
cPS.st.forEach((cs, ci) => { if (cs.p[1] !== 1 && cs.p.join() !== '1,-1,1') return;
  ePS.st.forEach((es, ei) => { if (es.p[1] !== 1 && es.p.join() !== '1,0,1') return;
    if (ci === 0 && ei === 0) return;
    const cube = C.newCube(); const a = C.find(cube, K.CO), b = C.find(cube, K.ED);
    // 兩顆都放到指定位置：先把原本佔位的交換（只是為了算 sig，上層其他塊不重要）
    a.p = cs.p.slice(); a.m = cs.m; b.p = es.p.slice(); b.m = es.m;
    const sig = K.sigOf(cube);
    if (!classes.has(sig)) classes.set(sig, [ci, ei]);
  }); });
console.log('classes', classes.size);
const out = [];
const sets = { RU: ["R","R'","R2","U","U'","U2"], RUF: ["R","R'","R2","U","U'","U2","F","F'","F2"] };
for (const [sig, [ci, ei]] of classes) {
  const st = Array(12).fill(0); st[0] = ci; st[1] = ei;
  const r1 = S.solve(st, sets.RU, 13); const r2 = S.solve(st, sets.RUF, 12);
  out.push({ sig, RU: r1.len, RUs: r1.sols.slice(0, 6), RUF: r2.len, RUFs: r2.sols.slice(0, 10) });
  console.error(out.length, r1.len, r2.len, r1.sols[0], '|', r2.sols[0]);
}
require('fs').writeFileSync('search_out.json', JSON.stringify(out, null, 1));

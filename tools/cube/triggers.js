const C = require('./core.js'); const S = require('./search.js'); const K = require('./classify.js');
const TR = ["R U R'", "R U' R'", "R U2 R'", "F' U F", "F' U' F", "F' U2 F", "R' F R F'", "F R' F' R"];
const UA = ['', 'U', "U'", 'U2'];
const mi = n => S.ALLM.indexOf(n);
const applyS = (st, alg) => { for (const t of alg.split(' ').filter(Boolean)) { const i = mi(t); st = st.map((v, j) => S.PS[j].T[i][v]); } return st; };
// 先算每個 class 的代表 state（同 run_search）
const cPS = S.PS[0], ePS = S.PS[1];
const classes = new Map();
cPS.st.forEach((cs, ci) => { if (cs.p[1] !== 1 && cs.p.join() !== '1,-1,1') return;
  ePS.st.forEach((es, ei) => { if (es.p[1] !== 1 && es.p.join() !== '1,0,1') return;
    if (ci === 0 && ei === 0) return;
    const cube = C.newCube(); const a = C.find(cube, K.CO), b = C.find(cube, K.ED);
    a.p = cs.p.slice(); a.m = cs.m; b.p = es.p.slice(); b.m = es.m;
    const sig = K.sigOf(cube); if (!classes.has(sig)) classes.set(sig, [ci, ei]); }); });
// 反過來：從「已解」出發，把 alg 的反向套上去就得到那個情況；這裡直接正向：對每個 alg 算出它解的 class
// 用 inverse(alg) 作用在已解的 tracked state，再看 FR 兩顆的狀態 → class（需要模 U：用 classify 的 sigOf）
const best = new Map();
const cnt = a => a.split(' ').filter(Boolean).length;
const fcount = a => (a.match(/F/g) || []).length;
function consider(alg) {
  const st = applyS(Array(12).fill(0), C.invertAlg(alg));
  if (st.slice(2).some(v => v)) return;
  if (st[0] === 0 && st[1] === 0) return;
  const cube = C.newCube(); const a = C.find(cube, K.CO), b = C.find(cube, K.ED);
  a.p = cPS.st[st[0]].p.slice(); a.m = cPS.st[st[0]].m; b.p = ePS.st[st[1]].p.slice(); b.m = ePS.st[st[1]].m;
  const sig = K.sigOf(cube);
  const score = cnt(alg) * 10 + fcount(alg) * 0.6 + (alg.includes("R' F") || alg.includes("F R'") ? 3 : 0);
  if (!best.has(sig)) best.set(sig, []);
  const L = best.get(sig); L.push({ alg, score }); L.sort((x, y) => x.score - y.score); if (L.length > 6) L.pop();
}
function rec(prefix, depth) {
  for (const u of UA) for (const t of TR) {
    const alg = (prefix + ' ' + u + ' ' + t).trim().replace(/\s+/g, ' ');
    consider(alg);
    if (depth > 1) rec(alg, depth - 1);
  }
}
rec('', 4);
console.log('covered', best.size, 'of', classes.size);
const out = [];
for (const [sig] of classes) { const L = best.get(sig); out.push({ sig, algs: L ? L.map(x => x.alg) : [] }); console.log(L ? L.slice(0, 3).map(x => x.alg).join('  ||  ') : 'NONE'); }
require('fs').writeFileSync('trig_out.json', JSON.stringify(out, null, 1));

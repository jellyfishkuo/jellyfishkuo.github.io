const C = require('./core.js'); const K = require('./classify.js');
const T = require('./trig_out.json');
const bad = a => /(^| )([RUFLDB])\S* \2/.test(a);
function score(a) { const n = a.split(' ').length; let s = n * 10 + (a.match(/F/g) || []).length * 0.5; if (/R' F R F'|F R' F' R/.test(a)) s += 4; if (a.startsWith("F'")) s += 0.3; return s; }
function describe(alg) {
  const cs = C.newCube(); C.applyAlg(cs, C.invertAlg(alg));
  const a = C.find(cs, K.CO), b = C.find(cs, K.ED);
  const white = C.mv(a.m, [0, -1, 0]);           // 白色貼紙現在朝哪
  const cUp = a.p[1] === 1, eUp = b.p[1] === 1;
  const grp = cUp && eUp ? 'A' : cUp ? 'B' : eUp ? 'C' : 'D';
  const wf = white[1] === 1 ? 'up' : white[1] === -1 ? 'down' : 'side';
  const paired = JSON.stringify(a.m) === JSON.stringify(b.m) && JSON.stringify(b.p.map((v,i)=>v-a.p[i])) === JSON.stringify(C.mv(a.m,[0,1,0]));
  return { grp, wf, paired };
}
const res = T.map(t => { const L = t.algs.filter(a => !bad(a)).sort((x, y) => score(x) - score(y)); return { alg: L[0], alts: L.slice(1, 3), ...describe(L[0]) }; });
res.sort((x, y) => (x.grp + x.wf).localeCompare(y.grp + y.wf) || x.alg.split(' ').length - y.alg.split(' ').length);
res.forEach((r, i) => console.log(i + 1, r.grp, r.wf, r.paired ? 'PAIR' : '', r.alg, ' // ', r.alts.join(' | ')));
require('fs').writeFileSync('final.json', JSON.stringify(res));

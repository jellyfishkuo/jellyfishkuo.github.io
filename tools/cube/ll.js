// 驗證 OLL／PLL 公式：不弄亂前兩層、中心回原位、彼此是不同的情況
const C = require('./core.js');
const OLL = {
1: "R U2 R2 F R F' U2 R' F R F'", 2: "r U r' U2 r U2 R' U2 R U' r'", 3: "r' R2 U R' U r U2 r' U M'", 4: "M U' r U2 r' U' R U' R' M'",
5: "l' U2 L U L' U l", 6: "r U2 R' U' R U' r'", 7: "r U R' U R U2 r'", 8: "l' U' L U' L' U2 l",
9: "R U R' U' R' F R2 U R' U' F'", 10: "R U R' U R' F R F' R U2 R'", 11: "r U R' U R' F R F' R U2 r'", 12: "M' R' U' R U' R' U2 R U' R r'",
13: "F U R U' R2 F' R U R U' R'", 14: "R' F R U R' F' R F U' F'", 15: "l' U' l L' U' L U l' U l", 16: "r U r' R U R' U' r U' r'",
17: "F R' F' R2 r' U R U' R' U' M'", 18: "r U R' U R U2 r2 U' R U' R' U2 r", 19: "r' R U R U R' U' M' R' F R F'", 20: "r U R' U' M2 U R U' R' U' M'",
21: "R U2 R' U' R U R' U' R U' R'", 22: "R U2 R2 U' R2 U' R2 U2 R", 23: "R2 D' R U2 R' D R U2 R", 24: "r U R' U' r' F R F'",
25: "F' r U R' U' r' F R", 26: "R U2 R' U' R U' R'", 27: "R U R' U R U2 R'", 28: "r U R' U' r' R U R U' R'",
29: "R U R' U' R U' R' F' U' F R U R'", 30: "F R' F R2 U' R' U' R U R' F2", 31: "R' U' F U R U' R' F' R", 32: "L U F' U' L' U L F L'",
33: "R U R' U' R' F R F'", 34: "R U R2 U' R' F R U R U' F'", 35: "R U2 R2 F R F' R U2 R'", 36: "L' U' L U' L' U L U L F' L' F",
37: "F R' F' R U R U' R'", 38: "R U R' U R U' R' U' R' F R F'", 39: "L F' L' U' L U F U' L'", 40: "R' F R U R' U' F' U R",
41: "R U R' U R U2 R' F R U R' U' F'", 42: "R' U' R U' R' U2 R F R U R' U' F'", 43: "F' U' L' U L F", 44: "F U R U' R' F'",
45: "F R U R' U' F'", 46: "R' U' R' F R F' U R", 47: "R' U' R' F R F' R' F R F' U R", 48: "F R U R' U' R U R' U' F'",
49: "r U' r2 U r2 U r2 U' r", 50: "r' U r2 U' r2 U' r2 U r'", 51: "F U R U' R' U R U' R' F'", 52: "R U R' U R U' B U' B' R'",
53: "l' U2 L U L' U' L U L' U l", 54: "r U2 R' U' R U R' U' R U' r'", 55: "R' F R U R U' R2 F' R2 U' R' U R U R'", 56: "r' U' r U' R' U R U' R' U R r' U r",
57: "R U R' U' M' U R U' r'" };
const PLL = {
Aa: "x R' U R' D2 R U' R' D2 R2 x'", Ab: "x R2 D2 R U R' D2 R U' R x'", E: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", Ga: "R2 U R' U R' U' R U' R2 U' D R' U R D'", Gb: "R' U' R U D' R2 U R' U R U' R U' R2 D",
Gc: "R2 U' R U' R U R' U R2 U D' R U' R' D", Gd: "R U R' U' D R2 U' R U' R' U R' U R2 D'", H: "M2 U M2 U2 M2 U M2",
Ja: "R' U L' U2 R U' R' U2 R L", Jb: "R U R' F' R U R' U' R' F R2 U' R'", Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R", Ra: "R U' R' U' R U R D R' U' R D' R' U2 R'", Rb: "R2 F R U R U' R' F' R U2 R' U2 R",
T: "R U R' U' R' F R2 U' R' U' R U R' F'", Ua: "M2 U M U2 M' U M2", Ub: "M2 U' M U2 M' U' M2",
V: "R' U R' U' B' R' B2 U' B' U B' R B R", Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Z: "M' U M2 U M2 U M' U2 M2" };
const centersHome = cs => cs.filter(c => c.h.filter(v => v).length === 1).every(c => c.p + '' === c.h + '');
const LLpieces = cs => cs.filter(c => c.h[1] === 1 && c.h.filter(v => v).length > 1);
function ollSig(alg) {
  const cs = C.newCube(); C.applyAlg(cs, C.invertAlg(alg));
  const s = [];
  for (let k = 0; k < 4; k++) {
    const t = C.cloneCube(cs); for (let i = 0; i < k; i++) C.applyAlg(t, 'U');
    // 每個上層位置：黃色貼紙朝哪
    const pat = LLpieces(t).map(c => [c.p, C.mv(c.m, [0, 1, 0])]).sort((a, b) => (a[0] + '').localeCompare(b[0] + '')).map(x => x[1].join()).join('/');
    s.push(pat);
  }
  return s.sort()[0];
}
function pllSig(alg) {
  const out = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const cs = C.newCube(); for (let i = 0; i < a; i++) C.applyAlg(cs, 'U'); C.applyAlg(cs, C.invertAlg(alg)); for (let i = 0; i < b; i++) C.applyAlg(cs, 'U');
    out.push(LLpieces(cs).map(c => c.h + '>' + c.p).sort().join(' '));
  }
  return out.sort()[0];
}
function check(alg, needOriented) {
  const cs = C.newCube(); C.applyAlg(cs, alg);
  if (!centersHome(cs)) return '中心沒回原位';
  if (!C.f2lDone(cs)) return '弄亂前兩層';
  if (needOriented && !LLpieces(cs).every(c => C.mv(c.m, [0, 1, 0]) + '' === '0,1,0')) return '上層方向被改';
  return '';
}
if (require.main === module) {
  const os = new Map();
  for (const [n, a] of Object.entries(OLL)) { const e = check(a); if (e) console.log('OLL', n, e); const s = ollSig(a); if (os.has(s)) console.log('OLL dup', n, os.get(s)); os.set(s, n); }
  console.log('OLL distinct', os.size);
  const ps = new Map();
  for (const [n, a] of Object.entries(PLL)) { const e = check(a, true); if (e) console.log('PLL', n, e); const s = pllSig(a); if (ps.has(s)) console.log('PLL dup', n, ps.get(s)); ps.set(s, n); }
  console.log('PLL distinct', ps.size);
}
module.exports = { OLL, PLL, ollSig, pllSig, check, LLpieces };
// 檢查 PLL 名字：看角塊、邊塊的置換長什麼樣子
if (require.main === module) {
  for (const [n, a] of Object.entries(PLL)) {
    const cs = C.newCube(); C.applyAlg(cs, a);
    const L = LLpieces(cs).filter(c => c.p + '' !== c.h + '');
    const cor = L.filter(c => c.h.filter(v => v).length === 3).length, edg = L.filter(c => c.h.filter(v => v).length === 2).length;
    console.log(n, 'corners moved', cor, 'edges moved', edg);
  }
}

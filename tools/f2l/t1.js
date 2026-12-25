const C = require('./core.js');
// sanity: sexy move 6 times = identity; R order 4; superflip etc
let c = C.newCube(); C.applyAlg(c, "R U R' U' ".repeat(6)); console.log(c.every(C.isHome));
c = C.newCube(); C.applyAlg(c, "R"); console.log(C.find(c,[1,1,1]).p, 'UFR after R ->', 'expect URB = [1,1,-1]');
c = C.newCube(); C.applyAlg(c, "U"); console.log(C.find(c,[1,1,1]).p, 'UFR after U -> expect UFL [-1,1,1]');
c = C.newCube(); C.applyAlg(c, "F"); console.log(C.find(c,[1,1,1]).p, 'UFR after F -> expect DFR [1,-1,1]');
c = C.newCube(); C.applyAlg(c, "M"); console.log(C.find(c,[0,1,1]).p, 'UF after M -> expect DF [0,-1,1]');
c = C.newCube(); C.applyAlg(c, "E"); console.log(C.find(c,[0,0,1]).p, 'F center after E -> expect R [1,0,0]');
c = C.newCube(); C.applyAlg(c, "S"); console.log(C.find(c,[0,1,0]).p, 'U center after S -> expect R [1,0,0]');
c = C.newCube(); C.applyAlg(c, "y"); console.log(C.find(c,[0,0,1]).p, 'F after y -> expect L');
c = C.newCube(); C.applyAlg(c, "R U2 D' B D'"); C.applyAlg(c, C.invertAlg("R U2 D' B D'")); console.log(c.every(C.isHome));

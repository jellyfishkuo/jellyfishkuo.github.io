// 音效：全部用 Web Audio 現場合成（不用下載音檔）。瀏覽器規定要先點過畫面才能出聲，所以第一次點擊時才啟動。
// 開關存在偏好設定 `sfx`（棋盤設定裡可以關）。iPhone 開靜音時不會有聲音。
import { prefs } from './store.js';

let ctx = null, on = prefs().sfx !== false;
export function setSfx(v) { on = !!v; if (on) unlock(); }
function unlock() {
  if (!on) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch (e) { ctx = null; }
}
addEventListener('pointerdown', unlock, { capture: true, passive: true });
addEventListener('keydown', unlock, { capture: true });

function tone(t, freq, dur, vol, type = 'sine', to = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
// 木頭敲一下：一小段過濾過的雜訊＋低音
function knock(t, vol = 0.5, pitch = 1) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1500 * pitch; f.Q.value = 1.1; g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start(t);
  tone(t, 210 * pitch, 0.07, vol * 0.55, 'sine', 120 * pitch);
}
const SOUNDS = {
  move: t => knock(t, 0.45),
  capture: t => { knock(t, 0.6, 1.35); knock(t + 0.045, 0.45, 0.8); },
  castle: t => { knock(t, 0.45); knock(t + 0.11, 0.45, 0.9); },
  check: t => { knock(t, 0.5); tone(t + 0.02, 880, 0.16, 0.09, 'triangle'); },
  good: t => { tone(t, 660, 0.12, 0.1, 'triangle'); tone(t + 0.1, 990, 0.2, 0.1, 'triangle'); },
  bad: t => tone(t, 190, 0.2, 0.12, 'triangle', 130),
  win: t => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, f, 0.28, 0.1, 'triangle')),
  loss: t => [440, 370, 294].forEach((f, i) => tone(t + i * 0.16, f, 0.3, 0.09, 'triangle')),
  draw: t => [440, 440].forEach((f, i) => tone(t + i * 0.18, f, 0.22, 0.08, 'triangle')),
};
export const played = [];   // 最近放過的音效（測試用）
export function sfx(name) {
  if (!on) return;
  played.push(name); if (played.length > 20) played.shift();
  if (!ctx || ctx.state !== 'running') return;
  try { SOUNDS[name](ctx.currentTime + 0.005); } catch (e) { /* 出不了聲不影響下棋 */ }
}
/** 照棋譜寫法決定聲音：將軍、吃子、易位、一般 */
export function sfxMove(san = '') {
  sfx(/[+#]/.test(san) ? 'check' : san.includes('x') ? 'capture' : san.startsWith('O') ? 'castle' : 'move');
}

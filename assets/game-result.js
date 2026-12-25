/*
 * 遊戲結束的結算卡（各遊戲共用，樣子統一）：
 *   jfkResult({ icon: '🎉', title: '你贏了！', lines: ['用了 12 手'], record: true, again: () => restart(), againLabel: '再來一局' })
 * - 從畫面底部滑上來，不蓋住盤面（還看得到最後的局面）；按 ×、Esc 或「再來一局」收起來
 * - 剛拿到果汁／禮物（pet-gifts.js 的 jfkReward）會多一行「🧃 +2 瓶」，並出現「去餵果汁龍」
 * 頁面在 <head> 載入：<script src="../assets/game-result.js" defer></script>
 */
(function () {
    'use strict';
    if (window.jfkResult) return;

    var css =
        '.jfk-result{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:970;width:min(420px,calc(100% - 24px));' +
        'transform:translate(-50%,130%);opacity:0;transition:transform .25s ease,opacity .25s ease;pointer-events:none;' +
        'background:#14141f;color:#e8e8f0;border:1px solid rgba(124,58,237,.55);border-radius:18px;padding:16px 16px 14px;' +
        'box-shadow:0 14px 40px rgba(0,0,0,.55);font-family:system-ui,"Noto Sans TC",sans-serif}' +
        '.jfk-result.show{transform:translate(-50%,0);opacity:1;pointer-events:auto}' +
        '.jfk-result .r-head{display:flex;align-items:center;gap:10px;padding-right:28px}' +
        '.jfk-result .r-icon{font-size:2rem;line-height:1}' +
        '.jfk-result .r-title{font-size:1.15rem;font-weight:800}' +
        '.jfk-result .r-rec{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;font-size:.72rem;font-weight:800;vertical-align:middle;background:#fbbf24;color:#1a1306}' +
        '.jfk-result .r-lines{margin:8px 0 0;padding:0;list-style:none;color:#b8b8cc;font-size:.88rem;line-height:1.6}' +
        '.jfk-result .r-juice{margin-top:6px;font-size:.85rem;font-weight:700;color:#86efac}' +
        '.jfk-result .r-btns{display:flex;gap:8px;margin-top:12px}' +
        '.jfk-result .r-btns a,.jfk-result .r-btns button{flex:1;min-height:44px;border-radius:12px;font-weight:700;font-size:.95rem;font-family:inherit;cursor:pointer;' +
        'display:inline-flex;align-items:center;justify-content:center;text-decoration:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#e8e8f0}' +
        '.jfk-result .r-btns .primary{background:linear-gradient(135deg,#7c3aed,#06b6d4);border-color:transparent;color:#fff}' +
        '.jfk-result .r-x{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;background:none;color:#8a8aa3;font-size:1.1rem;cursor:pointer;border-radius:50%}' +
        '[data-theme="light"] .jfk-result{background:#fff;color:#1d2b12;border:2.5px solid #1d2b12;box-shadow:5px 5px 0 #1d2b12}' +
        '[data-theme="light"] .jfk-result .r-lines{color:#4f5d44}' +
        '[data-theme="light"] .jfk-result .r-juice{color:#2f7a0e}' +
        '[data-theme="light"] .jfk-result .r-btns a,[data-theme="light"] .jfk-result .r-btns button{background:#fff;color:#1d2b12;border:2px solid #1d2b12;box-shadow:2px 2px 0 #1d2b12}' +
        '[data-theme="light"] .jfk-result .r-btns .primary{background:#ffb02e}' +
        '[data-theme="light"] .jfk-result .r-x{color:#4f5d44}' +
        '@media (prefers-reduced-motion:reduce){.jfk-result{transition:none}}';

    var box = null, lastFocus = null, showT = 0;
    function build() {
        var st = document.createElement('style');
        st.textContent = css;
        document.head.appendChild(st);
        box = document.createElement('div');
        box.className = 'jfk-result';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-live', 'polite');
        box.setAttribute('aria-hidden', 'true');
        document.body.appendChild(box);
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    }
    function hide() {
        clearTimeout(showT);      // 還沒滑出來就換畫面，不要再跳出來
        if (!box || !box.classList.contains('show')) return;
        box.classList.remove('show');
        box.setAttribute('aria-hidden', 'true');
        if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* 不重要 */ }
    }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    // pet-gifts.js 的 jfkReward 會留下最近一次拿到的東西（1.5 秒內才算這一局的）
    function recentReward() {
        var r = window.jfkLastReward;
        return r && Date.now() - r.at < 1500 ? r.note : '';
    }

    function petHref() {
        var s = document.querySelector('script[src*="game-result.js"]');
        try { return new URL('../games/pet.html', s.src).href; } catch (e) { return '../games/pet.html'; }
    }

    window.jfkResult = function (o) {
        o = o || {};
        if (!box) build();
        lastFocus = document.activeElement;
        box.innerHTML = '';
        var x = el('button', 'r-x', '✕');
        x.type = 'button';
        x.setAttribute('aria-label', '關閉');
        x.onclick = hide;
        var head = el('div', 'r-head');
        head.appendChild(el('span', 'r-icon', o.icon || '🎉'));
        var t = el('div', 'r-title', o.title || '完成！');
        if (o.record) t.appendChild(el('span', 'r-rec', '🏆 新紀錄'));
        head.appendChild(t);
        box.append(x, head);
        if (o.lines && o.lines.length) {
            var ul = el('ul', 'r-lines');
            o.lines.forEach(function (l) { if (l) ul.appendChild(el('li', '', l)); });
            box.appendChild(ul);
        }
        var juice = recentReward();
        if (juice) box.appendChild(el('div', 'r-juice', juice + '（送給果汁龍了）'));
        var btns = el('div', 'r-btns');
        var again = el('button', 'primary', o.againLabel || '再來一局');
        again.type = 'button';
        again.onclick = function () { hide(); if (o.again) o.again(); };
        btns.appendChild(again);
        if (juice) {
            var pet = el('a', '', '去餵果汁龍');
            pet.href = petHref();
            btns.appendChild(pet);
        }
        box.appendChild(btns);
        box.setAttribute('aria-hidden', 'false');
        // 先讓彩帶、最後一步的畫面跑一下再滑上來
        clearTimeout(showT);
        showT = setTimeout(function () {
            box.classList.add('show');
            try { again.focus({ preventScroll: true }); } catch (e) { /* 不重要 */ }
        }, o.delay == null ? 600 : o.delay);
    };
    window.jfkResultHide = hide;
})();

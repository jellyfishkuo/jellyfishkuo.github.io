/*
 * 研究 Demo 的「底部步驟列」：◀ 上一步｜步驟 n / N｜下一步 ▶（手機、電腦都有）
 *
 * 手機上按「下一步」後，程式碼高亮、樹、結果常常在畫面外，要一直上下捲。
 * 這支程式在捲到 Demo 區但看不到原本的上一步／下一步時（電腦版常常一打開按鈕就在第一屏下面），
 * 在畫面底部放一條固定的步驟列。它不自己算步驟：按下去就是幫你按頁面上原本的按鈕，
 * 所以練習模式、自動播放、停用狀態都跟原本一樣。
 *
 * 頁面不用改程式，只要在 <head> 加：<script src="../assets/step-dock.js" defer></script>
 * 找按鈕的方式：文字有「下一步」的 button，跟同一層有「上一步」的 button 配成一組。
 * 有分頁（例如 R-tree 建樹／kNN）時，用看得到的那一組，離畫面中間最近的優先。
 */
(function () {
    'use strict';
    if (window.__jfkStepDock) return;
    window.__jfkStepDock = true;

    var MOBILE = window.matchMedia('(max-width: 899px)');

    var css =
        '.jfk-dock{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:960;' +
        'display:flex;align-items:center;gap:6px;padding:6px;border-radius:14px;max-width:calc(100% - 20px);' +
        'transform:translate(-50%,140%);opacity:0;pointer-events:none;transition:transform .2s ease,opacity .2s ease;' +
        'background:rgba(18,18,28,.94);border:1px solid rgba(124,58,237,.55);box-shadow:0 6px 24px rgba(0,0,0,.45);' +
        '-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
        '.jfk-dock.show{transform:translate(-50%,0);opacity:1;pointer-events:auto}' +
        '.jfk-dock button{min-height:40px;padding:0 14px;border-radius:10px;font:600 .9rem system-ui,sans-serif;cursor:pointer;' +
        'border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#e8e8f0;white-space:nowrap;touch-action:manipulation}' +
        '.jfk-dock button.next{background:linear-gradient(135deg,#7c3aed,#06b6d4);border-color:transparent;color:#fff}' +
        '.jfk-dock button:disabled{opacity:.35;cursor:default}' +
        '.jfk-dock .n{min-width:4.6em;text-align:center;font:.8rem "Space Mono",ui-monospace,monospace;color:#a0a0b8;white-space:nowrap}' +
        '[data-theme="light"] .jfk-dock{background:#fff;border:2.5px solid #1d2b12;box-shadow:4px 4px 0 #1d2b12;-webkit-backdrop-filter:none;backdrop-filter:none}' +
        '[data-theme="light"] .jfk-dock button{background:#fff;color:#1d2b12;border:2px solid #1d2b12;box-shadow:2px 2px 0 #1d2b12}' +
        '[data-theme="light"] .jfk-dock button.next{background:#ffb02e;color:#1d2b12}' +
        '[data-theme="light"] .jfk-dock .n{color:#4f5d44;font-weight:700}' +
        '.jfk-dock .say{display:none;max-width:520px;font-size:.82rem;line-height:1.45;color:#c4c4d6;overflow:hidden;display:none;-webkit-line-clamp:2;-webkit-box-orient:vertical;padding:0 6px}' +
        '@media (min-width:900px){.jfk-dock .say.has{display:-webkit-box}}' +   // 電腦版：說明框通常在畫面外，把這一步的說明一起放進來
        '[data-theme="light"] .jfk-dock .say{color:#1d2b12}' +
        'html.jfk-dock-on .jfk-quest{bottom:calc(70px + env(safe-area-inset-bottom,0px))}' +   // 研究闖關的進度小卡讓位
        '@media (prefers-reduced-motion:reduce){.jfk-dock{transition:none}}';

    function txt(el) { return (el.textContent || '').replace(/\s+/g, ''); }
    function shown(el) { return !!(el && el.offsetParent) && getComputedStyle(el).visibility !== 'hidden'; }
    function inView(el) {
        var r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
    }

    function findGroups() {
        var groups = [];
        document.querySelectorAll('button').forEach(function (next) {
            if (next.closest('.jfk-dock')) return;
            var t = txt(next);
            if (t.indexOf('下一步') < 0) return;
            var row = next.parentElement, prev = null;
            for (var k = 0; k < 2 && row && !prev; k++, row = row.parentElement) {
                prev = Array.prototype.find.call(row.querySelectorAll('button'), function (b) { return txt(b).indexOf('上一步') >= 0; }) || null;
                if (prev) break;
            }
            if (!prev) return;
            groups.push({ prev: prev, next: next, row: row, card: next.closest('.card') || row });
        });
        return groups;
    }

    function build() {
        var groups = findGroups();
        if (!groups.length) return;

        var st = document.createElement('style');
        st.textContent = css;
        document.head.appendChild(st);

        var dock = document.createElement('div');
        dock.className = 'jfk-dock';
        dock.setAttribute('role', 'toolbar');
        dock.setAttribute('aria-label', '步驟');
        var bPrev = document.createElement('button'); bPrev.type = 'button'; bPrev.textContent = '◀ 上一步';
        var num = document.createElement('span'); num.className = 'n'; num.setAttribute('aria-live', 'polite');
        var bNext = document.createElement('button'); bNext.type = 'button'; bNext.className = 'next'; bNext.textContent = '下一步 ▶';
        var say = document.createElement('span'); say.className = 'say';
        dock.append(bPrev, num, bNext, say);
        dock.setAttribute('aria-hidden', 'true');
        document.body.appendChild(dock);

        var cur = null, visible = false;

        // 看得到的那一組（有分頁時只有目前分頁的看得到），有好幾組就挑離畫面中間最近的
        function pick() {
            var best = null, bestD = Infinity, mid = innerHeight / 2;
            groups.forEach(function (g) {
                if (!shown(g.next)) return;
                var r = g.card.getBoundingClientRect();
                var d = r.top > mid ? r.top - mid : (r.bottom < mid ? mid - r.bottom : 0);
                if (d < bestD) { bestD = d; best = g; }
            });
            return best;
        }

        // Demo 區：第一張到最後一張看得到的 .card
        function inDemo() {
            var cards = Array.prototype.filter.call(document.querySelectorAll('.card'), shown);
            if (!cards.length) return false;
            var top = Infinity, bottom = -Infinity;
            cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top < top) top = r.top; if (r.bottom > bottom) bottom = r.bottom; });
            return top < innerHeight * 0.6 && bottom > innerHeight * 0.4;
        }

        function stepText(g) {
            // 一個一個文字節點找，免得「步驟 1 / 34」跟後面別的數字黏在一起
            var w = document.createTreeWalker(g.card, NodeFilter.SHOW_TEXT), t, m;
            while ((t = w.nextNode())) {
                m = t.nodeValue.match(/步驟\s*(\d+)\s*\/\s*(\d+)/);
                if (m) return m[1] + ' / ' + m[2];
            }
            return '';
        }

        function sync() {
            if (!cur) return;
            bPrev.disabled = cur.prev.disabled;
            bNext.disabled = cur.next.disabled;
            var s = stepText(cur);
            if (num.textContent !== s) num.textContent = s;
            num.style.display = s ? '' : 'none';
            var ex = cur.card.querySelector('.explain');
            var t = ex && !inView(ex) ? (ex.textContent || '').replace(/\s+/g, ' ').replace(/^\s*步驟\s*\d+\s*\/\s*\d+\s*/, '').trim() : '';
            if (say.textContent !== t) say.textContent = t;
            say.classList.toggle('has', !!t);
        }

        function update() {
            raf = 0;
            var g = pick();
            var focusField = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
            var want = !!g && (scrollY > 80 || !MOBILE.matches) && !inView(g.row) && inDemo() && !focusField;   // 手機剛打開還沒捲時不出現；電腦一打開按鈕就在下面，直接出現
            cur = g || cur;
            if (want) sync();
            if (want !== visible) {
                visible = want;
                dock.classList.toggle('show', want);
                dock.setAttribute('aria-hidden', want ? 'false' : 'true');
                document.documentElement.classList.toggle('jfk-dock-on', want);
            }
        }
        var raf = 0;
        function queue() { if (!raf) raf = requestAnimationFrame(update); }

        function press(which) {
            if (!cur) return;
            var b = cur[which];
            if (b.disabled) return;
            b.click();
            sync();
            // 練習模式：下一步跳出題目時，題目在說明框那裡，捲過去讓人看得到
            if (which === 'next') {
                requestAnimationFrame(function () {
                    var q = cur.card.querySelector('.quiz:not([hidden])');
                    if (q && !q.classList.contains('done') && !inView(q)) {
                        var r = q.getBoundingClientRect();
                        window.scrollBy({ top: r.top - innerHeight / 2 + r.height / 2, behavior: 'smooth' });
                    }
                });
            }
        }
        bPrev.addEventListener('click', function () { press('prev'); });
        bNext.addEventListener('click', function () { press('next'); });

        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        document.addEventListener('focusin', queue);
        document.addEventListener('focusout', queue);
        document.addEventListener('click', function () { setTimeout(queue, 0); }, true);
        if (MOBILE.addEventListener) MOBILE.addEventListener('change', queue);
        // 自動播放、量高度、換分頁時步驟會自己變：顯示中每 0.4 秒對一次
        setInterval(function () { if (visible) sync(); }, 400);
        queue();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
    else build();
})();

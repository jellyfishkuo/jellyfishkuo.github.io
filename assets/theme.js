/* 深色／淺色切換：放在 <head> 同步載入，畫面出來前就決定好主題，不會先閃一下另一種顏色。
   沒選過就跟著系統設定；選過之後記在 localStorage，每一頁共用。
   頁面上沒有自己的切換鈕時，會自動放一個在「回首頁」連結的同一列。 */
(function () {
    var KEY = 'jfk-theme';
    var root = document.documentElement;
    function saved() {
        try { var t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; }
        catch (e) { return null; }
    }
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
    function system() { return mq && mq.matches ? 'light' : 'dark'; }
    function apply(t) {
        root.dataset.theme = t;
        document.dispatchEvent(new CustomEvent('themechange', { detail: t }));
    }
    root.dataset.theme = saved() || system();
    if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (!saved()) apply(system()); });
    window.jfkTheme = {
        get: function () { return root.dataset.theme; },
        set: function (t) {
            try { localStorage.setItem(KEY, t); } catch (e) { /* 被擋就只在這一頁有效 */ }
            apply(t);
        },
        /* canvas 用：淺色時把深色版的顏色換成淺色版（theme.css 的 --lt-*），深色時原樣回傳 */
        color: function (c) {
            if (root.dataset.theme !== 'light') return c;
            var k = keyOf(c);
            var v = k ? getComputedStyle(root).getPropertyValue(k).trim() : '';
            return v || c;
        },
        toggle: function () { this.set(this.get() === 'dark' ? 'light' : 'dark'); },
        /* 做一顆切換鈕（太陽、月亮並排），樣式在 theme.css */
        makeSwitch: function () {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'theme-switch';
            btn.setAttribute('aria-label', '深色模式');
            btn.innerHTML =
                '<span class="thumb" aria-hidden="true"></span>' +
                '<span class="opt" data-set="light" title="淺色"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg></span>' +
                '<span class="opt" data-set="dark" title="深色"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></span>';
            var sync = function () { btn.setAttribute('aria-pressed', root.dataset.theme === 'dark'); };
            // 按鈕上任何地方都可以按（太陽、月亮或中間），按一下就切到另一種
            btn.addEventListener('click', function () { window.jfkTheme.toggle(); });
            document.addEventListener('themechange', sync);
            sync();
            return btn;
        }
    };


    /* 頁面用 JS 畫出來的顏色（SVG 的 fill/stroke、style="..."）也接上淺色：
       換成 var(--lt-xxxx, 原本的顏色)，深色時變數沒定義就照舊。
       --lt-* 的值由 tools/theme/lightify.py 算好放在 theme.css，只有接上 theme.css 的頁面才做。 */
    var COLOR = /var\(--lt-[0-9a-f_-]+,\s*(?:#[0-9a-fA-F]+|rgba?\([^)]*\))\)|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d[^)]*\)/g;
    function keyOf(c) {
        var r, g, b, a = 1, m;
        if (c[0] === '#') {
            var h = c.slice(1);
            if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
            r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
        } else {
            m = c.match(/[\d.]+/g);
            if (!m || m.length < 3) return null;
            r = +m[0]; g = +m[1]; b = +m[2]; if (m.length > 3) a = +m[3];
        }
        var k = [r, g, b].map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('');
        if (a < 1) k += '-' + Math.round(a * 100);
        return '--lt-' + k;
    }
    function wrap(text) {
        return text.replace(COLOR, function (c) {
            if (c.indexOf('var(') === 0) return c;
            var k = keyOf(c);
            return k ? 'var(' + k + ', ' + c + ')' : c;
        });
    }
    var ATTRS = ['fill', 'stroke', 'stop-color'];
    function paint(el) {
        if (el.closest('[data-keep-color]')) return;  // 遊戲內容（棋子、牌面）保留原本的顏色
        for (var i = 0; i < ATTRS.length; i++) {
            var v = el.getAttribute(ATTRS[i]);
            if (v && v.charAt(0) === '#' || v && v.indexOf('rgb') === 0) {
                if (el.style.getPropertyValue(ATTRS[i]) === '') el.style.setProperty(ATTRS[i], wrap(v));
            }
        }
        var st = el.getAttribute('style');
        if (st) { var w = wrap(st); if (w !== st) el.setAttribute('style', w); }
    }
    var SEL = '[style],[fill],[stroke],[stop-color]';
    function paintTree(node) {
        if (node.nodeType !== 1) return;
        if (node.matches(SEL)) paint(node);
        var list = node.querySelectorAll(SEL);
        for (var i = 0; i < list.length; i++) paint(list[i]);
    }
    function startPaint() {
        if (!document.querySelector('link[href$="assets/theme.css"]') || !window.MutationObserver) return;
        var off = document.querySelector('meta[name="jfk-paint"]');
        if (off && off.content === 'off') return;
        paintTree(document.body);
        new MutationObserver(function (muts) {
            for (var i = 0; i < muts.length; i++) {
                var mu = muts[i];
                if (mu.type === 'attributes') {
                    if (mu.attributeName !== 'style') mu.target.style.removeProperty(mu.attributeName);
                    paint(mu.target);
                } else for (var j = 0; j < mu.addedNodes.length; j++) paintTree(mu.addedNodes[j]);
            }
        }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'fill', 'stroke', 'stop-color'] });
    }

    /* 放切換鈕：頁面有 .jfk-switch-slot 就放那裡；不然放在「回首頁」連結同一列；都沒有就固定在右上角。
       「回首頁」連結換成每頁都一樣的果汁龍按鈕。 */
    function mount() {
        if (document.querySelector('.theme-switch')) return;
        var sw = window.jfkTheme.makeSwitch();
        var slot = document.querySelector('.jfk-switch-slot');
        var back = document.querySelector('a.back, a.back-link');
        if (back) {
            // 每一頁的「回首頁」都換成同一個樣子：果汁龍＋「回果汁龍首頁」（外觀在 theme.css 的 .jfk-back）
            var prefix = (back.getAttribute('href') || '').replace(/index\.html.*$/, '');
            while (back.firstChild) back.removeChild(back.firstChild);
            var img = document.createElement('img');
            img.className = 'jfk-dragon';
            img.src = prefix + 'assets/dragon.svg';
            img.alt = '';
            var label = document.createElement('span');
            label.className = 'jfk-back-label';
            label.textContent = '回果汁龍首頁';
            back.appendChild(img); back.appendChild(label);
            back.classList.add('jfk-back');
            back.removeAttribute('data-light-label');
            back.setAttribute('title', '回到果汁龍的網站首頁');
            if (!slot) {
                var bar = document.createElement('div');
                bar.className = 'jfk-topbar';
                back.parentNode.insertBefore(bar, back);
                bar.appendChild(back);
                bar.appendChild(sw);
                return;
            }
        }
        if (slot) slot.appendChild(sw);
        else { sw.classList.add('jfk-float'); document.body.appendChild(sw); }
    }
    function ready() { mount(); startPaint(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
})();

// ── 整站離線快取（sw.js 在網站根目錄）──
// 用 theme.js 自己的位置推回根目錄，每一頁都會載入 theme.js，所以從哪一頁進來都會開始快取。
(function () {
    if (!('serviceWorker' in navigator)) return;
    var s = document.currentScript;
    if (!s || !s.src) return;
    var h = location.hostname;
    if (location.protocol !== 'https:' && h !== 'localhost' && h !== '127.0.0.1') return;   // Service Worker 只能在 https 或本機用
    var root = new URL('../', s.src);
    // 注意：不要在其他頁面補 <link rel="manifest">。manifest 的 start_url 是首頁，
    // iPhone 在哪一頁按「加入主畫面」都會變成打開首頁（電費紀錄加到主畫面卻開首頁）。manifest 只放在 index.html。
    window.addEventListener('load', function () {
        navigator.serviceWorker.register(new URL('sw.js', root).href, { scope: root.href }).catch(function () { /* 註冊失敗就當一般網頁 */ });
    });
})();

// ── 最近玩過：打開遊戲／工具頁就記一筆，首頁「最近玩過」讀它（localStorage jfk-recent-v1，最多 6 筆）──
(function () {
    var s = document.currentScript;
    if (!s || !s.src) return;
    try {
        var root = new URL('../', s.src).pathname;
        var path = location.pathname;
        if (path.indexOf(root) !== 0) return;
        var rel = path.slice(root.length).replace(/index\.html$/, '');
        // 遊戲頁（不含技術介紹）、西洋棋、電費紀錄才記；研究 Demo 有自己的闖關紀錄
        if (!/^games\/[^/]+\.html$/.test(rel) && rel !== 'games/chess/' && rel !== 'electricity-tracker/') return;
        if (/-detail\.html$/.test(rel)) return;
        var KEY = 'jfk-recent-v1';
        var list = JSON.parse(localStorage.getItem(KEY) || '[]');
        if (!Array.isArray(list)) list = [];
        list = list.filter(function (x) { return x && x.p !== rel; });
        list.unshift({ p: rel, t: Date.now() });
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, 6)));
    } catch (e) { /* 被擋就不記 */ }
})();

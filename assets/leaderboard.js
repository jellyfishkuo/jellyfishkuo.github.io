/*
 * 全球排行榜（Supabase）：數字方格 schulte、跑酷 runner 共用。
 * 資料表與檢查成績的函式在 tools/leaderboard/schema.sql（貼到 Supabase 的 SQL Editor 執行）。
 *
 * 頁面用法（<head> 載入：<script src="../assets/leaderboard.js" defer></script>）：
 *   jfkBoard.enabled                               → 沒設定網址／金鑰時是 false，頁面照舊只有本機排行榜
 *   jfkBoard.uploadUI(el, 'schulte', payload, fmt) → 在 el 裡放「上傳到全球排行榜」（第一次會先問暱稱）
 *   jfkBoard.top('schulte', 1)                      → Promise：前幾名 [{ name, score, … }]（首頁用）
 *   jfkBoard.renderTop(ol, 'schulte', fmt, rows)   → 把全球前 rows 名（預設 10）畫進 <ol>，自己那筆會標出來；一律畫滿 rows 列，切換時高度不變
 * payload：{ score, misses, taps }（schulte：秒、失誤、25 下點對的時間）或 { score, secs }（runner：公尺、遊戲秒數）
 *
 * 網址和金鑰是公開值（本來就會出現在網頁上），寫入權限由資料庫函式控管，不是靠藏金鑰。
 */
(function () {
    'use strict';
    var URL_ = 'https://mbqiskktmchazwtsbjnh.supabase.co';
    var KEY = 'sb_publishable_sU73Tn-Txb1Uy82nbEBuJg_ERTOKM7L';   // publishable key（公開值）

    // 本機測試：localhost 可以用 localStorage jfk-board-test = {"url":…,"key":…} 指到測試伺服器
    try {
        if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
            var t = JSON.parse(localStorage.getItem('jfk-board-test') || 'null');
            if (t && t.url) { URL_ = t.url; KEY = t.key || 'test'; }
        }
    } catch (e) { /* 沒有就算了 */ }

    var NAME_KEY = 'jfk-board-name', DEV_KEY = 'jfk-board-device';
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 被擋就不記 */ } }

    function device() {
        var d = get(DEV_KEY);
        if (!d || d.length < 8) {
            d = 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
            set(DEV_KEY, d);
        }
        return d;
    }
    function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12); }

    function rpc(fn, body) {
        var h = { 'Content-Type': 'application/json', apikey: KEY };
        if (/^eyJ/.test(KEY)) h.Authorization = 'Bearer ' + KEY;   // 舊式 anon key 是 JWT，要一起放
        var ctl = window.AbortController ? new AbortController() : null;
        var timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : 0;
        return fetch(URL_.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
            method: 'POST', headers: h, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined
        }).then(function (r) {
            clearTimeout(timer);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        }, function (e) { clearTimeout(timer); throw e; });
    }

    var WHY = {
        fast: '這個成績快得不太像人類，沒有收錄', taps: '這局的紀錄對不上，沒有收錄', speed: '距離跟時間對不上，沒有收錄',
        often: '送太快了，等幾秒再試', name: '暱稱要 1～12 個字', score: '成績不在範圍內', secs: '成績不在範圍內'
    };

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    var css =
        '.jfk-up{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;margin-top:10px;font-size:.85rem}' +
        '.jfk-up input{width:9.5em;min-height:38px;padding:4px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:inherit;font:inherit}' +
        '.jfk-up button{min-height:38px;padding:4px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font:inherit;font-weight:700;cursor:pointer}' +
        '.jfk-up button.go{background:linear-gradient(135deg,#7c3aed,#06b6d4);border-color:transparent;color:#fff}' +
        '.jfk-up button.link{border:0;background:none;text-decoration:underline;font-weight:400;padding:4px;min-height:0}' +
        '.jfk-up .note{flex-basis:100%;text-align:center;opacity:.85}' +
        '[data-theme="light"] .jfk-up input,[data-theme="light"] .jfk-up button{border:2px solid #1d2b12;background:#fff;color:#1d2b12}' +
        '[data-theme="light"] .jfk-up button.go{background:#ffb02e}' +
        '[data-theme="light"] .jfk-up button.link{border:0;background:none}';
    var styled = false;
    function style() {
        if (styled) return;
        styled = true;
        var s = document.createElement('style');
        s.textContent = css;
        document.head.appendChild(s);
    }

    /* 上傳按鈕（第一次先輸入暱稱）。onDone(result) 在上傳成功後呼叫，可以拿來重畫全球榜 */
    function uploadUI(box, game, payload, onDone) {
        if (!URL_) return;
        style();
        box.textContent = '';
        var wrap = el('div', 'jfk-up');
        box.appendChild(wrap);
        var name = cleanName(get(NAME_KEY));

        function send(n) {
            wrap.textContent = '';
            wrap.appendChild(el('span', 'note', '上傳中…'));
            var body = { p_game: game, p_device: device(), p_name: n, p_score: payload.score, p_misses: payload.misses || 0 };
            if (payload.taps) body.p_taps = payload.taps;
            if (payload.secs != null) body.p_secs = payload.secs;
            rpc('submit_score', body).then(function (r) {
                wrap.textContent = '';
                if (r && r.ok) {
                    wrap.appendChild(el('span', 'note', '🌏 全球第 ' + r.rank + ' 名（共 ' + r.total + ' 人）' + (r.better ? '' : '・你之前的成績比較好，排行榜放那一筆')));
                    if (onDone) onDone(r);
                } else {
                    wrap.appendChild(el('span', 'note', WHY[r && r.why] || '沒有收錄'));
                }
            }).catch(function () {
                wrap.textContent = '';
                wrap.appendChild(el('span', 'note', '連不上排行榜，成績還是記在這台裝置裡'));
                var again = el('button', '', '再試一次');
                again.type = 'button';
                again.onclick = function () { send(n); };
                wrap.appendChild(again);
            });
        }

        function ask() {
            wrap.textContent = '';
            var input = el('input');
            input.type = 'text'; input.maxLength = 12; input.placeholder = '取個暱稱'; input.value = name;
            input.setAttribute('aria-label', '排行榜暱稱');
            var go = el('button', 'go', '上傳');
            go.type = 'button';
            function submit() {
                var n = cleanName(input.value);
                if (!n) { input.focus(); return; }
                name = n; set(NAME_KEY, n);
                send(n);
            }
            go.onclick = submit;
            input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
            wrap.append(input, go);
            wrap.appendChild(el('span', 'note', '暱稱會公開在全球排行榜上'));
            setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { /* 不重要 */ } }, 0);
        }

        if (!name) {
            var b0 = el('button', 'go', '🌏 上傳到全球排行榜');
            b0.type = 'button';
            b0.onclick = ask;
            wrap.appendChild(b0);
            return;
        }
        var b = el('button', 'go', '🌏 上傳到全球排行榜');
        b.type = 'button';
        b.onclick = function () { send(name); };
        var ch = el('button', 'link', '暱稱：' + name + '（改）');
        ch.type = 'button';
        ch.onclick = ask;
        wrap.append(b, ch);
    }

    /* 全球前 rows 名，畫成跟本機排行榜一樣的 <li>（.no .who .t .d），自己那筆加 .new；不足的補空列 */
    function renderTop(ol, game, fmt, rows) {
        if (!URL_) return Promise.resolve();
        rows = rows || 10;
        function fill(list, msg) {
            ol.textContent = '';
            for (var k = 0; k < rows; k++) {
                var x = list[k], li;
                if (x) {
                    li = el('li', x.me ? 'new' : '');
                    li.append(el('span', 'no', (k + 1) + '.'), el('span', 'who', x.name), el('span', 't', fmt(Number(x.score))),
                        el('span', 'd', String(x.d || '').slice(5).replace('-', '/')));
                } else {
                    li = el('li', 'empty');
                    li.append(el('span', 'no', (k + 1) + '.'), el('span', 't', k === list.length && msg ? msg : '—'));
                }
                ol.appendChild(li);
            }
        }
        fill([], '讀取中…');
        return rpc('top_scores', { p_game: game, p_limit: rows, p_device: device() }).then(function (r) {
            var top = (r && r.top) || [];
            fill(top, top.length ? '' : '還沒有人上榜，第一名是你的');
        }).catch(function () { fill([], '連不上全球排行榜，等一下再試'); });
    }

    // 只拿前幾名的資料（首頁「最近更新」顯示目前第一名用）；失敗時回傳空陣列
    function top(game, n) {
        if (!URL_) return Promise.resolve([]);
        return rpc('top_scores', { p_game: game, p_limit: n || 1 })
            .then(function (r) { return (r && r.top) || []; })
            .catch(function () { return []; });
    }

    window.jfkBoard = { enabled: !!URL_, uploadUI: uploadUI, renderTop: renderTop, top: top, device: device };
})();

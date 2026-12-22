/* 果汁龍手上拿的東西可以換（寵物升級的獎勵）。
 * 身體跟 assets/dragon.svg 一樣，只有手上那一杯換掉；改 dragon.svg 的身體時這裡也要一起改。
 * 用法：jfkDragon('cola') 回傳 <svg> 字串；jfkDragonURL('cola') 回傳 data: URL（給 <img>、canvas 用）。
 * 第二個參數可以指定成長階段、表情、配件、外框（見 jfkDragon 上面的說明）。
 * 寵物頁、首頁那隻、跑酷都讀 localStorage jfk-pet-v1 的 hold。 */
(function () {
    var STRAW = '<path d="M11 33 L13 29.2" stroke="#f2f2f2" stroke-width="2" stroke-linecap="round"/>';
    // [代號, 衣櫃圖示, 名稱, 幾級解鎖, 畫法]
    var HOLDS = [
        ['juice', '🧃', '蘋果汁', 1,
            STRAW +
            '<rect x="5" y="32" width="11" height="14" rx="2" fill="#ffb02e"/>' +
            '<path d="M5 34 a2 2 0 0 1 2 -2 h7 a2 2 0 0 1 2 2 v1.5 h-11 z" fill="#ff8a1f"/>' +
            '<circle cx="9.4" cy="41" r="2.2" fill="#e8413c"/><circle cx="11.6" cy="41" r="2.2" fill="#e8413c"/>' +
            '<path d="M10.5 38.8 c0 -1.2 0.6 -2 1.6 -2.4" stroke="#6b3b1a" stroke-width="0.8" stroke-linecap="round" fill="none"/>' +
            '<path d="M11 38 c1.2 -1.4 2.6 -1.2 3 -0.8 c-0.8 1 -2 1.3 -3 0.8 z" fill="#4caf2a"/>'],
        ['milk', '🥛', '牛奶', 3,
            '<path d="M5.5 33.5 L8 30 H13 L15.5 33.5 Z" fill="#dfe8f5" stroke="#8aa2c4" stroke-width="0.7" stroke-linejoin="round"/>' +
            '<rect x="5.5" y="33.5" width="10" height="12.5" rx="1.2" fill="#ffffff" stroke="#8aa2c4" stroke-width="0.7"/>' +
            '<rect x="5.5" y="38" width="10" height="3.6" fill="#3b82f6"/>' +
            '<circle cx="10.5" cy="43.6" r="1" fill="#3b82f6"/>'],
        ['cola', '🥤', '可樂', 5,
            '<path d="M11 31.5 L13 27.6" stroke="#f2f2f2" stroke-width="2" stroke-linecap="round"/>' +
            '<rect x="6" y="31.5" width="9" height="14.5" rx="2" fill="#d62828"/>' +
            '<rect x="6.6" y="31" width="7.8" height="1.5" rx="0.7" fill="#d9d9d9"/>' +
            '<rect x="6.6" y="45.2" width="7.8" height="1.3" rx="0.6" fill="#bdbdbd"/>' +
            '<path d="M6 39.6 c3 -2.2 6 1.2 9 -1.4 v1.7 c-3 2.4 -6 -0.8 -9 1.4 z" fill="#ffffff"/>'],
        ['lemon', '🍋', '檸檬汁', 7,
            STRAW +
            '<path d="M5 32 H16 L14.8 46 H6.2 Z" fill="#fff8c4"/>' +
            '<path d="M5.3 35 H15.7 L14.8 46 H6.2 Z" fill="#ffe14d"/>' +
            '<circle cx="14.6" cy="32.2" r="2.6" fill="#fff176" stroke="#f5c400" stroke-width="0.7"/>' +
            '<path d="M14.6 30 V34.4 M12.6 32.2 H16.6" stroke="#f5c400" stroke-width="0.5"/>'],
        ['melon', '🍉', '西瓜汁', 12,
            STRAW +
            '<path d="M5 32 H16 L14.8 46 H6.2 Z" fill="#ffe3e8"/>' +
            '<path d="M5.3 34.5 H15.7 L14.8 46 H6.2 Z" fill="#ff6b81"/>' +
            '<path d="M12 31.4 a3.2 3.2 0 0 0 6 0 z" fill="#ff4d6d" stroke="#2e9e44" stroke-width="0.9"/>' +
            '<circle cx="14.4" cy="32.3" r="0.35" fill="#222"/><circle cx="15.8" cy="32.5" r="0.35" fill="#222"/>'],
        ['boba', '🧋', '珍珠奶茶', 17,
            '<path d="M10.5 33 L12.6 26.8" stroke="#ff7eb6" stroke-width="2.4" stroke-linecap="round"/>' +
            '<path d="M5 31.5 H16 L14.6 46 H6.4 Z" fill="#e2bf8f"/>' +
            '<path d="M4.6 31.6 a5.9 2.4 0 0 1 11.8 0 z" fill="#ffffff" opacity="0.85"/>' +
            '<g fill="#3b2314"><circle cx="7.6" cy="44.4" r="1"/><circle cx="9.8" cy="44.6" r="1"/><circle cx="12" cy="44.4" r="1"/><circle cx="13.6" cy="43" r="1"/><circle cx="8.6" cy="42.6" r="1"/><circle cx="11" cy="42.7" r="1"/></g>'],
        ['grape', '🍇', '葡萄汁', 22,
            STRAW +
            '<path d="M5 32 H16 L14.8 46 H6.2 Z" fill="#efe3ff"/>' +
            '<path d="M5.3 34.6 H15.7 L14.8 46 H6.2 Z" fill="#8e44c9"/>' +
            '<g fill="#6a2c9e"><circle cx="13.6" cy="31.4" r="1.1"/><circle cx="15.6" cy="31.4" r="1.1"/><circle cx="14.6" cy="33" r="1.1"/></g>' +
            '<path d="M14.6 30.3 c0.3 -0.9 1 -1.4 1.8 -1.5" stroke="#4caf2a" stroke-width="0.7" stroke-linecap="round" fill="none"/>'],
        ['mango', '🥭', '芒果冰沙', 27,
            '<path d="M10.5 31 L12.8 25.8" stroke="#2fb8c4" stroke-width="2.2" stroke-linecap="round"/>' +
            '<path d="M5.4 32.5 H15.6 L14.4 46 H6.6 Z" fill="#ffb627"/>' +
            '<path d="M5.4 38 H15.1 L14.9 40 H5.6 Z" fill="#ffd36b"/>' +
            '<path d="M4.8 32.6 C5 28.6 16 28.6 16.2 32.6 Z" fill="#ffc94a" stroke="#f29a00" stroke-width="0.6"/>' +
            '<circle cx="8.4" cy="30.6" r="0.9" fill="#ff8a1f"/>'],
        // 黃金蘋果汁：不看等級，禮物櫃收集 GOLD_NEED 個小禮物才解鎖（寵物頁判斷）
        ['gold', '✨', '黃金蘋果汁', 0,
            '<path d="M11 33 L13 29.2" stroke="#fff3b0" stroke-width="2" stroke-linecap="round"/>' +
            '<rect x="5" y="32" width="11" height="14" rx="2" fill="#f5c400" stroke="#b8860b" stroke-width="0.6"/>' +
            '<path d="M5 34 a2 2 0 0 1 2 -2 h7 a2 2 0 0 1 2 2 v1.5 h-11 z" fill="#e0a800"/>' +
            '<circle cx="9.4" cy="41" r="2.2" fill="#fff3b0"/><circle cx="11.6" cy="41" r="2.2" fill="#fff3b0"/>' +
            '<path d="M11 38 c1.2 -1.4 2.6 -1.2 3 -0.8 c-0.8 1 -2 1.3 -3 0.8 z" fill="#ffffff"/>' +
            '<path d="M6.6 27.4 l0.5 1.2 l1.2 0.5 l-1.2 0.5 l-0.5 1.2 l-0.5 -1.2 l-1.2 -0.5 l1.2 -0.5 z M16.8 36 l0.4 0.9 l0.9 0.4 l-0.9 0.4 l-0.4 0.9 l-0.4 -0.9 l-0.9 -0.4 l0.9 -0.4 z" fill="#fff8c4"/>']
    ];
    window.JFK_GOLD_NEED = 8;
    // ── 身體拆成「頭」和「身體」兩組，才能依成長階段改比例（寶寶頭大身體小、背刺短）──
    // 背刺：[底邊點1, 尖端, 底邊點2]；前兩根長在頭後面，跟著頭走
    var SPIKES = [
        [30.5, 11.4, 35.8, 8.2, 35.6, 14.6], [36.8, 15, 43.2, 15.8, 38.4, 21.4],
        [38.3, 23.6, 44.6, 25.6, 39, 30.4], [40.8, 34.2, 48, 32.6, 45.6, 38.6], [47.6, 40.3, 55.2, 37.8, 53.2, 42.6]
    ];
    function spikes(list, k) {   // k：尖端往底邊縮放（寶寶的背刺短）
        return '<path d="' + list.map(function (t) {
            var mx = (t[0] + t[4]) / 2, my = (t[1] + t[5]) / 2, r = function (v) { return Math.round(v * 100) / 100; };
            return 'M' + t[0] + ' ' + t[1] + ' L' + r(mx + (t[2] - mx) * k) + ' ' + r(my + (t[3] - my) * k) + ' L' + t[4] + ' ' + t[5] + ' Z';
        }).join(' ') + '" fill="#5fa318"/>';
    }
    var HEAD = '<path d="M10.5 19 C10.5 13 16 10 23 10 C31 10 37 13 38 19 C38.6 23 38 26 34 28.5 C30 30 26 29.8 23 29.5 C16 29.5 10.5 26 10.5 19 Z" fill="#9bd72f"/>';
    var BODY = '<path d="M24 26 C30 24.5 36 24 38.3 22 C39 25 37.5 28 39 31 C42 37 48 41 56 43 C59 44 59 47 56 47 L31 48 C24 48 20 45 20 39 C20 35 21 31.5 24 26 Z" fill="#9bd72f"/>';
    var FEET = '<ellipse cx="27" cy="48.6" rx="1.2" ry="1.7" fill="#6fae1f"/><ellipse cx="33" cy="48.8" rx="1.2" ry="1.7" fill="#6fae1f"/>';
    var TOOTH = '<path d="M18.2 23.7 l3 -0.3 l-1.2 3.1 z" fill="#fff"/>';
    // 表情：normal 平常、happy 開心（吃飽、被摸頭）、hungry 肚子餓、flat 餓扁扁
    var FACES = {
        normal: '<circle cx="18.5" cy="15.8" r="1.6" fill="#111"/>' + TOOTH +
            '<path d="M12.4 22.6 c3 1.3 6.6 1.5 10 0.5" stroke="#2c4a12" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
        happy: '<path d="M16.7 16.6 q1.8 -2.6 3.6 0" stroke="#111" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="23.2" cy="19.4" rx="2.1" ry="1.2" fill="#ff8fa3" opacity="0.7"/>' + TOOTH +
            '<path d="M12.2 22 c3 2.4 7 2.6 10.4 0.9" stroke="#2c4a12" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
        hungry: '<circle cx="18.5" cy="16.2" r="1.4" fill="#111"/>' +
            '<path d="M16.6 12.9 l3.6 0.9" stroke="#2c4a12" stroke-width="0.9" stroke-linecap="round"/>' + TOOTH +
            '<path d="M12.6 23.4 c3 -0.8 6.6 -0.9 10 -0.2" stroke="#2c4a12" stroke-width="1.4" stroke-linecap="round" fill="none"/>' +
            '<path d="M25.6 12.6 c-0.9 1.3 -1.2 2 -0.6 2.6 c0.6 0.5 1.4 0 1.2 -0.8 c-0.1 -0.5 -0.3 -1 -0.6 -1.8 z" fill="#7cc8ff"/>',
        flat: '<path d="M16.8 16 h3.4" stroke="#111" stroke-width="1.2" stroke-linecap="round"/>' +
            '<path d="M12.6 23.1 q1.7 -1.1 3.4 0 t3.4 0 t3.2 0" stroke="#2c4a12" stroke-width="1.3" stroke-linecap="round" fill="none"/>'
    };
    // 配件：key 是寵物頁衣櫃的 emoji（存在 jfk-pet-v1 的 hat/face/neck/side），畫在頭的座標上，跟著頭一起長大
    var ACC = {
        // 頭上
        '🎓': '<path d="M21.6 8.4 h8.4 v3.4 c-2.8 1 -5.6 1 -8.4 0 z" fill="#222"/><path d="M15.6 8 L25.8 4.4 L36 8 L25.8 11.6 Z" fill="#333"/>' +
            '<path d="M25.8 8 L33.2 9.6 V14" stroke="#ffcc33" stroke-width="0.8" fill="none"/><circle cx="33.2" cy="14.4" r="1" fill="#ffcc33"/>',
        '🎩': '<rect x="19.4" y="0.6" width="10.2" height="9" rx="1" fill="#222"/><rect x="19.4" y="6.4" width="10.2" height="1.9" fill="#d62828"/>' +
            '<ellipse cx="24.5" cy="9.8" rx="8.2" ry="1.7" fill="#222"/>',
        '👑': '<path d="M18.3 11.3 L17.8 4 L21.5 7 L24.5 2.8 L27.5 7 L31.2 4 L30.7 11.3 Q24.5 9.6 18.3 11.3 Z" fill="#ffcc33" stroke="#e0a800" stroke-width="0.5" stroke-linejoin="round"/>' +
            '<circle cx="24.5" cy="8" r="1" fill="#e8413c"/><circle cx="21" cy="8.7" r="0.7" fill="#3b82f6"/><circle cx="28" cy="8.7" r="0.7" fill="#3b82f6"/>',
        // 臉上：側臉，近的鏡片蓋住眼睛，遠的那片從臉前面露出一點
        '🕶️': '<path d="M22 15.2 L30.5 14.2" stroke="#222" stroke-width="0.9" stroke-linecap="round"/><path d="M15.6 15.4 H12.4" stroke="#222" stroke-width="0.9"/>' +
            '<rect x="15.4" y="13.4" width="6.8" height="4.6" rx="1.7" fill="#1a1a1a"/><rect x="10.2" y="13.9" width="2.8" height="3.9" rx="1.1" fill="#1a1a1a"/>' +
            '<path d="M16.6 14.6 h2" stroke="#fff" stroke-width="0.6" stroke-linecap="round" opacity="0.6"/>',
        '🥽': '<path d="M11.4 15.4 C20 13.6 30 13.6 37.8 15.8" stroke="#3b82f6" stroke-width="2.2" fill="none"/>' +
            '<rect x="15" y="12.9" width="7.4" height="5.6" rx="2.3" fill="#bfe9ff" opacity="0.75" stroke="#555" stroke-width="0.9"/>',
        // 脖子
        '🧣': '<path d="M21.4 27.8 C27 30.4 33 30.2 38.6 27.2 L39.2 30.2 C33.4 33.2 27 33.4 20.9 30.8 Z" fill="#e8413c"/>' +
            '<path d="M32.8 31.2 L35.8 30.6 L36.4 37.6 L33.4 38 Z" fill="#c62f2a"/>' +
            '<path d="M24.6 29.5 v2.6 M28.6 30.2 v2.7 M32.4 30 v2.6" stroke="#fff" stroke-width="0.6" opacity="0.7"/>',
        '🏅': '<path d="M24 28.4 L28.6 35 L33.6 28.4" stroke="#3b82f6" stroke-width="1.6" fill="none" stroke-linejoin="round"/>' +
            '<circle cx="28.6" cy="36.4" r="2.7" fill="#ffcc33" stroke="#e0a800" stroke-width="0.6"/>' +
            '<path d="M28.6 34.9 l0.5 1 l1.1 0.1 l-0.8 0.7 l0.3 1.1 l-1.1 -0.6 l-1.1 0.6 l0.3 -1.1 l-0.8 -0.7 l1.1 -0.1 z" fill="#fff3b0"/>',
        // 頭的側邊（後腦勺；畫的時候再往右下移一點，免得被帽子蓋住）
        '🎀': '<path d="M31 12.6 L27.4 10 L27.6 15.2 Z M31 12.6 L34.6 9.8 L34.6 15 Z" fill="#ff5fa2"/><circle cx="31" cy="12.6" r="1.3" fill="#e03b85"/>',
        '🌸': '<g fill="#ffb3cf"><circle cx="31" cy="10.6" r="1.5"/><circle cx="32.9" cy="12" r="1.5"/><circle cx="32.2" cy="14.2" r="1.5"/><circle cx="29.8" cy="14.2" r="1.5"/><circle cx="29.1" cy="12" r="1.5"/></g><circle cx="31" cy="12.5" r="1" fill="#ffcc33"/>',
        '⭐': '<path d="M31.4 8.6 l1.2 2.5 l2.7 0.4 l-2 1.9 l0.5 2.7 l-2.4 -1.3 l-2.4 1.3 l0.5 -2.7 l-2 -1.9 l2.7 -0.4 z" fill="#ffcc33" stroke="#e0a800" stroke-width="0.5" stroke-linejoin="round"/>'
    };
    // 成長階段：b 身體大小、h 頭大小、k 背刺長度、n 幾根背刺
    var STAGE = {
        1: { b: 0.72, h: 1.14, k: 0.45, n: 4 },   // 寶寶：頭大、身體圓小、背刺短
        2: { b: 0.86, h: 1.06, k: 0.72, n: 5 },   // 小果汁龍
        3: { b: 1, h: 1, k: 1, n: 5 },            // 果汁龍（原本的樣子）
        4: { b: 1, h: 0.98, k: 1.18, n: 5 }       // 大果汁龍：背刺更長
    };
    window.JFK_DRAGON_ACC = Object.keys(ACC);
    var HAND =
        '<ellipse cx="17.6" cy="37.4" rx="1.6" ry="1.15" fill="#7cbb22"/>' +
        '<ellipse cx="20.9" cy="39" rx="1.6" ry="1.15" fill="#7cbb22"/>';

    function find(id) {
        for (var i = 0; i < HOLDS.length; i++) if (HOLDS[i][0] === id) return HOLDS[i];
        return HOLDS[0];
    }
    window.JFK_HOLDS = HOLDS.map(function (h) { return h.slice(0, 4); });
    /* opt（都可以省略）：
     *   stage 1～4（寶寶～大果汁龍，預設 3）、face 表情（FACES 的 key）、acc 配件 emoji 陣列、
     *   outline 加深色外框（淺色主題用）、tall 上面多留 8 單位放帽子（圖變成 56×54，寵物頁、首頁那隻用） */
    window.jfkDragon = function (id, opt) {
        opt = opt || {};
        var st = STAGE[opt.stage] || STAGE[3], acc = opt.acc || [];
        var pick = function (list) { return acc.filter(function (a) { return list.indexOf(a) >= 0; }).map(function (a) { return ACC[a]; }).join(''); };
        var neckY = 48 - 20 * st.b;   // 身體以腳底為中心縮放後，脖子 (30, 28) 跑到的位置
        var head = '<g transform="translate(30 ' + neckY + ') scale(' + st.h + ') translate(-30 -28)">' +
            spikes(SPIKES.slice(0, 2), st.k) + HEAD + (FACES[opt.face] || FACES.normal) +
            pick(['🕶️', '🥽']) + '<g transform="translate(2 3.4)">' + pick(['🎀', '🌸', '⭐']) + '</g>' + pick(['🎓', '🎩', '👑']) + pick(['🧣', '🏅']) + '</g>';
        var body = '<g transform="translate(30 48) scale(' + st.b + ') translate(-30 -48)">' +
            spikes(SPIKES.slice(2, st.n), st.k) + FEET + BODY + find(id)[4] + HAND + '</g>';
        var art = body + head;
        // 外框：整隻先用深色粗線畫一次，再蓋上原本的圖，只會露出最外圈
        if (opt.outline) art = '<defs><g id="d">' + art + '</g></defs><use href="#d" stroke="#1d2b12" stroke-width="2.2" stroke-linejoin="round"/><use href="#d"/>';
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (opt.tall ? '4 2 56 54' : '4 10 56 46') + '"><g transform="translate(0 4)">' + art + '</g></svg>';
    };
    window.jfkDragonURL = function (id, opt) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.jfkDragon(id, opt)); };
    // 目前寵物手上拿的（讀不到就是蘋果汁）
    window.jfkPetHold = function () {
        try { var p = JSON.parse(localStorage.getItem('jfk-pet-v1') || '{}'); return p && typeof p.hold === 'string' ? find(p.hold)[0] : 'juice'; } catch (e) { return 'juice'; }
    };
})();

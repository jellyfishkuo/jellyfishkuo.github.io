/* 資料庫觀念的自動玩家：test.py 把這個檔案放進頁面，一個觀念一個觀念用「點畫面」玩到全部任務完成。
 * 每點一下就檢查：說明框的字沒有超出來、每張卡的位置和高度都沒有動（內容變長變短不能推動別的區塊）。
 * 回傳 { ok, goals, msgs 出現過幾種說明, maxSay 說明最高要幾 px, bad: [問題…] } */
window.playLevel = async key => {
    location.hash = 'db-' + key;
    await new Promise(r => setTimeout(r, 30));
    const root = document.getElementById('dbLevel'), q = (s, e = root) => e.querySelector(s), qa = (s, e = root) => [...e.querySelectorAll(s)];
    await document.fonts.ready; await new Promise(r => setTimeout(r, 30));
    const bad = [], msgs = new Set(); let maxSay = 0;
    const pos = () => ['.dbo1', '.stage', '.box', '.quiz', '.take'].map(c => { const r = q(c).getBoundingClientRect(); return c + ':' + Math.round((r.top + scrollY) / 2) + '+' + Math.round(r.height / 2); })
        .concat(q('.rbody') ? ['.rbody:' + Math.round((q('.rbody').getBoundingClientRect().top + scrollY) / 2)] : []).join(' ');
    const first = pos();
    const say = () => q('.say > div');
    const look = what => {
        const now = pos(), m = say().innerHTML;
        if (now !== first) bad.push(`版面動了（${what}）\n    ${first}\n    ${now}`);
        msgs.add(m);
        const need = say().scrollHeight; maxSay = Math.max(maxSay, need);
        if (q('.say').scrollHeight > q('.say').clientHeight + 1) bad.push(`說明框放不下（${need}px）：${say().textContent}`);
        if (/undefined|NaN|null/.test(say().textContent)) bad.push('說明怪怪的：' + say().textContent);
        if (document.documentElement.scrollWidth > innerWidth) bad.push('橫向捲動 ' + what);
    };
    const click = e => { if (!e) throw new Error(key + ' 找不到要點的東西'); if (e.disabled) throw new Error(key + ' 按鈕不能按：' + e.textContent); e.click(); look(e.textContent.slice(0, 20)); };
    const btn = t => qa('.box button').find(b => b.textContent.startsWith(t));
    const next = () => qa('.say button').find(b => b.style.visibility === 'visible');
    const good = () => q('.say').classList.contains('good');
    const tryAll = box => { for (const b of qa('.btn', box)) { click(b); if (b.classList.contains('yes')) return; } bad.push('選項全部試過都不對'); };
    const subsets = n => [...Array(1 << n).keys()].slice(1).sort((a, b) => a.toString(2).replace(/0/g, '').length - b.toString(2).replace(/0/g, '').length);
    // 點欄位名稱、按確定，所有組合都試；回傳成功的組合有幾個
    const tryCols = submit => {
        const ths = () => qa('.box th.tap'), n = ths().length, names = ths().map(t => t.textContent);
        click(btn(submit));
        for (const s of subsets(n)) {
            ths().forEach((t, i) => { if (t.classList.contains('on') !== !!(s >> i & 1)) click(ths()[i]); });
            click(btn(submit));
            if (next()) return names.filter((_, i) => s >> i & 1).join('＋');
        }
        bad.push('欄位組合全部試過都不對');
    };
    const rounds = (n, f) => { for (let i = 0; i < n; i++) { f(i); if (!next()) { bad.push(`第 ${i + 1} 題做完沒有出現下一題`); return; } if (i < n - 1) click(next()); } };
    const answers = [];
    look('開始');
    const play = {
        split() {
            rounds(3, i => {
                const td = (r, c) => q(`.box tbody tr:nth-child(${r}) td:nth-child(${c})`);
                if (i === 0) { click(btn('改好了')); click(td(1, 3)); click(btn('改好了')); click(td(2, 3)); click(btn('改好了')); click(td(2, 3)); click(td(3, 3)); click(td(6, 3)); click(btn('改好了')); }
                if (i === 1) { click(btn('就這些')); click(btn('小明住')); click(btn('小美住')); click(btn('洋芋片')); click(btn('就這些')); click(btn('小明住')); click(btn('就這些')); }
                if (i === 2) { click(q('.mtw:nth-child(3) td')); click(q('.mtw:nth-child(1) tbody tr:first-child td:nth-child(2)')); }
            });
        },
        key() { rounds(5, () => answers.push(tryCols('這就是主鍵'))); },
        nf() { rounds(4, i => { if (!i) { click(q('.box td.tap')); qa('.box tbody tr').forEach(tr => click(tr.lastChild)); } else answers.push(tryCols('拆出去')); }); },
        fk() { rounds(6, () => tryAll(q('.box .opts'))); },
        plan() { rounds(7, () => { tryAll(q('.box .opts')); answers.push(q('.bars span').textContent); }); },
        phen() { rounds(5, () => tryAll(q('.box .opts'))); },
        rel() {
            rounds(5, () => {
                const Q = qa('.relq'), how = qa('.box .opts').pop();
                let n = 0, hit = null;
                for (const a of [0, 1]) for (const b of [0, 1]) { click(qa('.btn', Q[0])[a]); click(qa('.btn', Q[1])[b]); if (how.style.visibility === 'visible') { n++; hit = [a, b]; } }
                if (n !== 1) bad.push('關係的答案不是剛好一種');
                click(qa('.btn', Q[0])[hit[0]]); click(qa('.btn', Q[1])[hit[1]]);
                tryAll(how); answers.push(hit.join());
            });
        },
        btree() {
            const walk = t => { let g = 0; while (qa('button.bs').length && g++ < 9) { const ks = qa('.bn.on .bk').map(k => +k.textContent), w = ks.filter(k => t >= k).length, s = qa('button.bs'); click(s[(w + 1) % s.length]); click(qa('button.bs')[w]); } };
            [46, 17, 33].forEach(t => { walk(t); if (!next()) bad.push('找不到 ' + t); click(next()); });
            walk(17); click(btn('找完了')); click(btn('看右邊')); click(btn('看右邊')); click(btn('看右邊')); click(btn('找完了'));
            answers.push(q('.cnt').textContent);
        },
        grow() {
            click(btn('加 1'));
            for (let i = 0; i < 8 && !/3 層/.test(q('.cnt').textContent); i++) click(btn('加到'));
            for (let i = 0; i < 30 && !btn('加 1').disabled; i++) click(btn('加 1'));
            answers.push(q('.cnt').textContent);
            click(btn('重來'));
        },
        order() {
            const L = qa('.ql').map(b => b.textContent.split(/\s/)[0]), at = k => qa('.ql')[L.indexOf(k)];
            click(at('LIMIT')); ['FROM', 'WHERE', 'GROUP', 'HAVING', 'SELECT', 'ORDER', 'LIMIT'].forEach(k => { const w = L.find(x => !at(x).classList.contains('done') && x !== k); if (w) click(at(w)); click(at(k)); answers.push(q('.box .mtt').textContent); });
            click(at('WHERE')); click(btn('↻'));
        },
        async join() {
            click(btn('比下一個')); click(btn('自動')); for (let i = 0; i < 60 && !/20 次/.test(q('.cnt').textContent); i++) { await new Promise(r => setTimeout(r, 60)); look('自動'); }
            click(btn('分桶')); let g = 0;
            while (!q('.goals li:nth-child(2)').classList.contains('done') && g++ < 40) { const k = +say().querySelector('b').textContent.match(/\d+/)[0] % 3; click(qa('.bucket')[(k + 1) % 3]); click(qa('.bucket')[say().textContent.match(/餘 (\d)/)[1]]); }
            answers.push(q('.cnt').textContent);
        },
        acid() {
            const go = n => { for (let i = 0; i < n; i++) click(btn('下一步')); click(btn('⚡')); click(btn('重來')); };
            go(0); go(1); go(2); click(btn('用交易')); [1, 2, 3, 4].forEach(go);
        },
        lost() {
            const a = '果汁龍的', b = '小明的', run = s => { [...s].forEach(c => click(btn(c === 'a' ? a : b))); answers.push(q('.stock b').textContent); click(btn('重來')); };
            run('ababab'); run('aabbba'); run('aaabbb'); click(btn('打開鎖')); run('aaabbb'); run('abaabbb'); run('babbaaa');
        },
        dead() {
            const a = '果汁龍的', b = '小明的', run = s => [...s].forEach(c => click(btn(c === 'a' ? a : b)));
            run('aaabbb'); click(btn('重來')); run('abab'); click(btn('退回小明')); run('aabbb'); click(btn('重來')); run('abba'); click(btn('退回果汁龍')); run('bbaaa');
            click(btn('順序一樣')); run('aaabbb'); click(btn('重來')); run('abababbb');
        },
        log() {
            rounds(3, () => {
                click(btn('重開機'));
                const txt = qa('.logbox > div').map(d => d.textContent.split(' ')), val = { 牛奶: 10, 麵包: 8, 蘋果汁: 12 };
                const ok = txt.filter(t => t[1] === 'COMMIT').map(t => t[0]);
                // 另一種算法：只做有 COMMIT 的，結果要跟頁面的「重做＋撤銷」一樣
                txt.forEach(t => { if (t[3] === '→' && ok.includes(t[0])) val[t[1]] = +t[4]; });
                qa('.txrow').forEach((r, i) => click(qa('.btn', r)[ok.includes('T' + (i + 1)) ? 1 : 0])); click(btn('重開機'));
                qa('.txrow').forEach((r, i) => { const w = ok.includes('T' + (i + 1)) ? 0 : 1; click(btn('重開機')); click(qa('.btn', r)[w]); }); click(btn('重開機'));
                qa('.finals div').forEach(d => { const b = d.querySelector('b').textContent, k = d.textContent.slice(0, -b.length); if (+b !== val[k]) bad.push(`救完的${k}不對：${b}，應該是 ${val[k]}`); });
            });
        },
        inject() {
            const [n, p] = qa('.fld input'), set = (u, w) => { n.value = u; p.value = w; n.dispatchEvent(new Event('input')); look('打字'); click(btn('登入')); };
            set('果汁龍', 'x'); set('果汁龍', 'apple123'); set('小明', "'"); set('小明', "x' OR 1=1 --"); set("'; DROP TABLE users; --", ''); set('<img src=x onerror=alert(1)>', "' OR '1'='1");
            click(btn('💡')); click(btn('登入')); click(btn('參數化')); click(btn('登入')); set('小明', 'x8!kQ2_z'); set('果汁龍', 'no');
            if (q('.qbox.inj img')) bad.push('輸入的字變成網頁的一部分了');
        }
    };
    await play[key]();
    qa('.quiz .qz').forEach(z => tryAll(q('.opts', z)));
    look('小測驗');
    if (!qa('.goals li').every(li => li.classList.contains('done'))) bad.push('任務沒有全部完成：' + qa('.goals li').map(li => (li.classList.contains('done') ? '✓' : '○') + li.textContent).join('、'));
    if (q('.take p').classList.contains('wait')) bad.push('「記住這句」沒有出現');
    return { ok: !bad.length, answers, msgs: msgs.size, maxSay, bad: bad.slice(0, 6) };
};

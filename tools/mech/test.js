// 機械推理頁面測試：先開 python3 -m http.server 8770，再 node tools/mech/test.js（要能 require('playwright')；四種螢幕同時跑，約 1 分鐘；後面可以加 easy／boss／hell／play／fit 只跑一部分）。截圖在 /tmp/mech/。
const fs = require('fs'), { chromium } = require('playwright');
const URL = 'http://localhost:8770/games/mech.html', fails = []; fs.mkdirSync('/tmp/mech', { recursive: true });
const IDS = ['gear', 'build', 'ratio', 'belt', 'lever', 'relay', 'pulley', 'press', 'stack', 'link', 'brace', 'water', 'planet', 'combo', 'mobile', 'truss', 'force', 'spare', 'bend', 'bridge', 'cubes', 'views', 'fold', 'dice', 'turn', 'slice'], HELLS = ['force', 'spare', 'bend', 'bridge', 'truss', 'stack', 'brace', 'cubes', 'views', 'fold', 'dice', 'turn', 'slice'], MODE = { 4: 'boss', 5: 'hell' };
async function one(b, w, h, theme, touch, part) {      // part：'fit' 只看文字長度，'easy'／'boss' 檢查每一題的版面，'play' 真的用點的玩
    const tag = w + theme[0], bad = m => fails.push(`${tag} ${m}`), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), pg = await c.newPage(); pg.setDefaultTimeout(8000);
    pg.on('pageerror', e => bad('JS 錯誤 ' + e.message)); await pg.route('**/fonts.googleapis.com/**', r => r.abort()); await pg.addInitScript(t => localStorage.setItem('jfk-theme', t), theme);
    const wide = async n => { const d = await pg.evaluate('document.documentElement.scrollWidth - innerWidth'); if (d > 0) bad(`${n} 太寬 ${d}`); };
    const press = s => (touch ? pg.tap(s) : pg.click(s));
    await pg.goto(URL); await pg.waitForSelector('.gcard'); await wide('選單'); await pg.screenshot({ path: `/tmp/mech/menu-${tag}.png` });
    // 版面：每一塊的位置、每段文字有沒有超出自己的框
    const look = () => pg.evaluate(() => ({ pos: ['.ask', '.stage', '#ctl', '#hint', '#next', '#fb'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join(); }).join(' '), over: [['題目', '.ask > span', '.ask'], ['解說', '#fb', '#fb']].filter(([, a, b]) => document.querySelector(a).scrollHeight > document.querySelector(b).clientHeight + 1 || document.querySelector(a).offsetHeight > document.querySelector(b).offsetHeight + 1).map(x => x[0]).concat([...document.querySelectorAll('#ctl .btn, .head .btn, .bar .btn')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => '按鈕 ' + e.textContent)), bottom: Math.round(document.querySelector('#fb').getBoundingClientRect().bottom + scrollY) }));
    if (part === 'fit') {      // 每種題目出 60 題，只看文字放不放得下
        for (const id of IDS) for (const x of await pg.evaluate(id => {
            const out = new Set(), over = (a, b) => a.scrollHeight > b.clientHeight + 1 || a.offsetHeight > b.clientHeight + 1, B = document.querySelector('.ask'), A = document.querySelector('.ask > span'), F = $('fb'); start(id);
            for (const lv of [1, 2, 3, 4, ...(MODES.hell.ids.includes(id) ? [5] : [])]) for (let n = 0; n < (id === 'bridge' ? 15 : 60); n++) { R.list[0][1] = lv; R.i = 0; load(); cancelAnimationFrame(raf); const t = id + lv; if (over(A, B)) out.add(t + ' 題目：' + A.textContent); $('hint').click(); if (F.scrollHeight > F.clientHeight + 1) out.add(t + ' 提示：' + F.textContent); if (Q.why) { say('<b class="bad">答錯了。</b>' + Q.why, ''); if (F.scrollHeight > F.clientHeight + 1) out.add(t + ' 解說：' + F.textContent); } document.querySelectorAll('#ctl .btn').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) out.add(t + ' 按鈕：' + e.textContent); }); }
            return [...out].slice(0, 6);
        }, id)) bad('放不下 ' + x); return c.close();
    }
    const base = {}; if (part !== 'play') for (const id of IDS) for (const lv of part === 'boss' ? [3, 4] : part === 'hell' ? HELLS.includes(id) ? [5] : [] : [1, 2]) {
        await pg.evaluate(([id, lv, m]) => { start(id, m); R.list = R.list.map(x => [x[0], lv]); load(); }, [id, lv, MODE[lv] || 'easy']);
        const check = async n => { const k = await look(); base.p = base.p || k.pos; if (k.pos !== base.p) bad(`${id}${lv} ${n} 版面移動\n   ${base.p}\n   ${k.pos}`); if (k.over.length) bad(`${id}${lv} ${n} 放不下：${k.over}｜${await pg.evaluate("$('ask').textContent + '｜' + $('fb').textContent")}`); base.bottom = k.bottom; };
        for (let n = 0; n < 5; n++) {
            await check('出題'); await press('#hint'); await check('提示'); const hand = await pg.evaluate('!!g.hand'), wrong = n % 2;
            if (!hand) { await pg.evaluate(w => choose(w ? (Q.ans + 1) % Q.opts.length : Q.ans), wrong); if (await pg.evaluate('R.res[R.i]') !== !wrong) bad(`${id} 判定不對`); }
            else {
                if (wrong) {      // 先做錯：要能再試，也能看答案
                    await pg.evaluate(() => { if (g.id === 'bridge') { act('run'); if (st.miss || R.res[R.i] === false) throw new Error('搭橋第一次失敗不該算錯'); act('run'); return act('run'); } if (g.id !== 'lever') return act('run'); const P = [-6, -5, -4, -3, 6, 5, 4, 3].filter(p => !Q.put.some(o => o.p === p)); if (Q.boxes.length === 1) return tap(P.find(p => p !== Q.sol[0])); const T = Q.put.reduce((a, o) => a + o.p * o.w, 0), a = P.find(p => T + p * Q.boxes[0] + P[P.length - 1] * Q.boxes[1]); tap(a); tap(P[P.length - 1]); });
                    if (await pg.evaluate('st.done || R.res[R.i] !== false')) bad(`${id} 做錯應該可以再試`); await check('做錯');
                    if (n === 3) { await press('#hint'); await check('看答案'); }
                }
                await pg.evaluate(() => { if (st.done) return; if (g.id === 'lever') { if (Q.boxes.length > 1) st.at.filter(p => p).forEach(p => tap(p)); return Q.sol.forEach(p => tap(p)); } if (g.id === 'bridge') { HAND.bridge.clear(Q, st); Q.sol.forEach(k => { const [a, b] = k.split('-'); st.from = -1; tap(a); tap(b); }); return act('run'); } if (Q.rope) { HAND.brace.clear(Q, st); Q.sol.forEach(v => { for (let i = 0; i <= v % 2; i++) tap(v >> 1); }); return act('run'); } const go = g.id === 'brace' ? Q.sol : Object.keys(Q.sol); if (g.id === 'brace') HAND.brace.clear(Q, st); go.forEach(k => { if (g.id === 'build') st.size = Q.sol[k]; tap(k); }); act('run'); });
                if (!await pg.evaluate('st.done') || await pg.evaluate('R.res[R.i]') !== !wrong) bad(`${id} 照答案做沒有過`);
            }
            await check('答完'); if (lv >= 3 && n === 0) { await pg.waitForTimeout(700); await pg.screenshot({ path: `/tmp/mech/${id}${MODE[lv] ? '-' + MODE[lv] : ''}-${tag}.png` }); await check('動畫'); if (await pg.evaluate("/NaN|undefined|Infinity/.test(scene.innerHTML)")) bad(`${id} 圖裡有 NaN`); }
            if (n < 4) await press('#next');
        }
        await wide(id);
    }
    if (part !== 'play') { if (touch && h >= 660 && base.bottom > h) bad(`一個畫面放不下，底部在 ${base.bottom}`); return c.close(); }

    // 真的用手指／滑鼠玩：選單點進去、點圖、點選項、結算、星星、果汁
    await pg.evaluate("localStorage.removeItem('jfk-gifts-v1'); localStorage.removeItem(STORE)"); await pg.goto(URL); await pg.waitForSelector('.gcard');
    const tapAt = async (x, y) => { const r = await pg.evaluate("(() => { const r = scene.getBoundingClientRect(); return [r.left, r.top, r.width / W]; })()"); const X = r[0] + x * r[2], Y = r[1] + y * r[2]; touch ? await pg.touchscreen.tap(X, Y) : await pg.mouse.click(X, Y); };
    const PLAY = ['water', 'stack', 'lever', 'brace', 'build', 'belt'], BOSS = ['lever', 'gear', 'combo', 'link', 'water', 'truss'];      // 後面六個開魔王再玩一次，地獄全部玩一次
    for (const [id, mode] of [...PLAY.map(x => [x, 'easy']), ...BOSS.map(x => [x, 'boss']), ...HELLS.map(x => [x, 'hell'])]) {
        const boss = mode === 'boss';
        await pg.evaluate("scrollTo(0, 0)"); await press(`[data-mode="${mode}"]`); await press(`[data-go="${id}"]`); await pg.waitForFunction(`location.hash === '#${id}${mode === 'easy' ? '' : '-' + mode}' && R && R.id === '${id}'`);
        for (let n = 0; n < 5; n++) {
            if (id === 'water') { const p = await pg.evaluate('[Q.cups[Q.ans].x, Q.cups[Q.ans].y + 15]'); await tapAt(...p); }
            else if (id === 'bridge') { for (const k of await pg.evaluate('Q.sol')) { const P = await pg.evaluate(k => k.split('-').map(n => bx(Q, +n)), k); if (await pg.evaluate('st.from') >= 0) await tapAt(...await pg.evaluate('bx(Q, st.from)')); await tapAt(...P[0]); await tapAt(...P[1]); } await press('[data-do="run"]'); }
            else if (await pg.evaluate('!!Q.rope')) { for (const v of await pg.evaluate('Q.sol')) { const r = await pg.evaluate(k => { const r = scene.querySelector(`[data-tap="${k}"]`).getBoundingClientRect(), s = scene.getBoundingClientRect(), f = W / s.width; return [(r.left + r.width / 2 - s.left) * f, (r.top + r.height / 2 - s.top) * f]; }, v >> 1); for (let i = 0; i <= v % 2; i++) await tapAt(...r); } await press('[data-do="run"]'); }
            else if (await pg.evaluate('!!Q.free') || ['views', 'fold', 'turn'].includes(id) && await pg.evaluate('!!Q.tap')) await tapAt(...await pg.evaluate("(() => { const r = scene.querySelector(`[data-tap=\"${Q.ans}\"]`).getBoundingClientRect(), s = scene.getBoundingClientRect(), f = W / s.width; return [(r.left + r.width / 2 - s.left) * f, (r.top + r.height / 2 - s.top) * f]; })()"));
            else if (await pg.evaluate('!!Q.most')) await tapAt(...await pg.evaluate('(([a, b]) => [(Q.nodes[a][0] + Q.nodes[b][0]) / 2, (Q.nodes[a][1] + Q.nodes[b][1]) / 2])(Q.bars[Q.ans])'));
            else if (id === 'spare') await tapAt(...await pg.evaluate('Q.mid[Q.ans]'));
            else if (id === 'stack' && mode === 'easy') await tapAt(await pg.evaluate('Q.cols[Q.ans].x'), 190);
            else if (id === 'lever') { const S = await pg.evaluate('Q.sol'), T = p => tapAt(180 + p * 25, 170); if (boss && n === 0) { await T(S[0]); await T(S[0]); if (await pg.evaluate('st.at.some(p => p)')) bad('再點一次沒有把箱子拿起來'); } for (const p of S) await T(p); }
            else if (id === 'combo') await tapAt(await pg.evaluate('Q.load[Q.ans].x'), 204);
            else if (id === 'brace') { for (const k of await pg.evaluate('Q.sol')) { const r = await pg.evaluate(k => { const r = scene.querySelector(`[data-tap="${k}"]`).getBoundingClientRect(), s = scene.getBoundingClientRect(), f = W / s.width; return [(r.left + r.width / 2 - s.left) * f, (r.top + r.height / 2 - s.top) * f]; }, k); await tapAt(...r); } await press('[data-do="run"]'); }
            else if (id === 'build') { for (const [k, s] of Object.entries(await pg.evaluate('Q.sol'))) { await press(`[data-size="${s}"]`); await tapAt(...await pg.evaluate(k => [Q.pegs[k].x * U, Q.pegs[k].y * U], k)); } await press('[data-do="run"]'); }
            else await press(`[data-opt="${await pg.evaluate('Q.ans')}"]`);
            if (await pg.evaluate('st.done && R.res[R.i]') !== true) bad(`${id} 第 ${n + 1} 題用點的沒有答對`); await press('#next');
        }
        await pg.waitForSelector('.jfk-result.show'); if (await pg.evaluate(([id, m]) => starsOf(id, m), [id, mode]) !== 3) bad(`${id} 沒有 3 顆星`); if (await pg.evaluate('location.hash')) bad('結束後網址沒有清掉'); await pg.click('.jfk-result .r-x');
    }
    const juice = () => pg.evaluate("(JSON.parse(localStorage.getItem('jfk-gifts-v1') || '{}').juice || {}).mech || 0"); if (await juice() !== 57) bad('果汁不是 57 瓶，是 ' + await juice());
    // 綜合測驗：全對 → 禮物；上一頁回選單
    for (const [mode, gift, sum] of [['easy', 'gear', 59], ['boss', 'crown', 63], ['hell', 'tower', 69]]) {
        await pg.evaluate('scrollTo(0, 0)'); await press(`[data-mode="${mode}"]`); await press('[data-go="mix"]'); await pg.waitForFunction(m => R && R.mix && R.mode === m, mode); await wide('綜合'); if (await pg.evaluate("new Set(R.list.map(x => x[0])).size") !== 12 || await pg.evaluate('R.list.length') !== 12) bad('綜合測驗不是 12 種');
        for (let n = 0; n < 12; n++) { await pg.evaluate(() => { if (g.hand) { HAND[g.id].solve(Q, st); act('run'); } else choose(Q.ans); }); await press('#next'); }
        if (await juice() !== sum || !await pg.evaluate(g => !!JSON.parse(localStorage.getItem('jfk-gifts-v1')).gifts[g], gift)) bad('綜合測驗的獎勵不對 ' + gift); if (await pg.textContent('#mixbest') !== '最高 12／12') bad('綜合測驗紀錄不對'); await pg.click('.jfk-result .r-x');
    }
    // 網址、上一頁、鍵盤、壞掉的紀錄、減少動態效果
    await pg.goto(URL + '#pulley'); await pg.waitForFunction("R && R.id === 'pulley'"); await pg.keyboard.press(String(await pg.evaluate('Q.ans') + 1)); if (!await pg.evaluate('R.res[0]')) bad('數字鍵沒有作用'); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Enter'); if (await pg.evaluate('R.i') !== 1) bad('Enter 沒有下一題');
    await pg.evaluate("go('lever', 'easy')"); await pg.waitForFunction("R.id === 'lever'"); await pg.focus('[data-tap]'); await pg.keyboard.press('Enter'); if (!await pg.evaluate('st.at[0]')) bad('鍵盤不能點圖'); await pg.goBack(); await pg.waitForFunction("R && R.id === 'pulley'"); await press('#quit'); if (!await pg.isVisible('#menu')) bad('回不了選單'); for (const m of ['easy', 'boss', 'hell']) { await press(`[data-mode="${m}"]`); if (await pg.evaluate("document.querySelectorAll('#grid [data-tap], #grid [tabindex]').length")) bad('選單小圖裡有按鈕'); }
    await pg.evaluate("localStorage.setItem('jfk-mech-v1', '{\"stars\":[9],\"mix\":\"x\",\"mode\":\"toString\",\"hell\":3}')"); await pg.reload(); await pg.waitForSelector('.gcard'); await pg.emulateMedia({ reducedMotion: 'reduce' });
    for (const id of IDS) { await pg.evaluate(id => { start(id, MODES.hell.ids.includes(id) ? 'hell' : 'boss'); if (g.hand) { HAND[id].solve(Q, st); act('run'); } else choose(Q.ans); }, id); if (!await pg.evaluate('st.done')) bad(id + ' 減少動態效果時不能玩'); }
    await c.close();
}
(async () => {
    const t = Date.now(), b = await chromium.launch(); const only = process.argv[2], S = [[375, 664, 'light', true], [320, 640, 'dark', true], [768, 1024, 'light', true], [1366, 768, 'dark', false]], r = await Promise.allSettled([...S.flatMap((a, i) => ['easy', 'boss', 'hell', 'play', ...(i < 2 ? ['fit'] : [])].filter(p => !only || p === only).map(p => one(b, ...a, p)))]);
    r.forEach(x => { if (x.status === 'rejected') fails.push(String(x.reason).slice(0, 400)); }); await b.close();
    const u = [...new Set(fails)]; console.log(u.slice(0, 30).join('\n')); console.log(u.length ? `有 ${u.length} 個問題` : '全部通過', ((Date.now() - t) / 1000).toFixed(0) + ' 秒'); process.exit(u.length ? 1 : 0);
})();

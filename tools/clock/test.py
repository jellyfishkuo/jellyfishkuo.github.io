"""魔錶頁面測試：先開 python3 -m http.server 8770，再 python3 tools/clock/test.py（三種螢幕同時跑，約半分鐘）。
模型與解法另外用 node tools/clock/check.js 檢查。截圖在 /tmp/clk/。"""
import asyncio, os, math, random, sys
from playwright.async_api import async_playwright

URL = 'http://localhost:8770/games/clock.html'
os.makedirs('/tmp/clk', exist_ok=True)
fails = []


async def spot(pg, root, x, y):      # 魔錶 400×400 座標 → 畫面座標
    r = await pg.evaluate(f"(() => {{ const e = document.querySelector('{root} .clk'), q = e.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight) e.scrollIntoView(); const r = document.querySelector('{root} .clk-face.show svg').getBoundingClientRect(); return [r.left, r.top, r.width]; }})()")
    return r[0] + x * r[2] / 400, r[1] + y * r[2] / 400


async def tap(pg, root, x, y):
    await pg.mouse.click(*await spot(pg, root, x, y))


async def one(b, w, h, theme):
    name = f'{w}{theme[0]}'
    def bad(m): fails.append(f'{name} {m}')
    c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 500)
    await c.add_init_script(f"localStorage.setItem('jfk-theme', '{theme}')")
    pg = await c.new_page(); pg.set_default_timeout(8000)
    pg.on('pageerror', lambda e: bad(f'JS 錯誤 {e}'))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto(URL); await pg.wait_for_timeout(500)
    if await pg.evaluate("document.getElementById('pane-learn').hidden"): bad('第一次來沒有先開教學')
    ov = "document.documentElement.scrollWidth - innerWidth"
    pos = lambda ids: pg.evaluate("ids => ids.map(s => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY))", ids)
    await pg.evaluate('pace = 0.12')

    # 教學：每一頁都用「幫我做」完成，區塊位置不能變
    L = ['#ls-text', '#ls-todo', '#c-learn .clk', '#ls-again', '#ls-list']; l0 = await pos(L); n = await pg.evaluate('PAGES.length')
    for i in range(n):
        if await pg.evaluate('LP') != i: bad(f'教學沒有翻到第 {i} 頁')
        if i in (0, 9, n - 2) and w != 320: await pg.screenshot(path=f'/tmp/clk/learn{i}_{name}.png')
        if not await pg.evaluate('lsOk'):
            await pg.click('#ls-auto')
            try: await pg.wait_for_function('lsOk && !CL.busy()', timeout=9000)
            except Exception: bad(f'教學第 {i} 頁做完沒過關：' + await pg.text_content('#ls-todo'))
        if await pos(L) != l0: bad(f'教學第 {i} 頁版面移動 {l0} {await pos(L)}')
        if await pg.evaluate(ov): bad(f'教學第 {i} 頁太寬')
        if i < n - 1: await pg.click('#ls-next')
    if await pg.evaluate('Object.keys(store.done).length') != n: bad('教學進度沒記下來')

    # 自己動手：第 3 頁拖輪子（順時針 2 格）、第 4 頁點針＋按鈕；轉錯會說
    await pg.evaluate('lsShow(2)'); await pg.wait_for_timeout(700)
    x0, y0 = await spot(pg, '#c-learn', 45, 45); r = 26
    at = lambda d: (x0 + r * math.sin(math.radians(d)), y0 - r * math.cos(math.radians(d)))
    await pg.mouse.move(*at(-90)); await pg.mouse.down()
    for d in range(-90, -29, 6): await pg.mouse.move(*at(d))
    await pg.mouse.up()
    if not await pg.evaluate('lsOk && LW.turns === 2'): bad('拖輪子兩格沒有過關 ' + str(await pg.evaluate('[LW.turns, CL.s.f]')))
    await pg.evaluate('lsShow(3)'); await pg.wait_for_timeout(100)
    for y in ((150, 250), (250, 250)): await tap(pg, '#c-learn', *y)
    for _ in range(4): await pg.click('#c-learn .spin[data-k="-1"]')
    if not await pg.evaluate('lsOk'): bad('點針＋按逆轉沒有過關 ' + str(await pg.evaluate('[CL.s.p, CL.s.f]')))
    await pg.evaluate('lsShow(CHAPS[5].at)'); await tap(pg, '#c-learn', 150, 150); await tap(pg, '#c-learn', 150, 150); await pg.click('#c-learn .spin[data-k="1"]')
    if '動到別的' not in await pg.text_content('#ls-todo'): bad('轉錯沒有提醒')

    # 玩：1～4 步照最少步解，步數要剛好；復原、重來、提示
    await pg.click('.tab[data-tab="play"]'); P = ['#pl-levels', '#c-play .clk', '#c-play .spin', '#pl-msg', '#pl-next']
    for lv in (1, 2, 3, 4):
        await pg.click(f'[data-lv="{lv}"]'); p0 = await pos(P)
        if lv > 1:      # 1 步題有可能轉兩格剛好解開，不拿來試復原
            await pg.click('#c-play .spin[data-k="1"]'); await pg.click('#c-play .spin[data-k="1"]')
            if await pg.evaluate('G.log.length') != 1: bad('同一組轉兩格應該算 1 步')
            await pg.click('#pl-undo')
        if not await pg.evaluate('sameDials(CP.s, G.start) && G.log.length === 0'): bad('復原沒有回到開頭')
        if lv == 3:
            await pg.click('#pl-hint'); t1 = await pg.text_content('#pl-msg'); await pg.click('#pl-hint'); t2 = await pg.text_content('#pl-msg')
            if '幾格再按' not in t1 or not ('時針轉' in t2): bad(f'提示不對 {t1} / {t2}')
            if await pos(P) != p0: bad('提示讓版面移動')
            await pg.click('#pl-next')
        for i in range(lv): await pg.evaluate('i => CP.perform(G.best[i])', i)
        ok = await pg.evaluate('[G.over, G.log.length, store.pz[G.lv] && store.pz[G.lv].best]')
        if ok != [True, lv, 1]: bad(f'{lv} 步題解完狀態不對 {ok}')
        if '最少的' not in await pg.text_content('#pl-msg'): bad(f'{lv} 步題沒有說最少步')
        if await pos(P) != p0: bad(f'{lv} 步題版面移動 {p0} {await pos(P)}')
        if lv == 2 and w != 320: await pg.screenshot(path=f'/tmp/clk/play_{name}.png')
    # 每日一題：固定題目、解開打勾、連續天數、重新整理還在，下一題回到一般題目
    y = await pg.evaluate("(() => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - 1); const a = ymdOf(d); d.setDate(d.getDate() - 1); store.days = [ymdOf(d), a]; save(); dayBtn(); return dayStreak(); })()")
    if y != 2: bad(f'連續天數不對 {y}')
    await pg.click('#pl-day'); p0 = await pos(P); s1 = await pg.evaluate('JSON.stringify(G.start)'); await pg.click('#pl-again')
    for _ in range(4):
        if await pg.evaluate('G.over'): break
        await pg.evaluate('CP.perform(G.best[G.log.length])')
    k = await pg.evaluate("[G.over, store.days.length, dayStreak(), document.getElementById('pl-day').textContent, document.getElementById('pl-day').scrollWidth <= document.getElementById('pl-day').clientWidth]")
    if k[:3] != [True, 3, 3] or '✓' not in k[3] or '連續 3 天' not in k[3] or not k[4]: bad(f'每日一題不對 {k}')
    if await pos(P) != p0: bad(f'每日一題版面移動 {p0} {await pos(P)}')
    if w == 375: await pg.screenshot(path=f'/tmp/clk/day_{name}.png')
    await pg.click('#pl-day')
    if await pg.evaluate('JSON.stringify(G.start)') != s1: bad('每日一題換了題目')
    await pg.click('[data-lv="4"]')
    if await pg.evaluate('!!G.day'): bad('一般題目被當成每日一題')
    # 繞遠路也算解開，會列出最少步
    await pg.click('#pl-next'); p0 = await pos(P)
    await pg.evaluate("(async () => { const x = { side: 0, up: 9 }; await CP.perform(x, 1); for (const m of G.best) await CP.perform(m); await CP.perform(x, -1); })()")
    if not await pg.evaluate('G.over') or '其實 4 步就夠' not in await pg.text_content('#pl-msg'): bad('繞遠路解開沒有列出最少步 ' + await pg.text_content('#pl-msg'))
    if await pos(P) != p0: bad('解完的說明讓版面移動')
    await pg.click('#pl-hint'); await pg.wait_for_function("document.getElementById('pl-msg').textContent.startsWith('走完了')")
    if not await pg.evaluate('isSolved(CP.s) && G.over') or await pos(P) != p0: bad('看走法沒有走完，或版面移動')
    # 完整打亂：照記號重做一次要跟題目一樣，解完有結算卡、果汁、禮物
    await pg.click('[data-lv="0"]')
    same = await pg.evaluate("""(() => { const s = newClock(); let sd = 0; for (const t of $('pl-scr').textContent.split(' ')) { if (t === 'y2') { sd = 1; continue; } const m = t.match(/^([A-Z]+)(\\d+)([+-])$/); applyStep(s, { side: sd, up: WCA.find(w => w[0] === m[1])[1] }, m[2] * (m[3] === '-' ? -1 : 1)); } return sameDials(s, G.start); })()""")
    if not same: bad('打亂記號跟題目不一樣')
    await pg.evaluate("(async () => { for (const st of planClock(CP.s).filter(x => x.k)) await CP.perform(st); })()"); await pg.wait_for_timeout(750)
    got = await pg.evaluate("[G.over, store.full.n, store.full.best > 0, !!document.querySelector('.jfk-result.show'), JSON.parse(localStorage.getItem('jfk-gifts-v1')).juice.clock, !!JSON.parse(localStorage.getItem('jfk-gifts-v1')).gifts.clock]")
    if got != [True, 1, True, True, 4, True]: bad(f'完整打亂解完不對 {got}')      # 解謎滿 5 題 1 瓶＋每日一題 1 瓶＋完整打亂 2 瓶
    if w != 320: await pg.screenshot(path=f'/tmp/clk/done_{name}.png')
    if await pg.evaluate(ov): bad('玩的頁面太寬')

    # 帶我解：自動換下一步，走到底；中間版面不動
    await pg.click('.tab[data-tab="walk"]'); W = ['#wk-text', '#wk-todo', '#c-walk .clk', '#wk-chips', '#wk-auto']; w0 = await pos(W)
    for _ in range(16):
        i = await pg.evaluate('W.i')
        if i >= 14: break
        await pg.click('#wk-auto'); await pg.wait_for_function(f'W.i > {i}', timeout=9000)
        if await pos(W) != w0: bad(f'帶我解第 {i} 步版面移動 {w0} {await pos(W)}')
    if not await pg.evaluate('W.i === 14 && isSolved(CW.s)'): bad('帶我解沒有解完')
    # 輸入自己的魔錶：點時刻
    await pg.click('#wk-edit'); T = await pg.evaluate('(() => { const s = makeScramble().s; return [s.f, s.b]; })()')
    for sd in (0, 1):
        for i in range(9):
            if sd and i in (0, 2, 6, 8): continue
            a = math.radians(T[sd][i] * 30); await tap(pg, '#c-walk', 100 + i % 3 * 100 + 30 * math.sin(a), 100 + i // 3 * 100 - 30 * math.cos(a))
        if sd == 0: await pg.click('#c-walk .mini'); await pg.wait_for_timeout(600)
    if await pg.evaluate('[CW.s.f, CW.s.b]') != T: bad(f'輸入的時刻不對 {T} {await pg.evaluate("[CW.s.f, CW.s.b]")}')
    if w != 320: await pg.screenshot(path=f'/tmp/clk/edit_{name}.png')
    if await pos(W) != w0: bad(f'輸入模式版面移動 {w0} {await pos(W)}')
    await pg.click('#wk-edit')
    if not await pg.evaluate('!CW.edit && W.steps.length === 14'): bad('填好之後沒有開始教')
    if await pg.evaluate(ov): bad('帶我解太寬')
    # 鍵盤
    await pg.click('.tab[data-tab="play"]'); await pg.click('[data-lv="1"]'); await pg.evaluate('document.activeElement.blur()')
    await pg.keyboard.press('s'); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press(' ')
    if await pg.evaluate('[CP.s.p, CP.side, G.log.length + (G.over && !G.log.length)]') != [[True, True, True, False], 1, 1]: bad('鍵盤操作不對')
    await c.close()


async def main():
    async with async_playwright() as p:
        try: b = await p.chromium.launch()
        except Exception: b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/opt/pw-browsers/chromium'))
        await asyncio.gather(one(b, 375, 700, 'light'), one(b, 320, 640, 'dark'), one(b, 1280, 800, 'light')); await b.close()

asyncio.run(main())
print('FAIL\n' + '\n'.join(fails) if fails else 'OK'); sys.exit(bool(fails))

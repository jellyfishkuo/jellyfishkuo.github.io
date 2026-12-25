"""魔術方塊 F2L 教室的測試：先開 python3 -m http.server 8770（repo 根目錄）。
1. F2L 41 種、OLL 57、PLL 21、十字解：公式套在 setup 上會把 F2L 做完、其他三個槽和十字在 setup 裡是好的、41 種彼此不同（模 U）。
2. 練習模式：照答案按按鈕會判定轉好。
3. 手機 375／320、電腦 1366，深淺色截圖到 /tmp/f2l/，檢查沒有 JS 錯誤、沒有橫向捲動、播放時區塊不會動。"""
import asyncio, sys
from playwright.async_api import async_playwright
URL = 'http://localhost:8770/games/cube.html'
CHECK = r"""() => {
  const bad = [], sigs = new Set();
  for (const c of CASES) {
    const cs = cloneCube(c.setup);
    const ok = cs.every(p => p.h[1] === 1 || p.h.filter(v => v).length === 1 || p.h + '' === CO + '' || p.h + '' === ED + '' || isHome(p));
    if (!ok) bad.push(c.no + ' setup 弄亂了別的槽');
    if (f2lDone(cs)) bad.push(c.no + ' 一開始就好了');
    applyAlg(cs, c.alg); if (!f2lDone(cs)) bad.push(c.no + ' 主公式沒有解開');
    for (const a of c.alts) { const t = cloneCube(c.setup); applyAlg(t, a); if (!f2lDone(t)) bad.push(c.no + ' 其他做法沒解開 ' + a); }
    const k = []; for (let u = 0; u < 4; u++) { const t = cloneCube(c.setup); for (let i = 0; i < u; i++) applyAlg(t, 'U'); const a = find(t, CO), b = find(t, ED); k.push(JSON.stringify([a.p, a.m, b.p, b.m])); }
    sigs.add(k.sort()[0]);
  }
  for (const c of OLL_CASES) for (const a of [c.alg, ...c.alts]) { const t = cloneCube(c.setup); applyAlg(t, a); if (!(f2lDone(t) && llAllUp(t))) bad.push(c.name + ' 沒解開 ' + a); }
  for (const c of PLL_CASES) { const t = cloneCube(c.setup); applyAlg(t, c.alg); if (!solvedUpToU(t)) bad.push(c.name + ' 沒解開'); }
  if (new Set(OLL_CASES.map(c => c.sig)).size !== 57) bad.push('OLL 有重複');
  for (let k = 0; k < 30; k++) { const cs = newCube(); const m = []; for (let i = 0; i < 20; i++) m.push(FACE18[Math.floor(Math.random() * 18)]); applyAlg(cs, m.join(' ')); const sol = crossSolve(cs); applyAlg(cs, sol); if (!crossDone(cs) || sol.split(' ').length > 8) bad.push('十字解錯 ' + sol); }
  return { bad, n: CASES.length, distinct: sigs.size };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
        fails = []
        for w, h, name, theme in [(375, 800, 'm', 'dark'), (320, 700, 's', 'light'), (1366, 860, 'd', 'light')]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            await pg.add_init_script(f"localStorage.setItem('jfk-theme', '{theme}')")
            await pg.goto(URL); await pg.wait_for_timeout(600)
            if name == 'm':
                r = await pg.evaluate(CHECK); print('cases', r)
                if r['bad'] or r['distinct'] != 41 or r['n'] != 41: fails.append(r)
            await pg.screenshot(path=f'/tmp/f2l/{name}-learn.png')
            # 播放時區塊不動
            await pg.click('[data-pane="f2l"]'); await pg.click('#pane-f2l .case >> nth=36'); await pg.wait_for_timeout(300)
            pos0 = await pg.evaluate("[...document.querySelectorAll('#pane-f2l .say, #pane-f2l .ctrl, #pane-f2l .alts, #pane-f2l .groups')].map(e => e.getBoundingClientRect().top + scrollY)")
            n = await pg.evaluate('LIB.f2l.P.toks.length')
            for i in range(n):
                await pg.click('#pane-f2l [data-a="nextstep"]'); await pg.wait_for_timeout(120)
                await pg.wait_for_function('!LIB.f2l.P.view.busy()')
                pos = await pg.evaluate("[...document.querySelectorAll('#pane-f2l .say, #pane-f2l .ctrl, #pane-f2l .alts, #pane-f2l .groups')].map(e => e.getBoundingClientRect().top + scrollY)")
                if any(abs(a - b2) > 0.5 for a, b2 in zip(pos, pos0)): fails.append(f'{name} 第 {i+1} 步區塊移動 {pos0} -> {pos}'); break
            done = await pg.evaluate('f2lDone(LIB.f2l.P.view.cs)')
            if not done: fails.append(name + ' 播完沒解開')
            await pg.screenshot(path=f'/tmp/f2l/{name}-cases.png', full_page=(name != 'd'))
            # 練習：照答案按
            await pg.click('[data-pane="practice"]'); await pg.wait_for_timeout(300)
            sol = await pg.evaluate('Q.sol')
            for t in sol.split(' '):
                if t.endswith('2'): ts = [t[0], t[0]]
                else: ts = [t]
                for x in ts:
                    await pg.click(f'#pad button:text-is("{x}")'); await pg.wait_for_function('!PR.view.busy()')
            res = await pg.text_content('#p-result')
            if '轉好了' not in res: fails.append(name + ' 練習沒判定轉好：' + res)
            await pg.screenshot(path=f'/tmp/f2l/{name}-prac.png', full_page=(name != 'd'))
            for i in range(5): await pg.click('#p-next')
            for pool in ['oll', 'pll', 'oll-star', 'pll-star']:
                await pg.select_option('#pool', pool); await pg.wait_for_timeout(100)
                for rep in range(3):
                    sol = await pg.evaluate('Q.sol')
                    for t in sol.split(' '):
                        await pg.evaluate(f"userMove({t!r})"); await pg.wait_for_function('!PR.view.busy()')
                    res = await pg.text_content('#p-result')
                    if '轉好了' not in res: fails.append(f'{name} 練習 {pool} 沒判定轉好：{sol} {res}')
                    await pg.click('#p-next')
            # OLL／PLL 分頁：播放最長的公式，區塊不動
            for kind in ['oll', 'pll']:
                await pg.click(f'[data-pane="{kind}"]'); await pg.wait_for_timeout(200)
                idx = await pg.evaluate(f"LIB.{kind}.cases.reduce((b, c, i, a) => c.alg.split(' ').length > a[b].alg.split(' ').length ? i : b, 0)")
                await pg.evaluate(f"LIB.{kind}.open({idx})")
                sel = f"#pane-{kind} .say, #pane-{kind} .ctrl, #pane-{kind} .alts, #pane-{kind} .groups"
                rel = f"(() => {{ const v = document.querySelector('#pane-{kind} .viewer-card').getBoundingClientRect().top; return [...document.querySelectorAll('{sel}')].filter(e => !e.matches('.groups')).map(e => e.getBoundingClientRect().top - v); }})()"
                pos0 = await pg.evaluate(rel)
                n = await pg.evaluate(f'LIB.{kind}.P.toks.length')
                for i in range(n):
                    await pg.click(f'#pane-{kind} [data-a="nextstep"]'); await pg.wait_for_function(f'!LIB.{kind}.P.view.busy()')
                    pos = await pg.evaluate(rel)
                    if any(abs(a - b2) > 0.5 for a, b2 in zip(pos, pos0)): fails.append(f'{name} {kind} 第 {i+1} 步區塊移動'); break
                await pg.screenshot(path=f'/tmp/f2l/{name}-{kind}.png', full_page=(name != 'd'))
            # 十字：照最少步數解按，會判定拼好；按鈕位置不動
            await pg.click('[data-pane="cross"]'); await pg.wait_for_timeout(300)
            y0 = await pg.evaluate("document.getElementById('cx-new').getBoundingClientRect().top + scrollY")
            for t in (await pg.evaluate('CQ.sol')).split(' '):
                await pg.evaluate(f"crossMove({t!r})"); await pg.wait_for_function('!CX.view.busy()')
            if '拼好了' not in await pg.text_content('#cx-result'): fails.append(name + ' 十字沒判定拼好')
            y1 = await pg.evaluate("document.querySelector('.steps-list').getBoundingClientRect().top + scrollY")
            await pg.click('#cx-new'); await pg.wait_for_timeout(200)
            y2 = await pg.evaluate("document.querySelector('.steps-list').getBoundingClientRect().top + scrollY")
            if abs(y1 - y2) > 0.5: fails.append(f'{name} 十字說明位置移動 {y1}->{y2}')
            await pg.screenshot(path=f'/tmp/f2l/{name}-cross.png', full_page=(name != 'd'))
            # 空間感：點對的那一格、選對的轉法；答題前後下面的按鈕位置不動
            await pg.click('[data-pane="space"]'); await pg.wait_for_timeout(300)
            for lv in ['1', '2', '3', '4']:
                await pg.click(f'[data-sl="{lv}"]')
                for rep in range(3):
                    await pg.click('[data-sm="where"]'); await pg.wait_for_timeout(100)
                    y0 = await pg.evaluate("document.getElementById('sq-next').getBoundingClientRect().top + scrollY")
                    await pg.evaluate("SP.view.cv.scrollIntoView({block: 'center'})")
                    pt = await pg.evaluate('''() => { const h = SP.view.hits.find(h => h.p + '' === SQ.to.p + '' && h.n + '' === SQ.to.n + '');
                        const r = SP.view.cv.getBoundingClientRect(), k = r.width / SP.view.size;
                        const cx = h.poly.reduce((a, q) => a + q[0], 0) / 4, cy = h.poly.reduce((a, q) => a + q[1], 0) / 4;
                        return [r.left + cx * k, r.top + cy * k]; }''')
                    await pg.mouse.click(pt[0], pt[1])
                    res = await pg.text_content('#sq-result')
                    if '答對' not in res: fails.append(f'{name} 空間感 L{lv} 點對的格子沒判對：{res}')
                    await pg.wait_for_function('!SP.view.busy()')
                    y1 = await pg.evaluate("document.getElementById('sq-next').getBoundingClientRect().top + scrollY")
                    if abs(y1 - y0) > 0.5: fails.append(f'{name} 空間感 L{lv} 答題後按鈕移動 {y0}->{y1}')
                    # 播完之後粉紅點真的在答案那格
                    okpos = await pg.evaluate("(() => { const t = stickerAt(SP.view.cs, SQ.key); return sameSpot(t, SQ.to); })()")
                    if not okpos: fails.append(f'{name} 空間感 L{lv} 播完位置不對')
                    await pg.click('[data-sm="which"]'); await pg.wait_for_timeout(100)
                    await pg.evaluate("[...document.querySelectorAll('#sq-choices button')].find(b => b.textContent === SQ.alg).click()")
                    res = await pg.text_content('#sq-result')
                    if '答對' not in res: fails.append(f'{name} 空間感 L{lv} 選對轉法沒判對')
                    await pg.wait_for_function('!SP.view.busy()')
                    y2 = await pg.evaluate("document.getElementById('sq-next').getBoundingClientRect().top + scrollY")
                    if abs(y2 - y0) > 0.5: fails.append(f'{name} 空間感 L{lv} 選轉法後按鈕移動 {y0}->{y2}')
            await pg.click('[data-sm="where"]'); await pg.click('[data-sl="3"]'); await pg.wait_for_timeout(100)
            await pg.screenshot(path=f'/tmp/f2l/{name}-space0.png', full_page=(name != 'd'))
            await pg.evaluate("answer({ spot: { p: [9, 9, 9], n: [0, 1, 0] } })")
            await pg.wait_for_function('!SP.view.busy()')
            await pg.screenshot(path=f'/tmp/f2l/{name}-space.png', full_page=(name != 'd'))
            sw = await pg.evaluate('document.documentElement.scrollWidth')
            if sw != w: fails.append(f'{name} 橫向捲動 {sw}')
            if errs: fails.append(f'{name} JS 錯誤 {errs}')
            await pg.close()
        await b.close()
        print('FAIL' if fails else 'OK', *fails, sep='\n')
        sys.exit(1 if fails else 0)
asyncio.run(main())

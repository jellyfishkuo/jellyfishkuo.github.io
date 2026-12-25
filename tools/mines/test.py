"""踩地雷頁面測試：先開 python3 -m http.server 8770，再 python3 tools/mines/test.py（四種螢幕同時跑，約 15 秒）。截圖在 /tmp/mn/。"""
import asyncio, os, sys
from playwright.async_api import async_playwright

os.makedirs('/tmp/mn', exist_ok=True)
fails = []
URL = 'http://localhost:8770/games/minesweeper.html'


async def one(b, w, h, theme, touch):
    tag = f'{w}{theme[0]}'
    def bad(m): fails.append(f'{tag} {m}')
    c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); await c.add_init_script(f"localStorage.setItem('jfk-theme', '{theme}')")
    pg = await c.new_page(); pg.set_default_timeout(8000); pg.on('pageerror', lambda e: bad(f'JS 錯誤 {e}'))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto(URL); await pg.wait_for_function('!!G')
    ov = 'document.documentElement.scrollWidth - innerWidth'
    T = ['#lv', '#field', '#hint', '#msg', '.side']
    pos = lambda: pg.evaluate("ids => ids.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top + (s === '#hint' || s === '#msg' ? 0 : scrollY)), Math.round(r.height)]; })", T)
    async def home(): await pg.evaluate('scrollTo(0, 0)')
    async def press(i):      # 真的點（手機用觸控）
        await pg.locator(f'#field .c >> nth={i}').scroll_into_view_if_needed()
        await (pg.tap if touch else pg.click)(f'#field [data-i="{i}"]')
    p0 = await pos(); left = lambda: pg.evaluate("+document.getElementById('left').textContent")

    for lv, name in enumerate(('簡單', '普通', '困難')):
        await home(); await pg.click(f'[data-lv="{lv}"]'); await pg.wait_for_function(f'G.lv === {lv} && !G.t && !G.since')
        if await pos() != p0: bad(f'{name} 換難度版面移動 {p0} {await pos()}')
        k = await pg.evaluate("[cells.length === G.W * G.H, G.num[G.start], location.hash === `#${G.lv}-${G.seed}`]")
        if k != [True, 0, True]: bad(f'{name} 開局不對 {k}')
        if await pg.evaluate(ov): bad(f'{name} 太寬')

        # 插旗：觸控長按、滑鼠右鍵、插旗模式；拿掉
        i = await pg.evaluate('G.num.findIndex((v, i) => v < 0)'); m0 = await left()
        if touch:
            await pg.evaluate("""i => new Promise(r => { const e = cells[i], o = { bubbles: true, pointerType: 'touch', clientX: 50, clientY: 50 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { e.dispatchEvent(new PointerEvent('pointerup', o)); e.click(); r(); }, 420); })""", i)
        else: await pg.click(f'#field [data-i="{i}"]', button='right')
        if not await pg.evaluate(f'G.flag[{i}] === 1 && G.kn[{i}] === 0') or await left() != m0 - 1: bad(f'{name} 插旗沒有作用')
        await press(i)      # 插了旗的格子點了不會翻開
        if await pg.evaluate('G.over'): bad(f'{name} 插旗的格子被翻開了')
        await home(); await pg.click('#m-flag'); await press(i)
        if await pg.evaluate(f'G.flag[{i}]'): bad(f'{name} 插旗模式不能拿掉旗子')
        await home(); await pg.click('#m-dig')

        # 插錯旗：提示會先說
        j = await pg.evaluate('G.num.findIndex((v, i) => v >= 0 && G.kn[i] !== OPEN)'); await pg.evaluate(f'toggle({j})'); await pg.click('#hint')
        if '插錯' not in await pg.text_content('#msg'): bad(f'{name} 插錯旗沒有說')
        await pg.evaluate(f'toggle({j})')

        # 踩雷：說原因，接著玩之後那格變旗子
        z = await pg.evaluate('nextHint() && (() => { for (let i = 0; i < G.num.length; i++) if (G.mine[i] && proof(i)) return i; return G.mine.indexOf(true); })()'); await press(z); await home()
        s = await pg.evaluate("[G.over, G.fails, document.getElementById('hint').textContent, document.getElementById('msg').textContent]")
        if s[:3] != ['lost', 1, '接著玩'] or '推得出來' not in s[3] and '推不出來' not in s[3]: bad(f'{name} 踩雷不對 {s}')
        if await pos() != p0: bad(f'{name} 踩雷的說明讓版面移動')
        if lv == 2: await pg.screenshot(path=f'/tmp/mn/lose_{tag}.png')
        await pg.click('#hint')
        if await pg.evaluate(f"[G.over, G.flag[{z}]]") != ['', 1]: bad(f'{name} 接著玩不對')

        # 踩雷的說明：每一格雷都試一次，說明裡的數字要跟盤面上標出來的（旗子＋「雷」字）對得起來
        q = await pg.evaluate("""(() => { const bad = []; let n = 0, given = 0; const keep = G.kn.slice(), kf = G.flag.slice();
          for (let r = 0; r < 6; r++) { G.mine.forEach((m, t) => { if (!m || G.flag[t]) return; const d = proof(t); if (!d) return; n++; given += d.given.length;
              const known = i => NB[i].filter(j => G.flag[j] || d.given.some(c => c.cell === j && c.mine)).length, text = explain(d);
              if (d.given.some(c => c.mine !== G.mine[c.cell])) bad.push('標錯'); if (!d.mine.includes(t) || /undefined|NaN/.test(text)) bad.push(text);
              if (d.kind === 'all' && (G.num[d.at[0]] - known(d.at[0]) !== d.mine.length || d.known !== known(d.at[0]))) bad.push('all ' + text);
              if (d.kind === 'minus' && (d.at.some((i, k) => G.num[i] - known(i) !== d.need[k]) || d.need[0] - d.need[1] !== d.mine.length)) bad.push('minus ' + text); });
            const s = G.num.map((v, i) => v >= 0 && G.kn[i] !== OPEN ? i : -1).filter(i => i >= 0); s.filter(() => Math.random() < 0.15).slice(0, s.length - 2).forEach(i => openFrom(i, G.num, G.kn, NB)); G.mine.forEach((m, i) => { if (m && Math.random() < 0.1) G.flag[i] = 1; }); }
          G.kn = keep; G.flag = kf; return [bad.slice(0, 3), n, given]; })()""")
        if q[0] or q[1] < 10 or not q[2]: bad(f'{name} 踩雷說明的數字不對 {q}')

        # 重新整理接得回來
        k0 = await pg.evaluate("[G.seed, G.kn.join(''), G.flag.join(''), G.fails, G.hints]"); await pg.reload(); await pg.wait_for_function('!!G')
        if await pg.evaluate("[G.seed, G.kn.join(''), G.flag.join(''), G.fails, G.hints]") != k0: bad(f'{name} 重新整理沒有接回來')

        # 一路按提示、照著做到過關；每一步的說明都不能推動版面，推出來的都要對
        r = await pg.evaluate("""ids => { const at = () => ids.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.round(r.top) + ',' + Math.round(r.height); }).join(' '), p = at(), out = { n: 0, kinds: {}, bad: [], long: '' };
          while (!G.over && out.n < 400) { hint(); const d1 = G.d; if (!d1) { out.bad.push('沒有提示'); break; } if (at() !== p) out.bad.push('第一段移動'); if (!d1.shown) hint(); const d = G.d, t = $('msg').textContent; out.n++; out.kinds[d.kind] = (out.kinds[d.kind] || 0) + 1; if (at() !== p) out.bad.push('移動 ' + t); if (/undefined|NaN/.test(t)) out.bad.push(t); if (t.length > out.long.length) out.long = t;
            if (d.safe.some(i => G.mine[i]) || d.mine.some(i => !G.mine[i])) { out.bad.push('推錯'); break; }
            d.mine.forEach(i => { if (!G.flag[i]) toggle(i); }); d.safe.forEach(i => { if (!G.over && G.kn[i] !== OPEN) tap(i, false); }); }
          return out; }""", T)
        if r['bad']: bad(f"{name} 提示過關有問題 {r['bad'][:3]}")
        if lv and not r['kinds'].get('minus') or lv == 2 and not r['kinds'].get('suppose'): bad(f"{name} 沒用到該用的推法 {r['kinds']}")
        await pg.wait_for_timeout(750)
        k = await pg.evaluate("i => [G.over, store.rec[i].n, store.rec[i].clean, store.rec[i].best, !!document.querySelector('.jfk-result.show'), store.cur]", lv)
        if k != ['win', 1, 0, 0, True, None]: bad(f'{name} 過關不對 {k}')
        if await pg.evaluate(ov): bad(f'{name} 過關後太寬')

    # 不看提示、不踩雷：列入最快、拿到禮物；數字旁邊旗子插夠，點數字會一次翻開
    await home(); await pg.evaluate("start(tryBoard(1, (() => { let s = 5; while (!tryBoard(1, s)) s++; return s; })()))")
    ch = await pg.evaluate("""(() => { for (let i = 0; i < G.num.length; i++) if (G.kn[i] === OPEN && G.num[i] > 0) { const shut = NB[i].filter(j => G.kn[j] !== OPEN); if (shut.some(j => !G.mine[j])) { shut.filter(j => G.mine[j]).forEach(toggle); return [i, shut.filter(j => !G.mine[j])]; } } })()""")
    await press(ch[0])
    if not await pg.evaluate('a => a.every(i => G.kn[i] === OPEN) && !G.over', ch[1]): bad('點數字沒有一次翻開')
    await pg.evaluate("G.num.forEach((v, i) => { if (!G.over && v >= 0 && G.kn[i] !== OPEN) tap(i, false); })"); await pg.wait_for_timeout(750); await home()
    k = await pg.evaluate("[G.over, store.rec[1].clean, store.rec[1].best > 0, G.flag.reduce((a, b) => a + b, 0) === G.M, JSON.parse(localStorage.getItem('jfk-gifts-v1')).juice.mines, !!JSON.parse(localStorage.getItem('jfk-gifts-v1')).gifts.mines, cells.filter(c => c.textContent === '🍎').length === G.M]")
    if k != ['win', 1, True, True, 8, True, True]: bad(f'零失誤過關不對 {k}')
    if w != 320: await pg.screenshot(path=f'/tmp/mn/win_{tag}.png')

    # 題號網址：打開同一盤；壞掉的網址和紀錄不會讓頁面掛掉
    seed = await pg.evaluate('G.seed'); await pg.goto('http://localhost:8770/tools/mines/core.js'); await pg.goto(f'{URL}#1-{seed}'); await pg.wait_for_function('!!G')
    if await pg.evaluate('[G.lv, G.seed]') != [1, seed]: bad('題號網址打不開同一盤')
    if not touch:      # 鍵盤
        await pg.focus(f'#field [data-i="{await pg.evaluate("G.focus")}"]'); f0 = await pg.evaluate('G.focus'); await pg.keyboard.press('ArrowDown' if f0 < 100 else 'ArrowUp')
        if abs(await pg.evaluate('G.focus') - f0) != 10: bad('方向鍵沒有移動')
        q = await pg.evaluate("(() => { const i = G.num.findIndex((v, i) => v > 0 && G.kn[i] !== OPEN); focusOn(i); return i; })()"); await pg.keyboard.press('f'); await pg.keyboard.press('f'); await pg.keyboard.press('Space')
        if await pg.evaluate(f'[G.flag[{q}], G.kn[{q}]]') != [0, 1]: bad('F 或空白鍵沒有作用')
    await pg.evaluate("localStorage.setItem('jfk-mines-v1', JSON.stringify({ lv: 9, rec: 5, cur: { lv: 1, seed: 'x', k: 3 } }))"); await pg.goto('http://localhost:8770/tools/mines/core.js'); await pg.goto(f'{URL}#2-99999999999'); await pg.wait_for_function('!!G')
    await c.close()


async def main():
    async with async_playwright() as p:
        try: b = await p.chromium.launch()
        except Exception: b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/opt/pw-browsers/chromium'))
        await asyncio.gather(one(b, 375, 740, 'light', True), one(b, 320, 640, 'dark', True), one(b, 1280, 860, 'light', False), one(b, 1440, 1000, 'dark', False)); await b.close()

asyncio.run(main())
print('FAIL\n' + '\n'.join(fails) if fails else 'OK'); sys.exit(bool(fails))

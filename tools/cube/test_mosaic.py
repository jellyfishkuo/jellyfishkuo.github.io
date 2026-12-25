"""「拼圖」分頁測試：先開 python3 -m http.server 8770，再 python3 tools/cube/test_mosaic.py（三種螢幕同時跑）。截圖在 /tmp/mos/。"""
import asyncio, os, sys
from playwright.async_api import async_playwright

os.makedirs('/tmp/mos', exist_ok=True)
fails = []


async def one(b, w, h, theme):
    name = f'{w}{theme[0]}'
    def bad(m): fails.append(f'{name} {m}')
    c = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True); await c.add_init_script(f"localStorage.setItem('jfk-theme', '{theme}')")
    pg = await c.new_page(); pg.set_default_timeout(8000); pg.on('pageerror', lambda e: bad(f'JS 錯誤 {e}'))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto('http://localhost:8770/games/cube.html#mosaic'); await pg.wait_for_timeout(700)
    ov = 'document.documentElement.scrollWidth - innerWidth'
    pos = lambda ids: pg.evaluate("ids => ids.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.round(r.top + scrollY); })", ids)
    T = ['#ms-box', '#pane-mosaic .ms-info', '#ms-count', '#ms-save', '#ms-src', '#ms-n', '#ms-photo', '#ms-one']
    t0 = await pos(T)

    async def tap(i):
        x, y = await pg.evaluate("i => { const e = document.getElementById('ms-cv'); const q = e.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight) e.scrollIntoView(); const r = e.getBoundingClientRect(), G = msGeo, s = (M.n + G.gap) * G.u; return [r.left + (G.ox + (i % M.w) * s + M.n * G.u / 2) / G.k, r.top + (G.oy + Math.floor(i / M.w) * s + M.n * G.u / 2) / G.k]; }", i)
        await pg.mouse.click(x, y)

    # 轉法：隨機的面都要真的轉得出來（用方塊模型重做一次）
    r = await pg.evaluate("""(() => { const bad = []; let sum = 0, mx = 0, n3 = 0, slow = 0;
      for (let i = 0; i < 14; i++) for (const n of [2, 3]) {
        const p = Array.from({ length: n * n }, () => Math.floor(Math.random() * 6)).join(''), t = performance.now(), s = faceSolve(p, n); slow = Math.max(slow, performance.now() - t);
        if (!s.alg) { bad.push('找不到 ' + p); continue; }
        const cs = applyAlg(cloneCube(s.base), s.alg.join(' ')), c = colorsOf(cs), f = faceTables().front, got = (n === 3 ? f : [0, 2, 6, 8].map(k => f[k])).map(k => c[k]).join('');
        if (got !== p) bad.push(p + ' 轉出 ' + got); if (n === 3) { sum += s.alg.length; mx = Math.max(mx, s.alg.length); n3++; } }
      return [bad, (sum / n3).toFixed(1), mx, Math.round(slow)]; })()""")
    if r[0]: bad(f'轉法不對 {r[0][:3]}')
    if w == 1280: print('3×3 平均轉數', r[1], '最多', r[2], '最慢 ms', r[3])

    # 每個圖案、每種方塊：版面不動、格子數對、每一格都有顏色
    for a in ('smile', 'apple', 'dragon', 'rainbow', 'star', 'flower', 'sunset', 'heart'):
        await pg.click(f'#ms-src [data-id="{a}"]')
        k = await pg.evaluate("[M.src.id, new Set(M.g).size, M.g.length === msW() * msH()]")
        if k[0] != a or k[1] < 2 or not k[2]: bad(f'圖案 {a} 不對 {k}')
        if await pos(T) != t0: bad(f'換圖案 {a} 版面移動 {t0} {await pos(T)}')
    for n in (2, 4, 5, 6, 7, 3):
        await pg.click(f'#ms-n [data-n="{n}"]'); await pg.wait_for_timeout(60)
        k = await pg.evaluate("[M.n, M.g.length === msW() * msH(), document.getElementById('v-mosaic').hidden, msW()]")
        if k[0] != n or not k[1] or k[2] != (n > 3) or not 24 <= k[3] <= 36: bad(f'{n}×{n} 不對 {k}')
        if await pg.evaluate(ov): bad(f'{n}×{n} 太寬')
        if await pos(T) != t0: bad(f'換 {n}×{n} 版面移動')

    # 點一顆 → 看轉法，做好了會記住（重新整理也在）
    await pg.click('#ms-src [data-id="smile"]'); await pg.wait_for_timeout(1700)
    i = await pg.evaluate("Array.from({ length: M.w * M.h }, (_, i) => i).find(i => new Set(patOf(i)).size === 3 || (i > 30 && !isFlat(patOf(i))))"); await tap(i); await pg.wait_for_timeout(500)
    if await pg.evaluate('M.sel') != i: bad('點方塊沒有選到')
    a = await pg.evaluate("[document.querySelectorAll('#v-mosaic .tok').length, MP.toks.length, document.getElementById('ms-how').textContent]")
    if not a[0] or a[0] != a[1] or f'{a[1]} 轉' not in a[2]: bad(f'轉法沒出來 {a}')
    m0 = await pos(['#v-mosaic .ctrl', '#ms-prev'])
    await pg.click('#v-mosaic [data-a="nextstep"]'); await pg.click('#ms-done'); await pg.click('#ms-next'); await pg.wait_for_timeout(300)
    if await pos(['#v-mosaic .ctrl', '#ms-prev']) != m0: bad(f'換一顆時播放按鈕移動 {m0}')
    if w != 320: await pg.screenshot(path=f'/tmp/mos/one_{name}.png')
    await pg.wait_for_timeout(300); g0 = await pg.evaluate("M.g.join('')"); await pg.reload(); await pg.wait_for_timeout(600)
    if await pg.evaluate("[M.g.join(''), msIsDone(%d)]" % i) != [g0, True]: bad('重新整理後圖案或進度不見')

    # 自己畫＋復原
    await pg.click('[data-mt="draw"]'); await pg.click('#ms-pens button >> nth=5'); await tap(0)
    if await pg.evaluate("[M.g[1 * msW() + 1], M.src.kind]") != [5, 'hand']: bad('畫上去的顏色不對')
    await pg.click('#ms-undo')
    if await pg.evaluate("M.g.join('')") != g0: bad('復原沒有回到原圖')
    # 打字（不受字型影響，只看有兩色）
    await pg.fill('#ms-txt', '龍<b>'); await pg.click('#ms-txtgo')
    k = await pg.evaluate("[M.src.t, new Set(M.g).size, M.h * M.n >= 18]")
    if k != ['龍<b>', 2, True]: bad(f'拼字不對 {k}')
    if await pg.evaluate(ov): bad('拼字後太寬')
    # 照片：兩種換色、滑桿
    await pg.set_input_files('#ms-file', os.path.join(os.path.dirname(__file__), '../../assets/me.jpg')); await pg.wait_for_function("M.src.kind === 'photo'")
    g1 = await pg.evaluate("M.g.join('')"); await pg.click('[data-mk="color"]'); g2 = await pg.evaluate("M.g.join('')")
    await pg.evaluate("(() => { const e = document.querySelector('[data-ma=\"br\"]'); e.value = 40; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); })()"); g3 = await pg.evaluate("M.g.join('')")
    if len({g1, g2, g3}) != 3: bad('照片換色方式或亮度沒有作用')
    if await pos(T) != t0: bad('放照片後版面移動')
    async with pg.expect_download() as d: await pg.click('#ms-save')
    if not (await d.value).suggested_filename.endswith('.png'): bad('下載圖片不對')

    # 玩：三種難度都拼得回去
    await pg.click('#ms-src [data-id="star"]')
    for _ in range(4): await pg.click('[data-ms="w-"]') if await pg.evaluate('M.w > 6') else None
    while await pg.evaluate('M.h > 6'): await pg.click('[data-ms="h-"]')
    await pg.click('[data-mt="play"]'); p0 = await pos(T)
    if p0[0] != t0[0] or p0[3] != t0[3]: bad(f'切到「玩」版面移動 {t0} {p0}')
    for lv in (0, 1, 2):
        await pg.click(f'#ms-lv button >> nth={lv}')
        wrong = await pg.evaluate('MG.pat.filter((p, i) => p !== MG.goal[i]).length')
        if not wrong or (lv == 0 and wrong > 12): bad(f'難度 {lv} 打亂數量不對 {wrong}')
        if lv == 0:      # 真的用點的
            for i in await pg.evaluate('MG.pat.map((p, i) => p !== MG.goal[i] ? i : -1).filter(i => i >= 0)'):
                for _ in range(3):
                    if await pg.evaluate('i => MG.pat[i] !== MG.goal[i]', i): await tap(i)
        else:
            await pg.evaluate("""(() => { const N = MG.pat.length, spins = p => { const s = new Set([p]); for (let k = 0; k < 3; k++) s.add(p = turnPat(p, M.n)); return s; };
              for (let i = 0; i < N && !MG.over; i++) {
                if (!spins(MG.pat[i]).has(MG.goal[i])) { const j = MG.pat.findIndex((p, j) => j > i && spins(p).has(MG.goal[i])); msPlayTap(i); msPlayTap(j); }      // 點兩顆互換
                if (MG.pat[i] !== MG.goal[i] && MG.lv === 2) msPlayTap(i);      // 先選起來，再點才會轉
                while (!MG.over && MG.pat[i] !== MG.goal[i]) msPlayTap(i); } })()""")
        if not await pg.evaluate('MG.over'): bad(f'難度 {lv} 拼回去沒有過關 ' + str(await pg.evaluate('MG.pat.filter((p, i) => p !== MG.goal[i]).length')))
        if '拼好了' not in await pg.text_content('#ms-sel'): bad('過關沒有說')
        if await pos(T) != p0: bad('玩的時候版面移動')
    if w != 320: await pg.click('#ms-lv button >> nth=1'); await pg.screenshot(path=f'/tmp/mos/play_{name}.png')
    await pg.click('[data-mt="pick"]')
    if await pg.evaluate('!!MG') or await pg.evaluate(ov): bad('離開「玩」不正常')
    await c.close()


async def main():
    async with async_playwright() as p:
        try: b = await p.chromium.launch()
        except Exception: b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/opt/pw-browsers/chromium'))
        await asyncio.gather(one(b, 375, 740, 'light'), one(b, 320, 640, 'dark'), one(b, 1280, 860, 'light')); await b.close()

asyncio.run(main())
print('FAIL\n' + '\n'.join(fails) if fails else 'OK'); sys.exit(bool(fails))

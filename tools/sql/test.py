"""SQL 練習場（games/sql.html）的瀏覽器測試。
先準備 sql.js（開發環境連不到 CDN，測試時把 jsdelivr 的請求換成本機檔案）：
    mkdir -p /tmp/sqljs && cd /tmp/sqljs && npm pack sql.js@1.13.0 && tar xzf sql.js-1.13.0.tgz
再開 `python3 -m http.server 8770`（repo 根目錄），然後 `python3 tools/sql/test.py`。
檢查：36 關照標準答案（和「看答案」排版後的樣子）都判定答對、常見錯誤的中文訊息、手機打字輔助、
自由練習、看整張表、375／320／1366 px 深淺色沒有橫向捲動、沒有 JS 錯誤。截圖在 /tmp/sqlt/。"""
import os
os.makedirs('/tmp/sqlt', exist_ok=True)
os.chdir('/tmp/sqlt')
import asyncio, json
from playwright.async_api import async_playwright


async def launch(pw):
    try:
        return await pw.chromium.launch()
    except Exception:  # Playwright 版本跟瀏覽器對不上時，用系統的 Chromium
        return await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/opt/pw-browsers/chromium'))
DIST = os.environ.get('SQLJS_DIST', '/tmp/sqljs/package/dist/')
async def route_cdn(route):
    url = route.request.url
    if 'sql.js@' in url:
        f = url.split('/')[-1]
        body = open(DIST + f, 'rb').read()
        await route.fulfill(body=body, content_type='application/wasm' if f.endswith('.wasm') else 'application/javascript', headers={'Access-Control-Allow-Origin': '*'})
    else:
        await route.abort()
async def page_for(b, w, h, theme, errs):
    ctx = await b.new_context(viewport={'width': w, 'height': h})
    await ctx.add_init_script(f"localStorage.setItem('jfk-theme','{theme}')")
    p = await ctx.new_page()
    p.on('pageerror', lambda e: errs.append(f'{w} {theme} {e}'))
    await p.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await p.route('**/cdn.jsdelivr.net/**', route_cdn)
    await p.goto('http://localhost:8770/games/sql.html')
    await p.wait_for_function('window.jfkSqlReady === true')
    return p
async def main():
    errs = []
    async with async_playwright() as pw:
        b = await launch(pw)
        p = await page_for(b, 375, 740, 'dark', errs)
        sw = await p.evaluate('document.documentElement.scrollWidth')
        print('scrollWidth 375', sw)
        await p.screenshot(path='/tmp/sqlt/m-start.png', full_page=True)
        # 每一關：填答案 → 執行 → 要答對
        n = await p.evaluate('LESSONS.length')
        for i in range(n):
            await p.evaluate(f'showLesson({i})')
            await p.evaluate(f"lEd.set(LESSONS[{i}].ans)")
            await p.click('#lRun')
            ok = await p.evaluate("document.getElementById('lFb').classList.contains('good')")
            if not ok: print('FAIL', i+1, await p.inner_text('#lMsg'))
            sw = await p.evaluate('document.documentElement.scrollWidth')
            if sw != 375: print('overflow at', i+1, sw)
        print('done count', await p.inner_text('#prog'))
        # 「看答案」排版後還是對的
        for i in range(n):
            await p.evaluate(f'showLesson({i})')
            await p.click('#lAns'); await p.click('#lRun')
            if not await p.evaluate("document.getElementById('lFb').classList.contains('good')"): print('PRETTY FAIL', i+1, await p.evaluate('lEd.get()'))
        # 錯誤訊息
        cases = [(0, 'SELECT * FORM products'), (0, 'SELECT * FROM product'), (1, 'SELECT nmae, price FROM products'), (5, 'SELECT name, price FROM products WHERE category = 飲料'),
                 (1, 'SELECT name，price FROM products'), (11, 'SELECT name, price FROM products'), (1, 'SELECT price, name FROM products'), (4, 'SELECT * FROM products WHERE price <= 30'),
                 (4, 'SELECT * FROM products WHERE price < 25'), (18, 'SELECT customer_id, COUNT(*) FROM orders WHERE COUNT(*) >= 2 GROUP BY customer_id'),
                 (19, 'SELECT id, day, name FROM orders JOIN customers ON customer_id = customers.id'), (0, "SELECT * FROM products WHERE name = '咖啡"), (28, "INSERT INTO products VALUES (11, '豆漿', '飲料', 20)"),
                 (28, "INSERT INTO products (id, name, category, price) VALUES (1, '豆漿', '飲料', 20)"), (2, 'SELEC name FROM products'), (1, 'SELECT name FORM products'), (0, 'select * from products where')]
        for i, sql in cases:
            await p.evaluate(f'showLesson({i})')
            await p.evaluate(f'lEd.set({json.dumps(sql)})')
            await p.click('#lRun')
            print('---', i+1, sql, '\n   ', (await p.inner_text('#lMsg')).replace('\n', ' | '))
        await p.evaluate('showLesson(1)')
        await p.evaluate("lEd.set('SELECT nmae FROM products')"); await p.click('#lRun')
        await p.screenshot(path='/tmp/sqlt/m-err.png', full_page=True)
        await p.close()
        for w, h, th in [(375, 740, 'light'), (1366, 800, 'dark'), (1366, 800, 'light'), (320, 640, 'dark')]:
            p = await page_for(b, w, h, th, errs)
            await p.evaluate('showLesson(24)')
            await p.evaluate("lEd.set('SELECT p.name FROM products p JOIN order_items i ON i.product_id = p.id')"); await p.click('#lRun')
            print(w, th, 'sw', await p.evaluate('document.documentElement.scrollWidth'))
            await p.screenshot(path=f'/tmp/sqlt/{w}-{th}.png', full_page=(w < 1000))
            await p.close()
        await b.close()
    print('ERRORS', errs)
MAIN1 = main
async def main2():
    errs=[]
    async with async_playwright() as pw:
        b = await launch(pw)
        ctx = await b.new_context(viewport={'width': 375, 'height': 740}, has_touch=True, is_mobile=True)
        p = await ctx.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
        await p.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await p.route('**/cdn.jsdelivr.net/**', route_cdn)
        await p.goto('http://localhost:8770/games/sql.html'); await p.wait_for_function('window.jfkSqlReady === true')
        await p.tap('#lEd textarea')
        for k in ['SELECT', '*', 'FROM']: await p.tap(f'#lKeys button:text-is("{k}")')
        await p.tap('#lNames button:text-is("products")')
        print(repr(await p.evaluate('lEd.get()')))
        await p.tap('#lRun'); print(await p.inner_text('#lMsg'))
        await p.evaluate('showLesson(5)'); await p.tap('#lEd textarea')
        await p.keyboard.type("SELECT name, price FROM products WHERE category =")
        await p.tap('#lKeys button:text-is("\'\'")'); await p.keyboard.type('飲料')
        print(repr(await p.evaluate('lEd.get()')))
        await p.tap('#lRun'); print(await p.inner_text('#lMsg'))
        await p.tap('#lHint'); await p.tap('#lHint')
        await p.screenshot(path='m-hint.png')
        await p.tap('#tocBtn'); await p.wait_for_timeout(200); await p.screenshot(path='m-toc.png')
        await p.tap('#sheetX')
        await p.tap('#tab-free'); await p.tap('#samples button >> nth=1'); await p.wait_for_timeout(200)
        await p.screenshot(path='m-free.png', full_page=True)
        await p.evaluate("fEd.set(\"INSERT INTO customers (name) VALUES ('阿新'); SELECT COUNT(*) FROM customers;\")"); await p.tap('#fRun')
        print(await p.inner_text('#fMsg'), await p.inner_text('#fRes'))
        await p.tap('#fTables .trow:nth-child(2) .btn'); await p.wait_for_timeout(200); await p.screenshot(path='m-table.png')
        print('sw', await p.evaluate('document.documentElement.scrollWidth'), errs)
        await b.close()


async def all_tests():
    await MAIN1()
    await main2()

asyncio.run(all_tests())

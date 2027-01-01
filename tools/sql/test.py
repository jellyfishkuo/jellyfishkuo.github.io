"""SQL 練習場（games/sql.html）的瀏覽器測試，大約 20 秒。
先準備 sql.js（開發環境連不到 CDN，測試時把 jsdelivr 的請求換成本機檔案）：
    mkdir -p /tmp/sqljs && cd /tmp/sqljs && npm pack sql.js@1.13.0 && tar xzf sql.js-1.13.0.tgz
再開 `python3 -m http.server 8770`（repo 根目錄），然後 `python3 tools/sql/test.py`（後面可以加要跑的部分，例如 `concepts`）。

lessons   每一關照標準答案（和「看答案」排版後的樣子）都判定答對、提示填空不會直接過關、
          每一關只用打字輔助的按鈕就打得出答案用到的關鍵字、執行前後題目和編輯器的位置不動
errors    常見錯誤的中文訊息、規則沒寫全的開表題、沒用到指定語法的提醒
cheat     語法速查每一條都跑得出結果、搜尋和分類
concepts  資料庫觀念每一個小遊戲都點到全部任務完成（play.js），每點一下都檢查版面沒動、說明框放得下
misc      舊存檔換成新格式、手機打字、自由練習、網址 #db-…、上一頁、四種螢幕沒有橫向捲動
截圖在 /tmp/sqlt/。"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = '/tmp/sqlt/'
os.makedirs(OUT, exist_ok=True)
DIST = os.environ.get('SQLJS_DIST', '/tmp/sqljs/package/dist/')
URL = 'http://localhost:8770/games/sql.html'
errs, fails = [], []


def check(ok, what):
    if not ok:
        fails.append(what)
        print('FAIL', what)


async def launch(pw):
    try:
        return await pw.chromium.launch()
    except Exception:  # Playwright 版本跟瀏覽器對不上時，用系統的 Chromium
        return await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/opt/pw-browsers/chromium'))


async def cdn(route):
    url = route.request.url
    if 'sql.js@' in url:
        f = url.split('/')[-1]
        await route.fulfill(body=open(DIST + f, 'rb').read(), content_type='application/wasm' if f.endswith('.wasm') else 'application/javascript', headers={'Access-Control-Allow-Origin': '*'})
    else:
        await route.abort()


async def page_for(b, w=375, h=740, theme='dark', hash='', store=None, touch=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, service_workers='block', has_touch=touch, is_mobile=touch)
    js = f"localStorage.setItem('jfk-theme','{theme}');"
    if store is not None:
        js += f"if(!localStorage.getItem('jfk-sql-v1'))localStorage.setItem('jfk-sql-v1',{json.dumps(json.dumps(store))});"
    await ctx.add_init_script(js)
    p = await ctx.new_page()
    p.on('pageerror', lambda e: errs.append(f'{w} {theme} {hash} {e}'))
    await p.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await p.route('**/cdn.jsdelivr.net/**', cdn)
    await p.goto(URL + hash)
    await p.wait_for_function('window.jfkSqlReady === true')
    return p

RUN = '''(i, sql) => { showLesson(i); if (sql !== null) lEd.set(sql);
  const tops = () => ['lEd','lKeys','lRun','lFb','lResH'].map(x => Math.round(document.getElementById(x).getBoundingClientRect().top + scrollY)).join();
  const a = tops(); document.getElementById('lRun').click(); const b = tops();
  const fb = document.getElementById('lFb');
  return { good: fb.classList.contains('good'), msg: document.getElementById('lMsg').innerText.replace(/\\n/g, ' | '), moved: a !== b ? a + ' / ' + b : '', over: document.documentElement.scrollWidth > innerWidth, cut: fb.scrollHeight - fb.clientHeight, sql: lEd.get() }; }'''


async def run(p, i, sql):
    return await p.evaluate(f'([i, s]) => ({RUN})(i, s)', [i, sql])


async def lessons(b):
    async def part(w, h, theme):
        p = await page_for(b, w, h, theme)
        L = await p.evaluate('LESSONS.map(l => ({ k: l.k, no: l.no, ans: l.ans, hint: l.hints[1], ex: l.ex }))')
        check(len(L) == len({x['k'] for x in L}), '關卡代號重複')
        check([x['k'] for x in L if x['k'].isdigit()] == [str(i) for i in range(1, 37)], '最早的 36 關代號不見或順序變了')
        for i, x in enumerate(L):
            r = await run(p, i, x['ans'])
            check(r['good'] and not r['moved'] and not r['over'], f"{w} 第 {x['no']} 關標準答案：{r}")
            r = await run(p, i, x['hint'])
            check(not r['good'] and not r['moved'], f"{w} 第 {x['no']} 關填空沒填就過了或版面動了：{r}")
            r = await p.evaluate(f"i => {{ showLesson(i); document.getElementById('lAns').click(); return ({RUN})(i, lEd.get()); }}", i)
            check(r['good'], f"{w} 第 {x['no']} 關看答案：{r}")
            # 打字輔助：關鍵字排在這一關的最前面
            miss = await p.evaluate('''([i, a]) => { const ks = [...document.querySelectorAll('#lKeys button')].map(b => b.textContent.toUpperCase()).slice(0, 26).join(' ');
                return [...new Set((a.replace(/'[^']*'/g, '').toUpperCase().match(/[A-Z_]{2,}/g) || []).filter(w => w !== 'TOTAL' && (KW.has(w) || FN.has(w))))].filter(w => !ks.includes(w)); }''', [i, x['ans']])
            check(not miss, f"第 {x['no']} 關打字輔助少了 {miss}")
        check(await p.evaluate('doneCount() === LESSONS.length'), '全部答對後數字不對')
        t = await p.inner_text('#tocBtn')
        await p.click('#tocBtn'); await p.wait_for_timeout(100); await p.screenshot(path=f'{OUT}toc-{w}.png')
        await p.close()
        print(f'lessons {w} {theme}：{len(L)} 關，{t}')
    await asyncio.gather(part(375, 740, 'light'), part(1366, 800, 'dark'), part(320, 640, 'dark'))


CASES = [  # (關卡代號, 輸入, 訊息要有的字)
    ('1', 'SELECT * FORM products', 'FROM'), ('1', 'SELECT * FROM product', 'products'), ('2', 'SELECT nmae, price FROM products', 'name'),
    ('6', 'SELECT name, price FROM products WHERE category = 飲料', '單引號'), ('2', 'SELECT name，price FROM products', '全形'), ('12', 'SELECT name, price FROM products', '順序'),
    ('2', 'SELECT price, name FROM products', '答對'), ('5', 'SELECT * FROM products WHERE price <= 30', '多了 1 列'), ('5', 'SELECT * FROM products WHERE price < 25', '少了'),
    ('19', 'SELECT customer_id, COUNT(*) FROM orders WHERE COUNT(*) >= 2 GROUP BY customer_id', 'HAVING'), ('20', 'SELECT id, day, name FROM orders JOIN customers ON customer_id = customers.id', '不只一張表'),
    ('1', "SELECT * FROM products WHERE name = '咖啡", '單引號'), ('29', "INSERT INTO products VALUES (11, '豆漿', '飲料', 20)", '5 個欄位'), ('29', "INSERT INTO products (id, name, category, price) VALUES (1, '豆漿', '飲料', 20)", '不能重複'),
    ('3', 'SELEC name FROM products', 'SELECT'), ('2', 'SELECT name FORM products', 'FROM'), ('1', 'select * from products where', '還沒寫完'),
    ('union', 'SELECT name FROM customers UNION SELECT name, price FROM products', '一樣多'), ('partition', 'SELECT category, name, price FROM products WHERE ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) = 1', '外面再用 WHERE'),
    ('rownum', 'SELECT name, price, RANK() FROM products', 'OVER'), ('txn', 'DELETE FROM orders WHERE id = 12; DELETE FROM order_items WHERE order_id = 12;', 'BEGIN'), ('txn', 'COMMIT;', 'BEGIN'),
    ('view', "CREATE TABLE drinks AS SELECT name, price FROM products WHERE category = '飲料'", 'CREATE VIEW'), ('exists', 'SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL', '算你過'),
    ('constraints', 'CREATE TABLE members (id INTEGER PRIMARY KEY, email TEXT NOT NULL, points INTEGER DEFAULT 0)', '2 個測試'), ('constraints', 'CREATE TABLE member (id INTEGER)', 'members'),
    ('constraints', 'CREATE TABLE members (id INTEGER PRIMARY KEY, mail TEXT)', 'email'), ('constraints', 'CREATE TABLE members (id INTEGER PRIMARY KEY CHECK (id > 0), email TEXT UNIQUE NOT NULL, points INTEGER NOT NULL DEFAULT 0, CHECK (points > -1))', '答對'),
    ('fk', 'CREATE TABLE reviews (id INTEGER PRIMARY KEY, product_id INTEGER, stars INTEGER)', '1 個測試'), ('fk', 'CREATE TABLE reviews (id INTEGER PRIMARY KEY, product_id INTEGER, stars INTEGER, FOREIGN KEY (product_id) REFERENCES products(id))', '答對'),
    ('drop', 'DELETE FROM baskets', '不太對'), ('alter', 'ALTER TABLE customers ADD COLUMN name TEXT', '已經有'), ('index', 'CREATE INDEX a ON orders(day)', '不太對'), ('insmany', "INSERT INTO products (id, name, cat) VALUES (11, 'a', 'b')", '沒有'),
    ('lift', "SELECT 5.0 * 8 / (6 * 6)", '答對'), ('30', "UPDATE products SET price = 28", 'WHERE')]


async def errors(b):
    p = await page_for(b)
    ks = await p.evaluate('LESSONS.map(l => l.k)')
    for k, sql, want in CASES:
        r = await run(p, ks.index(k), sql)
        check(want in r['msg'], f"{k} {sql} → {r['msg']}")
        check(not r['moved'] and not r['over'], f"{k} {sql} 版面：{r}")
        if os.environ.get('V'): print(k, '|', sql, '\n    ', r['msg'], r['cut'])
    await p.close()
    print('errors', len(CASES))


async def cheat(b):
    p = await page_for(b, 1366, 800, 'light', '#cheat')
    bad = await p.evaluate('''() => CHEAT.map(c => { const db = freshDB(), r = runAll(db, c[3]); db.close(); return r.error || !r.last || !r.last.rows.length || (c[4] && !LESSONS.some(l => l.k === c[4])) ? c[1] + ' ' + r.error : null; }).filter(Boolean)''')
    check(not bad, f'速查跑不出來：{bad}')
    await p.fill('#cQ', '平均'); n = await p.locator('.cc:visible').count(); check(0 < n < 8, f'搜尋「平均」有 {n} 條')
    await p.fill('#cQ', 'zzz'); check(await p.locator('#cNone').is_visible(), '找不到時沒有說明')
    await p.fill('#cQ', ''); await p.click('#cCats button:text-is("接表")'); await p.wait_for_timeout(50); await p.screenshot(path=OUT + 'cheat-1366.png')
    await p.click('.cc:visible .btn:text-is("▶ 跑跑看") >> nth=0'); check((await p.locator('#sheetB').bounding_box())['height'] > 200, '跳出視窗太矮，看不到結果')
    await p.click('#sheetB .btn:has-text("第")'); check(await p.evaluate("!document.getElementById('learnView').hidden"), '第 n 關沒有過去')
    await p.close()
    p = await page_for(b, 375, 740, 'dark', '#cheat')
    await p.screenshot(path=OUT + 'cheat-375.png'); await p.click('.cc .more1 >> nth=5'); await p.wait_for_timeout(50); await p.screenshot(path=OUT + 'cheat-375-sheet.png')
    await p.click('#sheetB .btn:has-text("自由練習")'); check('OFFSET' in await p.evaluate('fEd.get()'), '沒有放到自由練習')
    await p.close()
    print('cheat 完成')


async def concepts(b):
    async def part(w, h, theme, n, of):
        p = await page_for(b, w, h, theme)
        await p.add_script_tag(path=HERE + '/play.js')
        for k in (await p.evaluate('DB_LEVELS.map(x => x.key)'))[n::of]:
            try:
                r = await p.evaluate('k => playLevel(k)', k)
            except Exception as e:
                r = {'ok': False, 'bad': [str(e)[:300]]}
            check(r['ok'], f'{w} 觀念 {k}：' + '\n    '.join(r['bad']))
            await p.screenshot(path=f'{OUT}db-{w}-{k}.png')
        await p.close()
    await asyncio.gather(*[part(375, 740, 'light', i, 3) for i in range(3)], *[part(1366, 800, 'dark', i, 2) for i in range(2)], part(320, 640, 'dark', 0, 1))
    # 演算法：B+ 樹隨機加 60 個數字，規則都要成立；日誌隨機 300 份，重做＋撤銷＝只做有 COMMIT 的
    p = await page_for(b)
    bad = await p.evaluate('''() => { const bad = [];
      for (let t = 0; t < 200; t++) { let root = { k: [] }; const all = new Set();
        while (all.size < 60) { const k = Math.floor(Math.random() * 500); if (all.has(k)) continue; all.add(k); root = bpInsert(root, k).root; }
        const keys = bpLeaves(root).flatMap(n => n.k), d = new Set();
        const walk = (n, lo, hi, dep, isRoot) => { if (n.k.length > BP_MAX || (!isRoot && !n.k.length) || n.k.some((x, i) => x < lo || x >= hi || (i && x <= n.k[i - 1]))) bad.push('節點'); if (!n.c) return d.add(dep); if (n.c.length !== n.k.length + 1) bad.push('小孩數'); n.c.forEach((c, i) => walk(c, i ? n.k[i - 1] : lo, i < n.k.length ? n.k[i] : hi, dep + 1)); };
        walk(root, -1, 1e9, 0, true); if (d.size !== 1) bad.push('葉子不一樣深'); if (keys.join() !== [...all].sort((a, b) => a - b).join()) bad.push('資料不見'); }
      for (let t = 0; t < 300; t++) { const log = makeLog(), r = recover(log), v = { ...LOG_START }; log.forEach(x => { if (x.op === 'SET' && r.ok.has(x.id)) v[x.it] = x.to; }); if (JSON.stringify(v) !== JSON.stringify(r.val)) bad.push('日誌'); }
      return [...new Set(bad)]; }''')
    check(not bad, f'B+ 樹／日誌：{bad}')
    await p.close()
    print('concepts 完成')


async def misc(b):
    # 以前的存檔：cur 是 36 關裡的第幾個
    p = await page_for(b, store={'done': {'1': 1, '20': 1}, 'code': {'20': 'SELECT 1;'}, 'cur': 19, 'peek': {}})
    check(await p.evaluate("LESSONS[cur].k === '20' && lEd.get() === 'SELECT 1;' && doneCount() === 2"), '舊進度沒有接上')
    await p.reload(); await p.wait_for_function('window.jfkSqlReady === true'); check(await p.evaluate("LESSONS[cur].k === '20' && doneCount() === 2"), '重新整理後進度不見')
    await p.close()
    for bad in ['[]', '{"done":5,"cur":"x","at":9}', 'xx']:
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(f"localStorage.setItem('jfk-sql-v1',{json.dumps(bad)})"); p = await ctx.new_page(); p.on('pageerror', lambda e: errs.append(f'壞存檔 {e}'))
        await p.route('**/cdn.jsdelivr.net/**', cdn); await p.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await p.goto(URL); await p.wait_for_function('window.jfkSqlReady === true'); await ctx.close()
    # 手機打字：只用按鈕
    p = await page_for(b, touch=True)
    await p.tap('#lEd textarea')
    for k in ['SELECT', '*', 'FROM']: await p.tap(f'#lKeys button:text-is("{k}")')
    await p.tap('#lNames button:text-is("products")'); await p.tap('#lKeys button:text-is(";")')
    check((await p.evaluate('lEd.get()')) == 'SELECT * FROM products;\n', '打字輔助：' + repr(await p.evaluate('lEd.get()')))
    await p.tap('#lRun'); check('答對' in await p.inner_text('#lMsg'), '手機打字沒有答對')
    got = await p.evaluate('''() => { lEd.set(''); lEd.ta.focus(); const c = (id, t) => [...document.querySelectorAll('#' + id + ' button')].find(b => b.textContent === t).click();
      c('lKeys','SELECT'); c('lKeys','SUM('); c('lNames','price'); c('lKeys',')'); c('lKeys',','); c('lNames','name'); c('lKeys','FROM'); c('lNames','products'); c('lKeys','WHERE'); c('lNames','name'); c('lKeys','IN'); c('lKeys','('); c('lKeys',"''"); return lEd.get(); }''')
    check(got == "SELECT SUM(price), name FROM products WHERE name IN (''", '打字輔助空白：' + repr(got))
    # 提示、想要的結果、自由練習
    await p.evaluate("showLesson(LESSONS.findIndex(l => l.k === 'lift'))"); y = await p.evaluate("document.getElementById('lResH').getBoundingClientRect().top + scrollY")
    await p.tap('#lHint'); await p.tap('#lHint'); await p.screenshot(path=OUT + 'm-hint.png'); check(await p.evaluate("document.getElementById('lResH').getBoundingClientRect().top + scrollY") == y, '提示把結果推開了')
    await p.tap('text=放進框框'); check('WITH n' in await p.evaluate('lEd.get()'), '放進框框')
    check(await p.evaluate("document.getElementById('lResH').getBoundingClientRect().top + scrollY") == y, '很長的 SQL 把結果推開了')
    await p.evaluate("scrollTo(0,0)"); await p.tap('#lWant'); check(await p.locator('#sheetB table').is_visible(), '想要的結果'); await p.tap('#sheetX')
    await p.tap('#tab-free'); await p.evaluate("fEd.set(\"INSERT INTO customers (name) VALUES ('<b>阿新</b>'); SELECT COUNT(*) FROM customers;\")"); await p.tap('#fRun')
    check('改了 1 列' in await p.inner_text('#fMsg') and '9' in await p.inner_text('#fRes'), '自由練習：' + await p.inner_text('#fMsg'))
    await p.evaluate("fEd.set('CREATE TABLE t (x TEXT); SELECT * FROM customers')"); await p.tap('#fRun'); check('改了' not in await p.inner_text('#fMsg') and await p.locator('#fRes b').count() == 0, '開表不該算改了幾列／資料變成網頁的一部分')
    check(await p.locator('#fStrip button:text-is("t")').count() == 1, '新開的表沒有出現')
    await p.tap('#fReset'); check(await p.locator('#fStrip button:text-is("t")').count() == 0, '重設資料')
    # 網址與上一頁
    await p.tap('#tab-db'); await p.tap('.dc[data-key="acid"]'); await p.wait_for_selector('#dbLevel .stage'); check((await p.evaluate('location.hash')) == '#db-acid' and await p.locator('#dbLevel').is_visible(), '打開觀念')
    await p.go_back(); await p.wait_for_selector('#dbList .dc'); check(await p.locator('#dbList').is_visible(), '上一頁沒有回到清單：' + await p.evaluate('location.href'))
    await p.evaluate("location.hash = '#db-nothing'"); await p.wait_for_timeout(50); check(await p.locator('#dbList').is_visible(), '不存在的觀念')
    await p.close()
    for w, h, th in [(375, 740, 'light'), (1366, 800, 'dark'), (1366, 800, 'light'), (320, 640, 'dark')]:
        p = await page_for(b, w, h, th)
        await p.evaluate("showLesson(LESSONS.findIndex(l => l.k === '24'))")
        await p.evaluate("lEd.set('SELECT p.name FROM products p JOIN order_items i ON i.product_id = p.id')"); await p.click('#lRun')
        for t in ['learn', 'cheat', 'db', 'free']:
            await p.evaluate(f"setTab('{t}')")
            sw = await p.evaluate('document.documentElement.scrollWidth'); check(sw == w, f'{w} {t} 橫向捲動 {sw}')
            await p.screenshot(path=f'{OUT}{w}-{th}-{t}.png')
        await p.close()
    print('misc 完成')


async def main():
    want = sys.argv[1:] or ['lessons', 'errors', 'cheat', 'concepts', 'misc']
    async with async_playwright() as pw:
        b = await launch(pw)
        await asyncio.gather(*[globals()[w](b) for w in want])
        await b.close()
    print('沒過的：', len(fails), '｜JS 錯誤：', errs)
    sys.exit(bool(fails or errs))

asyncio.run(main())

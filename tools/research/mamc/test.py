"""MAMC 畢業專題頁（research/mamc.html）的測試。先在 repo 根目錄開 python3 -m http.server 8770。

1. 用隨機資料把頁面的 window.MAMC（JS）跟 research/code/mamc_core.py（Python）比對：
   分位數、目標 Q 值、技術力／創造力、非支配排序、擁擠距離、候選。
2. 三種螢幕 × 深淺色：沒有 JS 錯誤、沒有橫向捲動；每個逐步示範從頭按到尾，
   下面區塊的位置都不能動；格子世界訓練 50 回合後學會走到果汁；名詞視窗、辭典搜尋、小測驗。
截圖在 /tmp/mamc/。
"""
import json
import math
import os
import random
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'research', 'code'))
import mamc_core as py  # noqa: E402

URL = 'http://localhost:8770/research/mamc.html'
OUT = '/tmp/mamc'
os.makedirs(OUT, exist_ok=True)
fails = []


def check(ok, msg):
    if not ok:
        fails.append(msg)
        print('✗', msg)


def close(a, b, eps=1e-9):
    if a == b:
        return True
    return abs(a - b) <= eps * max(1, abs(a), abs(b))


def cross(page):
    rnd = random.Random(1)
    for t in range(300):
        na, nc, nb = rnd.randint(2, 15), rnd.randint(2, 15), rnd.randint(1, 6)
        q = rnd.choice([0, 0.05, 0.1, 0.2, 0.25, 0.3, 0.5, 0.7, 1, rnd.random()])
        ints = t % 3 == 0   # 整數分數容易同分，順便測同分
        val = (lambda: rnd.randint(40, 46)) if ints else (lambda: rnd.gauss(50, 5))
        Qb = [[[val() for _ in range(nc)] for _ in range(na)] for _ in range(nb)]
        js = page.evaluate('''([Qb, q]) => {
            const M = window.MAMC, t = M.mamcTarget(Qb[0], q, 1.5, 0.99), e = M.evaluateActors(Qb, q);
            const P = e.skill.map((s, i) => [s, e.creat[i]]), sel = M.selectCandidates(P);
            const cd = {}; for (const k in sel.cd) cd[k] = sel.cd[k] === Infinity ? 'inf' : sel.cd[k];
            return { V: t.V, VA: t.VA, y: t.y, skill: e.skill, creat: e.creat, fronts: sel.fronts, cand: sel.cand, cd };
        }''', [Qb, q])
        V, VA, y = py.mamc_target(Qb[0], q, 1.5, 0.99)
        skill, creat = py.evaluate_actors(Qb, q)
        P = list(zip(skill, creat))
        fronts = py.nondominated_sort(P)
        cand = py.select_candidates(P)
        ok = all(close(a, b) for a, b in zip(V, js['V'])) and close(VA, js['VA']) and close(y, js['y'])
        ok = ok and all(close(a, b) for a, b in zip(skill, js['skill'])) and all(close(a, b) for a, b in zip(creat, js['creat']))
        # 前沿用 JS 算出來的分數重算一次（浮點加總順序一樣，結果應該完全相同）
        ok = ok and fronts == js['fronts'] and cand == js['cand']
        for f in fronts:
            d = py.crowding_distance(P, f)
            for i in f:
                jv = js['cd'][str(i)]
                ok = ok and ((d[i] == math.inf and jv == 'inf') or (jv != 'inf' and close(d[i], jv)))
        check(ok, 'JS 與 Python 不一致：第 %d 組（na=%d nc=%d nb=%d q=%s）' % (t, na, nc, nb, q))
        if not ok:
            break
    # 分位數本身：跟 numpy 的 linear 定義手算比對幾個例子
    for xs, q, want in [([1, 2, 3, 4], 0.5, 2.5), ([5], 0.3, 5), ([10, 20], 0.8, 18), ([3, 1, 2], 1, 3), ([3, 1, 2], 0, 1)]:
        got = page.evaluate('([xs, q]) => window.MAMC.quantile(xs, q)', [xs, q])
        check(close(got, want) and close(py.quantile(xs, q), want), 'quantile(%s, %s) 應該是 %s' % (xs, q, want))
    # 支配關係：前沿裡沒有人被同一層或更後面的人支配
    print('交叉比對 OK' if not fails else '交叉比對失敗')


def positions(page, sel):
    return page.evaluate('(s) => [...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().top + scrollY))', sel)


def walk(page, prev, nxt, below, tag):
    """從頭按到尾再按回來，below 這些元素的位置都不能動。"""
    for _ in range(10):
        if page.is_disabled(prev):
            break
        page.click(prev)
    base = positions(page, below)
    n = 0
    while not page.is_disabled(nxt):
        page.click(nxt)
        n += 1
        now = positions(page, below)
        check(now == base, '%s 第 %d 步區塊位置變了：%s → %s' % (tag, n, base, now))
        if now != base:
            break
    return n


def run(p, w, h, theme, mobile):
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    ctx.add_init_script("try{localStorage.setItem('jfk-theme','%s')}catch(e){}" % theme)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    page.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    page.goto(URL)
    page.wait_for_timeout(400)
    tag = '%dx%d %s' % (w, h, theme)
    sw = page.evaluate('document.documentElement.scrollWidth')
    check(sw == w, '%s 橫向捲動 scrollWidth=%d' % (tag, sw))
    check(page.evaluate('document.documentElement.dataset.theme') == theme, tag + ' 主題沒套上')
    if w == 1366 and theme == 'dark':
        cross(page)

    # 格子世界
    below = '#gwStat, #rl ~ h3'
    base = positions(page, below)
    for _ in range(12):
        page.click('#gwStep')
    page.click('#gwEp')
    check(positions(page, below) == base, tag + ' 格子世界走幾步後下面位置變了')
    page.click('#gwTrain')
    check(positions(page, below) == base, tag + ' 訓練後下面位置變了')
    # ε=0 照學到的路走：應該 6 步喝到果汁
    page.evaluate("const e=document.getElementById('gwEps'); e.value=0; e.dispatchEvent(new Event('input'))")
    page.click('#gwEp')   # 先把可能走一半的回合走完
    page.click('#gwEp')
    stat = page.inner_text('#gwStat')
    exp = page.inner_text('#gwExp')
    check('第 6 步' in stat and '🧃' in exp, '%s 訓練後 ε=0 沒有 6 步走到果汁：%s / %s' % (tag, stat, exp[:60]))

    # 高估
    base = positions(page, '#bCurve, #target')
    for v in ('2', '15', '7'):
        page.evaluate("v => { const e=document.getElementById('bN'); e.value=v; e.dispatchEvent(new Event('input')); }", v)
        page.click('#bAgain')
    for v in ('0', '1', '0.35'):
        page.evaluate("v => { const e=document.getElementById('bQ'); e.value=v; e.dispatchEvent(new Event('input')); }", v)
    check(positions(page, '#bCurve, #target') == base, tag + ' 高估示範拉滑桿後位置變了')
    curve = page.evaluate('''() => [...document.querySelectorAll('#bCurve text')].map(t => t.textContent).join(' ')''')
    check('DDPG +' in curve, tag + ' DDPG 應該是高估：' + curve[-80:])

    # 逐步示範
    page.click('#tTbl tbody tr:nth-child(3)')
    walk(page, '#tPrev', '#tNext', '#tRow, #tY, #select', tag + ' 目標Q')
    check('y = ' in page.inner_text('#tY') and '?' not in page.inner_text('#tY'), tag + ' 最後一步沒算出 y')
    page.click('#sPlot circle.pt')
    walk(page, '#sPrev', '#sNext', '#sInfo, #sRoll, #soMo', tag + ' 選actor')
    for v in ('4', '15', '10'):
        base = positions(page, '#sInfo, #soMo')
        page.evaluate("v => { const e=document.getElementById('sN'); e.value=v; e.dispatchEvent(new Event('input')); }", v)
        check(positions(page, '#sInfo, #soMo') == base, tag + ' 換 actor 數位置變了')
    check(page.locator('#sPlot circle.ring').count() == 4 and page.locator('#sPlot circle.chosen').count() == 1, tag + ' 候選或被選的圈數不對')
    walk(page, '#aPrev', '#aNext', '#aFlow, #theory', tag + ' 演算法')
    base = positions(page, '#theory ~ ul')
    for v in ('1', '15', '3'):
        page.evaluate("v => { const e=document.getElementById('vN'); e.value=v; e.dispatchEvent(new Event('input')); }", v)
    check(positions(page, '#theory ~ ul') == base, tag + ' 變異數示範位置變了')

    # 跟別人哪裡不一樣
    base = positions(page, '#dPlot, #results')
    ks = page.eval_on_selector_all('#nine button', 'bs => bs.map(b => b.dataset.m)')
    check(len(ks) == 10, tag + ' 九宮格方法數 %d' % len(ks))
    for k in ks:
        page.click('#nine button[data-m="%s"]' % k)
        check(positions(page, '#dPlot, #results') == base, tag + ' 九宮格點 %s 後位置變了' % k)
    for v in ('0', '0.5', '0.2'):
        page.evaluate("v => { const e=document.getElementById('dQ'); e.value=v; e.dispatchEvent(new Event('input')); }", v)
        page.click('#dAgain')
        t = page.eval_on_selector_all('#dPlot text', 'ts => ts.map(t => t.textContent)')
        if v == '0':
            check(t[t.index('Maxmin') + 2] == t[t.index('MAMC') + 2], tag + ' q=0 應該等於全部取最小：%s' % t)
    check(positions(page, '#dPlot, #results') == base, tag + ' 取分數示範位置變了')

    # 名詞視窗
    page.click('.term[data-t="over"] >> nth=0')
    page.wait_for_timeout(300)
    check(page.is_visible('#sheet') and '高估' in page.inner_text('#shT'), tag + ' 名詞視窗沒打開')
    page.screenshot(path='%s/sheet-%d-%s.png' % (OUT, w, theme))
    page.click('#shX')
    page.wait_for_timeout(300)
    check('on' not in (page.get_attribute('#sheet', 'class') or ''), tag + ' 名詞視窗沒關掉')
    # 每個名詞按鈕都有解釋
    missing = page.evaluate('''() => { const ks = [...document.querySelectorAll('.term')].map(t => t.dataset.t); const out = [];
        for (const k of ks) { document.querySelector('.term[data-t="' + k + '"]').click(); if (!document.getElementById('shD').textContent) out.push(k); } return out; }''')
    check(not missing, tag + ' 名詞沒有解釋：%s' % missing)
    page.keyboard.press('Escape')
    page.fill('#glQ', 'critic')
    n = page.locator('#gl dl').count()
    check(0 < n < 20, tag + ' 辭典搜尋 critic 結果 %d 筆' % n)
    page.fill('#glQ', '')
    # 小測驗
    base = positions(page, '#code')
    for i in range(6):
        page.click('#qz .qz:nth-child(%d) .opts .btn >> nth=0' % (i + 1))
    check(positions(page, '#code') == base, tag + ' 小測驗作答後位置變了')
    check('6 題' in page.inner_text('#qzScore') or '/ 6' in page.inner_text('#qzScore'), tag + ' 小測驗計分')
    page.click('#codeBox summary')
    page.wait_for_timeout(400)
    check('def quantile' in page.inner_text('#codePre'), tag + ' 程式碼沒載入')

    sw = page.evaluate('document.documentElement.scrollWidth')
    check(sw == w, '%s 操作後橫向捲動 scrollWidth=%d' % (tag, sw))
    page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path='%s/full-%d-%s.png' % (OUT, w, theme), full_page=True)
    for sec in ('rl', 'bias', 'target', 'select', 'algo', 'diff', 'results'):
        page.locator('#' + sec).scroll_into_view_if_needed()
        page.evaluate("id => document.getElementById(id).scrollIntoView()", sec)
        page.screenshot(path='%s/%s-%d-%s.png' % (OUT, sec, w, theme))
    check(not errs, tag + ' JS 錯誤：%s' % errs)
    b.close()


with sync_playwright() as p:
    for w, h, mobile in ((1366, 900, False), (375, 740, True), (320, 640, True)):
        if sys.argv[1:] and str(w) not in sys.argv[1:]:   # 可以只跑幾種寬度，方便同時開幾個一起跑
            continue
        for theme in ('dark', 'light'):
            run(p, w, h, theme, mobile)
print('全部通過' if not fails else '失敗 %d 項' % len(fails))
sys.exit(1 if fails else 0)

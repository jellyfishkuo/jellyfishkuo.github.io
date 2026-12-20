"""隨機資料交叉比對（網頁 JS vs Python 版 vs 暴力法，含比對次數）、論文範例數字、從頭按到尾檢查版面。
需要本機伺服器：cd <repo> && python3 -m http.server 8777（或設環境變數 PORT）"""
import os, sys, random, itertools
from fractions import Fraction as F
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
sys.dont_write_bytecode = True
sys.path.insert(0, REPO + '/research/code')
from huomil import huomil
from playwright.sync_api import sync_playwright
U = 'http://127.0.0.1:%s/research/huomil.html' % os.environ.get('PORT', '8777')
SHOT = os.environ.get('SHOT', '')                 # 截圖資料夾（不要放在 repo 裡）
TRIALS = int(sys.argv[1]) if len(sys.argv) > 1 else 300
SHOP = ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片']
LET = list('abcdefgh')
EPS = 1e-9


def brute(profit, txs, g, d):
    """列舉所有組合，用分數精確算支持度和平均佔有率"""
    out, n = {}, len(txs)
    items = sorted({i for t in txs for i in t})
    tus = [sum(q * profit[i] for i, q in t.items()) for t in txs]
    for k in range(1, len(items) + 1):
        for s in itertools.combinations(items, k):
            occ = [j for j, t in enumerate(txs) if all(i in t for i in s)]
            if not occ or len(occ) * 100 < n * g:
                continue
            uo = sum(F(sum(txs[j][i] * profit[i] for i in s), tus[j]) for j in occ) / len(occ)
            if uo >= F(d, 100):
                out[frozenset(s)] = (len(occ), uo)
    return out


def counts(profit, db, g, d):
    """不靠 indexed list，直接照定義重走一次搜尋樹，算「照索引跳幾格」和「兩個串列逐筆對 tid 要比幾次」"""
    n = len(db)
    sup = {}
    for t in db:
        for i in t: sup[i] = sup.get(i, 0) + 1
    order = sorted([i for i in sup if sup[i] * 100 >= n * g], key=lambda i: (sup[i], i))
    rank = {i: k for k, i in enumerate(order)}
    tu = [sum(q * profit[i] for i, q in t.items()) for t in db]
    cms = -(-n * g // 100)
    tids = lambda s: [j for j, t in enumerate(db) if all(i in t for i in s)]
    uo = lambda j, s: sum(db[j][i] * profit[i] for i in s) / tu[j]
    ruo = lambda j, s: sum(uo(j, [i]) for i in db[j] if i in rank and rank[i] > rank[s[-1]])
    tot = [0, 0]

    def merge(a, b):
        i = j = c = 0
        while i < len(a) and j < len(b):
            c += 1
            if a[i] == b[j]: i += 1; j += 1
            elif a[i] < b[j]: i += 1
            else: j += 1
        return c

    def search(cl):
        for k, x in enumerate(cl):
            ts = tids(x); s = len(ts)
            if s * 100 < n * g: continue
            v = [uo(j, x) + ruo(j, x) for j in ts]
            if sum(v) / cms < d / 100 - EPS: continue
            if sum(sorted(v, reverse=True)[:cms]) / cms < d / 100 - EPS: continue
            tot[0] += sum(sum(1 for i in db[j] if i in rank and rank[i] > rank[x[-1]]) for j in ts)
            tot[1] += sum(merge(ts, tids(y)) for y in cl[k + 1:])
            ncl = [x + [y] for y in order if rank[y] > rank[x[-1]] and tids(x + [y])]
            search(ncl)
    search([[i] for i in order])
    return tot


def rand_cfg(rng):
    items = rng.choice([SHOP, LET])[:rng.randint(3, 6 if rng.random() < 0.7 else 8)]
    db = [{i: rng.randint(1, 5) for i in rng.sample(items, rng.randint(1, len(items)))} for _ in range(rng.randint(1, 12))]
    return dict(items=items, emoji={}, profit={i: rng.randint(1, 40) for i in items}, db=db,
                g=rng.randrange(5, 101, 5), d=rng.randrange(5, 101, 5))


with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 1280, 'height': 900})
    ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U); pg.wait_for_timeout(500)

    # 1. 隨機資料：結果 JS == Python == 暴力法；比對次數 JS == 照定義重算
    rng = random.Random(11)
    bad = nonempty = badc = 0
    for trial in range(TRIALS):
        c = rand_cfg(rng)
        js = pg.evaluate("c => { setCfg(c); return runAll(c); }", c)
        py = huomil(c['db'], c['profit'], c['g'], c['d'])
        bf = brute(c['profit'], c['db'], c['g'], c['d'])
        pyd = {frozenset(x): v for x, v in py.items()}
        jsd = {frozenset(x): (s, u) for x, s, u in js['pats']}
        ok = js['ok'] and set(jsd) == set(pyd) == set(bf) and len(js['pats']) == len(py)
        ok = ok and all(jsd[x][0] == pyd[x][0] == bf[x][0] and abs(jsd[x][1] - pyd[x][1]) < 1e-12
                        and abs(pyd[x][1] - float(bf[x][1])) < 1e-9 for x in bf)
        ok = ok and [list(k) for k in py] == [x for x, s, u in js['pats']]      # 輸出順序也一樣（深度優先的順序）
        nonempty += bool(bf)
        if not ok:
            bad += 1
            if bad < 4: print('MISMATCH', c, jsd, pyd, bf)
        hc = counts(c['profit'], c['db'], c['g'], c['d'])
        if hc != [js['hops'], js['cmps']]:
            badc += 1
            if badc < 4: print('COUNT MISMATCH', c, hc, js['hops'], js['cmps'])
    print(f'random: {TRIALS} 組（{nonempty} 組有結果），結果不一致 {bad}，比對次數不一致 {badc}')

    # 2. 論文的範例數字（Fig. 4～8、Definition 6、Section III-A 的 ubuo({B})）
    R = pg.evaluate("""() => {
        const r4 = x => Math.round(x * 10000) / 10000;
        loadDataset('paper'); const tr = buildTrace(cfg);
        const end = tr[tr.length - 1];
        const gl = Object.fromEntries(end.gl.map(g => [g.items[0], [r4(g.suo), r4(g.sruo), g.rows.map(r => [r[1] === null ? '^' : r[1], r4(r[2]), r4(r[3]), r[1] === null ? '^' : r[4]])]]));
        const t1 = tr.find(s => s.kind === 'tx' && s.tid === 0).gl.map(g => [g.items[0], g.rows.length]);
        const exA = tr.find(s => s.kind === 'extend' && s.x.items.join('') === 'A');
        const exAC = tr.find(s => s.kind === 'extend' && s.x.items.join('') === 'AC');
        const ck = tr.filter(s => s.kind === 'check').map(s => s.x.items.join('') + ':' + s.verdict + (s.out ? '+out' : ''));
        const ckA = tr.find(s => s.kind === 'check' && s.x.items.join('') === 'A');
        return { order: end.order, removed: end.removed, gl, t1,
                 A: [r4(ckA.avg), r4(ckA.lub), r4(ckA.ub)],
                 base: exA.base.map(r => [r[2], r4(r[1]), r[3]]),
                 cuoA: exA.news.map(n => [n.items.join(''), r4(n.suo), r4(n.sruo), n.rows.map(r => [r[1] === null ? '^' : r[1], r4(r[2]), r4(r[3]), r[1] === null ? '^' : r[4]])]),
                 cuoAC: exAC.news.map(n => [n.items.join(''), r4(n.suo), n.rows.map(r => r4(r[2]))]), baseAC: exAC.base.map(r => [r[2], r4(r[1]), r[3]]),
                 pats: end.pats.map(p => p.items.join('') + ' ' + p.sup + ' ' + r4(p.uo)), ck }; }""")
    for k, v in R.items(): print('  論文', k, v)
    # 另外照 Section III-A 的例子（照字母順序、minSup 3）算 ruo({B})、ubuo({B})
    pdb = [dict(A=2,B=3,C=1), dict(D=2,F=2), dict(B=4,G=2), dict(A=3,C=4,E=2,F=1), dict(B=2,D=1,E=1),
           dict(B=4,C=1,D=1), dict(F=1,G=2), dict(A=3,B=1,C=5), dict(F=1,G=4), dict(B=2,C=5,D=2)]
    P = dict(A=3, B=2, C=1, D=6, E=2, F=4, G=3)
    tu = [sum(q * P[i] for i, q in t.items()) for t in pdb]
    vb = sorted([sum(t[i] * P[i] for i in t if i >= 'B') / tu[j] for j, t in enumerate(pdb) if 'B' in t], reverse=True)
    print('  論文 ubuo({B}) 字母順序', [round(x, 4) for x in vb], sum(vb[:3]) / 3)
    pg.evaluate("() => { loadDataset('shop'); rebuild(); }")

    # 3. 從頭按到尾：.card 位置不能變、說明框高度固定、沒有水平捲動
    def walk(w, h, ds='shop', extreme=False):
        c2 = br.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600, color_scheme='dark')
        c2.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        q = c2.new_page(); e2 = []
        q.on('pageerror', lambda e: e2.append(str(e)))
        q.goto(U)
        if ds != 'shop':
            q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
            q.click(f'#ds button[data-ds={ds}]')
        q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
        if extreme:   # 最極端：γ、δ 都調到最低，量完要多久
            q.evaluate("window.__t0 = performance.now(); cfg.g = 5; cfg.d = 5; rebuild()")
            q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
            print(f'  極端設定（{ds}，γ = δ = 5%）{q.evaluate("trace.length")} 步，量完 {q.evaluate("performance.now() - window.__t0"):.0f} ms，pageerror {e2}')
            c2.close(); return
        q.evaluate("window.__t0 = performance.now(); rebuild()")
        q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
        busy = q.evaluate("performance.now() - window.__t0")
        q.evaluate("rebuild()")   # 重新產生後馬上每 30ms 按一次下一步（量完之前按的會排隊）
        n = q.evaluate('trace.length')
        for i in range(n - 1):
            q.click('#btn-next'); q.wait_for_timeout(30)
        q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
        q.wait_for_timeout(500)
        q.evaluate("cursor = 0; showStep()")
        pos = lambda: q.evaluate("[...document.querySelectorAll('.card')].map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)]; })")
        base = pos(); moved = 0; sws = set(); ex = set(); hl0 = 0
        while True:
            if pos() != base: moved += 1
            sws.add(q.evaluate('document.documentElement.scrollWidth'))
            ex.add(q.evaluate("document.getElementById('explain').offsetHeight"))
            hl0 += q.evaluate("document.querySelectorAll('#code .ln.hl').length") == 0
            if q.is_disabled('#btn-next'): break
            q.click('#btn-next')
        print(f'  {w}px {ds}：{n} 步，量完 {busy:.0f} ms，.card 位置變動 {moved} 次（{len(base)} 張卡），scrollWidth {sws}，說明框高度 {ex}，沒高亮的步驟 {hl0}，pageerror {e2}')
        if SHOT:
            for kind, k in (('tx', 0), ('extend', 1), ('end', 0)):
                q.evaluate(f"cursor = trace.map((s, i) => [s, i]).filter(([s]) => s.kind === '{kind}')[{k}][1]; showStep()")
                q.wait_for_timeout(400)
                q.screenshot(path=f'{SHOT}/huomil_{w}_{ds}_{kind}.png', full_page=True)
        c2.close()

    for w, h in ((375, 760), (1280, 900)): walk(w, h)
    walk(320, 700); walk(375, 760, 'paper'); walk(1280, 900, 'paper')
    walk(1280, 900, 'shop', True); walk(1280, 900, 'paper', True); walk(375, 760, 'paper', True)

    # 4. 互動
    pg.click('#d-plus'); pg.click('#g-minus')
    print('互動後', pg.inner_text('#derived'))
    pg.click('#lang button[data-lang=py]'); pg.click('#btn-next')
    pg.click('#btn-play'); pg.wait_for_timeout(2000); pg.click('#btn-play')
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowLeft')
    pg.click('#ph2-first'); print('跳到', pg.evaluate('trace[cursor].kind'))
    print('errs', errs)
    br.close()

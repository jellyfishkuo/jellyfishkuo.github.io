"""隨機增量資料交叉比對（網頁 JS vs Python 版 vs 暴力法）、論文範例數字、從頭按到尾檢查版面。
需要本機伺服器：cd <repo> && python3 -m http.server 8776（或設環境變數 PORT）"""
import os, sys, random, itertools
from fractions import Fraction as F
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
sys.dont_write_bytecode = True
sys.path.insert(0, REPO + '/research/code')
from dhopm import run
from playwright.sync_api import sync_playwright
U = 'http://127.0.0.1:%s/research/dhopm.html' % os.environ.get('PORT', '8776')
SHOT = os.environ.get('SHOT', '')                 # 截圖資料夾（不要放在 repo 裡）
TRIALS = int(sys.argv[1]) if len(sys.argv) > 1 else 300
SHOP = ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片']
LET = list('ABCDEFGH')


def brute(txs, fp, r):
    """列舉所有組合，用分數精確算 DO（TID 從 1 數，TL = 筆數）"""
    out, n = {}, len(txs)
    f = F(fp, 100)
    items = sorted({i for t in txs for i in t})
    for k in range(1, len(items) + 1):
        for s in itertools.combinations(items, k):
            occ = [j for j, t in enumerate(txs) if all(i in t for i in s)]
            if not occ or len(occ) * 100 < n * r:
                continue
            do = sum(F(k, len(txs[j])) * f ** (n - 1 - j) for j in occ)
            if do >= F(n * r, 100) - F(1, 10 ** 9):
                out[frozenset(s)] = do
    return out


def rand_cfg(rng):
    items = rng.choice([SHOP, LET])[:rng.randint(3, 6 if rng.random() < 0.7 else 8)]
    batches = [[rng.sample(items, rng.randint(1, len(items))) for _ in range(rng.randint(1, 6 if k == 0 else 3))]
               for k in range(rng.randint(1, 4))]
    return dict(items=items, emoji={}, batches=batches, f=rng.randrange(50, 101, 5), r=rng.randrange(5, 101, 5))


with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 1280, 'height': 900})
    ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U); pg.wait_for_function("!document.documentElement.hasAttribute('aria-busy')"); pg.wait_for_timeout(300)

    # 1. 隨機增量資料：每一次挖的結果 JS == Python == 暴力法（含多批新增）
    rng = random.Random(11)
    bad = rounds = nonempty = multi = 0
    for trial in range(TRIALS):
        c = rand_cfg(rng)
        js = pg.evaluate("c => { setCfg(c); return runAll(c); }", c)
        py = run(c['batches'], c['f'] / 100, c['r'])
        multi += len(c['batches']) > 1
        if len(js) != len(py): bad += 1; continue
        n = 0
        for k, (jw, res) in enumerate(zip(js, py)):
            rounds += 1
            n += len(c['batches'][k])
            bf = brute([t for bt in c['batches'] for t in bt][:n], c['f'], c['r'])
            pyd = {frozenset(x): v for x, v in res.items()}
            jsd = {frozenset(x): d for x, d in jw['pats']}
            ok = jw['n'] == n and jw['ok'] and set(jsd) == set(pyd) == set(bf) and len(jw['pats']) == len(res)
            ok = ok and all(abs(jsd[x] - pyd[x]) < 1e-12 and abs(pyd[x] - float(bf[x])) < 1e-9 for x in bf)
            nonempty += bool(bf)
            if not ok:
                bad += 1
                if bad < 4: print('MISMATCH', c, k, jsd, pyd, bf)
    print(f'random: {TRIALS} 組（{multi} 組有新增批次）、{rounds} 次挖掘（{nonempty} 次有結果），不一致 {bad}')

    # 2. 論文的範例數字（Table 1、Example 1、3～6、Fig. 3～5）
    R = pg.evaluate("""() => {
        const r3 = x => Math.round(x * 1000) / 1000;
        loadDataset('paper'); const tr = buildTrace(cfg);
        const sorts = tr.filter(s => s.kind === 'sort').map(s => s.order.join('') + ' ' + s.gl.map(g => g.items[0] + r3(g.do)).join(' '));
        const ck = k => tr.find(s => s.kind === 'check' && s.b === 2 && s.x.items.join('') === k);
        const C = ck('C'), CD = ck('CD');
        const ext = tr.find(s => s.kind === 'extend' && s.b === 2 && s.x.items.join('') === 'C');
        const ext2 = tr.find(s => s.kind === 'extend' && s.b === 2 && s.x.items.join('') === 'CD');
        const ex1 = brute({ ...cfg, r: 25 }, 4, 0.9).map(p => p.items.join('') + ' ' + r3(p.do));
        const ae = [1, 2].reduce((s, t) => s + 2 / cfg.batches[0][t - 1].length * Math.pow(0.9, 4 - t), 0);
        return { sorts, ms: C.minSup, dC: [r3(C.ub.parts[0]), r3(C.ub.parts[1]), r3(C.ub.best)], dCD: [r3(CD.val), r3(CD.ub.parts[0]), r3(CD.ub.parts[1]), r3(CD.ub.best)],
                 condC: ext.news.map(n => n.items.join('') + ' ' + r3(n.do)), condCD: ext2.news.map(n => n.items.join('') + ' ' + r3(n.do)),
                 ex1, AE: Math.round(ae * 10000) / 10000, final: tr.filter(s => s.kind === 'result').map(s => s.results[s.idx].pats.map(p => p.items.join('')).join(',')) }; }""")
    for k, v in R.items(): print('  論文', k, v)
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
        if extreme:   # 最極端：∂ 調到最低、f = 1（樣式最多），量完要多久
            q.evaluate("window.__t0 = performance.now(); cfg.r = 5; cfg.f = 100; rebuild()")
            q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
            print(f'  極端設定（{ds}，∂ = 5%、f = 1）{q.evaluate("trace.length")} 步，量完 {q.evaluate("performance.now() - window.__t0"):.0f} ms，pageerror {e2}')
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
            for kind in ('tl', 'check'):
                q.evaluate(f"cursor = trace.findIndex(s => s.kind === '{kind}' && s.b === 2); showStep()")
                q.wait_for_timeout(400)
                q.screenshot(path=f'{SHOT}/dhopm_{w}_{ds}_{kind}.png', full_page=True)
        c2.close()

    for w, h in ((375, 760), (1280, 900)): walk(w, h)
    walk(320, 700); walk(375, 760, 'paper')
    walk(1280, 900, 'shop', True); walk(1280, 900, 'paper', True)

    # 4. 互動
    pg.click('#r-plus'); pg.click('#f-minus')
    print('互動後', pg.inner_text('#derived'))
    pg.click('#lang button[data-lang=py]'); pg.click('#btn-next')
    pg.click('#btn-play'); pg.wait_for_timeout(2000); pg.click('#btn-play')
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowLeft')
    pg.click('#ph5-first'); print('跳到', pg.evaluate('trace[cursor].kind'))
    print('errs', errs)
    br.close()

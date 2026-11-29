"""練習模式：用隨機資料檢查每一題的正確答案，跟 Python 自己算（暴力法）的一致；再打開練習模式隨機作答走到底。
需要本機伺服器：cd <repo> && python3 -m http.server 8776（或設環境變數 PORT）"""
import os, re, sys, random, itertools
sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
U = 'http://127.0.0.1:%s/research/dhopm.html' % os.environ.get('PORT', '8776')
TRIALS = int(sys.argv[1]) if len(sys.argv) > 1 else 150
CAT = ['輸出，也往下展開', '輸出，但不再往下', '不輸出，但往下展開', '不輸出，也不往下']
RESET = '歸零，這批讀完再重算'
SHOP = ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片']
LET = list('ABCDEFGH')
EPS = 1e-9


def rand_cfg(rng):   # 跟 test.py 同一份
    items = rng.choice([SHOP, LET])[:rng.randint(3, 6 if rng.random() < 0.7 else 8)]
    batches = [[rng.sample(items, rng.randint(1, len(items))) for _ in range(rng.randint(1, 6 if k == 0 else 3))]
               for k in range(rng.randint(1, 4))]
    return dict(items=items, emoji={}, batches=batches, f=rng.randrange(50, 101, 5), r=rng.randrange(5, 101, 5))


def check(c, q):
    db = [t for bt in c['batches'] for t in bt]
    f, r = c['f'] / 100, c['r']
    ask = q['ask']; a, ch = q['answer'], q['choices']
    n = ask.get('n', 0)
    txs = db[:n]                                       # TL = n，TID 從 1 數
    ms = n * r / 100
    occ = lambda s: [j + 1 for j, t in enumerate(txs) if all(i in t for i in s)]
    DO = lambda s: sum(len(s) / len(txs[tid - 1]) * f ** (n - tid) for tid in occ(s))
    first = []
    for t in txs:
        for i in t:
            if i not in first: first.append(i)
    order = sorted(first, key=lambda i: (len(occ([i])), first.index(i)))
    rank = {i: k for k, i in enumerate(order)}
    near = lambda v: abs(float(ch[a]) - v) <= 0.0051
    low = lambda sup: sup * 100 < n * r
    t = ask['type']
    if t == 'entry':
        tid = ask['tid']; tx = db[tid - 1]
        return ask['item'] in tx and ch[a] == f'〈{tid}, {len(tx)}〉'
    if t == 'reset': return ch[a] == RESET
    if t == 'weight': return near(f ** (n - ask['tid']))
    if t == 'do': return near(DO(ask['items']))
    if t == 'first': return ch[a] == order[0]
    if t == 'nlists':
        x = ask['items']
        return int(ch[a]) == sum(1 for y in order if rank[y] > rank[x[-1]] and occ(x + [y]))
    if t == 'count':
        cnt = 0
        for k in range(1, len(order) + 1):
            for s in itertools.combinations(order, k):
                o = occ(s)
                if o and not low(len(o)) and DO(s) >= ms - EPS: cnt += 1
        return int(ch[a]) == cnt
    if t == 'check':
        x = ask['items']; o = occ(x); s = len(o)
        m = re.search(r'Sup (\d+)', q['q'])
        if not m or int(m.group(1)) != s: return False
        later = [y for y in order if rank[y] > rank[x[-1]] and occ(x[:-1] + [y])]
        if low(s): return ch[a] == CAT[3]
        out = DO(x) >= ms - EPS
        groups = {}
        for tid in o:
            g = groups.setdefault(len(txs[tid - 1]), [0, 0]); g[0] += 1; g[1] = max(g[1], tid)
        ls = sorted(groups.items())
        ub = max(sum(nn * lk / li * f ** (n - last) for li, (nn, last) in ls[k:]) for k, (lk, _) in enumerate(ls))
        go = ub >= ms - EPS and later
        return ch[a] == CAT[(0 if out else 2) + (0 if go else 1)]
    return False


GET = """c => { setCfg(c); const tr = buildTrace(cfg);
    return tr.map((s, i) => quizFor(s, i)).filter(Boolean).map(q => ({ q: q.q, choices: q.choices, answer: q.answer, multi: !!q.multi, ask: q.ask })); }"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(); ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U); pg.wait_for_function("!document.documentElement.hasAttribute('aria-busy')"); pg.wait_for_timeout(300)
    rng = random.Random(5)
    bad, kinds = 0, {}
    for trial in range(TRIALS):
        c = rand_cfg(rng)
        for q in pg.evaluate(GET, c):
            if q['ask'].get('only'):           # 只有一個選項的複選題變成「會／不會」：先確認，再換回複選的樣子比對
                if q['choices'] != ['會', '不會']: bad += 1
                q = {**q, 'choices': q['ask']['only'], 'answer': [0] if q['answer'] == 0 else [], 'multi': True}
            kinds[q['ask']['type']] = kinds.get(q['ask']['type'], 0) + 1
            ok = (len(q['choices']) >= 2 or q['ask'].get('only')) and len(set(q['choices'])) == len(q['choices']) and len(q['choices']) <= 4 + 2 * q['multi']
            if not (ok and check(c, q)):
                bad += 1
                if bad < 5: print('MISMATCH', c, q)
    print(f'dhopm 隨機 {TRIALS} 組，題目 {sum(kinds.values())} 題 {kinds}，答案不一致 {bad}，pageerror {errs}')

    # 練習模式打開、隨機作答從頭走到尾
    for w, h, ds in ((375, 760, 'shop'), (1280, 900, 'shop'), (375, 760, 'paper')):
        c2 = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600)
        c2.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        q = c2.new_page(); e2 = []; q.on('pageerror', lambda e: e2.append(str(e)))
        q.goto(U)
        q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
        if ds != 'shop':
            q.click(f'#ds button[data-ds={ds}]')
            q.wait_for_function("!document.documentElement.hasAttribute('aria-busy')")
        q.wait_for_timeout(300)
        pos = lambda: q.evaluate("[...document.querySelectorAll('.card')].map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)]; })")
        base = pos(); moved = 0; asked = 0; sws = set()
        q.click('#quiz-toggle')
        if pos() != base: moved += 1
        for _ in range(3000):
            if not q.is_hidden('#quiz'):
                asked += 1
                if pos() != base: moved += 1
                chs = q.locator('#quiz .quiz-choice')
                chs.nth(random.randrange(chs.count())).click()
                if q.is_visible('#quiz .quiz-ok'): q.click('#quiz .quiz-ok')
                if pos() != base: moved += 1
                q.click('#quiz .quiz-go')
            elif q.is_disabled('#btn-next'): break
            else: q.click('#btn-next')
            if pos() != base: moved += 1
            sws.add(q.evaluate('document.documentElement.scrollWidth'))
        score = q.inner_text('#quiz-score')
        q.click('#quiz-toggle')
        if pos() != base: moved += 1
        print(f'  {w}px {ds} 練習模式：作答 {asked} 題，{score}，.card 位置變動 {moved}，scrollWidth {sws}，pageerror {e2}')
        c2.close()
    b.close()

"""魔術方塊 F2L 教室的測試：先開 python3 -m http.server 8770（repo 根目錄）。
1. F2L 41 種、OLL 57、PLL 21、十字解：公式套在 setup 上會把 F2L 做完、其他三個槽和十字在 setup 裡是好的、41 種彼此不同（模 U）。
2. 練習模式：照答案按按鈕會判定轉好。
3. 帶我拼：隨機打亂 200 顆（兩段式、完整各一次）都拼得完、查表沒有漏（F2L 149、OLL 215、PLL 288）；塗色轉成方塊跟原本一樣、翻邊／扭角／對調抓得到。
4. 認情況、十字難度、計時（按住放開、ao5／ao12、DNF）。
5. 手機 375／320、電腦 1366，深淺色截圖到 /tmp/f2l/，檢查沒有 JS 錯誤、沒有橫向捲動、播放時區塊不會動。"""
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
SOLVE = r"""() => {
  const bad = [], T = solveTables();
  if (T.f2l.size !== 149 || T.oll.size !== 215 || T.pll.size !== 288) bad.push(`查表數量不對 ${T.f2l.size} ${T.oll.size} ${T.pll.size}`);
  const n = { full: 0, two: 0 };
  for (let i = 0; i < 200; i++) for (const two of [false, true]) {
    const scr = randScramble(20), c = newCube(); applyAlg(c, scr);
    const plan = solvePlan(c, two), d = cloneCube(c);
    for (const st of plan.stages) { applyAlg(d, st.segs.flat().join(' ')); n[two ? 'two' : 'full'] += st.segs.flat().filter(t => t[0] !== 'y').length; if (st.segs.length !== st.kinds.length) bad.push('段數不對'); if (two && st.kind !== 'f2l' && st.ref && !st.ref.star) bad.push('兩段式用到沒有星號的 ' + st.ref.name); }
    if (!relabel(d).every(x => isCenter(x) || isHome(x))) bad.push('沒拼完 ' + scr);
  }
  const face = v => 'RLUDFB'.split('').find(g => DVEC[g] + '' === v + ''), shape = c => c.map(x => x.h + ' ' + x.p + ' ' + (isCenter(x) ? '' : x.m)).sort().join('/');
  for (let i = 0; i < 200; i++) {
    const c = newCube(), map = {}; applyAlg(c, randScramble(25));
    for (const x of c) for (const f of 'RLUDFB') if (dot(x.h, DVEC[f]) === 1) map[x.p + '|' + face(mv(x.m, DVEC[f]))] = f;
    const r = ptToCube(map); if (r.err || shape(r.cube) !== shape(c)) { bad.push('塗色轉回來不一樣 ' + r.err); break; }
    const cyc = ks => { const m = { ...map }; ks.forEach((k, j) => { m[k] = map[ks[(j + 1) % ks.length]]; }); return m; };
    if (!/翻反/.test(ptToCube(cyc(['0,1,1|U', '0,1,1|F'])).err)) bad.push('沒抓到翻邊');
    if (!/扭過/.test(ptToCube(cyc(['1,1,1|U', '1,1,1|F', '1,1,1|R'])).err)) bad.push('沒抓到扭角');
    const sw = { ...map }; for (const [a, b] of [['0,1,1|U', '0,1,-1|U'], ['0,1,1|F', '0,1,-1|B']]) { sw[a] = map[b]; sw[b] = map[a]; }
    if (!/對調/.test(ptToCube(sw).err)) bad.push('沒抓到對調');
  }
  for (const lv of [2, 3, 4, 5, 6]) for (let i = 0; i < 20; i++) { store.cxlv = lv; crossNew(); if (algLen(CQ.sol) !== lv || algLen(crossSolve(CQ.cube)) !== lv) bad.push('十字難度不對 ' + lv); }
  store.cxlv = 3; cxSel.value = 3; crossNew();
  for (const v of ['pll', 'oll', 'pll-star', 'oll-star']) { rcSel.value = v; for (let i = 0; i < 40; i++) { recNew(); if (RQ.choices.length !== 4 || new Set(RQ.choices).size !== 4 || !RQ.choices.includes(RQ.c)) bad.push('認情況選項不對'); } }
  RQ = null;
  // 拼出轉法：題目寫的最少步數，用另一種寫法（整顆方塊從 1 步開始全部試）比對，更短的一定到不了
  sMode = 'build';
  for (const lv of [1, 2, 3, 4]) for (let i = 0; i < 12; i++) {
    sLevel = lv; buildNew(); const all = [...SQ.faces].flatMap(f => ['', "'", '2'].map(x => f + x)); let seqs = [[]], d = 0, hit = false;
    while (!hit && d < 4) { d++; seqs = seqs.flatMap(a => all.filter(t => !a.length || a[a.length - 1][0] !== t[0]).map(t => [...a, t])); hit = seqs.some(a => { const c = newCube().filter(x => x.h + '' === SQ.key.split('|')[0]); applyAlg(c, a.join(' ')); return sameSpot(stickerAt(c, SQ.key), SQ.to); }); if (d > 3 && SQ.faces.length > 3) break; }
    if (d !== SQ.best.length) bad.push(`最少步數不對 L${lv} ${d} ${SQ.best}`);
  }
  sMode = 'where'; sLevel = 1; SQ = null;
  return { bad: bad.slice(0, 8), avgFull: n.full / 200, avgTwo: n.two / 200 };
}"""
TIMER = r"""() => {
  const keep = store.times, bad = [];
  const t = (...a) => a.map(x => ({ t: Math.abs(x), p: x < 0 ? -1 : 0, d: '', s: '' }));
  if (tmAvg(t(10000, 12000, 11000, 30000, 13000)) !== 12000) bad.push('ao5');
  if (tmAvg(t(10000, 12000, 11000, -30000, 13000)) !== 12000) bad.push('ao5 一次 DNF');
  if (tmAvg(t(10000, -12000, 11000, -30000, 13000)) !== Infinity) bad.push('ao5 兩次 DNF');
  if (tmFmt(83456) !== '1:23.45' || tmFmt(9050) !== '9.05' || tmFmt(60000) !== '1:00.00') bad.push('時間格式');
  store.times = keep; return bad;
}"""
async def extra(pg, name, fails):
    """帶我拼、認情況、計時：真的用按的走一遍，檢查區塊不動"""
    if name == 'm':
        r = await pg.evaluate(SOLVE); print('solve', r); fails += r['bad']
        fails += await pg.evaluate(TIMER)
    pos = "[...document.querySelectorAll('#pane-solve .say, #pane-solve .ctrl, #sv-stages')].map(e => Math.round(e.getBoundingClientRect().top + scrollY))"
    await pg.click('[data-pane="solve"]'); await pg.wait_for_timeout(300); await pg.evaluate('SV.view.speed = 30')
    p0 = None
    if '先打亂' not in await pg.text_content('#sv-name') or '打亂完長這樣' not in await pg.text_content('#v-solve .say'): fails.append(name + ' 沒有從打亂完的樣子開始')
    await pg.click('#v-solve [data-a="first"]')
    for i in range(160):
        p1 = await pg.evaluate(pos); p0 = p0 or p1
        if p1 != p0: fails.append(f'{name} 帶我拼第 {i} 下區塊移動 {p0} -> {p1}'); break
        if '再打亂' in await pg.text_content('#v-solve [data-a="nextstep"]'): break
        await pg.click('#v-solve [data-a="nextstep"]'); await pg.wait_for_function('!SV.view.busy()')
    if '整顆拼完' not in await pg.text_content('#v-solve .say'): fails.append(name + ' 帶我拼沒走到拼完')
    await pg.fill('#sv-in', "R U R’ U' X"); await pg.click('#sv-use')
    if '看不懂' not in await pg.text_content('#sv-msg'): fails.append(name + ' 錯的公式沒擋')
    await pg.fill('#sv-in', "RUR’U'"); await pg.click('#sv-use')
    if await pg.input_value('#sv-in') != "R U R' U'": fails.append(name + ' 沒空格的公式沒讀到')
    # 塗色：從拼好的改 4 張（R 面順時針會影響很多張，這裡只測按鈕和錯誤訊息）
    await pg.click('[data-sv="paint"]'); await pg.click('#pt-ok')
    if '沒塗' not in await pg.text_content('#pt-msg'): fails.append(name + ' 沒塗完沒提醒')
    await pg.click('#pt-solved'); await pg.click('#pt-ok')
    if '已經拼好' not in await pg.text_content('#sv-name'): fails.append(name + ' 拼好的方塊沒認出來')
    await pg.click('[data-sv="paint"]')
    await pg.evaluate("(() => { const c = newCube(); applyAlg(c, \"R U2 F' L D B2\"); for (const x of c) for (const f of 'RLUDFB') if (dot(x.h, DVEC[f]) === 1) { const n = mv(x.m, DVEC[f]); ptMap[x.p + '|' + 'RLUDFB'.split('').find(g => DVEC[g] + '' === n + '')] = f; } ptDraw(); })()")
    await pg.click('#pt-ok'); await pg.wait_for_timeout(200)
    if '白色十字' not in await pg.text_content('#sv-name'): fails.append(name + ' 塗色後沒有開始教')
    # 認情況：答題後按鈕、下面的字都不動
    await pg.click('[data-pane="practice"]'); await pg.click('[data-pm="rec"]'); await pg.wait_for_timeout(200)
    q = "['#rc-ch', '#rc-go', '#rs-right'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY))"
    a0 = await pg.evaluate(q)
    for v in ['pll', 'oll']:
        await pg.select_option('#rc-pool', v)
        for i in range(12):
            await pg.click(f'#rc-ch button >> nth={i % 4}'); a1 = await pg.evaluate(q)
            if a1 != a0: fails.append(f'{name} 認情況區塊移動 {a0} -> {a1}'); break
            await pg.click('#rc-next')
    await pg.click('[data-pm="turn"]')
    # 計時：打亂完的圖要跟公式一致、點中間那一轉看得到當時的樣子、下面不動；空白鍵、手指各一次
    await pg.click('[data-pane="timer"]'); await pg.wait_for_timeout(200)
    r = await pg.evaluate('''() => {
        const y = () => Math.round(document.getElementById('tm-pad').getBoundingClientRect().top + scrollY), hex = d => '#' + [...d].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
        const want = k => { const c = newCube(); applyAlg(c, TM.scr.split(' ').slice(0, k).join(' ')); return c; };
        const okNet = k => { const g = document.querySelector('#tm-scr .net').getContext('2d'), c = want(k); let n = 0;
            for (const [f, x0, y0] of [['U', 3, 0], ['L', 0, 3], ['F', 3, 3], ['R', 6, 3], ['B', 9, 3], ['D', 3, 6]]) for (let i = 0; i < 9; i++) {
                const q = c.find(x => x.p + '' === ptCell(f, i) + ''), h = 'RLUDFB'.split('').find(s => dot(q.h, DVEC[s]) === 1 && mv(q.m, DVEC[s]) + '' === DVEC[f] + '');
                if (hex(g.getImageData((x0 + i % 3) * 40 + 8, (y0 + (i / 3 | 0)) * 40 + 8, 1, 1).data) === COLORS[h]) n++; }
            return n; };
        const a = [okNet(20), y()]; document.querySelectorAll('#tm-scr .toks button')[6].click(); a.push(okNet(7), y()); document.querySelectorAll('#tm-scr .cap .btn')[1].click(); a.push(okNet(8), y()); return a; }''')
    if [r[0], r[2], r[4]] != [54, 54, 54] or len({r[1], r[3], r[5]}) != 1: fails.append(f'{name} 打亂圖不對或版面移動 {r}')
    await pg.evaluate('document.activeElement.blur()')
    await pg.keyboard.down('Space'); await pg.wait_for_timeout(100); await pg.keyboard.up('Space')
    if await pg.evaluate('TM.st') != 'idle': fails.append(name + ' 按太短不該開始')
    await pg.keyboard.down('Space'); await pg.wait_for_timeout(450); await pg.keyboard.up('Space'); await pg.wait_for_timeout(600); await pg.keyboard.press('a')
    await pg.wait_for_timeout(600); n = await pg.evaluate('store.times.length')
    box = await pg.locator('#tm-pad').bounding_box(); x, y = box['x'] + 60, box['y'] + 60
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(450); await pg.mouse.up(); await pg.wait_for_timeout(500)
    await pg.click('#tm-del', force=True)          # 計時中點別的按鈕＝停止，不能把成績刪掉
    ts = await pg.evaluate('store.times.map(x => x.t)')
    if n != 1 or len(ts) != 2 or not all(300 < t < 1500 for t in ts): fails.append(f'{name} 計時不對 {n} {ts}')
    await pg.wait_for_timeout(500); await pg.click('#tm-dnf')
    if 'DNF' not in await pg.text_content('#tm-list'): fails.append(name + ' DNF 沒記到')
    await pg.click('#tm-solve')
    if await pg.is_hidden('#pane-solve') or await pg.input_value('#sv-in') != await pg.evaluate('TM.scr'): fails.append(name + ' 計時接帶我拼失敗')
    for t in ['learn', 'cross', 'f2l', 'oll', 'pll', 'solve', 'practice', 'space', 'timer']:
        await pg.click(f'[data-pane="{t}"]'); await pg.wait_for_timeout(120)
        sw = await pg.evaluate('document.documentElement.scrollWidth'); iw = await pg.evaluate('innerWidth')
        if sw > iw: fails.append(f'{name} {t} 橫向捲動 {sw}')
async def main():
    fails = []
    async with async_playwright() as p:
        async def one(w, h, name, theme):
            b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium')
            pg = await b.new_page(viewport={'width': w, 'height': h})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            await pg.add_init_script(f"localStorage.setItem('jfk-theme', '{theme}')")
            await pg.goto(URL); await pg.wait_for_timeout(600)
            await pg.evaluate('[PR, CX, SP, ...Object.values(LIB).map(l => l.P)].forEach(p => { p.view.speed = 40; })')      # 動畫快一點，測試不用等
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
            # 空間感：點對的那一格、拼出轉法；答題前後下面的按鈕位置不動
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
                    # 拼出轉法：故意亂拼（錯了可以改）、照最少步拼、多繞一步也算到
                    await pg.click('[data-sm="build"]'); await pg.wait_for_timeout(80)
                    yb = "['#sq-pad', '#sq-try', '#sq-result', '#sq-why'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY))"
                    b0 = await pg.evaluate(yb)
                    best = await pg.evaluate('SQ.best'); extra_step = rep == 2 and len(best) < 5
                    if rep == 0:
                        await pg.click(f'#sq-pad button:text-is("{best[0][0] + ("" if best[0] != best[0][0] else "2")}")'); await pg.click('#sq-try')
                        if await pg.evaluate('SQ.answered') != (len(best) == 1 and await pg.evaluate('sameSpot(SQ.picks.reduce(spotAfter, SQ.from), SQ.to)')): fails.append(f'{name} 拼出轉法 L{lv} 錯的判成對')
                        await pg.wait_for_function('!SP.view.busy()')
                        if await pg.evaluate(yb) != b0: fails.append(f'{name} 拼出轉法 L{lv} 試錯後版面移動')
                        await pg.click('#sq-back')
                    seq = ([best[0][0]] * 4 if extra_step and len(best) <= 2 else []) + best
                    for t in seq: await pg.click(f'#sq-pad button:text-is("{t}")')
                    await pg.click('#sq-try'); res = await pg.text_content('#sq-result')
                    if ('最少步' in res) != (seq == best) or '到了' not in res + ('到了' if '答對' in res else ''): fails.append(f'{name} 拼出轉法 L{lv} 沒判對 {seq} {best} {res}')
                    await pg.wait_for_function('!SP.view.busy()')
                    if not await pg.evaluate("(() => { const t = stickerAt(SP.view.cs, SQ.key); return sameSpot(t, SQ.to); })()"): fails.append(f'{name} 拼出轉法 L{lv} 播完沒到圈圈')
                    if await pg.evaluate(yb) != b0: fails.append(f'{name} 拼出轉法 L{lv} 版面移動 {b0}')
                    await pg.click('#sq-try')
                    if await pg.evaluate('SQ.answered'): fails.append(f'{name} 拼出轉法 答對後按鈕沒有換下一題')
            await pg.click('[data-sm="where"]'); await pg.click('[data-sl="3"]'); await pg.wait_for_timeout(100)
            await pg.screenshot(path=f'/tmp/f2l/{name}-space0.png', full_page=(name != 'd'))
            await pg.evaluate("answer({ spot: { p: [9, 9, 9], n: [0, 1, 0] } })")
            await pg.wait_for_function('!SP.view.busy()')
            await pg.screenshot(path=f'/tmp/f2l/{name}-space.png', full_page=(name != 'd'))
            sw = await pg.evaluate('document.documentElement.scrollWidth')
            if sw != w: fails.append(f'{name} 橫向捲動 {sw}')
            await extra(pg, name, fails)
            if errs: fails.append(f'{name} JS 錯誤 {errs}')
            await b.close()
        # 三種螢幕同時跑
        await asyncio.gather(one(375, 800, 'm', 'dark'), one(320, 700, 's', 'light'), one(1366, 860, 'd', 'light'))
    print('FAIL' if fails else 'OK', *fails, sep='\n')
    sys.exit(1 if fails else 0)
asyncio.run(main())

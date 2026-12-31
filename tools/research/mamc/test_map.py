"""強化學習論文地圖（research/rl-map.html）的測試。先在 repo 根目錄開 python3 -m http.server 8770。

每種螢幕 × 深淺色：沒有 JS 錯誤、沒有橫向捲動；每個方框點了都有說明，電腦版說明框不推動下面；
方框的字不超出方框；連線不穿過別的方框；電腦版整張卡放得進 768px。截圖在 /tmp/mamc/。
"""
import os
import sys

from playwright.sync_api import sync_playwright

OUT = '/tmp/mamc'
os.makedirs(OUT, exist_ok=True)
fails = []


def check(ok, msg):
    if not ok:
        fails.append(msg)
        print('✗', msg)


# 沿著每條連線取點，看有沒有落在起點、終點以外的方框裡
CROSS = """() => {
    const R = [...document.querySelectorAll('#map .n')].map(n => { const r = n.querySelector('rect'); return [n.dataset.id, ...['x', 'y', 'width', 'height'].map(k => +r.getAttribute(k))]; });
    const bad = new Set();
    document.querySelectorAll('#map .e').forEach(e => {
        const L = e.getTotalLength();
        for (let i = 0; i <= 200; i++) {
            const p = e.getPointAtLength(L * i / 200);
            for (const [id, x, y, w, h] of R) if (id !== e.dataset.a && id !== e.dataset.b && p.x > x && p.x < x + w && p.y > y && p.y < y + h) bad.add(e.dataset.a + '→' + e.dataset.b + ' 穿過 ' + id);
        }
    });
    return [...bad];
}"""
WIDE = """() => [...document.querySelectorAll('#map .n')].filter(n => { const w = n.querySelector('rect').getBBox().width; return [...n.querySelectorAll('text')].some(t => t.getBBox().width > w - 2); }).map(n => n.dataset.id)"""


def run(p, w, h, theme):
    tag = '%d %s' % (w, theme)
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None)
    ctx = b.new_context(viewport={'width': w, 'height': h})
    ctx.add_init_script("localStorage.setItem('jfk-theme', '%s')" % theme)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    page.goto('http://localhost:8770/research/rl-map.html')
    page.wait_for_timeout(300)
    check(page.evaluate('document.documentElement.scrollWidth') == w, tag + ' 橫向捲動')
    check(not page.evaluate(CROSS), tag + ' 連線：%s' % page.evaluate(CROSS))
    check(not page.evaluate(WIDE), tag + ' 字超出方框：%s' % page.evaluate(WIDE))
    if w >= 900:
        check(page.evaluate("document.getElementById('mapCard').offsetHeight") <= 650, tag + ' 地圖卡太高')
    pos = "document.getElementById('routes').getBoundingClientRect().top + scrollY"
    base = page.evaluate(pos)
    ids = page.eval_on_selector_all('#map .n', 'ns => ns.map(n => n.dataset.id)')
    for i in ids:
        page.evaluate("i => document.querySelector('#map .n[data-id=\"' + i + '\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))", i)
        t = page.inner_text('#info')
        check('做了什麼' in t and 'undefined' not in t, tag + ' ' + i + ' 沒有說明')
        check(page.evaluate(pos) == base, tag + ' 點 ' + i + ' 後下面位置變了')
    page.keyboard.press('Escape')
    check(page.locator('#map.dim').count() == 0, tag + ' Esc 沒有恢復')
    for i in range(7):
        page.click('#chips .chip >> nth=%d' % i)
    check(page.locator('#map .n.on').count() == 3, tag + ' 工具類應該有 3 篇')
    page.click('.routes .go-n >> nth=3')
    page.wait_for_timeout(500)
    check('TD3' in page.inner_text('#info .h'), tag + ' 閱讀路線沒有打開說明')
    page.screenshot(path='%s/map-sel-%d-%s.png' % (OUT, w, theme))
    # 每一篇都有完整說明，「看完整說明」會跳到那一篇
    bad = page.evaluate("""() => [...document.querySelectorAll('#map .n')].map(n => n.dataset.id).filter(i => {
        const a = document.getElementById('p-' + i), h = a ? [...a.querySelectorAll('h5')].length : 0;
        return !a || h < (i === 'mamc' ? 4 : 5) || a.textContent.length < 300 || a.textContent.includes('undefined') || !/^https:/.test(a.querySelector('.src').href);
    })""")
    check(not bad, tag + ' 說明不完整：%s' % bad)
    page.click('#info .more')
    page.wait_for_timeout(200)
    y = page.evaluate("document.getElementById('p-td3').getBoundingClientRect().top")
    check(-5 <= y <= 60, tag + ' 看完整說明沒有跳到 TD3（%d）' % y)
    page.screenshot(path='%s/map-art-%d-%s.png' % (OUT, w, theme))
    page.click('#p-redq .go-n')
    page.wait_for_timeout(500)
    check('REDQ' in page.inner_text('#info .h'), tag + ' 從說明回到圖上失敗')
    check(page.evaluate('document.documentElement.scrollWidth') == w, tag + ' 操作後橫向捲動')
    page.keyboard.press('Escape')
    page.screenshot(path='%s/map-full-%d-%s.png' % (OUT, w, theme), full_page=True)
    check(not errs, tag + ' JS 錯誤：%s' % errs)
    b.close()


with sync_playwright() as p:
    for w, h in ((1366, 768), (900, 768), (375, 740), (320, 640)):
        for theme in ('dark', 'light'):
            run(p, w, h, theme)
print('全部通過' if not fails else '失敗 %d 項' % len(fails))
sys.exit(1 if fails else 0)

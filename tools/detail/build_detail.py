"""產生遊戲技術剖析頁（共用外框 + 各頁內容）。

用法：python3 build_detail.py <name> ...
內容放在 content/<name>.py，裡面定義 PAGE = dict(...)。
"""
import os
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))  # repo 根目錄
import html
import importlib.util
import sys
from pathlib import Path

ROOT = Path(REPO + '/games')
HERE = Path(__file__).parent

GAMES = [
    ('pentomino', 'pentomino', 'Pentomino 拼圖'),
    ('1A2B', '1a2b', '1A2B 猜數字'),
    ('game-set', 'set', 'SET 牌局'),
    ('infinite-tictactoe', 'infinite-tictactoe', '無限井字棋'),
    ('vertical-gomoku', 'vertical-gomoku', '立式五子棋'),
    ('coc-card', 'coc-card', '卡牌交易站'),
    ('electricity', 'electricity', '電費紀錄'),
    ('leaderboard', 'leaderboard', '全球排行榜'),
]


def case(no, title, symptom, cause, fix, check=None, lesson=None):
    """一個問題案例：症狀 → 原因 → 修法 → 驗證（→ 心得）。參數皆為 HTML。"""
    rows = [('symptom', '症狀', symptom), ('cause', '原因', cause), ('fix', '修法', fix)]
    if check:
        rows.append(('check', '驗證', check))
    if lesson:
        rows.append(('lesson', '心得', lesson))
    body = ''.join(
        f'<div class="case-row"><div class="case-label {cls}">{label}</div><div>{content}</div></div>'
        for cls, label, content in rows)
    return (f'<div class="case"><div class="case-head"><span class="case-no">{no}</span>'
            f'<h3>{title}</h3></div><div class="case-body">{body}</div></div>')


def callout(kind, title, body):
    return f'<div class="callout {kind}"><span class="callout-title">{title}</span>{body}</div>'


def table(headers, rows):
    head = ''.join(f'<th>{h}</th>' for h in headers)
    body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<div class="table-wrap"><table class="kv"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


# ── 教學分頁（🛠️ 自己做做看）用的工具 ──────────────────────────────
# 每頁的完整範例放在 tools/detail/learn/<name>.html（自己就能打開來玩的單一檔案），
# 產生頁面時複製到 games/learn/<name>.html，並且可以用 region() 取出其中一段貼在步驟裡，
# 這樣步驟裡的程式碼和完整範例永遠是同一份。
LEARN = HERE / 'learn'


def _hl(src, lang):
    """很簡單的上色：只把註解變灰，其他保持原樣（不會改到程式碼本身）。"""
    out = []
    for line in src.split('\n'):
        esc = html.escape(line)
        marks = {'js': '//', 'html': '//', 'py': '#', 'sql': '--', 'sh': '#'}.get(lang, '//')
        idx = line.find(marks)
        # 字串裡的 // （例如網址）不算註解：只在前面沒有引號、或整行就是註解時上色
        if idx >= 0 and (line[:idx].strip() == '' or ("'" not in line[:idx] and '"' not in line[:idx] and '`' not in line[:idx])):
            out.append(html.escape(line[:idx]) + '<span class="cm">' + html.escape(line[idx:]) + '</span>')
        elif lang == 'html' and line.strip().startswith('<!--'):
            out.append('<span class="cm">' + esc + '</span>')
        else:
            out.append(esc)
    return '\n'.join(out)


def code(src, title='', lang='js'):
    """程式碼框：右上角有「複製」（detail.js 會接上），內容太寬時在框內左右捲動。"""
    src = src.strip('\n')
    t = f'<span class="code-title">{html.escape(title)}</span>' if title else '<span class="code-title"></span>'
    return ('<div class="code-window learn"><div class="code-header"><span class="code-dot dot-r"></span>'
            '<span class="code-dot dot-y"></span><span class="code-dot dot-g"></span>' + t +
            '<button type="button" class="copy-btn">複製</button></div>'
            f'<div class="code-body"><pre><code>{_hl(src, lang)}</code></pre></div></div>')


def region(name, key):
    """從完整範例取出 // #region key … // #endregion 之間的程式碼。"""
    text = (LEARN / f'{name}.html').read_text(encoding='utf-8')
    start = text.index(f'#region {key}\n')
    start = text.index('\n', start) + 1
    end = text.index('#endregion', start)
    end = text.rindex('\n', 0, end) + 1
    lines = text[start:end].rstrip('\n').split('\n')
    pad = min(len(l) - len(l.lstrip()) for l in lines if l.strip())
    return '\n'.join(l[pad:] for l in lines)


def snippet(name, key, title=''):
    return code(region(name, key), title)


TOOLS = callout('', '開始之前：你只需要兩樣東西', """
<ol class="steps">
<li><strong>一個文字編輯器</strong>：推薦免費的 <a href="https://code.visualstudio.com/" target="_blank" rel="noopener">VS Code</a>。沒有也沒關係，Windows 的「記事本」、Mac 的「文字編輯」（記得切成純文字）都能用。</li>
<li><strong>一個瀏覽器</strong>：Chrome、Edge、Safari、Firefox 都可以。</li>
</ol>
<p>做法都一樣：把下面的「完整範例」整段複製，貼到編輯器，存成 <span class="inline-code">something.html</span>（檔名結尾一定要是 .html），然後用滑鼠點兩下打開，瀏覽器就會跑起來。改了程式就存檔、回瀏覽器按重新整理。</p>
<p><strong>看不懂哪一行在做什麼？</strong>在瀏覽器按 <span class="inline-code">F12</span>（Mac 是 <span class="inline-code">⌥⌘I</span>）打開「開發者工具」，切到 Console（主控台）分頁。程式出錯時紅字會出現在這裡；你也可以直接在這裡打程式碼，例如輸入範例裡的函式名稱試試看。</p>""")


def learn_tab(name, intro, steps, exercises, extra=''):
    """組出「🛠️ 自己做做看」分頁。steps: [(標題, 說明 HTML, 程式區段 key 或 None, 試試看 HTML 或 '')]"""
    secs = [('learn-start', '開始之前', f'<p>{intro}</p>' + TOOLS +
             f'<p><a class="btn learn-open" href="learn/{name}.html" target="_blank" rel="noopener">▶ 先打開完整範例玩玩看</a></p>')]
    for i, (title, body, key, tryit) in enumerate(steps, 1):
        part = body
        if key:
            part += snippet(name, key)
        if tryit:
            part += callout('good', '試試看', tryit)
        secs.append((f'learn-{i}', f'步驟 {i}：{title}', part))
    full = (LEARN / f'{name}.html').read_text(encoding='utf-8')
    secs.append(('learn-full', '完整範例（整個檔案）',
                 f'<p>上面每一步拼起來就是這個檔案，總共 {full.count(chr(10)) + 1} 行。整段複製、存成 .html、點兩下打開就能用；'
                 f'也可以<a href="learn/{name}.html" target="_blank" rel="noopener">直接打開</a>或<a href="learn/{name}.html" download>下載</a>。</p>'
                 '<details class="full-code"><summary>展開完整程式碼</summary>' + code(full, f'{name}.html', 'html') + '</details>'))
    secs.append(('learn-more', '動手改改看', '<p>照著做完之後，試著自己加功能。由簡單到難：</p><ol class="steps">' +
                 ''.join(f'<li>{x}</li>' for x in exercises) + '</ol>' + extra))
    (ROOT / 'learn').mkdir(exist_ok=True)
    (ROOT / 'learn' / f'{name}.html').write_text(full, encoding='utf-8')
    return ('learn', '🛠️ 自己做做看', secs)


def build(name):
    spec = importlib.util.spec_from_file_location(name, HERE / 'content' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    mod.case, mod.callout, mod.table = case, callout, table
    mod.code, mod.snippet, mod.region, mod.learn_tab = code, snippet, region, learn_tab
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    P = mod.PAGE
    icon = next(i for n, i, _ in GAMES if n == name)

    chips = ''.join(f'<span class="meta-chip">{c}</span>' for c in P['chips'])
    tab_buttons = ''.join(
        f'<button class="tab-btn{" active" if i == 0 else ""}" aria-controls="{t[0]}">{t[1]}</button>'
        for i, t in enumerate(P['tabs']))

    panels = []
    for i, (tid, label, sections) in enumerate(P['tabs']):
        toc = ''.join(f'<li><a href="#{sid}">{html.escape(h)}</a></li>' for sid, h, _ in sections)
        secs = ''.join(
            f'<section class="section-block" id="{sid}"><h2>{h}</h2>{body}</section>'
            for sid, h, body in sections)
        panels.append(
            f'<div class="tab-content{" active" if i == 0 else ""}" id="{tid}" role="tabpanel">'
            f'<div class="toc"><div class="toc-title">本頁重點</div><ol>{toc}</ol></div>{secs}</div>')

    facts = ''.join(f'<li><span>{k}</span><span>{v}</span></li>' for k, v in P['facts'])
    others = ''.join(
        f'<li><a href="{n}-detail.html" class="other-link"><img src="../assets/icons/{ic}.svg" alt="" width="20" height="20">{t}</a></li>'
        for n, ic, t in GAMES if n != name)

    mathjax = ('''
    <script>
        MathJax = { tex: { inlineMath: [['$', '$'], ['\\\\(', '\\\\)']], displayMath: [['$$', '$$'], ['\\\\[', '\\\\]']] } };
    </script>
    <script id="MathJax-script" async src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js"></script>''' if P.get('mathjax') else '')

    page = f'''<!DOCTYPE html>
<html lang="zh-TW">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/svg+xml" href="../assets/icons/{icon}.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="../assets/icons/{icon}-32.png">
    <link rel="apple-touch-icon" href="../assets/icons/{icon}-180.png">
    <title>{P['title']}</title>
    <meta name="description" content="{html.escape(P['description'])}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="果汁龍的網站">
    <meta property="og:locale" content="zh_TW">
    <meta property="og:title" content="{html.escape(P['title'])}">
    <meta property="og:description" content="{html.escape(P['description'])}">
    <meta property="og:url" content="https://jellyfishkuo.github.io/games/{name}-detail.html">
    <meta property="og:image" content="https://jellyfishkuo.github.io/assets/og/games-{name}-detail.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">{mathjax}
    <script src="../assets/theme.js"></script>
    <link rel="stylesheet" href="detail.css">
    <link rel="stylesheet" href="../assets/theme.css">
</head>

<body>
    <div class="bg-glow"></div>
    <div class="bg-glow-2"></div>

    <header>
        <a href="../index.html" class="back-link">回果汁龍首頁</a>
        <h1>{P['h1']}</h1>
        <div class="subtitle">{P['subtitle']}</div>
        <div class="meta-row">{chips}</div>
    </header>

    <div class="tab-wrapper">
        <div class="tabs-container" role="tablist">{tab_buttons}</div>
    </div>

    <main>
        <div class="content">
{"".join(panels)}
        </div>

        <aside class="sidebar">
            <div class="play-card">
                <img src="../assets/icons/{icon}.svg" alt="" width="72" height="72" style="border-radius:18px; margin-bottom:1rem; box-shadow:0 0 30px var(--accent-glow);">
                <h3 style="color: var(--text); font-size: 1.6rem; margin-bottom: 0.5rem; margin-top: 0;">Experience It</h3>
                <p style="font-size: 0.95rem; margin-top: 1rem; color: var(--muted); line-height: 1.6;">{P['play']}</p>
                <a href="{P.get('play_href', name + '.html')}" class="btn">{P.get('play_label', 'Launch Interactive Demo')}</a>
            </div>

            <div class="side-box">
                <h4>Quick Facts</h4>
                <ul class="spec-list">{facts}</ul>
            </div>

            <div class="side-box">
                <h4>其他技術剖析</h4>
                <ul class="spec-list other-list">{others}</ul>
            </div>
        </aside>
    </main>

    <footer
        style="padding: 4rem 10vw; color: var(--muted); font-size: 0.85rem; font-family: 'Space Mono'; border-top: 1px solid var(--border); text-align: center;">
        © 2026 果汁龍 · Engineered with Passion.
    </footer>

    <script src="detail.js"></script>
</body>

</html>
'''
    (ROOT / f'{name}-detail.html').write_text(page)
    print('built', name, len(page))


if __name__ == '__main__':
    for n in sys.argv[1:]:
        build(n)

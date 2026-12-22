<!DOCTYPE html>
<html lang="zh-TW">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/svg+xml" href="../assets/icons/association-rules.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="../assets/icons/association-rules-32.png">
    <link rel="apple-touch-icon" href="../assets/icons/association-rules-180.png">
    <title>關聯規則：信賴度與提升度</title>
    <meta name="description" content="一步一步看怎麼從頻繁樣式切出「買了 X 的人也會買 Y」的關聯規則：算信賴度、提升度，後件逐層變大並剪枝，Java 與 Python 程式碼逐行對照。">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="果汁龍的網站">
    <meta property="og:locale" content="zh_TW">
    <meta property="og:title" content="關聯規則：信賴度與提升度">
    <meta property="og:description" content="一步一步看怎麼從頻繁樣式切出「買了 X 的人也會買 Y」的關聯規則：算信賴度、提升度，後件逐層變大並剪枝，Java 與 Python 程式碼逐行對照。">
    <meta property="og:url" content="https://jellyfishkuo.github.io/research/association-rules.html">
    <meta property="og:image" content="https://jellyfishkuo.github.io/assets/og/research-association-rules.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <script src="../assets/theme.js"></script>
    <script src="../assets/quest.js" defer></script><!-- 練習模式答題記到研究闖關 -->
    <script src="../assets/step-dock.js" defer></script><!-- 手機：底部固定的上一步／下一步 -->
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Syne:wght@700;800&display=swap');
        /* 手機瀏覽器會自動把某些段落的字放大，程式碼框裡就會一行大一行小；關掉它 */
        html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }

        /* 反白（選取文字）的顏色：background 是底色、color 是字色 */
        ::selection { background: var(--lt-7c3aed, #7c3aed); color: var(--lt-ffffff, #fff); -webkit-text-fill-color: var(--lt-ffffff, #fff); }

        :root {
            --bg: #05050a;
            --panel: #0f0f1a;
            --panel-2: #151527;
            --border: #262640;
            --text: #e6e6f0;
            --muted: #8a8aa3;
            --accent: #7c3aed;
            --accent2: #06b6d4;
            --good: #22c55e;
            --bad: #f87171;
            --warn: #f59e0b;
            --line-hl: rgba(124, 58, 237, 0.22);
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            background: var(--bg);
            color: var(--text);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
            line-height: 1.6;
            min-height: 100vh;
        }

        .wrap { max-width: 1180px; margin: 0 auto; padding: 1.5rem 1rem 4rem; }

        .back {
            display: inline-block;
            color: var(--muted);
            font: 0.8rem 'Space Mono', monospace;
            text-decoration: none;
            letter-spacing: 0.05em;
            margin-bottom: 1rem;
        }
        .back:hover { color: var(--accent2); }

        .kicker { font: 0.75rem 'Space Mono', monospace; color: var(--accent2); letter-spacing: 0.12em; }
        h1 { font-family: 'Syne', sans-serif; font-size: clamp(1.7rem, 5vw, 2.6rem); line-height: 1.15; margin-top: 0.2rem; }
        h1 small { display: block; font-size: 0.42em; color: var(--muted); font-weight: 400; margin-top: 0.4rem; font-family: inherit; }
        h2 { font-size: 1.05rem; margin-bottom: 0.6rem; }
        .intro { color: var(--lt-c6c6d6, #c6c6d6); max-width: 780px; margin-top: 0.9rem; font-size: 0.95rem; }
        .intro b { color: var(--text); }
        .intro a, .explain a, .notes a { color: var(--accent2); }

        .layout { display: grid; gap: 1rem; margin-top: 1.3rem; }
        .layout > * { min-width: 0; display: grid; gap: 1rem; align-content: start; }
        .layout > * > * { min-width: 0; }
        @media (min-width: 960px) { .layout { grid-template-columns: 1fr 1.05fr; } }

        .card {
            background: var(--panel);
            border: 1px solid var(--border);
            border-radius: 14px;
            padding: 1rem;
        }
        .card-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.7rem; }
        .card-head h2 { margin: 0; }

        button.btn {
            background: var(--panel-2);
            color: var(--text);
            border: 1px solid var(--border);
            border-radius: 8px;
            padding: 0.4rem 0.75rem;
            font-size: 0.88rem;
            cursor: pointer;
        }
        button.btn:hover:not(:disabled) { border-color: var(--accent2); }
        button.btn:disabled { opacity: 0.4; cursor: default; }
        button.btn.primary { background: var(--accent); border-color: var(--accent); }
        button.btn.on { border-color: var(--warn); color: var(--warn); }

        /* ── 交易資料庫（矩陣） ── */
        .db { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0 3px; }
        .db th.tid-h { width: 2.1rem; }
        .db th.del-h { width: 30px; }
        .db th { font-weight: 400; color: var(--muted); font-size: clamp(0.6rem, 3vw, 0.75rem); white-space: nowrap; padding: 0 1px 4px; text-align: center; line-height: 1.25; }
        .db th .emo { display: block; font-size: 1.25rem; }
        .db th.sel { color: var(--warn); }
        .db td { text-align: center; padding: 0; }
        .db td.tid { font: 0.78rem 'Space Mono', monospace; color: var(--muted); text-align: left; width: 2.6em; padding-left: 0.3rem; }
        .db tr.match td { background: var(--lt-f59e0b-12, rgba(245, 158, 11, 0.12)); }
        .db tr.match td:first-child { border-radius: 8px 0 0 8px; color: var(--warn); }
        .db tr.match td:last-child { border-radius: 0 8px 8px 0; }
        .cell {
            width: 30px;
            height: 30px;
            margin: 0 auto;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 0.95rem;
        }
        .cell.has { background: var(--lt-2a2a48, #2a2a48); }
        .cell.has::after { content: ''; width: 11px; height: 11px; border-radius: 50%; background: var(--accent2); }
        .cell.hit { background: var(--lt-f59e0b-35, rgba(245, 158, 11, 0.35)); }
        .cell.hit::after { background: var(--warn); }
        .editing .cell { cursor: pointer; border: 1px dashed var(--lt-3a3a5a, #3a3a5a); }
        .editing .cell:hover { border-color: var(--accent2); }
        .db .del {
            background: none; border: none; color: var(--muted); cursor: pointer; font-size: 0.85rem;
            width: 26px; height: 26px; border-radius: 50%;
        }
        .db .del:hover { color: var(--bad); background: var(--lt-ffffff-5, rgba(255, 255, 255, 0.05)); }
        .db-foot { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.7rem; }

        .params { display: grid; gap: 0.4rem; margin-bottom: 0.7rem; }
        .minsup { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; font-size: 0.9rem; }
        .minsup .lbl { min-width: 5.5em; }
        .minsup .val { font: 700 1rem 'Space Mono', monospace; min-width: 2.6em; text-align: center; }
        .minsup .pct { color: var(--muted); font-size: 0.82rem; }
        .stepper { width: 30px; height: 30px; padding: 0 !important; }

        /* ── 這一步 ── */
        .player { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
        .explain {
            background: var(--panel-2);
            border-left: 3px solid var(--accent2);
            border-radius: 8px;
            padding: 0.7rem 0.9rem;
            margin-top: 0.8rem;
            font-size: 0.93rem;
        }
        .explain .step-no { font: 0.74rem 'Space Mono', monospace; color: var(--muted); display: block; }
        .explain b { color: var(--warn); font-weight: 600; }

        .cands { display: grid; gap: 0.45rem; margin-top: 0.8rem; min-height: 2.2rem; }
        .cands .row { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .cands .lvl { display: grid; grid-template-columns: 3.4em 1fr; gap: 0.5rem; align-items: start; }
        .cands .lvl .tag { font: 700 0.74rem 'Space Mono', monospace; color: var(--accent2); padding-top: 0.3rem; line-height: 1.3; }
        .cand {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 0.4rem;
            border: 1px solid var(--border);
            background: var(--panel-2);
            border-radius: 8px;
            padding: 0.25rem 0.6rem;
            font-size: 0.85rem;
            cursor: pointer;
            color: var(--text);
            text-align: left;
            font-family: inherit;
            max-width: 100%;
        }
        .cand:hover { border-color: var(--accent2); }
        .cand.sel { border-color: var(--warn); box-shadow: 0 0 0 1px var(--warn) inset; }
        .cand .n { font: 700 0.78rem 'Space Mono', monospace; padding: 0 0.35rem; border-radius: 5px; background: var(--lt-2a2a48, #2a2a48); }
        .cand.ok { border-color: var(--lt-22c55e-55, rgba(34, 197, 94, 0.55)); }
        .cand.ok .n { background: var(--lt-22c55e-25, rgba(34, 197, 94, 0.25)); color: var(--lt-86efac, #86efac); }
        .cand.bad { border-color: var(--lt-f87171-50, rgba(248, 113, 113, 0.5)); }
        .cand.bad .n { background: var(--lt-f87171-20, rgba(248, 113, 113, 0.2)); color: var(--lt-fca5a5, #fca5a5); }
        .cand.out { opacity: 0.6; }
        .cand.out .name { text-decoration: line-through; }
        .cand.wait { border-style: dashed; color: var(--muted); }
        .cand.dim { opacity: 0.5; }
        .cand.cur { border-color: var(--warn); box-shadow: 0 0 0 2px var(--lt-f59e0b-35, rgba(245, 158, 11, 0.35)); }
        .cand .why { color: var(--muted); font-size: 0.75rem; }
        .cands-hint { color: var(--muted); font-size: 0.8rem; margin-top: 0.5rem; min-height: 1.3em; }

        /* ── 程式碼 ── */
        .lang { display: flex; gap: 0.25rem; flex-wrap: wrap; }
        .lang button {
            background: none;
            border: 1px solid var(--border);
            color: var(--muted);
            border-radius: 6px;
            padding: 0.2rem 0.6rem;
            font: 0.75rem 'Space Mono', monospace;
            cursor: pointer;
        }
        .lang button.active { color: var(--text); border-color: var(--accent2); }
        pre.code {
            background: var(--lt-0a0a14, #0a0a14);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 0.5rem 0;
            overflow: auto;
            max-height: 470px;
            font: 0.8rem/1.7 'Space Mono', ui-monospace, monospace;
            position: relative;
        }
        @media (max-width: 600px) { pre.code { font-size: 0.72rem; max-height: 380px; } }
        .code .ln { display: block; padding-right: 0.9rem; white-space: pre; width: max-content; min-width: 100%; }
        .code .ln::before {
            content: attr(data-n);
            display: inline-block;
            width: 2.4em;
            text-align: right;
            margin-right: 0.9em;
            color: var(--lt-4a4a66, #4a4a66);
        }
        .code .ln.hl { background: var(--line-hl); box-shadow: inset 3px 0 0 var(--accent); }
        .kw { color: var(--lt-c792ea, #c792ea); }
        .fn { color: var(--lt-82aaff, #82aaff); }
        .num { color: var(--lt-f78c6c, #f78c6c); }
        .cm { color: var(--lt-637777, #637777); }
        .str { color: var(--lt-c3e88d, #c3e88d); }
        .ty { color: var(--lt-ffcb6b, #ffcb6b); }
        .downloads { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin-top: 0.7rem; font-size: 0.85rem; color: var(--muted); align-items: center; }
        .downloads a { color: var(--accent2); }
        .downloads code { font: 0.78rem 'Space Mono', monospace; background: var(--panel-2); padding: 0.1rem 0.4rem; border-radius: 4px; color: var(--text); overflow-wrap: anywhere; }

        /* ── 規則表 ── */
        .sortbar { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; font-size: 0.8rem; color: var(--muted); }
        .rules-box { max-height: 420px; overflow: auto; border: 1px solid var(--border); border-radius: 10px; }
        .rules { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
        .rules th { position: sticky; top: 0; background: var(--panel-2); color: var(--muted); font-weight: 400; font-size: 0.75rem; padding: 0.4rem 0.5rem; text-align: right; white-space: nowrap; }
        .rules th:first-child { text-align: left; }
        .rules td { padding: 0.35rem 0.5rem; border-top: 1px solid var(--border); text-align: right; font: 0.8rem 'Space Mono', monospace; white-space: nowrap; }
        .rules td.rule { text-align: left; font-family: inherit; font-size: 0.85rem; line-height: 1.4; white-space: normal; }
        .rules td.rule .arrow { color: var(--accent2); padding: 0 0.15rem; }
        .rules tr { cursor: pointer; }
        .rules tbody tr:hover td { background: var(--lt-ffffff-3, rgba(255, 255, 255, 0.03)); }
        .rules tr.new td { background: var(--lt-22c55e-10, rgba(34, 197, 94, 0.1)); }
        .rules tr.sel td { background: var(--lt-f59e0b-14, rgba(245, 158, 11, 0.14)); }
        .rules .up { color: var(--lt-86efac, #86efac); }
        .rules .same { color: var(--muted); }
        .rules .down { color: var(--lt-fca5a5, #fca5a5); }
        .rules-empty { color: var(--muted); font-size: 0.85rem; padding: 0.7rem; }
        .legend { color: var(--muted); font-size: 0.78rem; margin-top: 0.5rem; }
        .legend .up { color: var(--lt-86efac, #86efac); }
        .legend .down { color: var(--lt-fca5a5, #fca5a5); }

        .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; margin-top: 0.9rem; }
        .stat { background: var(--panel-2); border-radius: 10px; padding: 0.55rem 0.6rem; }
        .stat .v { font: 700 1.25rem 'Space Mono', monospace; }
        .stat .k { color: var(--muted); font-size: 0.75rem; line-height: 1.35; }

        .notes { margin-top: 1rem; display: grid; gap: 1rem; }
        @media (min-width: 960px) { .notes { grid-template-columns: 1fr 1fr; } }
        .notes > * { min-width: 0; }
        .notes p, .notes li { color: var(--lt-c6c6d6, #c6c6d6); font-size: 0.92rem; }
        .notes ul { padding-left: 1.2rem; display: grid; gap: 0.3rem; }
        .notes b { color: var(--text); }
        .formula { font: 0.8rem/1.7 'Space Mono', monospace; background: var(--lt-0a0a14, #0a0a14); border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 0.7rem; margin: 0.5rem 0; color: var(--text); overflow-x: auto; white-space: nowrap; }

        /* ── 練習模式（猜下一步）：題目疊在說明框的位置，不推動任何區塊 ── */
        .quiz-bar { display: flex; align-items: center; gap: 0.7rem; margin-top: 0.75rem; }
        .quiz-toggle { display: inline-flex; align-items: center; gap: 0.5rem; }
        .quiz-toggle .sw { position: relative; flex: none; width: 30px; height: 17px; border-radius: 9px; background: var(--lt-2a2a48, #2a2a48); transition: background 0.15s; }
        .quiz-toggle .sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%; background: var(--muted); transition: transform 0.15s, background 0.15s; }
        .quiz-toggle.quiz-on { border-color: var(--accent); }
        .quiz-toggle.quiz-on .sw { background: var(--accent); }
        .quiz-toggle.quiz-on .sw::after { transform: translateX(13px); background: var(--lt-ffffff, #fff); }
        .quiz-toggle { flex: none; }
        .quiz-score { font: 0.8rem 'Space Mono', monospace; color: var(--accent2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .quiz-host { position: relative; display: grid; margin-top: 0.8rem; }
        .quiz-host > .explain { margin-top: 0; min-width: 0; }
        .quiz {
            position: absolute; inset: 0; z-index: 2; overflow: auto;
            display: flex; flex-direction: column; gap: 0.45rem;
            background: var(--panel-2); border: 1px solid var(--lt-7c3aed-50, rgba(124, 58, 237, 0.5)); border-left: 3px solid var(--accent);
            border-radius: 8px; padding: 0.5rem 0.75rem; font-size: 0.88rem; line-height: 1.5;
        }
        .quiz[hidden] { display: none; }
        .quiz.nudge { animation: quiz-nudge 0.3s; }
        @keyframes quiz-nudge { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
        .quiz-head { display: flex; align-items: center; justify-content: space-between; gap: 0.3rem 0.5rem; flex-wrap: wrap; }
        .quiz-tag { font: 700 0.74rem 'Space Mono', monospace; color: var(--lt-c4b5fd, #c4b5fd); }
        /* 題目和解釋疊在同一格：答完換成解釋，高度取兩者較高的，不會跳 */
        .quiz-body { display: grid; }
        .quiz-body > * { grid-area: 1 / 1; min-width: 0; }
        .quiz-choices { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .quiz-choices.half { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .quiz-choices.wide { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.3rem; }
        .quiz-choices.wide .quiz-choice { min-height: 32px; padding: 0.2rem 0.6rem; font-size: 0.8rem; }
        .quiz-choice {
            min-height: 36px; min-width: 44px; padding: 0.25rem 0.7rem; border-radius: 8px;
            border: 1px solid var(--border); background: var(--lt-1c1c33, #1c1c33); color: var(--text);
            font: inherit; font-size: 0.86rem; line-height: 1.35; text-align: left; cursor: pointer; overflow-wrap: anywhere;
        }
        .quiz-choice:hover:not(:disabled) { border-color: var(--accent2); }
        .quiz-choice:disabled { cursor: default; }
        .quiz-choice.sel { border-color: var(--accent2); background: var(--lt-06b6d4-14, rgba(6, 182, 212, 0.14)); box-shadow: 0 0 0 1px var(--accent2) inset; }
        .quiz-choice.right { border-color: var(--good); background: var(--lt-22c55e-18, rgba(34, 197, 94, 0.18)); color: var(--lt-bbf7d0, #bbf7d0); }
        .quiz-choice.right.missed { border-style: dashed; background: var(--lt-22c55e-7, rgba(34, 197, 94, 0.07)); }   /* 複選題漏選的 */
        .quiz-choice.wrong { border-color: var(--bad); background: var(--lt-f87171-14, rgba(248, 113, 113, 0.14)); color: var(--lt-fecaca, #fecaca); text-decoration: line-through; }
        .quiz-actions { display: flex; gap: 0.35rem; margin-left: auto; }
        .quiz-actions .btn { padding: 0.2rem 0.65rem; font-size: 0.82rem; }
        .quiz.done .quiz-ok { visibility: hidden; }
        .quiz-why { visibility: hidden; font-size: 0.85rem; color: var(--lt-c6c6d6, #c6c6d6); }
        .quiz.done .quiz-why { visibility: visible; }
        .quiz.done .quiz-text { visibility: hidden; }
        .quiz-verdict { color: var(--good); margin-right: 0.3rem; }
        .quiz.miss .quiz-verdict { color: var(--bad); }
    </style>
    <link rel="stylesheet" href="../assets/theme.css">
</head>

<body>
    <div class="wrap">
        <a class="back" href="../index.html#research">回果汁龍首頁</a>
        <div class="kicker">RESEARCH DEMO · ASSOCIATION RULES</div>
        <h1>關聯規則：信賴度與提升度<small>買了咖啡的人，也比較會買麵包嗎？</small></h1>
        <p class="intro">
            接續 <a href="apriori.html">Apriori</a> 那一頁：頻繁樣式只告訴我們「哪些東西常一起出現」，但店長真正想知道的是
            「<b>買了 X 的人，有多少比例也會買 Y</b>」，這就是關聯規則 <b>X → Y</b>（X 叫前件、Y 叫後件）。
            <b>信賴度</b> = sup(X∪Y) ÷ sup(X)，就是買 X 的人裡面也買 Y 的比例；<b>提升度</b> = 信賴度 ÷ (sup(Y) ÷ 總筆數)，
            是跟「所有人」買 Y 的比例比起來高了幾倍。一個 k 個商品的頻繁樣式有 2<sup>k</sup> − 2 種切法，
            靠一個性質可以少算很多：<b>同一個樣式切出來的規則，後件越大，信賴度只會越低</b>。
        </p>

        <div class="layout">
            <div>
                <div class="card" id="db-card">
                    <div class="card-head">
                        <h2>交易資料庫</h2>
                    </div>
                    <div class="params">
                        <div class="minsup">
                            <span class="lbl">最小支持度</span>
                            <button class="btn stepper" id="sup-minus" aria-label="減少最小支持度">−</button>
                            <span class="val" id="sup-val">3</span>
                            <button class="btn stepper" id="sup-plus" aria-label="增加最小支持度">+</button>
                            <span class="pct" id="sup-pct"></span>
                        </div>
                        <div class="minsup">
                            <span class="lbl">最小信賴度</span>
                            <button class="btn stepper" id="conf-minus" aria-label="減少最小信賴度">−</button>
                            <span class="val" id="conf-val">70%</span>
                            <button class="btn stepper" id="conf-plus" aria-label="增加最小信賴度">+</button>
                            <span class="pct">每次 5%</span>
                        </div>
                    </div>
                    <table class="db" id="db"></table>
                    <div class="db-foot">
                        <button class="btn" id="btn-edit">✎ 編輯資料</button>
                        <button class="btn hidden-when-view" id="btn-add-row">＋ 新增一筆交易</button>
                        <button class="btn hidden-when-view" id="btn-reset-db">恢復範例資料</button>
                    </div>
                </div>

                <div class="card">
                    <div class="card-head">
                        <h2>一步一步看</h2>
                    </div>
                    <div class="player">
                        <button class="btn" id="btn-first" title="回到開頭">⏮</button>
                        <button class="btn" id="btn-prev">◀ 上一步</button>
                        <button class="btn primary" id="btn-next">下一步 ▶</button>
                        <button class="btn" id="btn-play">▶ 自動播放</button>
                    </div>
                    <div class="quiz-bar">
                        <button class="btn quiz-toggle" id="quiz-toggle" aria-pressed="false" title="按下一步之前先猜猜看">🎯 練習模式<span class="sw" aria-hidden="true"></span></button>
                        <span class="quiz-score" id="quiz-score" style="visibility:hidden">答對 0/0</span>
                    </div>
                    <div class="quiz-host" id="quiz-host">
                        <div class="explain" id="explain"></div>
                        <div class="quiz" id="quiz" role="group" aria-label="練習題" hidden></div>
                    </div>
                    <div class="cands" id="cands"></div>
                    <div class="cands-hint" id="cands-hint"></div>
                </div>
            </div>

            <div>
                <div class="card">
                    <div class="card-head">
                        <h2>程式碼</h2>
                        <div class="lang" id="lang">
                            <button data-lang="java" class="active">Java</button>
                            <button data-lang="py">Python</button>
                        </div>
                    </div>
                    <pre class="code" id="code"></pre>
                    <div class="downloads" id="downloads"></div>
                </div>

                <div class="card">
                    <div class="card-head">
                        <h2 id="rules-title">目前找到的規則</h2>
                        <div class="sortbar">
                            <span>排序</span>
                            <div class="lang" id="sort">
                                <button data-sort="found" class="active">找到順序</button>
                                <button data-sort="conf">信賴度</button>
                                <button data-sort="lift">提升度</button>
                            </div>
                        </div>
                    </div>
                    <div class="rules-box" id="rules-box"></div>
                    <div class="legend">提升度 <span class="up">&gt; 1 正相關</span>、= 1 沒關係、<span class="down">&lt; 1 負相關</span>。點一列可以在左上表格看是哪幾筆交易。</div>
                    <div class="stats">
                        <div class="stat"><div class="v" id="st-test">0</div><div class="k">實際算過信賴度的切法</div></div>
                        <div class="stat"><div class="v" id="st-skip">0</div><div class="k">剪枝省掉、不用算的切法</div></div>
                        <div class="stat"><div class="v" id="st-brute">0</div><div class="k">暴力法要算的切法</div></div>
                    </div>
                </div>
            </div>
        </div>

        <div class="notes">
            <div class="card">
                <h2>為什麼後件變大，信賴度只會變低？</h2>
                <p>同一個頻繁樣式 Z 切出來的規則，分子都是 sup(Z)，只有分母 sup(X) 不一樣：</p>
                <div class="formula">conf(X → Y) = sup(Z) ÷ sup(X)，X = Z − Y</div>
                <p>把一個商品從前件搬到後件，前件就變小了。條件越少，符合的交易只會越多，所以 sup(X) 只會變大、信賴度只會變小。
                    例如 {咖啡, 麵包} → {牛奶} 是 3/5 = 60%，把麵包搬過去變成 {咖啡} → {麵包, 牛奶}，就剩 3/6 = 50%。</p>
                <p style="margin-top:0.5rem">所以<b>只要 X → Y 不夠，任何後件包含 Y 的規則也一定不夠</b>，跟 Apriori 的向下封閉性是同一個道理，
                    連產生大一號後件的方法（合併＋剪枝）都可以直接沿用。注意這只在<b>同一個 Z 裡</b>成立：前件變大、後件不變的規則，信賴度可能變高也可能變低，不能拿來剪。</p>
            </div>
            <div class="card">
                <h2>信賴度高，不代表真的有關係</h2>
                <ul>
                    <li><b>要看提升度。</b>範例裡 {茶葉蛋} → {咖啡} 信賴度 75%，看起來很強；但 8 個客人裡本來就有 6 個買咖啡（75%），提升度剛好 1.00，茶葉蛋對買咖啡一點幫助都沒有。
                        把最小信賴度調到 60% 還會看到 {咖啡, 麵包} → {牛奶} 的提升度是 0.96，比一般人還低。</li>
                    <li><b>提升度是對稱的</b>：lift(X → Y) = lift(Y → X) = sup(X∪Y)·N ÷ (sup(X)·sup(Y))；信賴度則不是，{咖啡} → {牛奶} 67%，{牛奶} → {咖啡} 80%。</li>
                    <li><b>規則很容易爆量。</b>門檻一調低，一個 6 個商品的樣式就能切出 62 條規則，大多是重複或理所當然的。研究上會再用其他興趣度量（conviction、leverage 等）或只留最精簡的規則。</li>
                    <li><b>和實驗室研究的關係：</b>資料一直進來時，規則也要跟著<a href="incremental.html">增量更新</a>或在<a href="sliding-window.html">滑動視窗</a>裡維護；
                        改看利潤時則變成<a href="high-utility.html">高效益樣式</a>延伸出的高效益關聯規則。規則產生這一步都差不多，難的是前面怎麼有效率地拿到頻繁樣式和它們的次數。</li>
                </ul>
            </div>
        </div>
    </div>

    <script>
        /* =========================================================
           關聯規則一步一步看
           網頁裡另外用 JavaScript 照著同樣的流程跑一次，把每個步驟記下來，
           上一步／下一步只是在這些紀錄之間移動；右邊的 Java / Python 是可以直接下載執行的版本。
           ========================================================= */
        const CODE = /*CODE_JSON*/null;

        const ITEMS = ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片'];
        const EMOJI = { '咖啡': '☕', '麵包': '🍞', '牛奶': '🥛', '飯糰': '🍙', '茶葉蛋': '🥚', '洋芋片': '🥔' };
        const SAMPLE = [
            ['咖啡', '麵包', '牛奶'],
            ['咖啡', '麵包', '茶葉蛋'],
            ['咖啡', '麵包', '牛奶', '飯糰'],
            ['麵包', '牛奶', '洋芋片'],
            ['咖啡', '牛奶', '茶葉蛋'],
            ['咖啡', '麵包', '牛奶', '茶葉蛋'],
            ['飯糰', '茶葉蛋', '洋芋片'],
            ['咖啡', '麵包', '飯糰']
        ];

        const $ = id => document.getElementById(id);
        let db = SAMPLE.map(t => new Set(t));
        let minSup = 3;
        let minConfPct = 70;     // 最小信賴度（百分比）
        let editing = false;
        let lang = 'java';
        let sortBy = 'found';
        let trace = [];
        let cursor = 0;
        let selected = null;     // 要在表格上標出的 { x: 前件, z: 整個樣式 }
        let selChip = null;      // 目前點選的是哪個切法 / 規則
        let timer = null;

        /* 跟 Java 的 compareTo、Python 的字串比較同一個順序（依字碼） */
        const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
        const key = set => set.join('|');
        const fmt = set => '{' + set.join(', ') + '}';
        const support = set => db.filter(t => set.every(x => t.has(x))).length;
        const pct = v => Math.round(v * 1000) / 10 + '%';
        /* 從 arr 挑 m 個（保持原本順序） */
        function combos(arr, m) {
            const out = [];
            const pick = (start, cur) => {
                if (cur.length === m) { out.push(cur.slice()); return; }
                for (let i = start; i < arr.length; i++) { cur.push(arr[i]); pick(i + 1, cur); cur.pop(); }
            };
            pick(0, []);
            return out;
        }
        /* 提升度跟 1 比：用整數比，避免小數誤差。sup(Z)·N 跟 sup(X)·sup(Y) */
        const liftSign = r => Math.sign(r.supZ * r.n - r.supX * r.supY);

        /* 合併＋剪枝（跟程式碼裡的 grow 一樣） */
        function grow(H, k) {
            const ok = new Set(H.map(key));
            const C = [];
            for (let i = 0; i < H.length; i++) {
                for (let j = i + 1; j < H.length; j++) {
                    const a = H[i], b = H[j];
                    if (key(a.slice(0, k - 2)) !== key(b.slice(0, k - 2))) continue;
                    const c = [...a, b[k - 2]];
                    if (combos(c, k - 1).every(sub => ok.has(key(sub)))) C.push(c);
                }
            }
            return C;
        }

        /* ---------- 照著程式跑一次，記下每一步 ---------- */
        function buildTrace() {
            const steps = [];
            const N = db.length;
            const minConf = minConfPct / 100;
            const stats = { tested: 0, skipped: 0, brute: 0 };
            const rules = [];
            let zv = null;   // 目前這個 Z 的所有切法：zv[m-1] = 後件有 m 個的那一排
            const push = (kind, extra = {}) => steps.push({
                kind, ...extra, stats: { ...stats }, nRules: rules.length,
                zv: zv ? zv.map(row => row.map(c => ({ ...c }))) : null
            });

            push('start');

            // 先用 Apriori 找頻繁樣式和次數
            const sup = new Map();
            const freq = [];
            let C = [...new Set(db.flatMap(t => [...t]))].sort(cmp).map(i => [i]);
            while (C.length) {
                const L = [];
                for (const c of C) {
                    const n = support(c);
                    if (n >= minSup) { L.push(c); sup.set(key(c), n); freq.push({ set: c, count: n }); }
                }
                C = grow(L, C[0].length + 1);
            }
            const big = freq.filter(f => f.set.length >= 2);
            stats.brute = big.reduce((a, f) => a + 2 ** f.set.length - 2, 0);
            push('mine', { freq, big: big.length });

            // 後件 y 為什麼被剪：找出它裡面「已經測過、不夠」的最小後件
            const failedPart = (y) => {
                for (let m = 1; m < y.length; m++) {
                    for (const sub of combos(y, m)) {
                        const c = zv[m - 1].find(cc => key(cc.y) === key(sub));
                        if (c && c.state === 'fail') return sub;
                    }
                }
                return null;
            };

            for (const f of freq) {
                const z = f.set;
                if (z.length < 2) continue;
                const supZ = f.count;
                zv = [];
                for (let m = 1; m < z.length; m++) {
                    zv.push(combos(z, m).map(y => ({ y, x: z.filter(i => !y.includes(i)), state: 'wait' })));
                }
                const cellOf = y => zv[y.length - 1].find(c => key(c.y) === key(y));
                const before = { rules: rules.length, tested: stats.tested, skipped: stats.skipped };
                push('pick', { z, supZ });

                let H = z.map(i => [i]);
                push('h1', { z, H });
                let m = 1;
                let lastM = 1;
                while (H.length && m < z.length) {
                    lastM = m;
                    const passed = [];
                    for (const y of H) {
                        const x = z.filter(i => !y.includes(i));
                        const supX = sup.get(key(x)), supY = sup.get(key(y));
                        const conf = supZ / supX;
                        stats.tested++;
                        const cell = cellOf(y);
                        cell.conf = conf;
                        const info = { z, x, y, supZ, supX, supY, conf, n: N, m, cur: key(y) };
                        if (conf >= minConf) {
                            const lift = conf / (supY / N);
                            rules.push({ x, y, supZ, supX, supY, conf, lift, n: N, order: rules.length });
                            passed.push(y);
                            cell.state = 'pass';
                            push('pass', { ...info, lift });
                        } else {
                            cell.state = 'fail';
                            push('fail', info);
                        }
                    }
                    if (m + 1 < z.length) {
                        const cands = grow(passed, m + 1);
                        const gen = new Set(cands.map(key));
                        const skipped = [];
                        zv[m].forEach(c => {
                            if (!gen.has(key(c.y))) { c.state = 'skip'; c.why = failedPart(c.y); skipped.push(c.y); }
                        });
                        stats.skipped += skipped.length;
                        push('grow', { z, m: m + 1, passed, cands, skipped });
                        H = cands;
                    } else {
                        H = [];   // 後件再大一個，前件就空了（程式裡 while 的條件會擋下來）
                    }
                    m++;
                }
                // 還沒輪到就結束的（更大的後件），也都是剪掉的
                let rest = 0;
                zv.forEach(row => row.forEach(c => {
                    if (c.state === 'wait') { c.state = 'skip'; c.why = failedPart(c.y); rest++; }
                }));
                stats.skipped += rest;
                push('zdone', {
                    z, supZ, made: rules.length - before.rules, tested: stats.tested - before.tested,
                    skipped: stats.skipped - before.skipped, full: lastM === z.length - 1 && !rest
                });
            }
            zv = null;
            push('end', { big: big.length });
            steps.rules = rules;
            return steps;
        }

        /* ---------- 說明文字 ---------- */
        const ruleText = (x, y) => `${fmt(x)} → ${fmt(y)}`;
        function liftMeaning(s) {
            const l = s.lift.toFixed(2);
            const sign = liftSign(s);
            const X = s.x.join('、'), Y = s.y.join('、');
            if (sign > 0) return `買 ${X} 的人買 ${Y} 的機率是一般人的 ${l} 倍，<b>正相關</b>。`;
            if (sign === 0) return `跟一般人一模一樣，買不買 ${X} 對買 ${Y} <b>沒有影響</b>，信賴度高只是因為 ${Y} 本來就很多人買。`;
            return `比一般人還低，買了 ${X} 反而比較不會買 ${Y}，<b>負相關</b>。`;
        }
        function describe(s) {
            switch (s.kind) {
                case 'start':
                    return `目標：找出像「買咖啡的人，也常買麵包」這種規則。規則要從頻繁樣式切出來，所以先找出現至少 <b>${minSup}</b> 次的頻繁樣式，再把每個樣式切成「前件 → 後件」，只留下信賴度 ≥ <b>${minConfPct}%</b> 的。`;
                case 'mine':
                    return `先用 <a href="apriori.html">Apriori</a> 找出所有頻繁樣式和它們的次數（過程見上一頁），共 ${s.freq.length} 個。` +
                        (s.big
                            ? `只有 1 個商品的切不出規則，真正要處理的是下面亮綠框的 <b>${s.big}</b> 個。`
                            : `但沒有任何 2 個商品以上的頻繁樣式，切不出規則。可以把最小支持度調低試試。`);
                case 'pick':
                    return `處理樣式 Z = ${fmt(s.z)}（出現 ${s.supZ} 次）。把它切成「前件 X → 後件 Y」，X、Y 都不能是空的，共 2<sup>${s.z.length}</sup> − 2 = ${2 ** s.z.length - 2} 種切法，下面每一格是一種。` +
                        `不管怎麼切，X∪Y 都是 Z，所以<b>分子都是 sup(Z) = ${s.supZ}</b>，差別只在分母 sup(X)。`;
                case 'h1':
                    return `後件先從 1 個商品開始試：${s.H.map(fmt).join('、')}，前件就是 Z 拿掉後件剩下的。`;
                case 'pass':
                    return `${ruleText(s.x, s.y)}：信賴度 = sup(Z) ÷ sup(X) = ${s.supZ}/${s.supX} = <b>${pct(s.conf)}</b> ≥ ${minConfPct}%，過關！` +
                        `提升度 = 信賴度 ÷ 所有人買 ${s.y.join('、')} 的比例（${s.supY}/${s.n} = ${pct(s.supY / s.n)}）= <b>${s.lift.toFixed(2)}</b>：${liftMeaning(s)}`;
                case 'fail':
                    return `${ruleText(s.x, s.y)}：信賴度 = ${s.supZ}/${s.supX} = <b>${pct(s.conf)}</b> &lt; ${minConfPct}%，不夠。` +
                        (s.m + 1 < s.z.length
                            ? `所以之後<b>後件包含 ${fmt(s.y)} 的都不用試</b>：後件變大 = 前件變小，前件出現次數只會變多，信賴度只會更低。`
                            : `（後件已經是最大的，沒有更大的要剪。）`);
                case 'grow':
                    if (!s.cands.length) return `後件要變成 ${s.m} 個，但過關的後件拼不出任何組合，Z 剩下的切法<b>全部不用試</b>。`;
                    return `後件變成 ${s.m} 個：只拿過關的後件 ${s.passed.map(fmt).join('、')} 來拼（跟 Apriori 一樣的合併＋剪枝），要試的是 ${s.cands.map(fmt).join('、')}。` +
                        (s.skipped.length ? `另外 <b>${s.skipped.length}</b> 種後件含有已經不夠的部分，直接剪掉。` : `上一輪全部過關，這一輪沒有可以剪的。`);
                case 'zdone':
                    return `${fmt(s.z)} 處理完：算了 ${s.tested} 種切法、剪掉 ${s.skipped} 種，產生 <b>${s.made}</b> 條規則。` +
                        (s.full ? `後件已經 ${s.z.length - 1} 個，再大前件就空了，換下一個樣式。` : `沒有後件可以再變大，換下一個樣式。`);
                case 'end': {
                    const R = trace.rules ? trace.rules.length : s.nRules;
                    if (!s.big) return `完成，沒有可以切的樣式，所以 0 條規則。`;
                    return `完成！共 <b>${R}</b> 條規則。暴力法要把 ${s.big} 個樣式的 ${s.stats.brute} 種切法都算一次信賴度，這裡只算了 ${s.stats.tested} 種，剪掉 ${s.stats.skipped} 種。右邊的規則表可以依信賴度或提升度排序。`;
                }
            }
            return '';
        }

        const CODE_TAG = { start: 'start', mine: 'mine', pick: 'pick', h1: 'h1', pass: 'pass', fail: 'fail', grow: 'grow', zdone: 'loop', end: 'end' };

        /* ---------- 畫面 ---------- */
        function renderDB() {
            const table = $('db');
            const zset = new Set(selected ? selected.z : []);
            let html = '<tr><th class="tid-h"></th>' + ITEMS.map(i =>
                `<th class="${zset.has(i) ? 'sel' : ''}"><span class="emo">${EMOJI[i]}</span>${i}</th>`).join('') +
                (editing ? '<th class="del-h"></th>' : '') + '</tr>';
            db.forEach((t, r) => {
                const match = selected && selected.x.every(x => t.has(x));
                const full = selected && selected.z.every(x => t.has(x));
                html += `<tr class="${match ? 'match' : ''}"><td class="tid">T${r + 1}</td>` +
                    ITEMS.map(i => `<td><div class="cell ${t.has(i) ? 'has' : ''} ${match && full && zset.has(i) ? 'hit' : ''}" data-r="${r}" data-i="${i}"></div></td>`).join('') +
                    (editing ? `<td><button class="del" data-del="${r}" aria-label="刪除 T${r + 1}">✕</button></td>` : '') + '</tr>';
            });
            table.innerHTML = html;
            $('db-card').classList.toggle('editing', editing);
            document.querySelectorAll('.hidden-when-view').forEach(b => { b.style.display = editing ? '' : 'none'; });
            $('btn-edit').textContent = editing ? '✓ 編輯完成' : '✎ 編輯資料';
            $('btn-edit').classList.toggle('on', editing);
            $('btn-add-row').disabled = db.length >= 12;
            $('sup-val').textContent = minSup;
            $('sup-pct').textContent = `筆（${Math.round(minSup / db.length * 1000) / 10}%）`;
            $('sup-minus').disabled = minSup <= 1;
            $('sup-plus').disabled = minSup >= db.length;
            $('conf-val').textContent = minConfPct + '%';
            $('conf-minus').disabled = minConfPct <= 5;
            $('conf-plus').disabled = minConfPct >= 100;
        }

        /* 點了某個切法 / 規則：表格標出前件出現的列，以及整個 Z 都有的格子 */
        function choose(id, x, z, hintFn) {
            const again = selChip === id;
            selChip = again ? null : id;
            selected = again ? null : { x, z };
            renderDB();
            showCands();
            renderRules(trace[cursor]);
            $('cands-hint').textContent = again ? '' : hintFn();
        }
        function splitHint(x, y, z, prefix = '') {
            const sx = support(x), sz = support(z);
            return prefix + `前件 ${fmt(x)} 出現在 ${sx} 筆（左上表格標黃的列），其中 ${sz} 筆連後件 ${fmt(y)} 也有（橘色點）→ 信賴度 ${sz}/${sx} = ${pct(sz / sx)}。`;
        }

        function chip(label, cls, badge, why, id, onClick) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'cand ' + cls + (selChip === id ? ' sel' : '');
            b.innerHTML = `<span class="name"></span>${badge !== '' ? '<span class="n"></span>' : ''}${why ? '<span class="why"></span>' : ''}`;
            b.querySelector('.name').textContent = label;
            if (badge !== '') b.querySelector('.n').textContent = badge;
            if (why) b.querySelector('.why').textContent = why;
            b.addEventListener('click', onClick);
            return b;
        }

        function showCands() {
            const s = trace[cursor];
            const box = $('cands');
            box.innerHTML = '';
            if (s.kind === 'mine') {
                const row = document.createElement('div');
                row.className = 'row';
                s.freq.forEach(f => {
                    const id = 'f:' + key(f.set);
                    row.appendChild(chip(fmt(f.set), f.set.length >= 2 ? 'ok' : 'dim', f.count, '', id,
                        () => choose(id, f.set, f.set, () => `${fmt(f.set)} 出現在 ${f.count} 筆交易裡（左上表格標黃的列）。`)));
                });
                box.appendChild(row);
                return;
            }
            if (!s.zv) return;
            const z = s.z;
            s.zv.forEach((rowData, idx) => {
                const lvl = document.createElement('div');
                lvl.className = 'lvl';
                lvl.innerHTML = `<span class="tag">後件<br>${idx + 1} 個</span><div class="row"></div>`;
                const row = lvl.querySelector('.row');
                rowData.forEach(c => {
                    const id = 's:' + key(c.y);
                    let cls = '', badge = '', why = '', prefix = '';
                    if (c.state === 'pass') { cls = 'ok'; badge = pct(c.conf); }
                    else if (c.state === 'fail') { cls = 'bad'; badge = pct(c.conf); }
                    else if (c.state === 'skip') { cls = 'out'; why = c.why ? `含 ${fmt(c.why)}` : '剪掉'; prefix = '這種切法被剪掉，程式沒有算；真的算的話：'; }
                    else { cls = 'wait'; prefix = '還沒輪到；'; }
                    if (s.cur === key(c.y)) cls += ' cur';
                    row.appendChild(chip(ruleText(c.x, c.y), cls, badge, why, id,
                        () => choose(id, c.x, z, () => splitHint(c.x, c.y, z, prefix))));
                });
                box.appendChild(lvl);
            });
        }

        let rulesDrawn = null;
        function renderRules(s) {
            const all = (trace.rules || []).slice(0, s.nRules);
            const list = all.slice();
            if (sortBy === 'conf') list.sort((a, b) => b.conf - a.conf || a.order - b.order);
            if (sortBy === 'lift') list.sort((a, b) => b.lift - a.lift || a.order - b.order);
            $('rules-title').textContent = `目前找到的規則（${all.length} 條）`;
            const box = $('rules-box');
            if (!list.length) {
                box.innerHTML = '<div class="rules-empty">還沒有。每一條過關的切法會出現在這裡。</div>';
            } else {
                // 同一份規則表的每一列只做一次：之後只補新的一列、改亮不亮，不整張重畫（規則多時很慢）
                if (!rulesDrawn || rulesDrawn.rules !== trace.rules || !box.contains(rulesDrawn.tb)) {
                    const table = document.createElement('table');
                    table.className = 'rules';
                    table.innerHTML = '<thead><tr><th>規則</th><th>支持度</th><th>信賴度</th><th>提升度</th></tr></thead><tbody></tbody>';
                    box.innerHTML = '';
                    box.appendChild(table);
                    rulesDrawn = { rules: trace.rules, tb: table.querySelector('tbody'), rows: new Map() };
                }
                const { tb, rows } = rulesDrawn;
                const want = new Set(list.map(r => r.order));
                rows.forEach((tr, order) => { if (!want.has(order)) { tr.remove(); rows.delete(order); } });
                let at = tb.firstChild;
                list.forEach(r => {
                    const id = 'r:' + key(r.x) + '>' + key(r.y);
                    let tr = rows.get(r.order);
                    if (!tr) {
                        tr = document.createElement('tr');
                        const sign = liftSign(r);
                        tr.innerHTML = `<td class="rule"><span class="a"></span><span class="arrow">→</span><span class="b"></span></td>` +
                            `<td>${r.supZ}</td><td>${pct(r.conf)}</td><td class="${sign > 0 ? 'up' : sign < 0 ? 'down' : 'same'}">${r.lift.toFixed(2)}</td>`;
                        tr.querySelector('.a').textContent = r.x.join('、');
                        tr.querySelector('.b').textContent = r.y.join('、');
                        const z = [...r.x, ...r.y];
                        tr.addEventListener('click', () => choose(id, r.x, z, () => splitHint(r.x, r.y, z)));
                        rows.set(r.order, tr);
                    }
                    if (tr === at) at = at.nextSibling;
                    else tb.insertBefore(tr, at);
                    const isNew = s.kind === 'pass' && r.order === s.nRules - 1;
                    tr.className = (isNew ? 'new' : '') + (selChip === id ? ' sel' : '');
                });
            }
            $('st-test').textContent = s.stats.tested;
            $('st-skip').textContent = s.stats.skipped;
            $('st-brute').textContent = s.stats.brute;
        }

        /* 簡單的語法上色 */
        const KW = {
            java: new Set('public static final for if return new boolean int double void class import while else continue'.split(' ')),
            py: new Set('def for in if return not and or while import from as True False None continue all sum'.split(' '))
        };
        function highlight(line) {
            const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const commentAt = lang === 'java' ? line.indexOf('//') : line.indexOf('#');
            let body = line, comment = '';
            if (commentAt >= 0) { body = line.slice(0, commentAt); comment = line.slice(commentAt); }
            if (lang === 'py' && /^\s*"""/.test(line)) { body = ''; comment = line; }
            if (lang === 'java' && /^\s*\/\*\*/.test(line)) { body = ''; comment = line; }
            const out = body.replace(/("(?:[^"\\]|\\.)*")|(\b\d+\b)|([A-Za-z_]\w*)(\s*\()?|([^"\w]+)/g, (m, str, num, word, call, other) => {
                if (str) return `<span class="str">${esc(str)}</span>`;
                if (num) return `<span class="num">${num}</span>`;
                if (word) {
                    if (KW[lang].has(word)) return `<span class="kw">${word}</span>${call ? esc(call) : ''}`;
                    if (call) return `<span class="fn">${word}</span>${esc(call)}`;
                    if (lang === 'java' && /^[A-Z]\w*[a-z]/.test(word)) return `<span class="ty">${word}</span>`;
                    return word;
                }
                return esc(m);
            });
            return out + (comment ? `<span class="cm">${esc(comment)}</span>` : '');
        }

        function renderCode(tag) {
            if (measuringBlocks || restoringBlocks) return;   // 量區塊高度時不用畫程式碼（程式碼框高度不會變），量完畫回來時它也沒被動過，省時間
            const pre = $('code');
            const lines = CODE[lang];
            pre.innerHTML = lines.map(([text, tags], i) =>
                `<span class="ln${tags.includes(tag) ? ' hl' : ''}" data-n="${i + 1}">${highlight(text) || ' '}</span>`).join('');
            // 只捲程式碼框本身，不捲整個頁面
            // 亮起的行可能分成好幾段（主流程裡的呼叫＋下面的函式本體）：
            // 全部放得下就一起置中；放不下就優先顯示最長的那一段（通常是函式本體）
            const hls = [...pre.querySelectorAll('.ln.hl')];
            if (hls.length) {
                const groups = [];
                hls.forEach(el => {
                    const g = groups[groups.length - 1];
                    if (g && Number(el.dataset.n) === Number(g[g.length - 1].dataset.n) + 1) g.push(el); else groups.push([el]);
                });
                const span = (a, b) => [a.offsetTop, b.offsetTop + b.offsetHeight];
                let [from, to] = span(hls[0], hls[hls.length - 1]);
                if (to - from > pre.clientHeight - 16) {
                    const bigGroup = groups.reduce((x, y) => (y.length > x.length ? y : x));
                    [from, to] = span(bigGroup[0], bigGroup[bigGroup.length - 1]);
                }
                const target = (from + to) / 2 - pre.clientHeight / 2;
                pre.scrollTo({ top: Math.max(0, Math.min(target, from - 8)), behavior: 'smooth' });
            }
            $('downloads').innerHTML = lang === 'java'
                ? '下載 <a href="code/AssocRules.java" download>AssocRules.java</a>　執行 <code>javac AssocRules.java && java AssocRules</code>'
                : '下載 <a href="code/assoc_rules.py" download>assoc_rules.py</a>　執行 <code>python3 assoc_rules.py</code>';
        }

        function showStep() {
            const s = trace[cursor];
            selected = null;
            selChip = null;
            renderDB();
            $('explain').innerHTML = `<span class="step-no">步驟 ${cursor + 1} / ${trace.length}</span>${describe(s)}`;
            showCands();
            $('cands-hint').textContent = s.kind === 'mine' && s.freq.length ? '點樣式看看是哪幾筆交易'
                : s.zv ? '點任一個切法，看前件和整個樣式各出現在哪幾筆' : '';
            renderRules(s);
            renderCode(CODE_TAG[s.kind]);
            $('btn-prev').disabled = $('btn-first').disabled = cursor === 0;
            $('btn-next').disabled = cursor === trace.length - 1;
        }

        /* 一步一步播放時，各區塊的內容會變多變少（樹長大、清單變長…）。
           先把每一步都畫一次，用最高的那一次把每個區塊的高度固定住，
           區塊變長變短才不會把旁邊或下面的東西推來推去。
           步驟多時要量一陣子，所以分段量：每段量完立刻畫回目前這一步，畫面不會閃，也不會卡住；
           量完之前按的上一步／下一步會先排隊，量完才做，所以一開頁馬上按也不會跳。 */
        let measuringBlocks = false, restoringBlocks = false, blockJob = 0, blocksBusy = false, blockQueue = [], blockPort = null, blockLast = null;
        function reserveBlockHeights(scope, count, showAt, current) {
            const job = ++blockJob;
            blockLast = [scope, count, showAt, current];
            const blocks = [...scope.querySelectorAll('.card')].filter(b => !b.closest('[hidden]'));
            const finish = () => {   // 量完了：把量的時候先按下去的上一步／下一步照順序補做
                blocksBusy = false;
                document.documentElement.removeAttribute('aria-busy');
                const q = blockQueue;
                blockQueue = [];
                q.forEach(f => f());
            };
            if (!blocks.length || count < 2) { finish(); return; }
            blocksBusy = true;
            document.documentElement.setAttribute('aria-busy', 'true');
            const passes = scope.querySelector('.card .card') ? 2 : 1;   // 區塊裡還有區塊時，第二輪把外層補足
            let base = blocks.map(() => ''), tallest = blocks.map(() => 0), i = 0, pass = 0, cost = 0, back = 0;
            const chunk = () => {
                if (job !== blockJob) return;   // 資料或參數又變了，這一輪作廢
                const t0 = performance.now();
                const cur = current(), shown = blocks.map(b => b.style.minHeight);
                try {
                    measuringBlocks = true;
                    blocks.forEach((b, k) => { b.style.minHeight = base[k]; });
                    // 每段約 45ms 內（含最後畫回目前這一步）能量幾步就量幾步：照前面每一步花的時間估，來不及就先停
                    do {
                        const s = performance.now();
                        showAt(i);
                        blocks.forEach((b, k) => { tallest[k] = Math.max(tallest[k], Math.ceil(b.getBoundingClientRect().height)); });
                        const dt = performance.now() - s;
                        cost = cost ? cost * 0.7 + dt * 0.3 : dt;   // 最近幾步的平均
                        if (++i === count) {
                            i = 0; pass++;
                            base = tallest.map(h => h + 'px');
                            blocks.forEach((b, k) => { b.style.minHeight = base[k]; });
                        }
                    } while (pass < passes && performance.now() - t0 + cost + back < 45);
                } finally {
                    measuringBlocks = false;
                }
                blocks.forEach((b, k) => { b.style.minHeight = pass < passes ? shown[k] : base[k]; });
                // 畫回目前這一步；量的時候沒動過的部分（程式碼框）不用重畫
                const s = performance.now();
                restoringBlocks = true;
                try { showAt(cur); } finally { restoringBlocks = false; }
                const dt = performance.now() - s;
                back = back ? back * 0.7 + dt * 0.3 : dt;
                if (pass < passes) blockTick(chunk); else finish();
            };
            chunk();
        }
        // 下一段用 MessageChannel 排：比 setTimeout(0) 快（沒有 4ms 的最短間隔），點擊和按鍵一樣插得進來
        function blockTick(f) {
            if (!blockPort) {
                const ch = new MessageChannel(), fns = [];
                ch.port1.onmessage = () => fns.shift()();
                blockPort = g => { fns.push(g); ch.port2.postMessage(0); };
            }
            blockPort(f);
        }
        // 還在量的時候按上一步／下一步／播放（或左右鍵）：先記下來，量完再照順序做。
        // 不然一開頁馬上按，區塊還沒固定高度就變長，會把下面的東西推下去。
        document.addEventListener('click', e => {
            const b = blocksBusy && e.target.closest && e.target.closest('button');
            if (!b || !/(^|-)(first|prev|next|play|last)$/.test(b.id)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            blockQueue.push(() => b.click());
        }, true);
        document.addEventListener('keydown', e => {
            if (!blocksBusy || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            if (e.target.closest && e.target.closest('input, textarea, select')) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            const t = e.target, key = e.key;
            blockQueue.push(() => t.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
        }, true);
        // 網路字型（Space Mono 等）比較晚到時字寬字高會變，原本量的高度可能不夠：字型載完再量一次
        if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (blockLast) reserveBlockHeights(...blockLast); });

        /* 說明框用這一輪最長的那段文字的高度固定住，下面的東西才不會跳來跳去 */
        function reserveExplainHeight() {
            quizReserve();   // 練習模式的題目框也要先預留高度，再量各區塊
            const box = $('explain');
            if (!box.offsetWidth) return;
            const probe = box.cloneNode(false);
            probe.removeAttribute('id');
            probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;min-height:0;width:${box.offsetWidth}px`;
            document.body.appendChild(probe);
            let tallest = 0;
            trace.forEach((s, i) => {
                probe.innerHTML = `<span class="step-no">步驟 ${i + 1} / ${trace.length}</span>${describe(s)}`;
                tallest = Math.max(tallest, probe.offsetHeight);
            });
            probe.remove();
            box.style.minHeight = tallest + 'px';
            reserveBlockHeights(document, trace.length, i => { cursor = i; showStep(); }, () => cursor);
        }

        function rebuild(keepCursor) {
            stopAuto();
            minSup = Math.max(1, Math.min(minSup, db.length));
            trace = buildTrace();
            cursor = keepCursor ? Math.min(cursor, trace.length - 1) : 0;
            showStep();
            reserveExplainHeight();
        }

        /* ---------- 操作 ---------- */
        /* =========================================================
           練習模式「猜下一步」（各 Demo 共用，規格見 tools/research/BRIEF.md）
           打開後按「下一步」：如果下一步有題目（quizFor 不是 null），先在說明框的位置疊一層題目，
           答完立刻顯示對錯和一句解釋，按「繼續」才真的前進。題目都從 trace 算出來，資料或門檻改了照樣能出題。
           ========================================================= */
        const QZ = { on: false, q: null, at: -1, picked: new Set(), answered: false, done: new Set(), right: 0, total: 0, trace: null };

        /* 固定種子的亂數：同一步每次出的題目都一樣，預留高度時量到的才會跟真的顯示的一致 */
        function quizRng(seed) {
            let a = (seed * 2654435761) >>> 0 || 1;
            return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
        }
        const quizPick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
        function quizShuffle(arr, rnd) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
            return a;
        }
        /* 數字題：正確答案＋容易搞混的數字（traps）＋附近的數字，湊滿 4 個、由小到大排 */
        function quizNums(ans, lo, hi, rnd, traps = []) {
            const set = new Set([ans]);
            traps.forEach(v => { if (set.size < 4 && v >= lo && v <= hi) set.add(v); });
            for (let d = 1; set.size < 4 && d <= hi - lo; d++) {
                quizShuffle([ans + d, ans - d], rnd).forEach(v => { if (set.size < 4 && v >= lo && v <= hi) set.add(v); });
            }
            const nums = [...set].sort((a, b) => a - b);
            return { choices: nums.map(String), answer: nums.indexOf(ans) };
        }
        /* 文字選項：opts[0] 是正確的，其他是陷阱；去掉重複、打亂後回傳 choices 和正確的索引 */
        function quizOptions(opts, rnd) {
            const seen = new Set();
            const list = quizShuffle(opts.filter(o => !seen.has(o.text) && seen.add(o.text)).map((o, k) => ({ ...o, ok: k === 0 })), rnd);
            return { choices: list.map(o => o.text), answer: list.findIndex(o => o.ok) };
        }

        /* 複選題只剩一個選項時，改成「會／不會」二選一（q 是問句，例如「{咖啡, 牛奶} 會留下來嗎？」） */
        function quizSingle(multiQ, q) {
            return { ...multiQ, q, choices: ['會', '不會'], answer: multiQ.answer.length ? 0 : 1, multi: false, ask: { ...multiQ.ask, only: multiQ.choices } };
        }

        /* 把一題畫進 box（q、choices、why 都是純文字，一律用 textContent） */
        function quizRender(box, q) {
            box.innerHTML = '<div class="quiz-head"><span class="quiz-tag"></span><div class="quiz-actions">' +
                '<button type="button" class="btn quiz-ok">確定</button><button type="button" class="btn quiz-go">跳過</button></div></div>' +
                '<div class="quiz-body"><div class="quiz-text"></div><div class="quiz-why" aria-live="polite"><b class="quiz-verdict">✗ 不對喔</b><span></span></div></div>' +
                '<div class="quiz-choices"></div>';
            box.querySelector('.quiz-tag').textContent = q.multi ? '🎯 猜猜看（可複選）' : '🎯 猜猜看';
            box.querySelector('.quiz-text').textContent = q.q;
            const list = box.querySelector('.quiz-choices');
            const longest = Math.max(...q.choices.map(c => c.length));
            list.classList.add(longest > 12 ? 'wide' : longest > 4 ? 'half' : 'row');   // 長選項一行一個、短的兩欄、數字排一列
            q.choices.forEach((c, k) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'quiz-choice';
                b.dataset.k = k;
                b.textContent = c;
                list.appendChild(b);
            });
            box.querySelector('.quiz-why span').textContent = q.why;
            box.querySelector('.quiz-ok').style.display = q.multi ? '' : 'none';
        }
        function quizOpen(q, at) {
            Object.assign(QZ, { q, at, picked: new Set(), answered: false });
            const box = $('quiz');
            box.classList.remove('done', 'miss', 'nudge');
            quizRender(box, q);
            box.hidden = false;
        }
        function quizClose() {
            QZ.q = null;
            QZ.at = -1;
            $('quiz').hidden = true;
        }
        function quizAnswer() {
            const q = QZ.q, want = new Set(q.multi ? q.answer : [q.answer]);
            const ok = want.size === QZ.picked.size && [...want].every(k => QZ.picked.has(k));
            QZ.answered = true;
            QZ.done.add(QZ.at);
            QZ.total++;
            if (ok) QZ.right++;
            const box = $('quiz');
            box.querySelectorAll('.quiz-choice').forEach(b => {
                const k = Number(b.dataset.k);
                b.classList.toggle('right', want.has(k));
                b.classList.toggle('wrong', QZ.picked.has(k) && !want.has(k));
                b.classList.toggle('missed', !!q.multi && want.has(k) && !QZ.picked.has(k));
                b.disabled = true;
            });
            box.querySelector('.quiz-verdict').textContent = ok ? '✓ 答對了！' : '✗ 不對喔';
            box.classList.add('done');
            box.classList.toggle('miss', !ok);
            box.querySelector('.quiz-go').textContent = '繼續 ▶';
            quizScore();
        }
        function quizScore() {
            $('quiz-score').textContent = `答對 ${QZ.right}/${QZ.total}`;
            $('quiz-score').style.visibility = QZ.on ? 'visible' : 'hidden';
            $('quiz-toggle').classList.toggle('quiz-on', QZ.on);
            $('quiz-toggle').setAttribute('aria-pressed', String(QZ.on));
        }

        /* 接在 step(dir) 最前面：回傳 true 表示「先別前進，題目還沒答」 */
        function quizGate(dir) {
            if (dir < 0 || !QZ.on) { quizClose(); return false; }
            if (QZ.q) {
                if (QZ.answered || QZ.at !== cursor + 1) { quizClose(); return false; }
                const box = $('quiz');
                box.classList.remove('nudge');
                void box.offsetWidth;          // 重新觸發動畫
                box.classList.add('nudge');
                return true;
            }
            const at = cursor + 1;
            if (at >= trace.length || QZ.done.has(at)) return false;
            const q = quizFor(trace[at], at);
            if (!q) return false;
            quizOpen(q, at);
            return true;
        }

        /* 題目框的高度：把這一輪每一題都畫一次，用最高的那題固定（關掉練習模式時也一樣預留，開關才不會推動下面） */
        function quizReserve() {
            if (QZ.trace !== trace) { QZ.trace = trace; QZ.done.clear(); quizClose(); }   // 資料或門檻改了，重新出題
            const host = $('quiz-host');
            if (!host.offsetWidth) return;
            const probe = document.createElement('div');
            probe.className = 'quiz done';
            probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;top:0;right:auto;bottom:auto;width:${host.offsetWidth}px`;
            document.body.appendChild(probe);
            let tallest = 0;
            trace.forEach((s, i) => {
                const q = quizFor(s, i);
                if (!q) return;
                quizRender(probe, q);
                tallest = Math.max(tallest, probe.offsetHeight);
            });
            probe.remove();
            host.style.minHeight = tallest ? tallest + 'px' : '';
        }

        $('quiz').addEventListener('click', e => {
            const q = QZ.q;
            if (!q) return;
            const c = e.target.closest('.quiz-choice');
            if (c && !QZ.answered) {
                const k = Number(c.dataset.k);
                if (!q.multi) { QZ.picked = new Set([k]); quizAnswer(); return; }
                if (QZ.picked.has(k)) QZ.picked.delete(k); else QZ.picked.add(k);
                c.classList.toggle('sel', QZ.picked.has(k));
                return;
            }
            if (e.target.closest('.quiz-ok') && !QZ.answered) { quizAnswer(); return; }
            if (e.target.closest('.quiz-go')) {
                if (!QZ.answered) QZ.done.add(QZ.at);   // 跳過：不計分，也不再問
                quizClose();
                $('btn-next').click();
            }
        });
        $('quiz-toggle').addEventListener('click', () => {
            QZ.on = !QZ.on;
            if (!QZ.on) quizClose();
            quizScore();
        });
        $('btn-first').addEventListener('click', quizClose);

        /* 第 i 步（s = trace[i]）要出的題目：{ q, choices, answer, why, multi?, ask? } 或 null。
           answer 是正確選項的索引（multi 時是索引陣列，可以是空的）；ask 只給 quiz_test.py 對答案用。 */
        /* 關聯規則的題目：一個樣式能切幾條、信賴度怎麼算（分母是前件）、提升度跟 1 比、下一輪要測哪些後件 */
        function quizFor(s, i) {
            const rnd = quizRng(i + 1);
            switch (s.kind) {
                case 'pick': {
                    const k = s.z.length, ans = 2 ** k - 2;
                    return {
                        q: `${fmt(s.z)} 有 ${k} 個商品。不剪枝的話，一共可以切出幾條規則（前件、後件都不能空）？`,
                        ...quizNums(ans, 1, 2 ** k + 2, rnd, [2 ** k, k * (k - 1), 2 ** k - 1]),
                        why: `每個商品不是放前件就是放後件，2^${k} = ${2 ** k} 種，扣掉全放一邊的 2 種，剩 ${ans} 條。`,
                        ask: { type: 'cut', k }
                    };
                }
                case 'pass': case 'fail': {
                    const conf = pct(s.conf);
                    if (s.kind === 'pass' && rnd() < 0.4) {
                        const sign = liftSign(s);
                        const opts = ['大於 1（正相關）', '等於 1（沒影響）', '小於 1（負相關）'];
                        return {
                            q: `${ruleText(s.x, s.y)} 信賴度 ${conf}，可是 ${s.n} 筆裡本來就有 ${s.supY} 筆買 ${s.y.join('、')}。提升度跟 1 比呢？`,
                            choices: opts, answer: sign > 0 ? 0 : sign === 0 ? 1 : 2,
                            why: `提升度 = 信賴度 ÷ 本來的比例 = ${conf} ÷ ${pct(s.supY / s.n)} = ${s.lift.toFixed(2)}，要跟「一般人」比，信賴度高不一定有關係。`,
                            ask: { type: 'lift', x: s.x, y: s.y }
                        };
                    }
                    return {
                        q: `${ruleText(s.x, s.y)} 的信賴度是多少？（sup(Z) = ${s.supZ}、sup(前件) = ${s.supX}、sup(後件) = ${s.supY}）`,
                        ...quizOptions([...new Set([s.supZ / s.supX, s.supZ / s.supY, s.supZ / s.n, s.supX / s.n, (s.supZ - 1) / s.supX, s.supZ / (s.supX + 1)].map(pct))].slice(0, 4).map(text => ({ text })), rnd),
                        why: `信賴度 = sup(Z) ÷ sup(前件) = ${s.supZ}/${s.supX} = ${conf}，` +
                            (s.kind === 'pass' ? `≥ ${minConfPct}%，規則成立。` : `< ${minConfPct}%，不夠；後件再大的也不用算了。`),
                        ask: { type: 'conf', x: s.x, z: s.z }
                    };
                }
                case 'grow': {
                    const all = combos(s.z, s.m);
                    const pick = quizShuffle(all, rnd).slice(0, 3);
                    const gen = new Set(s.cands.map(key));
                    const mq = {
                        q: `下一輪換後件有 ${s.m} 個商品。下面哪些後件真的要算信賴度（其他直接剪掉）？`,
                        choices: pick.map(fmt), answer: pick.map((y, k) => k).filter(k => gen.has(key(pick[k]))), multi: true,
                        why: (s.cands.length ? `要算的只有 ${s.cands.map(fmt).join('、')}` : '一個都不用算') +
                            `：後件裡每個小一號的部分都要在上一輪過關，有一個不夠就剪。`,
                        ask: { type: 'grow', z: s.z, sets: pick }
                    };
                    return pick.length === 1 ? quizSingle(mq, `後件 ${fmt(pick[0])} 要算信賴度嗎？`) : mq;
                }
            }
            return null;
        }

        function step(dir) {
            if (quizGate(dir)) return false;
            const next = cursor + dir;
            if (next < 0 || next >= trace.length) return false;
            cursor = next;
            showStep();
            return cursor < trace.length - 1;
        }
        function stopAuto() {
            clearInterval(timer);
            timer = null;
            $('btn-play').textContent = '▶ 自動播放';
        }
        $('btn-next').addEventListener('click', () => { stopAuto(); step(1); });
        $('btn-prev').addEventListener('click', () => { stopAuto(); step(-1); });
        $('btn-first').addEventListener('click', () => { stopAuto(); cursor = 0; showStep(); });
        $('btn-play').addEventListener('click', () => {
            if (timer) { stopAuto(); return; }
            if (cursor === trace.length - 1) { cursor = 0; showStep(); }
            $('btn-play').textContent = '⏸ 暫停';
            timer = setInterval(() => { if (!step(1)) stopAuto(); }, 1800);
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'ArrowRight') { stopAuto(); step(1); }
            if (e.key === 'ArrowLeft') { stopAuto(); step(-1); }
        });

        // 門檻一改，步驟數會變，回到開頭重新看
        $('sup-minus').addEventListener('click', () => { minSup--; rebuild(false); });
        $('sup-plus').addEventListener('click', () => { minSup++; rebuild(false); });
        $('conf-minus').addEventListener('click', () => { minConfPct = Math.max(5, minConfPct - 5); rebuild(false); });
        $('conf-plus').addEventListener('click', () => { minConfPct = Math.min(100, minConfPct + 5); rebuild(false); });

        $('btn-edit').addEventListener('click', () => { editing = !editing; renderDB(); });
        $('db').addEventListener('click', e => {
            if (!editing) return;
            const del = e.target.closest('[data-del]');
            if (del) {
                if (db.length <= 3) return;
                db.splice(Number(del.dataset.del), 1);
                rebuild(false);
                return;
            }
            const cell = e.target.closest('.cell');
            if (!cell) return;
            const t = db[Number(cell.dataset.r)];
            const item = cell.dataset.i;
            if (t.has(item)) {
                if (t.size <= 1) return;          // 一筆交易至少要買一樣
                t.delete(item);
            } else {
                t.add(item);
            }
            rebuild(false);
        });
        $('btn-add-row').addEventListener('click', () => {
            if (db.length >= 12) return;
            db.push(new Set([ITEMS[0]]));
            rebuild(false);
        });
        $('btn-reset-db').addEventListener('click', () => {
            db = SAMPLE.map(t => new Set(t));
            minSup = 3;
            minConfPct = 70;
            rebuild(false);
        });

        $('lang').addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            lang = b.dataset.lang;
            [...$('lang').children].forEach(x => x.classList.toggle('active', x === b));
            renderCode(CODE_TAG[trace[cursor].kind]);
        });
        $('sort').addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            sortBy = b.dataset.sort;
            [...$('sort').children].forEach(x => x.classList.toggle('active', x === b));
            renderRules(trace[cursor]);
        });

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(reserveExplainHeight, 150);
        });

        rebuild(false);
    </script>
</body>

</html>

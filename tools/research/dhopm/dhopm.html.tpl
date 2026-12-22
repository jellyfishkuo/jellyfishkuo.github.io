<!DOCTYPE html>
<html lang="zh-TW">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/svg+xml" href="../assets/icons/dhopm.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="../assets/icons/dhopm-32.png">
    <link rel="apple-touch-icon" href="../assets/icons/dhopm-180.png">
    <title>DHOPM 衰減視窗高佔有率樣式</title>
    <meta name="description" content="一步一步看 DHOPM（EAAI 2026）怎麼在資料串流上找高佔有率樣式：每筆交易乘上衰減折扣 f^(TL − TID)，越舊越輕；新的一批只掃一次、接到 DHO-List 後面，TL 一變就把 DO 歸零重算，再用帶衰減的上界 DUBO 剪枝、深度優先合併。">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="果汁龍的網站">
    <meta property="og:locale" content="zh_TW">
    <meta property="og:title" content="DHOPM 衰減視窗高佔有率樣式">
    <meta property="og:description" content="一步一步看 DHOPM（EAAI 2026）怎麼在資料串流上找高佔有率樣式：每筆交易乘上衰減折扣 f^(TL − TID)，越舊越輕；新的一批只掃一次、接到 DHO-List 後面，TL 一變就把 DO 歸零重算，再用帶衰減的上界 DUBO 剪枝、深度優先合併。">
    <meta property="og:url" content="https://jellyfishkuo.github.io/research/dhopm.html">
    <meta property="og:image" content="https://jellyfishkuo.github.io/assets/og/research-dhopm.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <script src="../assets/theme.js"></script>
    <script src="../assets/quest.js" defer></script><!-- 練習模式答題記到研究闖關 -->
    <script src="../assets/step-dock.js" defer></script><!-- 手機：底部固定的上一步／下一步 -->
    <style>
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
        .intro { color: var(--lt-c6c6d6, #c6c6d6); max-width: 800px; margin-top: 0.9rem; font-size: 0.95rem; }
        .intro b { color: var(--text); }
        .intro a { color: var(--accent2); }

        /* 手機：一欄，依序 步驟 → 交易資料庫 → IUOI-List → 搜尋樹 → 程式碼 → 結果
           電腦：左欄 步驟／交易資料庫／IUOI-List，右欄 搜尋樹／程式碼／結果 */
        .layout { display: grid; gap: 1rem; margin-top: 1rem; align-items: start; }
        .col { display: contents; }
        .layout .card { min-width: 0; }
        .a-step { order: 1; }
        .a-data { order: 2; }
        .a-lists { order: 3; }
        .a-tree { order: 4; }
        .a-code { order: 5; }
        .a-result { order: 6; }
        @media (min-width: 960px) {
            .layout { grid-template-columns: 1fr 1.05fr; }
            .col { display: grid; gap: 1rem; align-content: start; min-width: 0; }
        }

        .card {
            background: var(--panel);
            border: 1px solid var(--border);
            border-radius: 14px;
            padding: 1rem;
            min-width: 0;
        }
        .card-head { display: flex; justify-content: space-between; align-items: center; gap: 0.3rem 0.6rem; flex-wrap: wrap; margin-bottom: 0.7rem; }
        .card-head h2 { margin: 0; }
        .sub { color: var(--muted); font-size: 0.8rem; }

        button.btn {
            background: var(--panel-2);
            color: var(--text);
            border: 1px solid var(--border);
            border-radius: 8px;
            padding: 0.4rem 0.75rem;
            font-size: 0.88rem;
            cursor: pointer;
            font-family: inherit;
        }
        button.btn:hover:not(:disabled) { border-color: var(--accent2); }
        button.btn:disabled { opacity: 0.4; cursor: default; }
        button.btn.primary { background: var(--accent); border-color: var(--accent); }

        /* ── 參數 ── */
        .params { display: flex; flex-wrap: wrap; gap: 0.4rem 1.1rem; align-items: center; font-size: 0.88rem; }
        .param { display: flex; align-items: center; gap: 0.4rem; }
        .param .val { font: 700 1rem 'Space Mono', monospace; min-width: 2.6em; text-align: center; }
        .stepper { width: 30px; height: 30px; padding: 0 !important; }
        .preset { background: var(--panel-2); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 0.3rem 0.4rem; font: inherit; font-size: 0.85rem; max-width: 100%; }
        .derived { color: var(--muted); font-size: 0.8rem; margin-top: 0.5rem; }
        .derived b { color: var(--text); font-family: 'Space Mono', monospace; }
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
        .explain .ok { color: var(--lt-86efac, #86efac); }
        .explain .no { color: var(--lt-fca5a5, #fca5a5); }
        .phases { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-top: 0.7rem; }
        .phase { flex: 1 1 auto; white-space: nowrap; text-align: center; font: inherit; font-size: 0.75rem; color: var(--muted); background: none; border: 1px solid var(--border); border-radius: 6px; padding: 0.15rem 0.35rem; cursor: pointer; }
        .phase:hover { border-color: var(--accent2); }
        .phase.mine { border-style: dashed; }
        .phase.cur { color: var(--text); border-color: var(--accent); background: var(--lt-7c3aed-15, rgba(124, 58, 237, 0.15)); border-style: solid; }

        /* ── HUOPS-List ── */
        .uls { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: flex-start; min-height: 120px; max-height: 620px; overflow: auto; }
        .uls-empty { color: var(--muted); font-size: 0.85rem; align-self: center; }
        .ul { background: var(--lt-0a0a14, #0a0a14); border: 1px solid var(--border); border-radius: 10px; padding: 0.4rem 0.5rem 0.45rem; min-width: 128px; }
        .ul.res { border-color: var(--accent2); box-shadow: 0 0 0 1px var(--accent2) inset; }
        .ul.focus { border-color: var(--warn); }
        .ul.low { opacity: 0.55; }
        .ul.gone { border-style: dashed; border-color: var(--lt-f87171-60, rgba(248, 113, 113, 0.6)); }
        .ul-h { display: flex; align-items: baseline; gap: 0.35rem; font-size: 0.8rem; margin-bottom: 0.2rem; }
        .ul-h .role { font: 700 0.7rem 'Space Mono', monospace; color: var(--accent2); }
        .ul-h .sp { margin-left: auto; font: 0.68rem 'Space Mono', monospace; color: var(--muted); white-space: nowrap; }
        .ul table { border-collapse: collapse; font: 0.74rem 'Space Mono', monospace; width: 100%; }
        .ul th { color: var(--muted); font-weight: 400; text-align: right; padding: 0 0.3rem; font-size: 0.68rem; }
        .ul th:nth-child(-n+2), .ul td:nth-child(-n+2) { text-align: left; }
        .ul td { padding: 0.05rem 0.3rem; text-align: right; }
        .ul td.b { color: var(--muted); font-size: 0.66rem; }
        .ul tr.bsep td { border-top: 1px dashed var(--lt-2c2c48, #2c2c48); }
        .ul tr.dim td { opacity: 0.3; }
        .ul tr.new td { background: var(--lt-22c55e-18, rgba(34, 197, 94, 0.18)); }
        .ul tr.del td { background: var(--lt-f87171-14, rgba(248, 113, 113, 0.14)); color: var(--lt-fca5a5, #fca5a5); text-decoration: line-through; }
        .ul tr.ex td { background: var(--lt-f59e0b-22, rgba(245, 158, 11, 0.22)); color: var(--lt-fde68a, #fde68a); }
        .ul tr.tp td:nth-child(n+3) { color: var(--lt-c4b5fd, #c4b5fd); font-weight: 700; }
        .ul tr.sum td { border-top: 1px solid var(--border); font-weight: 700; color: var(--accent2); }
        .ul-f { font-size: 0.7rem; color: var(--muted); margin-top: 0.2rem; max-width: 15rem; }
        .ul-f b { font-family: 'Space Mono', monospace; color: var(--text); }
        .ul-f b.ok { color: var(--lt-86efac, #86efac); }
        .ul-f b.no { color: var(--lt-fca5a5, #fca5a5); }
        .op { align-self: center; color: var(--muted); font: 700 1rem 'Space Mono', monospace; }
        .temp { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; margin-top: 0.6rem; font-size: 0.78rem; color: var(--muted); min-height: 1.6rem; }
        .temp .tc { font: 0.72rem 'Space Mono', monospace; color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 0 0.35rem; }
        .temp .tc.up { border-color: var(--good); color: var(--lt-86efac, #86efac); }
        .temp .tc.rd { border-color: var(--warn); color: var(--lt-fde68a, #fde68a); }

        /* ── 搜尋樹 ── */
        .tree { position: relative; max-height: 540px; overflow: auto; background: var(--lt-0a0a14, #0a0a14); border: 1px solid var(--border); border-radius: 10px; padding: 0.5rem 0.6rem; min-height: 140px; }
        .tree-empty { color: var(--muted); font-size: 0.85rem; padding: 1.5rem 0.5rem; text-align: center; }
        .tr, .tr ul { list-style: none; }
        .tr ul { margin-left: 0.6rem; }
        .tr li { position: relative; }
        .tr ul > li { padding-left: 1rem; }
        .tr ul > li::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; border-left: 1.5px solid var(--lt-34345a, #34345a); }
        .tr ul > li:last-child::before { bottom: auto; height: 1.05rem; }
        .tr ul > li::after { content: ''; position: absolute; left: 0; top: 1.05rem; width: 0.85rem; border-top: 1.5px solid var(--lt-34345a, #34345a); }
        .tn {
            display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.1rem 0.5rem;
            padding: 0.15rem 0.5rem; margin: 0.15rem 0; border: 1px solid var(--border); border-radius: 8px;
            background: var(--panel-2); font-size: 0.82rem; max-width: 100%;
        }
        .tn .v { font: 0.72rem 'Space Mono', monospace; color: var(--muted); }
        .tn .v b { color: var(--text); }
        .tn .tag { font-size: 0.72rem; border-radius: 5px; padding: 0 0.35rem; background: var(--lt-23233d, #23233d); color: var(--muted); }
        .tn.root { color: var(--muted); }
        .tn.wait, .tn.built { border-style: dashed; }
        .tn.wait .n { color: var(--muted); }
        .tn.hui { border-color: var(--lt-22c55e-60, rgba(34, 197, 94, 0.6)); }
        .tn.hui .tag { background: var(--lt-22c55e-22, rgba(34, 197, 94, 0.22)); color: var(--lt-86efac, #86efac); }
        .tn.go .tag { background: var(--lt-06b6d4-15, rgba(6, 182, 212, 0.15)); color: var(--lt-67e8f9, #67e8f9); }
        .tn.cut { border-color: var(--lt-f87171-50, rgba(248, 113, 113, 0.5)); }
        .tn.cut .tag { background: var(--lt-f87171-18, rgba(248, 113, 113, 0.18)); color: var(--lt-fca5a5, #fca5a5); }
        .tn.cut .n, .tn.empty .n { text-decoration: line-through; color: var(--muted); }
        .tn.empty { opacity: 0.6; border-style: dashed; }
        .tn.cur { box-shadow: 0 0 0 2px var(--warn); }
        .tn.src { box-shadow: 0 0 0 2px var(--lt-06b6d4-70, rgba(6, 182, 212, 0.7)); }

        /* ── 程式碼 ── */
        .lang { display: flex; gap: 0.25rem; }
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
            max-height: 520px;
            font: 0.78rem/1.7 'Space Mono', ui-monospace, monospace;
        }
        @media (max-width: 600px) { pre.code { font-size: 0.7rem; max-height: 400px; } }
        .code .ln { display: block; padding-right: 0.9rem; white-space: pre; width: max-content; min-width: 100%; }
        .code .ln::before { content: attr(data-n); display: inline-block; width: 2.4em; text-align: right; margin-right: 0.9em; color: var(--lt-4a4a66, #4a4a66); }
        .code .ln.hl { background: var(--line-hl); box-shadow: inset 3px 0 0 var(--accent); }
        .kw { color: var(--lt-c792ea, #c792ea); }
        .fn { color: var(--lt-82aaff, #82aaff); }
        .num { color: var(--lt-f78c6c, #f78c6c); }
        .cm { color: var(--lt-637777, #637777); }
        .str { color: var(--lt-c3e88d, #c3e88d); }
        .ty { color: var(--lt-ffcb6b, #ffcb6b); }
        .downloads { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin-top: 0.7rem; font-size: 0.85rem; color: var(--muted); align-items: center; }
        .downloads a { color: var(--accent2); }
        .downloads code { font: 0.78rem 'Space Mono', monospace; background: var(--panel-2); padding: 0.1rem 0.4rem; border-radius: 4px; color: var(--text); }

        /* ── 結果 ── */
        .wins { display: grid; gap: 0.7rem; }
        .win { border: 1px solid var(--border); border-radius: 10px; padding: 0.5rem 0.6rem; background: var(--lt-0a0a14, #0a0a14); }
        .win.now { border-color: var(--accent); }
        .win-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 0.6rem; font-size: 0.85rem; margin-bottom: 0.35rem; }
        .win-h .wn { font: 700 0.85rem 'Space Mono', monospace; color: var(--accent2); }
        .win-h .rg { color: var(--muted); font-size: 0.78rem; }
        .win-h .bf { margin-left: auto; font-size: 0.74rem; border-radius: 6px; padding: 0 0.4rem; background: var(--lt-23233d, #23233d); color: var(--muted); }
        .win-h .bf.ok { background: var(--lt-22c55e-18, rgba(34, 197, 94, 0.18)); color: var(--lt-86efac, #86efac); }
        .win-h .bf.no { background: var(--lt-f87171-18, rgba(248, 113, 113, 0.18)); color: var(--lt-fca5a5, #fca5a5); }
        .win .items { display: flex; flex-wrap: wrap; gap: 0.35rem; }
        .pat { font-size: 0.82rem; border: 1px solid var(--lt-22c55e-50, rgba(34, 197, 94, 0.5)); border-radius: 7px; padding: 0.12rem 0.5rem; }
        .pat .n { font: 700 0.72rem 'Space Mono', monospace; margin-left: 0.35rem; color: var(--lt-86efac, #86efac); }
        .pat.fresh { box-shadow: 0 0 0 2px var(--warn); }
        .pat.newp { border-color: var(--accent2); }
        .pat.gone { border-style: dashed; border-color: var(--lt-f87171-60, rgba(248, 113, 113, 0.6)); color: var(--muted); }
        .pat.gone .nm { text-decoration: line-through; }
        .pat.gone .n { color: var(--lt-fca5a5, #fca5a5); }
        .empty { color: var(--muted); font-size: 0.85rem; }
        .stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; margin-top: 0.9rem; }
        @media (min-width: 600px) { .stats { grid-template-columns: repeat(4, 1fr); } }
        .stat { background: var(--panel-2); border-radius: 10px; padding: 0.55rem 0.6rem; min-width: 0; }
        .stat .v { font: 700 1.2rem 'Space Mono', monospace; }
        .stat .k { color: var(--muted); font-size: 0.75rem; line-height: 1.35; }

        .notes { margin-top: 1rem; display: grid; gap: 1rem; }
        @media (min-width: 960px) { .notes { grid-template-columns: 1fr 1fr; } .notes .wide { grid-column: 1 / -1; } }
        .notes p, .notes li { color: var(--lt-c6c6d6, #c6c6d6); font-size: 0.92rem; }
        .notes ul { padding-left: 1.2rem; display: grid; gap: 0.3rem; margin-top: 0.5rem; }
        .notes b { color: var(--text); }
        .notes a { color: var(--accent2); overflow-wrap: anywhere; }
        .cite { background: var(--panel-2); border-radius: 10px; padding: 0.6rem 0.8rem; font-size: 0.88rem; color: var(--lt-c6c6d6, #c6c6d6); margin-bottom: 0.6rem; }
        .cite i { color: var(--text); }
        /* ── 交易資料庫（一批一批進來；欄位照目前的總順序排） ── */
        .db { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0 3px; }
        .db th.tid-h { width: 2.3rem; }
        .db th.tu-h { width: 2.4rem; }
        .db th { font-weight: 400; color: var(--muted); font-size: clamp(0.6rem, 3vw, 0.72rem); white-space: nowrap; padding: 0 1px 4px; text-align: center; line-height: 1.25; vertical-align: bottom; }
        .db th .emo { display: block; font-size: 1.15rem; }
        .db th .rk { display: block; font: 700 0.62rem 'Space Mono', monospace; color: var(--accent2); }
        .db th .pf { display: block; font: 700 0.68rem 'Space Mono', monospace; color: var(--lt-fcd34d, #fcd34d); }
        .db th.unseen { opacity: 0.35; }
        .db td { text-align: center; padding: 0; }
        .db td.tid { font: 0.74rem 'Space Mono', monospace; color: var(--muted); text-align: left; padding-left: 0.3rem; }
        .db td.tu { font: 700 0.74rem 'Space Mono', monospace; color: var(--accent2); }
        .db .cell { margin: 0 2px; height: 22px; border-radius: 6px; font: 700 0.74rem/22px 'Space Mono', monospace; color: var(--muted); }
        .db .cell.has { background: var(--panel-2); color: var(--text); }
        .db tr.cur td, .db tr.match td { background: var(--lt-f59e0b-12, rgba(245, 158, 11, 0.12)); }
        .db tr.cur td:first-child, .db tr.match td:first-child { border-radius: 8px 0 0 8px; color: var(--warn); }
        .db tr.cur td:last-child, .db tr.match td:last-child { border-radius: 0 8px 8px 0; }
        .db tr.match .cell.hit { background: var(--lt-f59e0b-30, rgba(245, 158, 11, 0.3)); }
        .db tr.later { opacity: 0.4; }
        .db tr.bh td { font: 700 0.72rem 'Space Mono', monospace; color: var(--accent2); text-align: left; padding: 0.45rem 0.3rem 0.05rem; }
        .db tr.bh td .bn { color: var(--muted); font-family: inherit; font-weight: 400; margin-left: 0.4rem; }
        .db tr.bh.later td { color: var(--muted); }
        .db tr.bh.cur td { background: none; color: var(--warn); }
        .db tfoot td { font: 700 0.72rem 'Space Mono', monospace; color: var(--accent2); padding-top: 0.35rem; border-top: 1px dashed var(--border); }
        .db tfoot td.tid { color: var(--muted); font-weight: 400; }
        .db tfoot td.low { color: var(--bad); }
        .db-note { color: var(--muted); font-size: 0.78rem; margin-top: 0.5rem; }
        .legend { display: flex; flex-wrap: wrap; gap: 0.3rem 0.9rem; font-size: 0.75rem; color: var(--muted); margin-top: 0.55rem; }
        .legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; border: 2px solid; margin-right: 0.3rem; vertical-align: -1px; }

        /* ── DHOPM：交易資料庫的折扣欄、DHO-List 的欄位 ── */
        .db th.w-h { width: 4.1rem; }
        .db td.w { padding: 0 0.15rem 0 0.3rem; }
        .wbar { position: relative; height: 22px; border-radius: 6px; background: var(--lt-0a0a14, #0a0a14); border: 1px solid var(--border); overflow: hidden; }
        .wbar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--lt-06b6d4-15, rgba(6, 182, 212, 0.15)); }
        .wbar b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--lt-7c3aed-50, rgba(124, 58, 237, 0.5)); }
        .wbar span { position: relative; display: block; font: 700 0.68rem/20px 'Space Mono', monospace; text-align: center; color: var(--text); }
        .wbar.fade { opacity: 0.45; }
        .db td.ln { font: 700 0.74rem 'Space Mono', monospace; color: var(--accent2); }
        .ul { min-width: 150px; }
        @media (max-width: 600px) { .ul { min-width: 0; flex: 1 1 135px; } .ul.focus, .ul.lset { flex-grow: 0; } }
        .ul th:nth-child(-n+2), .ul td:nth-child(-n+2) { text-align: right; }
        .ul td.t { color: var(--muted); font-size: 0.66rem; }
        .ul tr.hit td { background: var(--lt-06b6d4-15, rgba(6, 182, 212, 0.15)); }
        .ul tr.miss td { opacity: 0.3; }
        .ul-h .do { font: 700 0.72rem 'Space Mono', monospace; color: var(--accent2); white-space: nowrap; }
        .ul-h .do.zero { color: var(--muted); }
        .ul-h .rk { font: 700 0.66rem 'Space Mono', monospace; color: var(--muted); }
        .ul.lset { min-width: 0; border-style: dashed; }
        .ul.lset tr.kmax td { color: var(--lt-c4b5fd, #c4b5fd); font-weight: 700; }
        .chain { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; margin-top: 0.6rem; font-size: 0.78rem; color: var(--muted); min-height: 1.6rem; }
        .chain .tc { font: 0.72rem 'Space Mono', monospace; color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 0 0.35rem; white-space: nowrap; }
        .chain .tc.up { border-color: var(--good); color: var(--lt-86efac, #86efac); }
        .chain .tc.rd { border-color: var(--warn); color: var(--lt-fde68a, #fde68a); }
        .chain .tc.hop { border-color: var(--accent2); color: var(--lt-67e8f9, #67e8f9); }
        .chain .tc.no { border-style: dashed; color: var(--muted); text-decoration: line-through; }
        .chain .ar { color: var(--muted); font-family: 'Space Mono', monospace; }
        .chain .br { flex-basis: 100%; height: 0; }
        .chain .fx { font: 0.72rem 'Space Mono', monospace; color: var(--text); overflow-wrap: anywhere; }
        .mu { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; font-size: 0.88rem; margin-top: 0.75rem; }
        .paper p { color: var(--lt-c6c6d6, #c6c6d6); font-size: 0.92rem; margin-top: 0.45rem; }
        .paper .cite { font-size: 0.88rem; color: var(--text); border-left: 3px solid var(--accent); padding-left: 0.7rem; background: none; border-radius: 0; }
        .paper .cite a { color: var(--accent2); word-break: break-all; }
        .paper .diff { background: var(--panel-2); border-radius: 10px; padding: 0.6rem 0.8rem; margin-top: 0.6rem; }
        .pat.old { border-style: dashed; border-color: var(--lt-f87171-60, rgba(248, 113, 113, 0.6)); color: var(--muted); }
        .pat.old .n { color: var(--lt-fca5a5, #fca5a5); }
        .win .olds { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.4rem; align-items: center; }
        .win .olds .lb { font-size: 0.74rem; color: var(--muted); }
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
        <a class="back" href="../index.html#research">← RETURN TO PORTFOLIO</a>
        <div class="kicker">RESEARCH DEMO · PAPER · DAMPED WINDOW HIGH OCCUPANCY</div>
        <h1>DHOPM 衰減視窗高佔有率樣式<small>越舊的交易乘越多次折扣：同樣的組合，最近常出現的比很久以前常出現的重要</small></h1>
        <p class="intro">
            <b>佔有率</b>問的是：一個組合在它出現的交易裡<b>佔了幾樣</b>？買 3 樣東西、其中 2 樣是 {咖啡, 麵包}，佔有率就是 2/3。
            它只看件數；<a href="iuoil.html">IUOIL</a>、<a href="sw-huop.html">HUOPS</a> 那兩頁的<b>效益佔有率</b>看的是錢（佔整筆消費的幾成）。
            資料是一直進來的串流，客人的喜好也會變，所以這頁照 2026 年 EAAI 的論文加上<b>衰減視窗</b>：每筆交易乘上折扣 f<sup>TL − TID</sup>，
            TL 是最新一筆的編號，越舊的交易乘越多次 f、越來越輕，但不會像 <a href="sliding-window.html">滑動視窗</a> 那樣突然被整筆丟掉。
            DHOPM 把每個商品記成一條 <b>DHO-List</b>（出現在哪幾筆、那筆多長），新的一批只掃一次接在後面；最新的 TID 一變，所有折扣都變了，
            所以要結果前把 DO 歸零重算，再用帶衰減的上界 <b>DUBO</b> 剪枝、深度優先合併出長樣式。調調看 f：f = 1 就是不衰減。
        </p>

        <div class="layout">
            <div class="col">
                <div class="card a-step">
                    <div class="player">
                        <button class="btn" id="btn-first" title="回到開頭">⏮</button>
                        <button class="btn" id="btn-prev">◀ 上一步</button>
                        <button class="btn primary" id="btn-next">下一步 ▶</button>
                        <button class="btn" id="btn-play">▶ 自動播放</button>
                    </div>
                    <div class="mu">
                        <span>資料</span>
                        <div class="lang" id="ds">
                            <button data-ds="shop" class="active">超商 8 筆分 3 批</button>
                            <button data-ds="paper">論文 Table 1</button>
                        </div>
                    </div>
                    <div class="params" style="margin-top:0.6rem">
                        <div class="param">
                            <span>f 衰減因子</span>
                            <button class="btn stepper" id="f-minus" aria-label="f 減少">−</button>
                            <span class="val" id="f-val">0.90</span>
                            <button class="btn stepper" id="f-plus" aria-label="f 增加">+</button>
                        </div>
                        <div class="param">
                            <span>∂ 支持度比例</span>
                            <button class="btn stepper" id="r-minus" aria-label="∂ 減少">−</button>
                            <span class="val" id="r-val">15%</span>
                            <button class="btn stepper" id="r-plus" aria-label="∂ 增加">+</button>
                        </div>
                    </div>
                    <div class="derived" id="derived"></div>
                    <div class="quiz-bar">
                        <button class="btn quiz-toggle" id="quiz-toggle" aria-pressed="false" title="按下一步之前先猜猜看">🎯 練習模式<span class="sw" aria-hidden="true"></span></button>
                        <span class="quiz-score" id="quiz-score" style="visibility:hidden">答對 0/0</span>
                    </div>
                    <div class="quiz-host" id="quiz-host">
                        <div class="explain" id="explain"></div>
                        <div class="quiz" id="quiz" role="group" aria-label="練習題" hidden></div>
                    </div>
                    <div class="phases" id="phases"></div>
                </div>

                <div class="card a-data">
                    <div class="card-head"><h2>交易資料庫</h2><span class="sub" id="db-sub"></span></div>
                    <table class="db" id="db"></table>
                    <p class="db-note">✓ 是有買，|T| 是這筆買了幾樣。最右邊是這筆交易現在的<b>折扣 f<sup>TL − TID</sup></b>：紫色條越短越不重要，淡藍色是上一次算的（新的一批進來後，舊交易的條會縮短）。淡色的列還沒進來；最下面是到目前為止的支持度。</p>
                </div>

                <div class="card a-lists">
                    <div class="card-head"><h2>DHO-List</h2><span class="sub" id="ul-sub"></span></div>
                    <div class="uls" id="uls"></div>
                    <div class="chain" id="chain"></div>
                    <p class="legend" style="margin-top:0.3rem">每個節點記 DO 和一格一格的 〈TID, TLen〉（TID 由小到大）。折扣、佔有率 × 折扣兩欄是算 DO 時才有的，論文的節點只存 TID 和 TLen；– 表示還沒算。數字顯示到小數第 3 位。</p>
                </div>
            </div>

            <div class="col">
                <div class="card a-tree">
                    <div class="card-head"><h2>搜尋樹（這一次挖）</h2><span class="sub">每往下一層多加一個商品</span></div>
                    <div class="tree" id="tree"></div>
                    <div class="legend">
                        <span><i style="border-color:var(--warn)"></i>這一步</span>
                        <span><i style="border-color:var(--good)"></i>DO ≥ minSup，輸出</span>
                        <span><i style="border-color:var(--bad)"></i>被剪掉（Sup 或 DUBO）</span>
                        <span><i style="border-color:#3a3a5a;border-style:dashed"></i>還沒檢查</span>
                    </div>
                </div>

                <div class="card a-code">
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

                <div class="card a-result">
                    <h2>每次挖的結果</h2>
                    <div class="wins" id="wins"></div>
                    <div class="stats">
                        <div class="stat"><div class="v" id="st-ent">0</div><div class="k">全域 list 的格子（只增不減）</div></div>
                        <div class="stat"><div class="v" id="st-cond">0</div><div class="k">合併出來的條件格子</div></div>
                        <div class="stat"><div class="v" id="st-sup">0</div><div class="k">Sup 不夠、直接跳過</div></div>
                        <div class="stat"><div class="v" id="st-ub">0</div><div class="k">被 DUBO 剪掉的分支</div></div>
                    </div>
                </div>
            </div>
        </div>

        <div class="notes" style="grid-template-columns:minmax(0, 1fr)">
            <div class="card paper">
                <h2>📄 論文</h2>
                <p class="cite">Myungha Cho, Hanju Kim, Hyeonmo Kim, Taewoong Ryu, Chanhee Lee, Heonho Kim, Bay Vo, Jerry Chun-Wei Lin, Unil Yun.
                    <b>Damped window based high occupancy pattern mining with one scanning of data streams.</b>
                    <i>Engineering Applications of Artificial Intelligence</i>, Vol. 174, Article 114511, 2026.
                    DOI：<a href="https://doi.org/10.1016/j.engappai.2026.114511" target="_blank" rel="noopener">10.1016/j.engappai.2026.114511</a></p>
                <p><b>它在解決什麼：</b>高佔有率樣式（一個組合在它出現的交易裡佔了幾樣）已經有增量版的 HOMI，但它把很久以前的交易和剛剛的交易看得一樣重，
                    在資料串流上找出來的常常是「以前很紅、現在沒人買」的組合。DHOPM（Damped High Occupancy Pattern Mining）把衰減視窗跟佔有率結合，論文說這是第一篇。</p>
                <p><b>四個重點：</b>（1）<b>DO</b>（damped occupancy）：每筆交易的佔有率 |X| / |T| 乘上 f<sup>TL − TID</sup> 再加總，≥ minSup = ∂ × 目前筆數 就輸出；
                    （2）<b>DHO-List</b>：每個節點只記 〈TID, TLen〉 和一個 DO 欄位，資料只掃一次，新的一批直接接在後面，商品的支持度順便記著；
                    （3）<b>重建</b>：要結果時 TL 已經變了，舊的 DO 歸零、照新的折扣重算，再照支持度由小到大排；
                    （4）<b>DUBO</b>：把 HEP 的佔有率上界 UBO 加上衰減——交易照長度分組，假設更長的樣式長度是 l<sub>k</sub>，每筆最多佔 l<sub>k</sub> / l<sub>i</sub>、折扣用那組最新的 TID，取最大；
                    Lemma 2 證明任何更長的組合 DO 都不會超過它，所以不夠就整個分支剪掉。合併用兩個指標比對 TID，深度優先。</p>
                <p><b>實驗結果：</b>在 Mushroom、Accidents（稠密）和 Retail、Webview（稀疏），以及加大到一百萬筆的 T10I4D 合成資料上，跟加了衰減的 HOMI-D、HEP-D 比，
                    三個找到的樣式一樣，DHOPM 的執行時間和記憶體都比較好；HEP-D 一層一層產生候選，HOMI-D 沒有 DUBO 這種帶衰減的上界。</p>
                <div class="diff">
                    <p style="margin-top:0"><b>這頁的實作跟論文不一樣的地方：</b>
                        （1）DUBO 的公式（式 7）把折扣寫成 f<sup>TL − T<sub>k</sub></sup> 放在加總外面，但論文 Example 5、6 的算法（也是證明真正需要的）是每一組用自己最新的 TID：Σ n<sub>i</sub> × l<sub>k</sub> / l<sub>i</sub> × f<sup>TL − T<sub>i</sub></sup>，這頁照例子算。
                        （2）演算法 2 寫「NCL 超過一個節點才往下」，可是只有一個節點時那個樣式還是要檢查，這頁改成至少 1 個就往下。
                        （3）支持度一樣時論文沒說怎麼排，這頁照商品第一次出現的先後（論文的例子 E ≺ F、A ≺ C ≺ D 都對得上）。
                        （4）論文讓 0 &lt; f &lt; 1；這頁讓 f 可以調到 1，方便看「不衰減」會差在哪。
                        （5）論文 Example 4 的文字把 0.9 印成 0.98，但數字是用 0.9 算的；Fig. 4 的 DO 是每一項先四捨五入再加，所以 B 是 0.738、這頁直接算是 0.737。</p>
                    <p>切到「論文 Table 1」（f = 0.9、∂ = 15%）對照：DB0 之後的 DO 是 B 0.225、A 0.452、F 0.603、C 0.741、D 0.741、E 0.677，順序 B ≺ A ≺ F ≺ C ≺ D ≺ E（Fig. 3）；
                        DB2 之後是 G 0.333、B 0.737、A 0.855、C 0.711、D 0.756、E 1.048、F 1.255（論文每一項先四捨五入，印成 B 0.738、C 0.712、D 0.757、F 1.256），順序 G ≺ B ≺ A ≺ C ≺ D ≺ E ≺ F（Fig. 4）；minSup = 8 × 15% = 1.2，
                        DUBO(C) = 2.7、CD 的 DO 0.972（論文三項先四捨五入加成 0.971）、DUBO(CD) = 1.542、CE 0.534、CF 0.887、CDE 0.802、CDF 0.656（Example 5、6、Fig. 5），都一樣。</p>
                </div>
                <p><b>跟網站上其他 Demo 的關係：</b>同一個實驗室的 <a href="iuoil.html">IUOIL</a>（增量）和 <a href="sw-huop.html">HUOPS</a>（滑動視窗）算的是<b>效益</b>佔有率，這頁是<b>件數</b>佔有率，list 也就簡單很多（不用存 uo、ruo，只要 TLen）；
                    <a href="sliding-window.html">滑動視窗</a>、<a href="uncertain-sw.html">SWUPA</a> 是「硬切」：視窗外的交易整筆丟掉、權重從 1 直接變 0；衰減視窗是「慢慢淡掉」：每筆都留著，只是越來越輕；
                    垂直的 〈TID, …〉 串列、兩個指標找共同 TID，跟 <a href="eclat.html">Eclat</a> 的 tid-list 是同一個想法。</p>
            </div>
        </div>

        <div class="notes">
            <div class="card">
                <h2>為什麼這樣是對的？</h2>
                <ul>
                    <li><b>DO ≤ Sup：</b>每筆的佔有率 |X| / |T| ≤ 1、折扣 ≤ 1，所以 DO 最多就是出現次數。Sup 都不到 minSup，DO 不可能到，加商品又只會出現得更少，可以直接跳過整個分支。</li>
                    <li><b>DUBO 為什麼能剪：</b>X 的任何延伸 Y 只會出現在有 X 的交易裡。假設 |Y| 落在某一組長度 l<sub>k</sub>（或兩組之間），Y 只能出現在長度 ≥ l<sub>k</sub> 的交易，
                        每筆最多佔 l<sub>k</sub> / l<sub>i</sub>；每筆的折扣也不會超過那組最新一筆的折扣。把每種情況都算一次取最大，就蓋過所有可能的 Y（論文 Lemma 2 的四種情況）。</li>
                    <li><b>佔有率不能直接剪：</b>DO 沒有向下封閉性。{咖啡} 在 {咖啡, 麵包, 牛奶} 只佔 1/3，{咖啡, 麵包, 牛奶} 自己卻佔 3/3，所以 X 本身不夠時，只要上界夠還是要往下找。</li>
                    <li><b>TL 一變就要重算：</b>折扣是 f<sup>TL − TID</sup>，TL 變大，每一筆的指數都變了。這頁的 DB2 例子：同一筆 T1 在 DB0 後是 0.729，DB2 後只剩 0.478。f = 1 時折扣永遠是 1，DO 就是 HOMI 的一般佔有率。</li>
                </ul>
            </div>
            <div class="card">
                <h2>優缺點，以及跟實驗室研究的關係</h2>
                <ul>
                    <li><b>省下的：</b>新的一批只讀它自己；list 只存 〈TID, TLen〉，比效益版的 list 小；DUBO 把衰減算進去，比不帶衰減的 UBO 緊，剪得更多。</li>
                    <li><b>多付的：</b>每次要結果都要把所有節點的 DO 重算、重新排序、重新挖；舊交易永遠留在記憶體裡（只是越來越輕），資料只增不減。</li>
                    <li><b>minSup 沒有衰減：</b>minSup 是 ∂ × 筆數，DO 卻一直在打折，所以資料越多、f 越小，找到的樣式越少（預設資料 DB2 只剩 9 個，不衰減是 12 個）。這是論文的定義，也是可以討論的地方。</li>
                    <li><b>可以想的題目：</b>單一商品的 DO 其實可以「舊的 DO × f<sup>新 TL − 舊 TL</sup> ＋ 新交易的」直接更新，不用歸零；太舊、權重已經接近 0 的 entry 也可以丟掉，記憶體就不會一直長——這些都是衰減視窗常見的改良方向。</li>
                </ul>
            </div>
        </div>
    </div>

    <script>
        /* =========================================================
           DHOPM（衰減視窗上的高佔有率樣式，DHO-List）一步一步看
           網頁裡用 JavaScript 照同樣的流程跑一次，把每一步（含每一層遞迴）記下來；
           右邊的 Java / Python 是可以直接下載執行的版本。
           ========================================================= */
        const CODE = /*CODE_JSON*/null;
        const EPS = 1e-9;   // 小數比大小時的容許誤差（跟 Java / Python 版一樣）

        const DATASETS = {
            /* 網站上同一份 8 筆超商交易，照論文的樣子分成 4 + 2 + 2 筆三批 */
            shop: {
                items: ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片'],
                emoji: { '咖啡': '☕', '麵包': '🍞', '牛奶': '🥛', '飯糰': '🍙', '茶葉蛋': '🥚', '洋芋片': '🥔' },
                batches: [
                    [['咖啡', '麵包', '牛奶'], ['咖啡', '麵包', '茶葉蛋'], ['咖啡', '麵包', '牛奶', '飯糰'], ['麵包', '牛奶', '洋芋片']],
                    [['咖啡', '牛奶', '茶葉蛋'], ['咖啡', '麵包', '牛奶', '茶葉蛋']],
                    [['飯糰', '茶葉蛋', '洋芋片'], ['咖啡', '麵包', '飯糰']]
                ],
                f: 90, r: 15
            },
            /* 論文 Table 1：DB0 = T1–T4、DB1 = T5–T6、DB2 = T7–T8；f = 0.9、∂ = 15% 是論文 Example 3～6 */
            paper: {
                items: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
                emoji: {},
                batches: [
                    ['ACDE', 'AEF', 'BCDE', 'CDF'].map(s => s.split('')),
                    ['BF', 'DEF'].map(s => s.split('')),
                    ['ABCF', 'AEG'].map(s => s.split(''))
                ],
                f: 90, r: 15
            }
        };

        const $ = id => document.getElementById(id);
        let dsKey = 'shop';
        let cfg = null;            // { items, emoji, batches, f（百分之幾）, r（∂，%） }
        let lang = 'java';
        let trace = [];
        let cursor = 0;
        let timer = null;

        /* 跟 Java 的 compareTo、Python 的字串比較同一個順序（依字碼） */
        const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
        const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const plain = set => '{' + set.join(', ') + '}';
        const fmt = set => esc(plain(set));
        const keyOf = items => items.join('|');
        const sortedKey = items => keyOf([...items].sort(cmp));
        const tName = tid => 'T' + tid;
        const dbName = b => 'DB' + b;
        const f2 = x => x.toFixed(2);
        const f3 = x => x.toFixed(3);
        const fTxt = () => (cfg.f / 100).toFixed(2);
        const lastOf = items => items[items.length - 1];
        const sym = i => (cfg.emoji && cfg.emoji[i]) || i;
        const nmOf = i => (cfg.emoji && cfg.emoji[i] ? cfg.emoji[i] : '') + i;
        const lowOf = (sup, n, r) => sup * 100 < n * r;                  // Sup < minSup = n × ∂（整數比，不會有小數誤差）
        const msTxt = n => { const m = n * cfg.r / 100; return Number.isInteger(m) ? String(m) : String(Math.round(m * 100) / 100); };

        /* ---------- DHO-List（跟 Java / Python 的 Node、Entry 一樣） ---------- */
        const newNode = items => ({ items, entries: [], do: 0, doOk: false });

        /* ---------- 照著程式把整個流程跑一次，記下每一步 ---------- */
        function buildTrace(c) {
            const f = c.f / 100, r = c.r, batches = c.batches;
            const steps = [];
            const gl = new Map();               // 全域 DHO-List：商品 -> 節點
            const created = [];                 // 第一次出現的先後
            let listOrder = [];                 // 畫面上 list 的排法（重建後照支持度；新節點接在最後）
            let total = 0, tl = 0, lastTL = null, phase = -1, ranked = false, minSup = 0;
            let wTL = null, wFade = false;      // 資料庫的折扣欄用哪個 TL 算（null = 還沒算）、是不是舊的
            const stats = { entries: 0, cond: 0, cutSup: 0, cutUb: 0 };
            const results = [];
            let tree = [], treeById = new Map(), glSnap = [];
            const W = tid => Math.pow(f, tl - tid);

            const snapGlobal = n => ({ items: n.items, sup: n.entries.length, do: n.do, doOk: n.doOk,
                rows: n.entries.map(e => n.doOk ? [e.tid, e.tlen, W(e.tid), (1 / e.tlen) * W(e.tid)] : [e.tid, e.tlen, null, null]) });
            const snapCond = n => ({ items: n.items, sup: n.entries.length, do: n.do, doOk: true,
                rows: n.entries.map(e => [e.tid, e.tlen, W(e.tid), n.items.length / e.tlen * W(e.tid)]) });
            const takeSnap = () => { glSnap = listOrder.map(i => snapGlobal(gl.get(i))); };
            const addTree = (items, parentId, extra) => {
                const nd = { id: keyOf(items), items, parent: parentId, ...extra };
                tree.push(nd);
                treeById.set(nd.id, nd);
            };
            const push = (kind, extra = {}) => {
                steps.push({
                    kind, phase, n: total, tl, wTL, wFade, minSup, ranked, order: listOrder.slice(), gl: glSnap, stats: { ...stats },
                    results: results.map(x => ({ ...x, pats: x.pats.slice() })),
                    tree: tree.map(x => ({ ...x })), ...extra
                });
                results.forEach(x => x.pats.forEach(p => { p.fresh = false; }));
            };

            /* DUBO：長度一樣的交易併成一組（幾筆、最新的 TID），由短到長；每一組當起點算一次，取最大 */
            const dubo = x => {
                const m = new Map();
                x.entries.forEach(e => {
                    if (!m.has(e.tlen)) m.set(e.tlen, { len: e.tlen, n: 0, last: 0 });
                    const g = m.get(e.tlen);
                    g.n++;
                    g.last = Math.max(g.last, e.tid);
                });
                const ls = [...m.values()].sort((p, q) => p.len - q.len);
                ls.forEach(g => { g.w = Math.pow(f, tl - g.last); });
                let best = 0, kmax = 0;
                const parts = ls.map((g, k) => {
                    let s = 0;
                    for (let i = k; i < ls.length; i++) s += ls[i].n * g.len / ls[i].len * Math.pow(f, tl - ls[i].last);
                    if (s > best) { best = s; kmax = k; }
                    return s;
                });
                return { best, kmax, ls, parts };
            };
            /* 兩個指標同時往後走，找共同的 TID；新節點的 DO 用新樣式的長度重算 */
            const combine = (x, y) => {
                const nc = newNode([...x.items, lastOf(y.items)]);
                nc.doOk = true;
                let a = 0, b = 0, moves = 0;
                while (a < x.entries.length && b < y.entries.length) {
                    const ex = x.entries[a], ey = y.entries[b];
                    moves++;
                    if (ex.tid < ey.tid) a++;
                    else if (ex.tid > ey.tid) b++;
                    else {
                        nc.entries.push({ tid: ex.tid, tlen: ex.tlen });
                        nc.do += nc.items.length / ex.tlen * Math.pow(f, tl - ex.tid);
                        a++; b++;
                    }
                }
                return { nc, moves };
            };

            push('start');
            batches.forEach((batch, b) => {
                // ① 新的一批：（不是第一批的話）先把 DO 歸零，再每筆接到各商品節點的最後面
                phase++;
                if (b > 0) {
                    const before = listOrder.map(i => ({ item: i, do: gl.get(i).do }));
                    gl.forEach(n => { n.do = 0; n.doOk = false; });
                    wTL = lastTL; wFade = true;
                    takeSnap();
                    push('reset', { b, oldTL: lastTL, size: batch.length, before });
                }
                wTL = null; wFade = false;
                batch.forEach((t, k) => {
                    tl++;
                    const fresh = [];
                    t.forEach(item => {
                        if (!gl.has(item)) { gl.set(item, newNode([item])); created.push(item); listOrder.push(item); fresh.push(item); }
                        gl.get(item).entries.push({ tid: tl, tlen: t.length });
                        stats.entries++;
                    });
                    takeSnap();
                    push('tx', { b, tid: tl, items: t.slice(), tlen: t.length, fresh, last: k === batch.length - 1 });
                });
                total += batch.length;
                minSup = total * r / 100;

                // ② 重建：TL 變了，每個節點的 DO 照新的折扣重算，再照支持度由小到大排
                phase++;
                wTL = tl;
                takeSnap();
                const weights = [];
                for (let tid = 1; tid <= tl; tid++) weights.push({ tid, old: lastTL !== null && tid <= lastTL ? Math.pow(f, lastTL - tid) : null, nw: W(tid) });
                push('tl', { b, oldTL: lastTL, weights });
                listOrder.forEach(item => {
                    const n = gl.get(item);
                    n.do = 0;
                    const terms = n.entries.map(e => { const v = (1 / e.tlen) * W(e.tid); n.do += v; return { tid: e.tid, tlen: e.tlen, w: W(e.tid), v }; });
                    n.doOk = true;
                    takeSnap();
                    push('do', { b, item, terms, val: n.do, occ: n.entries.reduce((s, e) => s + 1 / e.tlen, 0), sup: n.entries.length });
                });
                const first = new Map(created.map((i, k) => [i, k]));
                const oldList = listOrder.slice();
                const sup = {};
                created.forEach(i => { sup[i] = gl.get(i).entries.length; });
                listOrder = created.slice().sort((x, y) => sup[x] - sup[y] || first.get(x) - first.get(y));
                ranked = true;
                takeSnap();
                push('sort', { b, sup, oldList, low: listOrder.filter(i => lowOf(sup[i], total, r)) });
                lastTL = tl;

                // ③ 挖：深度優先，Sup、DUBO 剪枝，兩個指標合併出更長的樣式
                phase++;
                tree = [];
                treeById = new Map();
                listOrder.forEach(i => addTree([i], '', { status: 'wait' }));
                const R = { b, n: total, ms: minSup, pats: [], done: false, ok: null, olds: [] };
                results.push(R);
                const search = cl => {
                    for (let k = 0; k < cl.length; k++) {
                        const x = cl[k];
                        const node = treeById.get(keyOf(x.items));
                        const s = x.entries.length;
                        const later = cl.slice(k + 1).map(y => lastOf(y.items));
                        const ck = { sup: s, later, out: false, val: x.do, ub: null, verdict: '' };
                        if (lowOf(s, total, r)) { ck.verdict = 'sup'; stats.cutSup++; }
                        else {
                            if (x.do >= minSup - EPS) { ck.out = true; R.pats.push({ items: x.items, do: x.do, fresh: true }); }
                            ck.ub = dubo(x);
                            if (ck.ub.best < minSup - EPS) { ck.verdict = 'dubo'; if (later.length) stats.cutUb++; }
                            else ck.verdict = 'go';
                        }
                        Object.assign(node, { status: 'done', sup: s, val: x.do, ubv: ck.ub ? ck.ub.best : null, verdict: ck.verdict, out: ck.out, leaf: !later.length });
                        push('check', { b, x: snapCond(x), ...ck, cur: node.id });
                        if (ck.verdict !== 'go' || !later.length) continue;

                        const ncl = [], tries = [];
                        cl.slice(k + 1).forEach(y => {
                            const { nc, moves } = combine(x, y);
                            stats.cond += nc.entries.length;
                            tries.push({ y: lastOf(y.items), ytids: y.entries.map(e => e.tid), common: nc.entries.map(e => e.tid), moves, items: nc.items, do: nc.do });
                            if (nc.entries.length) ncl.push(nc);
                        });
                        ncl.forEach(nd => addTree(nd.items, node.id, { status: 'built', sup: nd.entries.length }));
                        push('extend', { b, x: snapCond(x), news: ncl.map(snapCond), tries, later, cur: node.id, srcs: ncl.map(nd => keyOf(nd.items)) });
                        if (ncl.length) search(ncl);
                    }
                };
                search(listOrder.map(i => gl.get(i)));

                // 跟暴力法對照：把目前讀過的交易、所有組合直接算一遍；再算一次不衰減（f = 1）的
                const bf = brute(c, total, f);
                const mineKeys = new Set(R.pats.map(p => sortedKey(p.items)));
                R.ok = bf.length === R.pats.length && bf.every(p => mineKeys.has(sortedKey(p.items)) &&
                    R.pats.some(q => sortedKey(q.items) === sortedKey(p.items) && Math.abs(q.do - p.do) < 1e-9));
                R.freq = bf.freq;
                R.olds = f < 1 ? brute(c, total, 1).filter(p => !mineKeys.has(sortedKey(p.items))) : [];
                R.done = true;
                takeSnap();
                push('result', { b, idx: results.length - 1 });
            });
            push('end');
            return steps;
        }

        /* 暴力法：只看前 n 筆交易，列舉所有組合，直接算 DO（f = 1 時就是一般的佔有率） */
        function brute(c, n, f) {
            const txs = c.batches.flat().slice(0, n);
            const items = [...new Set(txs.flat())].sort(cmp);
            const ms = n * c.r / 100;
            const out = [];
            let freq = 0;
            for (let m = 1; m < (1 << items.length); m++) {
                const set = items.filter((_, i) => m >> i & 1);
                let sup = 0, d = 0;
                txs.forEach((t, k) => { if (set.every(i => t.includes(i))) { sup++; d += set.length / t.length * Math.pow(f, n - (k + 1)); } });
                if (!sup || lowOf(sup, n, c.r)) continue;
                freq++;
                if (d >= ms - EPS) out.push({ items: set, sup, do: d });
            }
            out.freq = freq;
            return out;
        }

        /* 給測試用：每次挖到的 [樣式, DO] */
        function runAll(c) {
            return buildTrace(c).filter(s => s.kind === 'result').map(s => {
                const x = s.results[s.idx];
                return { n: x.n, ok: x.ok, pats: x.pats.map(p => [p.items, p.do]) };
            });
        }

        /* ---------- 說明文字 ---------- */
        const symList = list => list.map(i => esc(sym(i))).join('、');
        const ordTxt = list => list.map(i => esc(i)).join(' ≺ ');
        const later3 = list => esc(list.length > 4 ? list.slice(0, 4).join('、') + ` 等 ${list.length} 個` : list.join('、'));
        const tidList = list => list.length > 7 ? list.slice(0, 6).map(tName).join('、') + ` … 共 ${list.length} 筆` : list.map(tName).join('、');
        const roundTxt = b => b === 0 ? 'DB0 讀完' : `DB0～${dbName(b)} 讀完`;
        const powTxt = k => `${fTxt()}<sup>${k}</sup>`;
        function termsTxt(terms, len) {
            const shown = terms.slice(0, 5).map(t => `${len}/${t.tlen}×${powTxt(t.tl - t.tid)}`);
            return shown.join(' + ') + (terms.length > 5 ? ` + …（共 ${terms.length} 項）` : '');
        }
        function duboTxt(ub, tl) {
            const g = ub.ls[ub.kmax];
            return ub.ls.slice(ub.kmax).map(h => `${h.n}×${g.len}/${h.len}×${powTxt(tl - h.last)}`).join(' + ');
        }
        function describe(s) {
            const ms = msTxt(s.n);
            switch (s.kind) {
                case 'start': {
                    const t0 = cfg.batches[0][0];
                    const sizes = cfg.batches.map((bt, b) => `${dbName(b)} ${bt.length} 筆`).join('、');
                    return `資料<b>一批一批進來</b>（${sizes}），每批進來都要給一次結果。組合 X 在一筆交易 T 的<b>佔有率</b> O(X, T) = |X| / |T|，只看件數：` +
                        `T1 有 ${t0.length} 樣，{${esc(t0[0])}, ${esc(t0[1])}} 佔 2/${t0.length} = ${f2(2 / t0.length)}。` +
                        `衰減視窗再給每筆交易一個<b>折扣 f<sup>TL − TID</sup></b>（TL 是最新一筆的編號，f = ${fTxt()}），越舊乘越多次 f。` +
                        `<b>DO(X)</b> = 有 X 的每筆「佔有率 × 折扣」加總，≥ minSup = 目前筆數 × ${cfg.r}% 就輸出。` +
                        (cfg.f === 100 ? `現在 f = 1：折扣永遠是 1，等於不衰減。` : '');
                }
                case 'reset': {
                    const nz = s.before.filter(x => x.do > 0).slice(0, 3).map(x => `${esc(x.item)} ${f3(x.do)}`).join('、');
                    return `${dbName(s.b)} 來了 ${s.size} 筆。論文的做法：<b>先把每個節點的 DO 歸零</b>（${nz} … 都變 0）。` +
                        `那些 DO 是用 TL = ${s.oldTL} 的折扣算的；新交易進來後 TL 會變成 ${s.oldTL + s.size}，每筆舊交易的折扣都要再多乘 ${powTxt(s.size)}，舊的 DO 不能直接用。` +
                        `entry（TID、TLen）都留著，<b>舊交易不用重讀</b>。`;
                }
                case 'tx': {
                    let h = `${tName(s.tid)} 進來（${dbName(s.b)}）：${symList(s.items)}，長度 |T| = ${s.tlen}。` +
                        `${s.items.length > 1 ? '這幾個' : '這個'}商品的節點最後面各加一格 <b>〈${s.tid}, ${s.tlen}〉</b>，支持度 +1。`;
                    if (s.fresh.length) h += `${symList(s.fresh)} 第一次出現，開新節點（DO = 0）。`;
                    h += `DO 先不算：要等這一批讀完、知道最新的 TID，才知道每筆的折扣。`;
                    if (s.last) h += `${dbName(s.b)} 讀完了。`;
                    return h;
                }
                case 'tl': {
                    const w1 = s.weights[0];
                    let h = `${roundTxt(s.b)}，共 ${s.n} 筆，最新的 <b>TL = ${s.tl}</b>，minSup = ${s.n} × ${cfg.r}% = <b>${ms}</b>。` +
                        `每筆的折扣 f<sup>TL − TID</sup>：最新的 ${tName(s.tl)} 是 ${powTxt(0)} = 1，最舊的 T1 是 ${powTxt(s.tl - 1)} = ${f3(w1.nw)}。`;
                    if (s.oldTL !== null) h += `上一次 TL = ${s.oldTL}，T1 是 ${f3(w1.old)}；現在每筆舊交易都多乘了 ${powTxt(s.tl - s.oldTL)}（右邊的紫條縮短了）。<b>同一筆交易，越晚看它越輕</b>。`;
                    if (cfg.f === 100) h += `f = 1：折扣永遠是 1，DO 就是一般的佔有率（跟不衰減的 HOMI 一樣）。`;
                    return h + `接下來照這個折扣把每個節點的 DO 重算。`;
                }
                case 'do': {
                    const diff = s.occ - s.val;
                    return `重算 ${esc(nmOf(s.item))} 的 DO：它出現在 ${tidList(s.terms.map(t => t.tid))}，單一商品在每筆的佔有率是 1 / TLen，乘上折扣加起來：` +
                        `${termsTxt(s.terms.map(t => ({ ...t, tl: s.tl })), 1)} = <b>${f3(s.val)}</b>。` +
                        (cfg.f < 100 ? `不打折的話是 ${f3(s.occ)}，折扣讓它少了 ${f3(diff)}${diff > s.occ * 0.3 ? '（它常出現在比較舊的交易）' : ''}。` : '') +
                        (s.val >= s.minSup - EPS ? `已經 ≥ minSup ${ms}。` : `比 minSup ${ms} 小。`);
                }
                case 'sort': {
                    const ord = s.order.map(i => `${esc(i)}(${s.sup[i]})`).join(' ≺ ');
                    let h = `DO 都算好了。照支持度<b>由小到大</b>排（一樣多照第一次出現的先後），括號是出現幾次：${ord}。支持度小的排前面，容易一開始就被剪掉，後面要合併的也少。`;
                    if (s.low.length) h += `${esc(s.low.join('、'))} 的支持度不到 minSup ${ms}，挖的時候會直接跳過，但<b>節點留著</b>：之後的批次可能讓它變夠。`;
                    return h;
                }
                case 'check': {
                    const x = s.x;
                    let t = `檢查 ${fmt(x.items)}：Sup = ${s.sup}`;
                    if (s.verdict === 'sup') return t + ` < minSup ${ms}。每筆的佔有率和折扣都 ≤ 1，DO 不會超過 Sup，所以 DO 不可能夠；加商品只會出現得更少，<b>整個分支跳過</b>。`;
                    t += ` ≥ ${ms}；DO = Σ ${x.items.length}/TLen × 折扣 = <b>${f3(s.val)}</b>` + (s.out ? ` ≥ ${ms}，<b class="ok">輸出</b>。` : ` < ${ms}，本身不夠。`);
                    const ub = s.ub, g = ub.ls[ub.kmax];
                    t += `再算上界 <b>DUBO</b>：有它的交易照長度分成 ${ub.ls.map(h => `${h.len} 樣 ${h.n} 筆`).join('、')}；` +
                        (ub.ls.length > 1 ? `每一組當起點各算一次，最大的是從 ${g.len} 樣那組算起：` : '') + `${duboTxt(ub, s.tl)} = <b>${f3(ub.best)}</b>`;
                    if (s.verdict === 'dubo') return t + ` < ${ms}：<b>${s.later.length ? '再長的組合都不可能夠，整個分支剪掉' : '後面也沒商品了'}</b>。`;
                    if (!s.later.length) return t + ` ≥ ${ms}，可是後面沒有商品可以接，到此為止。`;
                    return t + ` ≥ ${ms}，往下長：後面還有 ${later3(s.later)}。` +
                        (!s.out ? `<b>不能看它本身不夠就丟掉</b>：佔有率沒有向下封閉性，組合變大可能佔得更多。` : '');
                }
                case 'extend': {
                    const x = s.x, ex = s.tries.find(t => t.common.length) || s.tries[0];
                    const drop = s.tries.filter(t => !t.common.length).map(t => t.y);
                    let h = `${fmt(x.items)} 跟排在後面的每個節點合併。兩邊的 entry 都照 TID 由小到大，<b>兩個指標</b>一起往前走：TID 小的那邊往後一格，一樣就是共同的交易。` +
                        `例如 ＋${esc(sym(ex.y))}：${tidList(x.rows.map(r => r[0]))} 對 ${tidList(ex.ytids)}，比了 ${ex.moves} 次，共同的是 ${ex.common.length ? tidList(ex.common) : '（沒有）'}。`;
                    if (ex.common.length) h += `新節點 ${fmt(ex.items)} 的 DO 要用<b>新的長度 ${ex.items.length}</b> 重算：${termsTxt(ex.common.map(tid => ({ tid, tlen: cfg.batches.flat()[tid - 1].length, tl: s.tl })), ex.items.length)} = ${f3(ex.do)}。`;
                    if (drop.length) h += `${symList(drop)} 跟它沒有共同的交易，不放進去。`;
                    return h + `做出 ${s.news.length} 個節點${s.news.length ? '：' + s.news.map(nd => esc(plain(nd.items))).join('、') : ''}。`;
                }
                case 'result': {
                    const x = s.results[s.idx];
                    let t = `第 ${s.idx + 1} 次挖完（${s.idx ? `DB0～${dbName(x.b)}` : 'DB0'}，${x.n} 筆，minSup ${msTxt(x.n)}）：找到 <b>${x.pats.length}</b> 個衰減高佔有率樣式。` +
                        `用暴力法對照（這 ${x.n} 筆的所有組合直接算）：` + (x.ok ? `<b class="ok">一模一樣 ✓</b>。` : `<b class="no">不一致 ✗</b>。`);
                    if (cfg.f === 100) t += `f = 1，跟不衰減一模一樣。`;
                    else if (x.olds.length) t += `如果不衰減（f = 1）還會多 ${x.olds.length} 個：${x.olds.slice(0, 4).map(p => esc(plain(p.items))).join('、')}${x.olds.length > 4 ? ' …' : ''}——它們多半出現在比較舊的交易，打折後就不夠了。`;
                    else t += `不衰減的話結果也一樣。`;
                    if (s.idx < cfg.batches.length - 1) t += `接下來 ${dbName(s.idx + 1)} 進來。`;
                    return t;
                }
                case 'end': {
                    const st = s.stats;
                    return `${cfg.batches.length} 批都處理完，每次都跟暴力法${s.results.every(x => x.ok) ? '<b class="ok">一致</b>' : '<b class="no">有不一致</b>'}。` +
                        `全域 list 一共 ${st.entries} 格（每筆交易每個商品一格，舊的從來不用重讀，但每次都要重算 DO）；合併時做出 ${st.cond} 個條件格子。` +
                        `Sup 不夠跳過 ${st.cutSup} 次，DUBO 剪掉 ${st.cutUb} 個分支。把 f 調小，舊交易掉得更快，結果會越來越偏向最近的交易。`;
                }
            }
            return '';
        }

        const CODE_TAGS = s => {
            switch (s.kind) {
                case 'tx': return ['scan'];
                case 'check': return ['check'].concat(s.out ? ['output'] : [], s.verdict === 'sup' ? [] : ['dubo']);
                case 'end': return ['loop'];
                default: return [s.kind];        // start / reset / tl / do / sort / extend / result
            }
        };

        /* ---------- 交易資料庫 ---------- */
        function drawDB(s) {
            const cols = cfg.items;
            const f = cfg.f / 100;
            // 量高度時不用標「這一步」和「有 X 的交易」（不影響高度），表格才不用每一步重畫
            const curTid = s.kind === 'tx' && !measuringBlocks ? s.tid : -1;
            const fi = measuringBlocks ? null : s.kind === 'check' || s.kind === 'extend' ? s.x.items : s.kind === 'do' ? [s.item] : null;
            const sup = {};
            cfg.batches.flat().slice(0, s.tl).forEach(t => t.forEach(i => { sup[i] = (sup[i] || 0) + 1; }));
            const oldTL = s.kind === 'tl' ? s.oldTL : null;
            let h = '<thead><tr><th class="tid-h"></th>' + cols.map(i => `<th class="${sup[i] ? '' : 'unseen'}"><span class="emo">${esc(sym(i))}</span></th>`).join('') +
                '<th class="tu-h">|T|</th><th class="w-h">折扣</th></tr></thead><tbody>';
            let tid = 0;
            cfg.batches.forEach((bt, b) => {
                const later = tid >= s.tl, cur = b === s.b && ['reset', 'tx', 'tl'].includes(s.kind);
                h += `<tr class="bh${later ? ' later' : ''}${cur ? ' cur' : ''}"><td colspan="${cols.length + 3}">${dbName(b)}<span class="bn">${b === 0 ? '原始資料庫' : '新的一批'} · ${bt.length} 筆${later ? ' · 還沒進來' : ''}</span></td></tr>`;
                bt.forEach(t => {
                    tid++;
                    const lt = tid > s.tl;
                    const match = fi && !lt && fi.every(i => t.includes(i));
                    let w = '';
                    if (!lt && s.wTL !== null && tid <= s.wTL) {
                        const nw = Math.pow(f, s.wTL - tid);
                        const ow = oldTL !== null && tid <= oldTL ? Math.pow(f, oldTL - tid) : null;
                        w = `<div class="wbar${s.wFade ? ' fade' : ''}">${ow !== null ? `<i style="width:${(ow * 100).toFixed(1)}%"></i>` : ''}<b style="width:${(nw * 100).toFixed(1)}%"></b><span>${f3(nw)}</span></div>`;
                    } else if (!lt) w = '<div class="wbar"><span>–</span></div>';
                    h += `<tr class="${lt ? 'later' : ''}${tid === curTid ? ' cur' : ''}${match ? ' match' : ''}"><td class="tid">${tName(tid)}</td>` + cols.map(i =>
                        t.includes(i) ? `<td><div class="cell has${match && fi.includes(i) ? ' hit' : ''}">✓</div></td>` : '<td><div class="cell"></div></td>').join('') +
                        `<td class="ln">${t.length}</td><td class="w">${w}</td></tr>`;
                });
            });
            h += `</tbody><tfoot><tr><td class="tid">sup</td>` + cols.map(i =>
                `<td class="${s.minSup && sup[i] !== undefined && lowOf(sup[i], s.n, cfg.r) && !['reset', 'tx'].includes(s.kind) ? 'low' : ''}">${sup[i] !== undefined ? sup[i] : ''}</td>`).join('') + '<td></td><td></td></tr></tfoot>';
            if (drawDB.last !== h) { $('db').innerHTML = h; drawDB.last = h; }
            $('db-sub').textContent = s.tl ? `讀了 ${s.tl} 筆` + (s.wTL !== null && !s.wFade ? ` · TL = ${s.wTL}` : '') : '';
        }

        /* ---------- DHO-List ---------- */
        function ulBox(n, { role = '', cls = '', hit = null, foot = '', rank = 0, low = false } = {}) {
            const rows = n.rows.map(([tid, tlen, w, v]) => {
                const c = hit ? (hit.has(tid) ? 'hit' : 'miss') : '';
                return `<tr class="${c}"><td>${tid}</td><td class="t">${tlen}</td><td>${w === null ? '–' : f3(w)}</td><td>${v === null ? '–' : f3(v)}</td></tr>`;
            }).join('');
            const nm = n.items.length === 1 ? nmOf(n.items[0]) : plain(n.items);
            return `<div class="ul ${cls}${low ? ' low' : ''}"><div class="ul-h">${role ? `<span class="role">${role}</span>` : ''}${rank ? `<span class="rk">#${rank}</span>` : ''}<span>${esc(nm)}</span>` +
                `<span class="sp">sup ${n.sup}</span></div>` +
                `<table><tr><th>TID</th><th>TLen</th><th>折扣</th><th>×佔有率</th></tr>${rows}` +
                `<tr class="sum"><td colspan="3">DO</td><td>${n.doOk ? f3(n.do) : '0'}</td></tr></table>` +
                (foot ? `<div class="ul-f">${foot}</div>` : '') + '</div>';
        }
        function lsetBox(ub, tl) {
            const rows = ub.ls.map((g, k) => `<tr class="${k === ub.kmax ? 'kmax' : ''}"><td>${g.len}</td><td>${g.n}</td><td>${g.last}</td><td>${f3(g.w)}</td><td>${f3(ub.parts[k])}</td></tr>`).join('');
            return `<div class="ul lset"><div class="ul-h"><span class="role">Lset</span><span>照交易長度分組</span></div>` +
                `<table><tr><th>長度</th><th>筆</th><th>最新</th><th>折扣</th><th>DUBO(X,k)</th></tr>${rows}</table></div>`;
        }
        const chip = (txt, cls = '') => `<span class="tc ${cls}">${txt}</span>`;
        const arrow = '<span class="ar">→</span>';

        function drawLists(s) {
            const sub = $('ul-sub');
            let h = '', ch = '';
            const ranked = s.ranked && !['reset', 'tx'].includes(s.kind);
            const lowSet = new Set(ranked ? s.gl.filter(g => lowOf(g.sup, s.n, cfg.r)).map(g => g.items[0]) : []);
            const globals = (opt = () => ({})) => s.gl.map((g, k) => ulBox(g, { rank: s.kind === 'sort' || ['check', 'extend', 'result', 'end'].includes(s.kind) && ranked ? k + 1 : 0,
                low: lowSet.has(g.items[0]), foot: s.kind === 'sort' && lowSet.has(g.items[0]) ? 'Sup 不夠，但節點留著' : '', ...opt(g) })).join('');
            if (s.kind === 'start') {
                sub.textContent = '';
                h = '<div class="uls-empty">還沒有交易進來，list 是空的。</div>';
            } else if (s.kind === 'reset') {
                sub.textContent = 'DO 歸零';
                h = globals();
                ch = '<span>DO：</span>' + s.before.map(x => chip(`${esc(sym(x.item))} ${f3(x.do)}→0`, 'rd')).join('');
            } else if (s.kind === 'tx') {
                sub.textContent = `${tName(s.tid)} 接在後面`;
                const hit = new Set([s.tid]);
                h = globals(g => (s.items.includes(g.items[0]) ? { hit, cls: 'focus' } : {}));
                ch = `<span>${tName(s.tid)}：</span>` + s.items.map(i => chip(`${esc(sym(i))} 〈${s.tid}, ${s.tlen}〉`, 'up')).join('');
            } else if (s.kind === 'tl') {
                sub.textContent = `TL = ${s.tl}`;
                h = globals();
                ch = '<span>折扣：</span>' + s.weights.map(w => chip(`${tName(w.tid)} ${w.old !== null ? f3(w.old) + '→' : ''}${f3(w.nw)}`, w.old !== null ? 'rd' : 'up')).join('');
            } else if (s.kind === 'do') {
                sub.textContent = `重算 ${s.item} 的 DO`;
                h = globals(g => (g.items[0] === s.item ? { cls: 'focus' } : {}));
                ch = `<span class="fx">DO(${esc(s.item)}) = ${s.terms.map(t => `${f3(t.v)}`).join(' + ')} = ${f3(s.val)}</span>`;
            } else if (s.kind === 'sort') {
                sub.textContent = '照支持度由小到大排';
                h = globals();
                ch = '<span>原本：</span>' + s.oldList.map(i => chip(esc(sym(i)))).join('') + '<span class="br"></span><span>排好：</span>' + s.order.map(i => chip(esc(sym(i)), 'rd')).join('');
            } else if (s.kind === 'check') {
                const x = s.x;
                sub.textContent = `檢查 ${plain(x.items)}`;
                let foot = `Sup <b class="${s.verdict === 'sup' ? 'no' : 'ok'}">${s.sup}</b>（minSup ${msTxt(s.n)}）`;
                if (s.verdict !== 'sup') foot += ` · DO <b class="${s.out ? 'ok' : 'no'}">${f3(s.val)}</b> · DUBO <b class="${s.verdict === 'dubo' ? 'no' : 'ok'}">${f3(s.ub.best)}</b>`;
                h = ulBox(x, { cls: 'focus', foot }) + (s.ub ? lsetBox(s.ub, s.tl) : '');
                if (s.ub) ch = `<span class="fx">DUBO = max(${s.ub.parts.map(f3).join(', ')}) = ${f3(s.ub.best)}</span>`;
            } else if (s.kind === 'extend') {
                sub.textContent = s.news.length ? `合併出 ${s.news.length} 個節點` : '沒有可以接的';
                h = ulBox(s.x, { role: 'X', cls: 'focus' }) + (s.news.length ? '<span class="op">→</span>' + s.news.map(nd => ulBox(nd, { cls: 'res' })).join('') : '');
                ch = s.tries.map(t => chip(`＋${esc(sym(t.y))}：${t.common.length ? t.common.map(tName).join(' ') : '沒有共同的'}`, t.common.length ? 'hop' : 'no')).join('');
            } else {
                sub.textContent = '全域 list（這次重建後）';
                h = globals();
            }
            if (drawLists.last !== h) { $('uls').innerHTML = h; drawLists.last = h; }   // 跟上一步一樣就不重畫
            if (drawLists.lastCh !== ch) { $('chain').innerHTML = ch; drawLists.lastCh = ch; }
        }

        /* ---------- 搜尋樹 ---------- */
        function nodeView(n, s) {
            const last = lastOf(n.items);
            const ms = msTxt(s.n);
            let cls = n.status, tag = '';
            switch (n.status) {
                case 'wait': tag = '待檢查'; break;
                case 'built': tag = `sup ${n.sup}，待檢查`; break;
                case 'done': {
                    const cut = n.verdict === 'sup' ? `✂ Sup ${n.sup} < ${ms}`
                        : n.verdict === 'dubo' && !n.leaf ? `✂ DUBO ${f2(n.ubv)} < ${ms}` : '';
                    if (n.out) { cls = 'hui'; tag = '✓ 輸出' + (cut ? '，' + cut : ''); }
                    else if (cut) { cls = 'cut'; tag = cut; }
                    else if (n.leaf) { cls = 'low'; tag = '不夠，後面也沒商品'; }
                    else { cls = 'go'; tag = '不夠，但 DUBO 夠，往下找'; }
                    break;
                }
            }
            if (measuringBlocks) { /* 外框的光暈不影響高度，量的時候不畫 */ }
            else if (n.id === s.cur) cls += ' cur';
            else if (s.srcs && s.srcs.includes(n.id)) cls += ' src';
            const vals = n.status === 'done' && n.verdict !== 'sup' ? `<span class="v">sup <b>${n.sup}</b> · DO <b>${f2(n.val)}</b></span>` : '';
            return `<div class="tn ${cls}" title="${fmt(n.items)}"><span class="n">${n.items.length > 1 ? '＋' : ''}${esc(nmOf(last))}</span>${vals}<span class="tag">${tag}</span></div>`;
        }
        function drawTree(s) {
            const box = $('tree');
            const mining = ['check', 'extend', 'result'].includes(s.kind) || (s.kind === 'end' && s.tree.length);
            if (!mining) {
                const h = `<div class="tree-empty">${['tl', 'do', 'sort'].includes(s.kind) ? 'DO 重算好、排好順序，就從這裡開始深度優先搜尋。' : '這一批讀完、要結果的時候，這裡會長出這一次的搜尋樹。'}</div>`;
                if (drawTree.last !== h) { box.innerHTML = h; drawTree.last = h; }
                return;
            }
            const kids = {};
            s.tree.forEach(n => { (kids[n.parent] = kids[n.parent] || []).push(n); });
            const li = n => `<li>${nodeView(n, s)}${kids[n.id] ? `<ul>${kids[n.id].map(li).join('')}</ul>` : ''}</li>`;
            const R = s.results[s.results.length - 1];
            const h = `<ul class="tr"><li><div class="tn root">∅ 第 ${s.results.length} 次（${R.n} 筆，minSup ${msTxt(R.n)}）</div><ul>${(kids[''] || []).map(li).join('')}</ul></li></ul>`;
            if (drawTree.last !== h) { box.innerHTML = h; drawTree.last = h; }
            if (measuringBlocks) return;
            // 只捲樹的框，讓這一步的節點留在看得到的地方
            const el = box.querySelector('.tn.cur');
            if (el) {
                const y = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
                if (y < box.scrollTop + 10 || y + el.offsetHeight > box.scrollTop + box.clientHeight - 10) {
                    box.scrollTo({ top: Math.max(0, y - box.clientHeight / 2), behavior: 'smooth' });
                }
            }
        }

        /* ---------- 每次挖的結果 ---------- */
        function patChip(items, txt, cls) {
            const p = document.createElement('span');
            p.className = 'pat ' + cls;
            p.innerHTML = '<span class="nm"></span><span class="n"></span>';
            p.firstChild.textContent = plain(items);
            p.lastChild.textContent = txt;
            return p;
        }
        function winBox(x, k, now) {
            const w = document.createElement('div');
            w.className = 'win' + (now ? ' now' : '');
            w.innerHTML = '<div class="win-h"><span class="wn"></span><span class="rg"></span><span class="bf"></span></div><div class="items"></div>';
            w.querySelector('.wn').textContent = `#${k + 1}`;
            w.querySelector('.rg').textContent = `${k ? 'DB0～' + dbName(x.b) : 'DB0'}（${x.n} 筆，minSup ${msTxt(x.n)}）`;
            const bf = w.querySelector('.bf');
            bf.textContent = x.done ? (x.ok ? '✓ 跟暴力法一致' : '✗ 跟暴力法不同') : '挖掘中…';
            bf.className = 'bf' + (x.done ? (x.ok ? ' ok' : ' no') : '');
            const items = w.querySelector('.items');
            x.pats.forEach(p => items.appendChild(patChip(p.items, 'DO ' + f3(p.do), p.fresh ? 'fresh' : '')));
            if (!items.children.length) items.innerHTML = `<span class="empty">${x.done ? '（沒有）' : '還沒找到'}</span>`;
            if (x.done && x.olds.length) {
                const o = document.createElement('div');
                o.className = 'olds';
                o.innerHTML = '<span class="lb">不衰減（f = 1）才算的：</span>';
                x.olds.forEach(p => o.appendChild(patChip(p.items, 'O ' + f3(p.do), 'old')));
                w.appendChild(o);
            }
            return w;
        }
        function drawResult(s) {
            const box = $('wins');
            // 只重畫內容有變的那一次（大部分步驟只有最後一次在變，或完全沒變）
            const sigs = s.results.map((x, k) => `${x.done}:${x.pats.length}:${x.pats.map(p => p.fresh ? 1 : 0).join('')}:${k === s.results.length - 1 && s.kind !== 'end'}`);
            const emptySig = s.results.length ? '' : 'empty';
            if (drawResult.box !== box.firstChild || drawResult.emptySig !== emptySig) { box.innerHTML = ''; drawResult.sigs = []; }
            drawResult.emptySig = emptySig;
            if (!s.results.length && !box.firstChild) {
                box.innerHTML = '<div class="empty">還沒挖過。每一批讀完、DO 重算好之後挖一次，結果會一個一個列在這裡（小字是 DO）；虛線框是「不衰減才算」的。</div>';
            }
            const old = drawResult.sigs || [];
            const kids = [...box.querySelectorAll(':scope > .win')];
            kids.slice(sigs.length).forEach(el => el.remove());
            sigs.forEach((g, k) => {
                if (old[k] === g && kids[k]) return;
                const el = winBox(s.results[k], k, k === s.results.length - 1 && s.kind !== 'end');
                if (kids[k]) box.replaceChild(el, kids[k]); else box.appendChild(el);
            });
            drawResult.sigs = sigs;
            drawResult.box = box.firstChild;
            $('st-ent').textContent = s.stats.entries;
            $('st-cond').textContent = s.stats.cond;
            $('st-sup').textContent = s.stats.cutSup;
            $('st-ub').textContent = s.stats.cutUb;
        }

        /* ---------- 進度（每一批：讀進來、重算 DO、挖） ---------- */
        function buildPhases() {
            const list = [];
            trace.forEach((s, i) => {
                if (s.phase < 0 || list[s.phase]) return;
                list[s.phase] = { at: i, label: ['reset', 'tx'].includes(s.kind) ? `${dbName(s.b)} 進來` : s.kind === 'tl' ? '重算 DO' : `挖 #${s.b + 1}`, mine: !['reset', 'tx'].includes(s.kind) };
            });
            const box = $('phases');
            box.innerHTML = '';
            list.forEach((p, k) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'phase' + (p.mine ? ' mine' : '');
                b.id = `ph${k}-first`;            // id 結尾是 first：量高度時按下去會先排隊
                b.textContent = p.label;
                b.addEventListener('click', () => { stopAuto(); quizClose(); cursor = p.at; showStep(); });
                box.appendChild(b);
            });
        }
        function renderPhases(s) {
            [...$('phases').children].forEach((b, k) => b.classList.toggle('cur', k === s.phase));
        }

        /* ---------- 程式碼 ---------- */
        const KW = {
            java: new Set('public static final for if return new boolean int long double void class import while else null this continue'.split(' ')),
            py: new Set('def for in if return not and or while import from as True False None class is lambda continue del self'.split(' '))
        };
        function highlight(line) {
            const at = lang === 'java' ? line.indexOf('//') : line.indexOf('#');
            let body = line, comment = '';
            if (at >= 0) { body = line.slice(0, at); comment = line.slice(at); }
            if (lang === 'py' && /^\s*"""/.test(line)) { body = ''; comment = line; }
            if (lang === 'java' && /^\s*\/\*\*/.test(line)) { body = ''; comment = line; }
            const out = body.replace(/("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?(?:e-?\d+)?\b)|([A-Za-z_]\w*)(\s*\()?|([^"\w]+)/g, (m, str, num, word, call) => {
                if (str) return `<span class="str">${esc(str)}</span>`;
                if (num) return `<span class="num">${num}</span>`;
                if (word) {
                    if (KW[lang].has(word)) return `<span class="kw">${word}</span>${call ? esc(call) : ''}`;
                    if (call) return `<span class="fn">${word}</span>${esc(call)}`;
                    if (lang === 'java' && /^[A-Z]/.test(word)) return `<span class="ty">${word}</span>`;
                    return word;
                }
                return esc(m);
            });
            return out + (comment ? `<span class="cm">${esc(comment)}</span>` : '');
        }

        function renderCode(tags) {
            if (measuringBlocks || restoringBlocks) return;   // 量區塊高度時不用畫程式碼（程式碼框高度不會變），量完畫回來時它也沒被動過，省時間
            const pre = $('code');
            pre.innerHTML = CODE[lang].map(([text, t], i) =>
                `<span class="ln${t.some(x => tags.includes(x)) ? ' hl' : ''}" data-n="${i + 1}">${highlight(text) || ' '}</span>`).join('');
            // 只捲程式碼框本身，不捲整個頁面
            const hls = [...pre.querySelectorAll('.ln.hl')];
            if (hls.length) {
                const groups = [];
                hls.forEach(el => {
                    const g = groups[groups.length - 1];
                    if (g && Number(el.dataset.n) === Number(g[g.length - 1].dataset.n) + 1) g.push(el); else groups.push([el]);
                });
                const span = (a, b) => [a.offsetTop, b.offsetTop + b.offsetHeight];
                let [y0, y1] = span(hls[0], hls[hls.length - 1]);
                if (y1 - y0 > pre.clientHeight - 16) {
                    const big = groups.reduce((x, y) => (y.length > x.length ? y : x));
                    [y0, y1] = span(big[0], big[big.length - 1]);
                }
                const target = (y0 + y1) / 2 - pre.clientHeight / 2;
                pre.scrollTo({ top: Math.max(0, Math.min(target, y0 - 8)), behavior: 'smooth' });
            }
            $('downloads').innerHTML = lang === 'java'
                ? '下載 <a href="code/DHOPM.java" download>DHOPM.java</a>　執行 <code>javac DHOPM.java && java DHOPM</code>'
                : '下載 <a href="code/dhopm.py" download>dhopm.py</a>　執行 <code>python3 dhopm.py</code>';
        }

        /* ---------- 顯示某一步 ---------- */
        function showStep() {
            const s = trace[cursor];
            $('explain').innerHTML = `<span class="step-no">步驟 ${cursor + 1} / ${trace.length}</span>${describe(s)}`;
            renderPhases(s);
            drawDB(s);
            drawLists(s);
            drawTree(s);
            drawResult(s);
            renderCode(CODE_TAGS(s));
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

        /* ---------- 參數 ---------- */
        function renderParams() {
            $('f-val').textContent = fTxt();
            $('r-val').textContent = cfg.r + '%';
            $('f-minus').disabled = cfg.f <= 50;
            $('f-plus').disabled = cfg.f >= 100;
            $('r-minus').disabled = cfg.r <= 5;
            $('r-plus').disabled = cfg.r >= 100;
            let n = 0;
            const parts = cfg.batches.map((bt, b) => { n += bt.length; return `${dbName(b)} 後 ${n} 筆 → <b>${msTxt(n)}</b>`; });
            $('derived').innerHTML = `minSup = 筆數 × ∂：${parts.join('　·　')}　·　` +
                (cfg.f === 100 ? 'f = 1：<b>不衰減</b>' : `折扣：前 1 筆 ×<b>${fTxt()}</b>、前 5 筆 ×<b>${f2(Math.pow(cfg.f / 100, 5))}</b>`);
            [...$('ds').children].forEach(x => x.classList.toggle('active', x.dataset.ds === dsKey));
        }
        function setCfg(c) { cfg = c; }
        function loadDataset(k) {
            dsKey = k;
            const d = DATASETS[k];
            setCfg({ items: d.items, emoji: d.emoji, batches: d.batches, f: d.f, r: d.r });
        }

        function rebuild() {
            stopAuto();
            trace = buildTrace(cfg);
            cursor = 0;
            drawResult.box = drawLists.last = drawLists.lastCh = drawTree.last = drawDB.last = null;
            buildPhases();
            renderParams();
            showStep();
            reserveExplainHeight();
        }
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

        /* 小數題：正確答案＋容易搞混的數字，湊滿 4 個、由小到大排（顯示到小數第 2 位） */
        function quizDec(ans, traps, rnd) {
            const seen = new Set([f2(ans)]);
            const vals = [ans];
            traps.forEach(v => { if (vals.length < 4 && isFinite(v) && v >= 0 && !seen.has(f2(v))) { seen.add(f2(v)); vals.push(v); } });
            for (let d = 1; vals.length < 4 && d < 40; d++) {
                quizShuffle([ans + 0.05 * d, ans - 0.05 * d], rnd).forEach(v => { if (vals.length < 4 && v >= 0 && !seen.has(f2(v))) { seen.add(f2(v)); vals.push(v); } });
            }
            vals.sort((p, q) => p - q);
            return { choices: vals.map(f2), answer: vals.indexOf(ans) };
        }

        const CAT = ['輸出，也往下展開', '輸出，但不再往下', '不輸出，但往下展開', '不輸出，也不往下'];
        const RESET = ['歸零，這批讀完再重算', '留著，直接加上新交易的', '把舊交易的 entry 刪掉'];
        /* 第 i 步（s = trace[i]）要出的題目：{ q, choices, answer, why, multi?, ask? } 或 null（ask 只給 quiz_test.py 對答案用） */
        function quizFor(s, i) {
            const rnd = quizRng(i + 1);
            const f = cfg.f / 100, ms = msTxt(s.n);
            switch (s.kind) {
                case 'tx': {
                    if (s.tid % 2 === 0) return null;
                    const it = quizPick(s.items, rnd);
                    const supNow = cfg.batches.flat().slice(0, s.tid).filter(t => t.includes(it)).length;
                    return {
                        q: `${tName(s.tid)}（${s.items.join('、')}）進來。${it} 的節點最後面要加哪一格？`,
                        ...quizOptions([...new Set([`〈${s.tid}, ${s.tlen}〉`, `〈${s.tlen}, ${s.tid}〉`, `〈${s.tid}, ${supNow}〉`, `〈${supNow}, ${s.tlen}〉`,
                            `〈${s.tid}, ${s.tlen + 1}〉`, `〈${s.tid + 1}, ${s.tlen}〉`])].slice(0, 4).map(text => ({ text })), rnd),
                        why: `一格就是 〈TID, TLen〉：這筆是 ${tName(s.tid)}、買了 ${s.tlen} 樣。佔有率和折扣都要等要結果時才算。`,
                        ask: { type: 'entry', tid: s.tid, item: it }
                    };
                }
                case 'reset': return {
                    q: `${dbName(s.b)} 要進來了，TL 會從 ${s.oldTL} 變大。各節點之前算好的 DO 怎麼辦？`,
                    ...quizOptions(RESET.map(text => ({ text })), rnd),
                    why: `DO 裡每一項都是用舊的 TL 打的折，TL 一變全部不對，論文直接歸零、等這批讀完用新的 TL 重算；entry 都留著，舊交易不用重讀。`,
                    ask: { type: 'reset' }
                };
                case 'tl': {
                    const w = s.weights[0];
                    const q = s.oldTL !== null ? `TL 從 ${s.oldTL} 變成 ${s.tl}（f = ${fTxt()}）。T1 的折扣從 ${f3(w.old)} 變成多少？`
                        : `讀完 ${s.tl} 筆，TL = ${s.tl}、f = ${fTxt()}。T1 的折扣 f^(TL − TID) 是多少？`;
                    return {
                        q, ...quizDec(w.nw, [w.old === null ? Math.pow(f, s.tl) : w.old, Math.pow(f, s.tl), 1 - w.nw, f], rnd),
                        why: `${fTxt()}^(${s.tl} − 1) = ${f3(w.nw)}；最新的 ${tName(s.tl)} 是 ${fTxt()}^0 = 1。`,
                        ask: { type: 'weight', n: s.n, tid: 1 }
                    };
                }
                case 'do': {
                    if (i % 2) return null;
                    return {
                        q: `${s.item} 出現在 ${s.terms.map(t => `${tName(t.tid)}（${t.tlen} 樣）`).join('、')}，TL = ${s.tl}。DO(${s.item}) 是多少？`,
                        ...quizDec(s.val, [s.occ, s.sup, s.terms.reduce((acc, t) => acc + Math.pow(f, s.tl - t.tid), 0)], rnd),
                        why: `每筆 1/TLen × ${fTxt()}^(TL − TID) 加起來 = ${f3(s.val)}；不打折是 ${f3(s.occ)}，次數是 ${s.sup}。`,
                        ask: { type: 'do', n: s.n, items: [s.item] }
                    };
                }
                case 'sort': {
                    const o = s.order;
                    if (o.length < 2) return null;
                    return {
                        q: `照支持度由小到大排（一樣多照第一次出現的先後），排第一個的是哪個？`,
                        ...quizOptions([{ text: o[0] }, { text: o[o.length - 1] }, { text: o[1] }, { text: s.oldList[0] }, { text: o[2] }].filter(x => x.text !== undefined).filter((x, k, arr) => arr.findIndex(y => y.text === x.text) === k).slice(0, 4), rnd),
                        why: `${o[0]} 只出現 ${s.sup[o[0]]} 次${o.length > 1 && s.sup[o[1]] === s.sup[o[0]] ? `，跟 ${o[1]} 一樣多但比較早出現` : '，最少'}；最多的 ${o[o.length - 1]}（${s.sup[o[o.length - 1]]} 次）排最後。`,
                        ask: { type: 'first', n: s.n }
                    };
                }
                case 'check': {
                    if (s.verdict === 'sup' && i % 2) return null;      // Sup 不夠的很多，隔一個問一次
                    const more = s.verdict === 'go' && s.later.length > 0;
                    const nums = s.verdict === 'sup' ? `Sup ${s.sup}（minSup ${ms}）` : `Sup ${s.sup}、DO ${f3(s.val)}、DUBO ${f3(s.ub.best)}（minSup ${ms}）`;
                    return {
                        q: `${plain(s.x.items)}：${nums}，` + (s.later.length ? `後面還有 ${s.later.join('、')}。` : '後面沒有商品了。') + '接下來？',
                        choices: CAT,
                        answer: (s.out ? 0 : 2) + (more ? 0 : 1),
                        why: s.verdict === 'sup' ? `Sup ${s.sup} < ${ms}：DO ≤ Sup，自己不夠，加商品只會更少，整個跳過。`
                            : (s.out ? `DO ${f3(s.val)} ≥ ${ms}，輸出；` : `DO ${f3(s.val)} < ${ms}，不輸出；`) +
                            (!s.later.length ? '後面沒有商品，到此為止。'
                                : s.verdict === 'dubo' ? `DUBO ${f3(s.ub.best)} < ${ms}，更長的都不可能，剪掉。`
                                : `DUBO ${f3(s.ub.best)} ≥ ${ms}，往下展開。`),
                        ask: { type: 'check', n: s.n, items: s.x.items }
                    };
                }
                case 'extend': {
                    if (!s.news.length) return null;
                    if (rnd() < 0.3) {
                        const tot = s.news.length;
                        return {
                            q: `${plain(s.x.items)} 跟後面的 ${s.later.length} 個節點（${s.later.join('、')}）一一合併，會留下幾個新節點？`,
                            ...quizNums(tot, 1, Math.max(tot + 2, s.later.length, 4), rnd, [s.later.length, s.x.rows.length]),
                            why: `有共同 TID 的才留下：${s.news.map(nd => lastOf(nd.items)).join('、')}，一共 ${tot} 個。`,
                            ask: { type: 'nlists', n: s.n, items: s.x.items }
                        };
                    }
                    const nd = quizPick(s.news, rnd);
                    const L = nd.items.length;
                    const rows = nd.rows;
                    return {
                        q: `${plain(nd.items)} 出現在 ${rows.map(r => `${tName(r[0])}（${r[1]} 樣）`).join('、')}，TL = ${s.tl}、f = ${fTxt()}。它的 DO 是多少？`,
                        ...quizDec(nd.do, [rows.reduce((acc, r) => acc + (L - 1) / r[1] * r[2], 0), rows.reduce((acc, r) => acc + L / r[1], 0), rows.reduce((acc, r) => acc + 1 / r[1] * r[2], 0)], rnd),
                        why: `長度變成 ${L}，每筆是 ${L}/TLen × 折扣：${rows.map(r => f3(r[3])).join(' + ')} = ${f3(nd.do)}（不能沿用 ${plain(s.x.items)} 的長度 ${L - 1}）。`,
                        ask: { type: 'do', n: s.n, items: nd.items }
                    };
                }
                case 'result': {
                    const x = s.results[s.idx];
                    const prev = s.idx ? s.results[s.idx - 1].pats.length : -1;
                    return {
                        q: `第 ${s.idx + 1} 次挖完（${x.n} 筆，minSup ${msTxt(x.n)}），一共有幾個衰減高佔有率樣式？`,
                        ...quizNums(x.pats.length, 0, Math.max(x.freq, x.pats.length + 3), rnd, [x.pats.length + x.olds.length, x.freq, prev]),
                        why: `綠框的 ${x.pats.length} 個` + (x.olds.length ? `；不衰減的話是 ${x.pats.length + x.olds.length} 個，有 ${x.olds.length} 個打折後不夠。` : '。'),
                        ask: { type: 'count', n: x.n }
                    };
                }
            }
            return null;
        }
        function step(dir) {
            if (quizGate(dir)) return false;   // 練習模式：下一步有題目時先答題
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
            timer = setInterval(() => { if (!step(1)) stopAuto(); }, 1700);
        });
        document.addEventListener('keydown', e => {
            if (e.target.closest && e.target.closest('select, input, textarea')) return;
            if (e.key === 'ArrowRight') { stopAuto(); step(1); }
            if (e.key === 'ArrowLeft') { stopAuto(); step(-1); }
        });
        const bump = (k, d) => () => { cfg[k] += d; rebuild(); };
        $('f-minus').addEventListener('click', bump('f', -5));
        $('f-plus').addEventListener('click', bump('f', 5));
        $('r-minus').addEventListener('click', bump('r', -5));
        $('r-plus').addEventListener('click', bump('r', 5));
        $('ds').addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b || b.dataset.ds === dsKey) return;
            loadDataset(b.dataset.ds);
            rebuild();
        });
        $('lang').addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            lang = b.dataset.lang;
            [...$('lang').children].forEach(x => x.classList.toggle('active', x === b));
            renderCode(CODE_TAGS(trace[cursor]));
        });
        let resizeTimer = null;
        window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(reserveExplainHeight, 150); });

        loadDataset('shop');
        rebuild();
    </script>
</body>

</html>

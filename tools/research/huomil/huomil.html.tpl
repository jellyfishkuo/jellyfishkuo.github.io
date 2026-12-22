<!DOCTYPE html>
<html lang="zh-TW">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/svg+xml" href="../assets/icons/huomil.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="../assets/icons/huomil-32.png">
    <link rel="apple-touch-icon" href="../assets/icons/huomil-180.png">
    <title>HUOMIL 高效益佔有率樣式</title>
    <meta name="description" content="一步一步看 HUOMIL（IEEE Access 2023）怎麼找高效益佔有率樣式：掃兩次資料庫建出 GUO-IL，每一格用 N.Item、N.Idx 指到同一筆交易的下一個商品；挖的時候照著索引跳出 CUO-IL，不用兩個串列逐筆比對交易，再用支持度、lubuo、ubuo 三招剪枝。">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="果汁龍的網站">
    <meta property="og:locale" content="zh_TW">
    <meta property="og:title" content="HUOMIL 高效益佔有率樣式">
    <meta property="og:description" content="一步一步看 HUOMIL（IEEE Access 2023）怎麼找高效益佔有率樣式：掃兩次資料庫建出 GUO-IL，每一格用 N.Item、N.Idx 指到同一筆交易的下一個商品；挖的時候照著索引跳出 CUO-IL，不用兩個串列逐筆比對交易，再用支持度、lubuo、ubuo 三招剪枝。">
    <meta property="og:url" content="https://jellyfishkuo.github.io/research/huomil.html">
    <meta property="og:image" content="https://jellyfishkuo.github.io/assets/og/research-huomil.jpg">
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

        /* 手機：一欄，依序 步驟 → 交易資料庫 → GUO-IL／CUO-IL → 搜尋樹 → 程式碼 → 結果
           電腦：左欄 步驟／交易資料庫／GUO-IL，右欄 搜尋樹／程式碼／結果 */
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
        /* ── HUOMIL 自己的：GUO-IL／CUO-IL 表格、base-list、刪掉的商品、比對次數 ── */
        .ul th:nth-child(-n+2), .ul td:nth-child(-n+2) { text-align: right; }
        .ul td.ix { color: var(--muted); font-size: 0.66rem; }
        .ul td.t { color: var(--muted); font-size: 0.66rem; text-align: left; }
        .ul td.nid { text-align: center; padding: 0 0.15rem; }
        .ul td.nidx { text-align: center; }
        .ul tr.hop td { background: var(--lt-06b6d4-15, rgba(6, 182, 212, 0.15)); }
        .ul tr.hop td.nid, .ul tr.hop td.nidx { color: var(--lt-67e8f9, #67e8f9); font-weight: 700; }
        .ul.base { border-style: dashed; }
        .ul-h .rk { font: 700 0.66rem 'Space Mono', monospace; color: var(--muted); }
        .chain { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; margin-top: 0.6rem; font-size: 0.78rem; color: var(--muted); min-height: 1.6rem; }
        .chain .tc { font: 0.72rem 'Space Mono', monospace; color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 0 0.35rem; white-space: nowrap; }
        .chain .tc.up { border-color: var(--good); color: var(--lt-86efac, #86efac); }
        .chain .tc.rd { border-color: var(--warn); color: var(--lt-fde68a, #fde68a); }
        .chain .tc.hop { border-color: var(--accent2); color: var(--lt-67e8f9, #67e8f9); }
        .chain .ar { color: var(--muted); font-family: 'Space Mono', monospace; }
        .chain .br { flex-basis: 100%; height: 0; }
        .mu { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; font-size: 0.88rem; margin-top: 0.75rem; }
        .db th.cut { opacity: 0.4; }
        .db th.cut .emo { text-decoration: line-through; }
        .db td.cutc { opacity: 0.35; }
        .db td.cutc .cell.has { text-decoration: line-through; }
        .cmp { display: grid; gap: 0.45rem; margin-top: 0.9rem; }
        .cmp-row { display: grid; grid-template-columns: minmax(0, 8.5rem) minmax(0, 1fr) 3.4rem; align-items: center; gap: 0.5rem; font-size: 0.78rem; color: var(--muted); }
        .cmp-row .bar { height: 12px; border-radius: 6px; background: var(--panel-2); overflow: hidden; }
        .cmp-row .bar i { display: block; height: 100%; width: 0; background: var(--accent2); transition: width 0.2s; }
        .cmp-row.list .bar i { background: var(--bad); }
        .cmp-row .cv { font: 700 0.85rem 'Space Mono', monospace; color: var(--text); text-align: right; }
        .cmp-note { color: var(--muted); font-size: 0.75rem; }
        .paper p { color: var(--lt-c6c6d6, #c6c6d6); font-size: 0.92rem; margin-top: 0.45rem; }
        .paper .cite { font-size: 0.88rem; color: var(--text); border-left: 3px solid var(--accent); padding-left: 0.7rem; background: none; border-radius: 0; }
        .paper .cite a { color: var(--accent2); word-break: break-all; }
        .paper .diff { background: var(--panel-2); border-radius: 10px; padding: 0.6rem 0.8rem; margin-top: 0.6rem; }
    </style>
    <link rel="stylesheet" href="../assets/theme.css">
</head>

<body>
    <div class="wrap">
        <a class="back" href="../index.html#research">回果汁龍首頁</a>
        <div class="kicker">RESEARCH DEMO · PAPER · HIGH UTILITY OCCUPANCY</div>
        <h1>HUOMIL 高效益佔有率樣式<small>每一格記住「同一筆交易的下一個商品在哪」，挖的時候照著索引跳，不用兩個串列逐筆對交易</small></h1>
        <p class="intro">
            <b>效益佔有率</b>問的是：一個組合在它出現的那幾筆交易裡，<b>平均佔了整筆消費的幾成</b>？每筆算 u(X, T) / TU(T)，再把有它的交易平均起來。
            跟<a href="apriori.html">頻繁樣式</a>只數「出現幾次」不同，它還要問「出現的時候是不是主角」。這頁照 2023 年 IEEE Access 的論文，
            看 <b>HUOMIL</b> 怎麼在一個固定的資料庫上找：掃兩次資料庫建出每個商品的 <b>GUO-IL</b>，每一格多記 <b>N.Item</b>（同一筆交易的下一個商品）和 <b>N.Idx</b>（它在那個商品串列的第幾格）；
            挖的時候從一格出發照著索引一路跳，就把這筆交易裡所有「再多一個商品」的格子做出來（<b>CUO-IL</b>），
            不用像 <a href="high-utility.html">HUI-Miner 的 utility list</a> 那樣拿兩個串列逐筆找相同的交易。右下角有兩種做法的<b>比對次數</b>。
            資料一批一批進來的版本是 <a href="iuoil.html">IUOIL</a>。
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
                            <button data-ds="shop" class="active">超商 8 筆</button>
                            <button data-ds="paper">論文 Fig. 1</button>
                        </div>
                    </div>
                    <div class="params" style="margin-top:0.6rem">
                        <div class="param">
                            <span>γ 最小支持度</span>
                            <button class="btn stepper" id="g-minus" aria-label="γ 減少">−</button>
                            <span class="val" id="g-val">30%</span>
                            <button class="btn stepper" id="g-plus" aria-label="γ 增加">+</button>
                        </div>
                        <div class="param">
                            <span>δ 最小佔有率</span>
                            <button class="btn stepper" id="d-minus" aria-label="δ 減少">−</button>
                            <span class="val" id="d-val">50%</span>
                            <button class="btn stepper" id="d-plus" aria-label="δ 增加">+</button>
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
                    <p class="db-note">格子裡是購買數量，商品下面是單位利潤；TU 是這筆的總效益（<b>刪掉的商品也算在內</b>）。排好順序之後欄位照總順序排（#1 排最前面），劃掉的是支持度不夠、刪掉的商品。最下面是支持度。</p>
                </div>

                <div class="card a-lists">
                    <div class="card-head"><h2>GUO-IL／CUO-IL</h2><span class="sub" id="ul-sub"></span></div>
                    <div class="uls" id="uls"></div>
                    <div class="chain" id="chain"></div>
                    <p class="legend" style="margin-top:0.3rem">每個串列一格一格照交易的順序排，# 是第幾格；N.Item、N.Idx 指到同一筆交易的下一格（^ 表示後面沒有了）。T 欄只是方便對照，演算法不靠它。最下面一列是 sumUO、sumRUO。</p>
                </div>
            </div>

            <div class="col">
                <div class="card a-tree">
                    <div class="card-head"><h2>搜尋樹</h2><span class="sub">每往下一層多加一個商品</span></div>
                    <div class="tree" id="tree"></div>
                    <div class="legend">
                        <span><i style="border-color:var(--warn)"></i>這一步</span>
                        <span><i style="border-color:var(--good)"></i>高效益佔有率，輸出</span>
                        <span><i style="border-color:var(--bad)"></i>被剪掉（後面寫哪一招）</span>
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
                    <h2>結果與比對次數</h2>
                    <div class="win" id="win"></div>
                    <div class="cmp">
                        <div class="cmp-row"><span>HUOMIL 照索引跳</span><div class="bar"><i id="bar-hop"></i></div><span class="cv" id="cv-hop">0</span></div>
                        <div class="cmp-row list"><span>兩個串列逐筆對 tid</span><div class="bar"><i id="bar-cmp"></i></div><span class="cv" id="cv-cmp">0</span></div>
                        <div class="cmp-note" id="cmp-note">做出同樣的 CUO-IL：上面是照索引跳了幾格（每一步都做出一格有用的格子），下面是 HUI-Miner 式拿 X 跟後面每個串列兩邊對交易編號要比幾次。</div>
                    </div>
                    <div class="stats">
                        <div class="stat"><div class="v" id="st-guo">0</div><div class="k">GUO-IL 的格子（第 2 次掃描建的）</div></div>
                        <div class="stat"><div class="v" id="st-cuo">0</div><div class="k">照索引跳出來的 CUO-IL 格子</div></div>
                        <div class="stat"><div class="v" id="st-sup">0</div><div class="k">① 支持度不夠、跳過</div></div>
                        <div class="stat"><div class="v" id="st-ub">0 / 0</div><div class="k">被 ② lubuo / ③ ubuo 剪掉的分支</div></div>
                    </div>
                </div>
            </div>
        </div>

        <div class="notes" style="grid-template-columns:minmax(0, 1fr)">
            <div class="card paper">
                <h2>📄 論文</h2>
                <p class="cite">Hyeonmo Kim, Taewoong Ryu, Chanhee Lee, Sinyoung Kim, Bay Vo, Jerry Chun-Wei Lin, Unil Yun.
                    <b>Efficient Method for Mining High Utility Occupancy Patterns Based on Indexed List Structure.</b>
                    <i>IEEE Access</i>, Vol. 11, pp. 43140–43158, 2023.
                    DOI：<a href="https://doi.org/10.1109/ACCESS.2023.3271864" target="_blank" rel="noopener">10.1109/ACCESS.2023.3271864</a></p>
                <p><b>它在解決什麼：</b>高效益佔有率樣式要同時滿足「夠常出現」（支持度）和「出現時佔整筆消費夠多」（效益佔有率）。之前的 OCEAN、HUOPM 都用一般的 list（每格 〈tid, uo, ruo〉），
                    組合兩個樣式時要拿兩個 list 逐筆找相同的交易；交易一多、樣式一長，這種比對就很花時間。HUOMIL（High Utility Occupancy pattern Mining with Indexed List）是第一篇把 <b>indexed list</b> 用在效益佔有率上的方法。</p>
                <p><b>四個重點：</b>（1）<b>GUO-IL</b>：每個商品一個串列，每格是 〈N.Item, uo, ruo, N.Idx〉 的四元組，另外記 sumUO、sumRUO；
                    第 1 次掃描數支持度、刪掉不夠的商品、照支持度由小到大排，第 2 次掃描把每筆交易<b>倒著掃</b>，ruo 和「下一格在第幾格」掃到的時候就已經知道（Fig. 5、6）；
                    （2）<b>CUO-IL</b>：挖的時候從 X 的一格出發，照 N.Item、N.Idx 一路跳到 ^，碰到的每個商品 y 都在 X∪{y} 的 CUO-IL 加一格，一次做出所有更長一個的樣式，只碰<b>真的連在一起</b>的格子（Lemma 2）；
                    （3）<b>base-list</b>：k ≥ 3 時兩格的 uo 都含有共同前綴，要扣掉一次，所以每一層另外存「前綴在這筆的 uo」（Fig. 7、8）；
                    （4）<b>三招剪枝</b>依序是支持度、lubuo（(sumUO + sumRUO) ÷ ⌈minSup⌉，直接用串列記好的兩個總和，幾乎不用算）、ubuo（uo + ruo 最大的 ⌈minSup⌉ 格平均，比較緊但要排序），Lemma 1 證明 lubuo ≥ ubuo，所以先用便宜的。</p>
                <p><b>實驗結果：</b>Mushroom、Accidents（稠密）和 Kosarak、Retail（稀疏）上跟 OCEAN、HUOPM 比，HUOMIL 的執行時間和記憶體都最好（例如 Mushroom 在 γ = 12% 時大約快 2～3 個數量級、Accidents 記憶體約一半）；
                    T10I4D 合成資料從 20 萬筆加到 100 萬筆時也長得最慢（100 萬筆時比 HUOPM 快約 13 倍）。論文自己提到的限制是要掃兩次資料庫，不適合資料一直進來的情況——這正是同實驗室後來的 <a href="iuoil.html">IUOIL</a> 要解決的。</p>
                <div class="diff">
                    <p style="margin-top:0"><b>這頁的實作跟論文不一樣的地方：</b>
                        （1）演算法 3 第 18 行說要「找到 base-list 裡對應的格子 pe」，但沒寫怎麼找；這頁在 CUO-IL 的每一格多記一個「對應 base-list 第幾格」。
                        （2）演算法 3 把 CUO<sub>k+1</sub> 放在迴圈外面初始化，照字面會把不同前綴做出來的串列混在一起；這頁照文字說明和 Fig. 7、8，每個前綴各自做一組。
                        （3）演算法 3 第 20 行寫 ne.ruo ← e.ruo，但文字和 Fig. 7 都是抄「跳到的那一格」（ce）的 ruo，這頁照 Fig. 7。
                        （4）支持度一樣時論文沒說怎麼排，這頁照商品名稱（論文的例子 A ≺ G、D ≺ F 都對得上）。
                        （5）每一格多存交易編號 T，只拿來畫表格和對照，演算法本身沒有用到。</p>
                    <p><b>論文範例的數字：</b>Fig. 7 的文字寫兩個門檻是「2 和 0.65」，可是 Fig. 4～6 把 E（出現 2 次）刪掉、lubuo 也寫成除以 3，所以 minSup 其實是 3；這頁的「論文 Fig. 1」預設 γ = 30%（10 筆 × 30% = 3）、δ = 65%。
                        Fig. 7 說 uo({A}) = 1.4526 / 3 = 0.4842「所以是高效益佔有率樣式」，但 0.4842 &lt; 0.65，照定義不是，這頁照定義算。
                        對照：順序 A ≺ G ≺ D ≺ F ≺ C ≺ B、每個 GUO-IL 的每一格都跟 Fig. 5、6 一樣（論文的小數是直接截斷到第 4 位，例如 0.5384、0.4285，這頁四捨五入成 0.5385、0.4286；sumUO 也因此差在最後一位）；
                        A 往下長時做出的 {A, F}、{A, C}、{A, B} 和 base-list（C 1、F 1、C 3）跟 Fig. 7 一樣，{A, F} 只出現 1 次被支持度剪掉；
                        {A, C} 往下長的 {A, C, B} 兩格都是 0.5385 + 0.9231 − 0.4615 = 1.0000，base-list 是 B 1、B 2（Fig. 8），不過它只出現 2 次，minSup = 3 時會被支持度剪掉（把 γ 調成 20% 就會輸出）。
                        Section III-A 的 ubuo({B}) = 1 是用字母順序算的例子，跟這裡的總順序不同。最後找到 {A, C} 0.6775（Definition 6 的例子）和 {D, B} 0.8429。</p>
                </div>
                <p><b>跟網站上其他 Demo 的關係：</b>同一個實驗室的 <a href="iuoil.html">IUOIL</a> 是它的<b>增量版</b>（一樣是 indexed list，新的一批接在後面、要結果時重排重接，不用重掃舊資料），
                    <a href="sw-huop.html">HUOPS</a> 是同一個指標的<b>滑動視窗</b>版；uo、ruo、sumUO + sumRUO 的上界、「扣掉共同前綴」的合併，都是 <a href="high-utility.html">HUI-Miner 的 utility list</a>（iutil、rutil）換成比例的版本，
                    差別只在 HUI-Miner 組合時要兩個串列逐筆對交易編號，這頁照索引跳；<a href="dhopm.html">DHOPM</a> 看的是<b>件數</b>佔有率（|X| / |T|）。</p>
            </div>
        </div>

        <div class="notes">
            <div class="card">
                <h2>為什麼這樣是對的？</h2>
                <ul>
                    <li><b>照著索引跳 = 只看同一筆交易：</b>一格的 N.Item、N.Idx 一定指到<b>同一筆交易</b>、排在後面的下一個商品。從 X 的某一格一路跳到 ^，碰到的就是這筆交易裡排在 X 後面的所有商品，
                        所以每個 X∪{y} 的格子都對應到「同時有 X 和 y 的交易」，不多不少，不用拿交易編號去對。</li>
                    <li><b>為什麼要扣 base-list：</b>{A, C} 的一格是 uo(A) + uo(C)，{A, B} 的一格是 uo(A) + uo(B)；兩個加起來 A 算了兩次，扣掉前綴 {A} 在這筆的 uo 才是 uo(A, C, B)。第一層沒有前綴，直接相加。</li>
                    <li><b>刪掉支持度不夠的商品不會漏：</b>支持度有向下封閉性，一個商品出現不到 minSup 次，有它的組合只會更少（這是靜態資料庫才能放心刪；<a href="iuoil.html">增量版</a>就不能刪，之後可能變夠）。</li>
                    <li><b>lubuo、ubuo 為什麼能剪：</b>X 的任何延伸 Y，在每筆交易裡的佔有率最多是 X 的 uo + ruo（後面的商品全加進來）；Y 要能輸出至少要出現 ⌈minSup⌉ 次，平均最大的情況就是挑 uo + ruo 最大的 ⌈minSup⌉ 筆（ubuo），
                        把全部加起來再除也一樣不會比較小（lubuo ≥ ubuo）。佔有率本身沒有向下封閉性，所以只能用上界剪，本身不夠也要往下看。</li>
                </ul>
            </div>
            <div class="card">
                <h2>優缺點，以及跟實驗室研究的關係</h2>
                <ul>
                    <li><b>省下的：</b>組合樣式時每一步都直接做出一格有用的格子；一般的 list 要跟後面<b>每一個</b>串列兩邊對交易編號，就算根本沒有共同的交易也要對完。樣式越長、交易越多，差距越大（看右下角的比對次數）。</li>
                    <li><b>多付的：</b>每格多存兩個欄位（N.Item、N.Idx），每一層還要多一個 base-list；要掃兩次資料庫，資料一直進來就得整個重做（論文自己寫的限制，<a href="iuoil.html">IUOIL</a> 接著解決）。</li>
                    <li><b>上界常常很鬆：</b>uo + ruo 每格最多是 1，δ 不高時兩個上界幾乎都會過，剪得多的是支持度。把 δ 調高（例如 80%）才看得到 lubuo、ubuo 出手。</li>
                    <li><b>可以想的題目：</b>ruo 是「後面全部商品」的總和，換成更緊的上界（例如只算還可能出現的商品）可以剪更多；或是把 indexed list 換到別的指標（件數佔有率、衰減視窗）上，這就是實驗室後續幾篇在做的事。</li>
                </ul>
            </div>
        </div>
    </div>

    <script>
        /* =========================================================
           HUOMIL（高效益佔有率樣式，indexed list）一步一步看
           網頁裡用 JavaScript 照同樣的流程跑一次，把每一步（含每一層遞迴）記下來；
           右邊的 Java / Python 是可以直接下載執行的版本。
           ========================================================= */
        const CODE = /*CODE_JSON*/null;
        const EPS = 1e-9;   // 小數比大小時的容許誤差（跟 Java / Python 版一樣）

        const parseTx = s => Object.fromEntries(s.split(',').map(kv => { const [i, q] = kv.split(':'); return [i.trim(), Number(q)]; }));
        const DATASETS = {
            /* 其他高效益 Demo 用的同一份 8 筆交易 */
            shop: {
                items: ['咖啡', '麵包', '牛奶', '飯糰', '茶葉蛋', '洋芋片'],
                emoji: { '咖啡': '☕', '麵包': '🍞', '牛奶': '🥛', '飯糰': '🍙', '茶葉蛋': '🥚', '洋芋片': '🥔' },
                profit: { '咖啡': 30, '麵包': 15, '牛奶': 20, '飯糰': 10, '茶葉蛋': 5, '洋芋片': 25 },
                db: [{ '咖啡': 4, '麵包': 2, '牛奶': 2 },
                     { '咖啡': 3, '麵包': 5, '茶葉蛋': 4 },
                     { '咖啡': 1, '麵包': 1, '牛奶': 2, '飯糰': 2 },
                     { '麵包': 3, '牛奶': 4, '洋芋片': 5 },
                     { '咖啡': 3, '牛奶': 2, '茶葉蛋': 2 },
                     { '咖啡': 1, '麵包': 2, '牛奶': 1, '茶葉蛋': 1 },
                     { '飯糰': 1, '茶葉蛋': 2, '洋芋片': 2 },
                     { '咖啡': 1, '麵包': 2, '飯糰': 1 }],
                g: 30, d: 50
            },
            /* 論文 Fig. 1：10 筆、7 個商品；γ = 30%（minSup = 3）、δ = 65% 時就是 Fig. 4～8 */
            paper: {
                items: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
                emoji: {},
                profit: { A: 3, B: 2, C: 1, D: 6, E: 2, F: 4, G: 3 },
                db: ['A:2,B:3,C:1', 'D:2,F:2', 'B:4,G:2', 'A:3,C:4,E:2,F:1', 'B:2,D:1,E:1',
                     'B:4,C:1,D:1', 'F:1,G:2', 'A:3,B:1,C:5', 'F:1,G:4', 'B:2,C:5,D:2'].map(parseTx),
                g: 30, d: 65
            }
        };

        const $ = id => document.getElementById(id);
        let dsKey = 'shop';
        let cfg = null;            // { items, emoji, profit, db, g, d }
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
        const tName = tid => 'T' + (tid + 1);
        const f2 = x => x.toFixed(2);
        const f3 = x => x.toFixed(3);
        const f4 = x => x.toFixed(4);
        const has = (t, item) => Object.prototype.hasOwnProperty.call(t, item);
        const lastOf = items => items[items.length - 1];
        const sym = i => (cfg.emoji && cfg.emoji[i]) || i;
        const nmOf = i => (cfg.emoji && cfg.emoji[i] ? cfg.emoji[i] : '') + i;
        const tuOf = (t, profit) => Object.keys(t).reduce((s, i) => s + t[i] * profit[i], 0);
        const lowOf = (sup, n, g) => sup * 100 < n * g;                 // 支持度不到 minSup = n × γ（整數比，不會有小數誤差）
        const cmsOf = (n, g) => Math.floor((n * g + 99) / 100);          // ⌈minSup⌉
        const msTxt = n => { const m = n * cfg.g / 100; return Number.isInteger(m) ? String(m) : String(Math.round(m * 100) / 100); };

        /* ---------- GUO-IL／CUO-IL（跟 Java / Python 的 IL、Entry 一樣） ---------- */
        const newIL = items => ({ items, entries: [], suo: 0, sruo: 0 });
        const newEntry = (tid, uo, ruo = 0, base = -1) => ({ tid, uo, ruo, nitem: null, nidx: 0, base });
        const addEntry = (il, e) => { il.entries.push(e); il.suo += e.uo; il.sruo += e.ruo; };
        const snapIL = n => ({ items: n.items, rows: n.entries.map(e => [e.tid, e.nitem, e.uo, e.ruo, e.nidx]), suo: n.suo, sruo: n.sruo });

        /* 兩個串列逐筆對交易編號（HUI-Miner、OCEAN、HUOPM 的做法）要比幾次：兩個指標一路往前走 */
        function mergeCount(a, b) {
            let i = 0, j = 0, c = 0;
            while (i < a.length && j < b.length) {
                c++;
                if (a[i] === b[j]) { i++; j++; } else if (a[i] < b[j]) i++; else j++;
            }
            return c;
        }

        /* ---------- 照著程式把整個流程跑一次，記下每一步 ---------- */
        function buildTrace(c) {
            const { profit, db, g } = c;
            const delta = c.d / 100;
            const n = db.length;
            const tus = db.map(t => tuOf(t, profit));
            const steps = [];
            let phase = 0, order = [], rank = new Map(), sup = {}, removed = [];
            const guo = new Map();
            const stats = { guo: 0, cuo: 0, hops: 0, cmps: 0, cutSup: 0, cutLub: 0, cutUb: 0 };
            const pats = [];
            let tree = [], treeById = new Map(), glSnap = [];
            const takeSnap = () => { glSnap = order.map(i => snapIL(guo.get(i))); };
            const addTree = (items, parentId, extra) => {
                const nd = { id: keyOf(items), items, parent: parentId, ...extra };
                tree.push(nd);
                treeById.set(nd.id, nd);
            };
            const push = (kind, extra = {}) => {
                steps.push({ kind, phase, n, order: order.slice(), removed, sup, gl: glSnap, stats: { ...stats },
                    pats: pats.slice(), tree: tree.map(x => ({ ...x })), ...extra });
                pats.forEach((p, k) => { if (p.fresh) pats[k] = { ...p, fresh: false }; });
            };

            push('start');
            // ① 第 1 次掃描：數每個商品出現在幾筆交易
            sup = {};
            db.forEach(t => Object.keys(t).forEach(i => { sup[i] = (sup[i] || 0) + 1; }));
            push('sup');
            removed = Object.keys(sup).filter(i => lowOf(sup[i], n, g)).sort(cmp);
            order = Object.keys(sup).filter(i => !lowOf(sup[i], n, g)).sort((x, y) => sup[x] - sup[y] || cmp(x, y));
            rank = new Map(order.map((i, k) => [i, k]));
            order.forEach(i => guo.set(i, newIL([i])));
            takeSnap();
            push('order');

            // ② 第 2 次掃描：每筆交易刪掉不夠的商品、照順序排好，倒著掃，邊掃邊加格子
            phase = 1;
            db.forEach((t, tid) => {
                const tu = tus[tid];
                const revised = Object.keys(t).filter(i => rank.has(i)).sort((x, y) => rank.get(x) - rank.get(y));
                const cutHere = Object.keys(t).filter(i => !rank.has(i)).sort(cmp);
                let ruo = 0, nitem = null, nidx = 0;
                const scan = [];
                for (let k = revised.length - 1; k >= 0; k--) {
                    const i = revised[k];
                    const e = newEntry(tid, t[i] * profit[i] / tu, ruo);
                    e.nitem = nitem; e.nidx = nidx;
                    addEntry(guo.get(i), e);
                    stats.guo++;
                    scan.push({ item: i, q: t[i], u: t[i] * profit[i], uo: e.uo, ruo: e.ruo, nitem, nidx, idx: guo.get(i).entries.length });
                    ruo += e.uo;
                    nitem = i; nidx = guo.get(i).entries.length;
                }
                takeSnap();
                push('tx', { tid, tu, revised, cutHere, scan });
            });
            push('global');

            // ③ 挖：深度優先，三招剪枝，照著索引跳出更長的樣式
            phase = 2;
            order.forEach(i => addTree([i], '', { status: 'wait' }));
            const cms = cmsOf(n, g);
            const search = (cl, base) => {
                for (let k = 0; k < cl.length; k++) {
                    const x = cl[k];
                    const node = treeById.get(keyOf(x.items));
                    const s = x.entries.length;
                    const later = cl.slice(k + 1).map(y => lastOf(y.items));
                    const ck = { sup: s, later, out: false, avg: null, lub: null, ub: null, tops: [], verdict: '' };
                    if (lowOf(s, n, g)) { ck.verdict = 'sup'; stats.cutSup++; }
                    else {
                        ck.avg = x.suo / s;
                        if (ck.avg >= delta - EPS) { ck.out = true; pats.push({ items: x.items, sup: s, uo: ck.avg, fresh: true }); }
                        ck.lub = (x.suo + x.sruo) / cms;
                        if (ck.lub < delta - EPS) { ck.verdict = 'lub'; if (later.length) stats.cutLub++; }
                        else {
                            const vec = x.entries.map(e => ({ tid: e.tid, v: e.uo + e.ruo })).sort((p, q) => q.v - p.v);
                            ck.ub = vec.slice(0, cms).reduce((acc, r) => acc + r.v, 0) / cms;
                            ck.tops = vec.slice(0, cms).map(r => r.tid);
                            if (ck.ub < delta - EPS) { ck.verdict = 'ub'; if (later.length) stats.cutUb++; }
                            else ck.verdict = 'go';
                        }
                    }
                    Object.assign(node, { status: 'done', sup: s, avg: ck.avg, lub: ck.lub, ub: ck.ub, verdict: ck.verdict, out: ck.out, leaf: !later.length });
                    push('check', { x: snapIL(x), ...ck, cms, cur: node.id });
                    if (ck.verdict !== 'go') continue;

                    // 照 x 每一格的索引往後跳，一次做出所有 x 再加一個商品的 CUO-IL
                    const lists = new Map(cl.map(y => [lastOf(y.items), y]));
                    const fresh = new Map(), nbase = [];
                    let walk = null, hops = 0;
                    x.entries.forEach((e, ei) => {
                        if (e.nitem === null) return;
                        const puo = base ? base[e.base].uo : 0;
                        const row = newEntry(e.tid, e.uo);
                        nbase.push(row);
                        let prev = row, it = e.nitem, ix = e.nidx;
                        const path = [];
                        while (it !== null) {
                            const ce = lists.get(it).entries[ix - 1];
                            if (!fresh.has(it)) fresh.set(it, newIL([...x.items, it]));
                            const nd = fresh.get(it);
                            const ne = newEntry(e.tid, e.uo + ce.uo - puo, ce.ruo, nbase.length - 1);   // 前綴兩邊都算了，扣掉一次
                            addEntry(nd, ne);
                            hops++;
                            prev.nitem = it; prev.nidx = nd.entries.length;
                            prev = ne;
                            path.push({ item: it, idx: ix, cuo: ce.uo, uo: ne.uo, ruo: ne.ruo, at: nd.entries.length });
                            it = ce.nitem; ix = ce.nidx;
                        }
                        if (!walk) walk = { tid: e.tid, ei: ei + 1, xuo: e.uo, puo, bi: base ? e.base + 1 : 0, path };
                    });
                    // 一般 list 的做法：x 跟後面每一個串列兩邊對交易編號
                    const xt = x.entries.map(e => e.tid);
                    const cmps = cl.slice(k + 1).reduce((acc, y) => acc + mergeCount(xt, y.entries.map(e => e.tid)), 0);
                    stats.cuo += hops; stats.hops += hops; stats.cmps += cmps;
                    const ncl = [...fresh.values()].sort((p, q) => rank.get(lastOf(p.items)) - rank.get(lastOf(q.items)));
                    ncl.forEach(nd => addTree(nd.items, node.id, { status: 'built', sup: nd.entries.length }));
                    push('extend', {
                        x: snapIL(x), news: ncl.map(snapIL), base: nbase.map(r => [r.tid, r.uo, r.nitem, r.nidx]), walk, later, hops, cmps,
                        tried: later.length, cur: node.id, srcs: ncl.map(nd => keyOf(nd.items)), deep: !!base
                    });
                    if (ncl.length) search(ncl, nbase);
                }
            };
            search(order.map(i => guo.get(i)), null);

            // 跟暴力法對照：所有組合直接算一遍
            const bf = brute(c);
            const mineKeys = new Set(pats.map(p => keyOf([...p.items].sort(cmp))));
            const ok = bf.length === pats.length && bf.every(p => mineKeys.has(keyOf(p.items)) &&
                pats.some(q => keyOf([...q.items].sort(cmp)) === keyOf(p.items) && q.sup === p.sup && Math.abs(q.uo - p.uo) < 1e-9));
            push('end', { ok, bfCount: bf.length, freqCount: bf.freq, cms });
            return steps;
        }

        /* 暴力法：列舉所有組合，直接算支持度和平均佔有率 */
        function brute(c) {
            const txs = c.db, n = txs.length;
            const items = [...new Set(txs.flatMap(t => Object.keys(t)))].sort(cmp);
            const delta = c.d / 100;
            const out = [];
            let freq = 0;
            for (let m = 1; m < (1 << items.length); m++) {
                const set = items.filter((_, i) => m >> i & 1);
                const occ = txs.filter(t => set.every(i => has(t, i)));
                if (!occ.length || lowOf(occ.length, n, c.g)) continue;
                freq++;
                const uo = occ.reduce((acc, t) => acc + set.reduce((s, i) => s + t[i] * c.profit[i], 0) / tuOf(t, c.profit), 0) / occ.length;
                if (uo >= delta - EPS) out.push({ items: set, sup: occ.length, uo });
            }
            out.freq = freq;
            return out;
        }

        /* 給測試用：[樣式, 支持度, 佔有率]、跟暴力法一不一致、比對次數 */
        function runAll(c) {
            const tr = buildTrace(c), e = tr[tr.length - 1];
            return { ok: e.ok, pats: e.pats.map(p => [p.items, p.sup, p.uo]), hops: e.stats.hops, cmps: e.stats.cmps, order: e.order };
        }

        /* ---------- 說明文字 ---------- */
        const cellTxt = (item, idx) => `${esc(sym(item))}#${idx}`;
        const ordTxt = list => list.map(i => esc(i)).join(' ≺ ');
        const later3 = list => esc(list.length > 4 ? list.slice(0, 4).join('、') + ` 等 ${list.length} 個` : list.join('、'));
        function describe(s) {
            const delta = cfg.d / 100;
            switch (s.kind) {
                case 'start': {
                    const t0 = cfg.db[0], i0 = Object.keys(t0).sort(cmp)[0], tu0 = tuOf(t0, cfg.profit);
                    return `一個組合在一筆交易的<b>佔有率 uo</b> = 它的效益 ÷ 這筆的總效益 TU，例如 T1 裡 ${esc(i0)} 是 ${t0[i0]}×${cfg.profit[i0]} = ${t0[i0] * cfg.profit[i0]}，TU = ${tu0}，` +
                        `uo = ${f4(t0[i0] * cfg.profit[i0] / tu0)}；把它出現過的交易的 uo <b>平均</b>起來，就是它的佔有率。目標：出現至少 minSup = ${s.n} × ${cfg.g}% = <b>${msTxt(s.n)}</b> 次、` +
                        `而且平均佔有率 ≥ δ = <b>${f2(delta)}</b> 的組合。HUOMIL 分三段：第 1 次掃描決定順序、第 2 次掃描建 GUO-IL、照著索引挖。`;
                }
                case 'sup':
                    return `第 1 次掃描（演算法 1 第 1～6 行）：只數每個商品出現在幾筆交易，不管數量：` +
                        Object.keys(s.sup).sort(cmp).map(i => `${esc(i)} ${s.sup[i]}`).join('、') + `（表格最下面一列）。`;
                case 'order': {
                    let h = `minSup = ${s.n} × ${cfg.g}% = <b>${msTxt(s.n)}</b>。`;
                    h += s.removed.length ? `${esc(s.removed.join('、'))} 不到，<b>直接刪掉</b>：有它的組合只會出現得更少（支持度向下封閉），以後連看都不用看。`
                        : `每個商品都夠，一個都不刪。`;
                    h += s.order.length ? `剩下的照支持度<b>由小到大</b>排（一樣多照名字）：${s.order.map(i => `${esc(i)}(${s.sup[i]})`).join(' ≺ ')}。` +
                        `每筆交易刪掉不夠的、照這個順序排好，就是論文的 revised transaction；<b>TU 還是用原本整筆算</b>（刪掉的商品也算在裡面）。`
                        : `沒有商品留下來，什麼都找不到，把 γ 調低試試。`;
                    return h;
                }
                case 'tx': {
                    const t = cfg.db[s.tid];
                    if (!s.scan.length) return `${tName(s.tid)} 的商品（${esc(s.cutHere.join('、'))}）都刪掉了，這筆不用加任何格子。`;
                    const sc = s.scan, a = sc[0], b2 = sc[1];
                    let h = `${tName(s.tid)}：TU = ${Object.keys(t).map(i => `${t[i]}×${cfg.profit[i]}`).join(' + ')} = ${s.tu}` +
                        (s.cutHere.length ? `（${esc(s.cutHere.join('、'))} 刪掉了，但還算在 TU 裡）` : '') +
                        `，排好是 ${s.revised.map(i => esc(sym(i))).join(' → ')}。<b>從最後一個往前掃</b>：${esc(sym(a.item))} 的 uo = ${a.u} / ${s.tu} = <b>${f4(a.uo)}</b>，後面沒東西，ruo = 0、N.Item = ^；`;
                    if (b2) h += `再來 ${esc(sym(b2.item))}：ruo = 剛剛累積的 ${f4(b2.ruo)}，N.Item = ${esc(sym(a.item))}、N.Idx = ${esc(sym(a.item))} 的串列<b>現在有幾格</b> = ${a.idx}。` +
                        `倒著掃，ruo 和「下一格在第幾格」掃到的時候都已經知道，不用回頭改。`;
                    else h += `這筆只剩一個商品。`;
                    return h + `每加一格順便更新 sumUO、sumRUO。`;
                }
                case 'global': {
                    const tot = s.gl.reduce((acc, x) => acc + x.rows.length, 0);
                    return `第 2 次掃描完，GUO-IL 建好了（論文 Fig. 6）：${s.gl.length} 個串列、共 ${tot} 格，每格的 N.Item、N.Idx 把同一筆交易的格子串成一條鍊。` +
                        `接下來照順序拿每個商品當開頭，深度優先往下挖（演算法 3）；從現在開始<b>不再讀交易資料庫</b>。`;
                }
                case 'check': {
                    const x = s.x, ms = msTxt(s.n);
                    let t = `檢查 ${fmt(x.items)}：sup = ${s.sup}`;
                    if (s.verdict === 'sup') return t + ` < minSup ${ms}，<b>① 支持度剪枝</b>：再加商品只會出現得更少，自己不算、整個分支也跳過。`;
                    t += ` ≥ ${ms}；平均佔有率 = sumUO / sup = ${f4(x.suo)} / ${s.sup} = ${f4(s.avg)}` +
                        (s.out ? ` ≥ ${f2(delta)}，<b class="ok">輸出</b>。` : ` < ${f2(delta)}，本身不夠。`);
                    t += `<b>② lubuo</b> = (sumUO + sumRUO) / ⌈minSup⌉ = (${f2(x.suo)} + ${f2(x.sruo)}) / ${s.cms} = ${f2(s.lub)}`;
                    if (s.verdict === 'lub') return t + ` < ${f2(delta)}：就算把後面的商品全加進來也到不了，<b>${s.later.length ? '整個分支剪掉' : '後面也沒商品了'}</b>（ubuo 不用算）。`;
                    t += ` ≥ ${f2(delta)}，再算比較緊的 <b>③ ubuo</b>：uo + ruo 最大的 ${s.cms} 格（${s.tops.map(tName).join('、')}）平均 = ${f2(s.ub)}`;
                    if (s.verdict === 'ub') return t + ` < ${f2(delta)}，<b>${s.later.length ? 'ubuo 把這個分支剪掉' : '後面也沒商品了'}</b>。`;
                    return t + (s.later.length ? ` ≥ ${f2(delta)}，三關都過，往下長：後面還有 ${later3(s.later)}。`
                        : ` ≥ ${f2(delta)}，可是後面沒有商品可以再加，到此為止。`) +
                        (!s.out && s.later.length ? `<b>不能看它本身不夠就丟掉</b>：佔有率沒有向下封閉性，組合變大，佔的比例可能更高。` : '');
                }
                case 'extend': {
                    const x = s.x, w = s.walk;
                    const cmpTxt = `一般的 list 要拿 ${fmt(x.items)} 跟後面 ${s.tried} 個串列各自兩邊對交易編號，共比 <b>${s.cmps}</b> 次；照索引只跳了 <b>${s.hops}</b> 格，每一格都直接變成新的格子。`;
                    if (!w) return `${fmt(x.items)} 照著索引往後跳：每一格的 N.Item 都是 ^（在每筆交易裡它都排最後），沒有東西可以接，這個分支到此為止。` + (s.tried ? cmpTxt : '');
                    const p0 = w.path[0];
                    const names = s.news.map(nd => esc(plain(nd.items))).join('、');
                    return `${fmt(x.items)} 往下長：從它的第 ${w.ei} 格（${tName(w.tid)}）照索引一路跳 ${w.path.map(p => cellTxt(p.item, p.idx)).join(' → ')} 到 ^，` +
                        `路上碰到的每個商品 y，都在 ${fmt(x.items)}∪{y} 的 CUO-IL 加一格；base-list 也加一格記下 ${fmt(x.items)} 在這筆的 uo（${f4(w.xuo)}），給下一層扣。` +
                        `新格子的 uo = 這格 + 跳到的那格` + (s.deep ? ` − 前綴（base-list 第 ${w.bi} 格），例如 ${esc(sym(p0.item))}：${f4(w.xuo)} + ${f4(p0.cuo)} − ${f4(w.puo)} = <b>${f4(p0.uo)}</b>`
                            : `，例如 ${esc(sym(p0.item))}：${f4(w.xuo)} + ${f4(p0.cuo)} = <b>${f4(p0.uo)}</b>`) +
                        `，ruo 抄跳到的那格。做出 ${s.news.length} 個 CUO-IL：${names}。` + cmpTxt;
                }
                case 'end': {
                    const st = s.stats;
                    return `挖完，找到 <b>${s.pats.length}</b> 個高效益佔有率樣式。跟暴力法（所有組合直接算）比：` + (s.ok ? `<b class="ok">一模一樣 ✓</b>。` : `<b class="no">不一致 ✗</b>。`) +
                        (s.freqCount > s.pats.length ? `只看支持度會有 ${s.freqCount} 個，佔有率把 ${s.freqCount - s.pats.length} 個刷掉了。` : '') +
                        `做出這些 CUO-IL，照索引一共跳了 <b>${st.hops}</b> 格；換成兩個串列逐筆對交易要比 <b>${st.cmps}</b> 次。` +
                        `① 支持度跳過 ${st.cutSup} 次，② lubuo 剪掉 ${st.cutLub} 個分支、③ ubuo 再多剪 ${st.cutUb} 個。` +
                        (st.cutLub + st.cutUb === 0 ? `這組門檻下上界沒有出手，把 δ 調高看看。` : '');
                }
            }
            return '';
        }

        const CODE_TAGS = s => {
            switch (s.kind) {
                case 'check': return ['check'].concat(s.out ? ['output'] : [], s.verdict === 'sup' ? [] : ['lub'],
                    s.verdict === 'ub' || s.verdict === 'go' ? ['ub'] : []);
                case 'global': case 'end': return ['result'];
                default: return [s.kind];        // start / sup / order / tx / extend
            }
        };

        /* ---------- 交易資料庫 ---------- */
        function drawDB(s) {
            const ranked = s.kind !== 'start' && s.kind !== 'sup';
            const cols = ranked ? s.order.concat(cfg.items.filter(i => !s.order.includes(i))) : cfg.items.slice();
            const cutSet = new Set(ranked ? s.removed : []);
            const curTid = s.kind === 'tx' ? s.tid : -1;
            const fi = s.kind === 'check' || s.kind === 'extend' ? s.x.items : null;
            let h = '<thead><tr><th class="tid-h"></th>' + cols.map((i, k) => {
                const cut = cutSet.has(i);
                return `<th class="${cut ? 'cut' : ''}"><span class="rk">${ranked && !cut ? '#' + (k + 1) : '&nbsp;'}</span><span class="emo">${esc(sym(i))}</span>` +
                    `<span class="pf">$${cfg.profit[i]}</span></th>`;
            }).join('') + '<th class="tu-h">TU</th></tr></thead><tbody>';
            cfg.db.forEach((t, tid) => {
                const match = fi && fi.every(i => has(t, i));
                h += `<tr class="${tid === curTid ? 'cur' : ''}${match ? ' match' : ''}"><td class="tid">${tName(tid)}</td>` + cols.map(i =>
                    `<td class="${cutSet.has(i) ? 'cutc' : ''}">` + (has(t, i) ? `<div class="cell has${match && fi.includes(i) ? ' hit' : ''}">${t[i]}</div>` : '<div class="cell"></div>') + '</td>').join('') +
                    `<td class="tu">${tuOf(t, cfg.profit)}</td></tr>`;
            });
            const showSup = s.kind !== 'start';
            h += `</tbody><tfoot><tr><td class="tid">sup</td>` + cols.map(i =>
                `<td class="${showSup && cutSet.has(i) ? 'low' : ''}">${showSup && s.sup[i] !== undefined ? s.sup[i] : ''}</td>`).join('') + '<td></td></tr></tfoot>';
            if (drawDB.last !== h) { $('db').innerHTML = h; drawDB.last = h; }
            $('db-sub').textContent = `${cfg.db.length} 筆` + (s.kind !== 'start' ? ` · minSup = ${msTxt(s.n)}` : '');
        }

        /* ---------- GUO-IL／CUO-IL ---------- */
        function ulBox(n, { role = '', cls = '', mark = null, hop = null, tops = null, foot = '', rank = 0, label = '' } = {}) {
            const rows = n.rows.map(([tid, nitem, uo, ruo, nidx], k) => {
                const c = [mark && mark.has(tid) ? 'ex' : '', hop && hop.has(k + 1) ? 'hop' : '', tops && tops.includes(tid) ? 'tp' : ''].join(' ');
                return `<tr class="${c}"><td class="ix">${k + 1}</td><td class="t">${tName(tid)}</td><td class="nid">${nitem === null ? '^' : esc(sym(nitem))}</td>` +
                    `<td>${f4(uo)}</td><td>${f4(ruo)}</td><td class="nidx">${nitem === null ? '^' : nidx}</td></tr>`;
            }).join('');
            const nm = label || (n.items.length === 1 ? nmOf(n.items[0]) : plain(n.items));
            return `<div class="ul ${cls}"><div class="ul-h">${role ? `<span class="role">${role}</span>` : ''}${rank ? `<span class="rk">#${rank}</span>` : ''}<span>${esc(nm)}</span><span class="sp">sup ${n.rows.length}</span></div>` +
                `<table><tr><th>#</th><th>T</th><th>N.Item</th><th>uo</th><th>ruo</th><th>N.Idx</th></tr>${rows}` +
                `<tr class="sum"><td>Σ</td><td></td><td></td><td>${f4(n.suo)}</td><td>${f4(n.sruo)}</td><td></td></tr></table>` +
                (foot ? `<div class="ul-f">${foot}</div>` : '') + '</div>';
        }
        function baseBox(rows, x, mark) {
            const body = rows.map(([tid, uo, nitem, nidx], k) => `<tr class="${mark && mark.has(tid) ? 'ex' : ''}"><td class="ix">${k + 1}</td><td class="t">${tName(tid)}</td>` +
                `<td class="nid">${esc(sym(nitem))}</td><td>${f4(uo)}</td><td>–</td><td class="nidx">${nidx}</td></tr>`).join('');
            return `<div class="ul base"><div class="ul-h"><span class="role">base</span><span>${esc(plain([...x.items, '_']))}</span></div>` +
                `<table><tr><th>#</th><th>T</th><th>N.Item</th><th>uo</th><th>ruo</th><th>N.Idx</th></tr>${body}</table>` +
                `<div class="ul-f">前綴在每筆的 uo，下一層要扣</div></div>`;
        }
        const chip = (txt, cls = '') => `<span class="tc ${cls}">${txt}</span>`;
        const arrow = '<span class="ar">→</span>';

        function drawLists(s) {
            const sub = $('ul-sub');
            const delta = cfg.d / 100;
            let h = '', ch = '';
            const globals = (opt = () => ({})) => s.gl.map((g, k) => ulBox(g, { rank: k + 1, ...opt(g) })).join('');
            if (s.kind === 'start' || s.kind === 'sup') {
                sub.textContent = '';
                h = `<div class="uls-empty">${s.kind === 'start' ? '還沒開始。' : '第 1 次掃描只數次數，還沒有串列。'}排好順序之後，第 2 次掃描才一筆一筆把格子加進去。</div>`;
            } else if (s.kind === 'order') {
                sub.textContent = '每個留下來的商品開一個空串列';
                h = s.gl.length ? globals() : '<div class="uls-empty">沒有商品留下來。</div>';
                ch = '<span>順序：</span>' + s.order.map(i => chip(esc(sym(i)), 'rd')).join('') + (s.removed.length ? '<span class="br"></span><span>刪掉：</span>' + s.removed.map(i => chip(esc(sym(i)))).join('') : '');
            } else if (s.kind === 'tx') {
                sub.textContent = `${tName(s.tid)} 倒著掃`;
                const mark = new Set([s.tid]);
                h = globals(() => ({ mark }));
                ch = s.scan.length ? `<span>倒著掃：</span>` + s.scan.map((x, k) => chip(`${cellTxt(x.item, x.idx)} ruo ${f2(x.ruo)} → ${x.nitem === null ? '^' : cellTxt(x.nitem, x.nidx)}`, 'up') + (k < s.scan.length - 1 ? '<span class="ar">,</span>' : '')).join('')
                    : '<span>這筆的商品都刪掉了</span>';
            } else if (s.kind === 'check') {
                const x = s.x;
                sub.textContent = `檢查 ${plain(x.items)}`;
                let foot = `sup <b class="${lowOf(s.sup, s.n, cfg.g) ? 'no' : 'ok'}">${s.sup}</b>（minSup ${msTxt(s.n)}）`;
                if (s.avg !== null) foot += ` · 平均 uo <b class="${s.out ? 'ok' : 'no'}">${f4(s.avg)}</b>`;
                if (s.lub !== null) foot += ` · lubuo <b class="${s.lub >= delta - EPS ? 'ok' : 'no'}">${f2(s.lub)}</b>`;
                if (s.ub !== null) foot += ` · ubuo <b class="${s.ub >= delta - EPS ? 'ok' : 'no'}">${f2(s.ub)}</b>`;
                h = ulBox(x, { cls: 'focus', tops: s.tops.length ? s.tops : null, foot });
                if (s.ub !== null) ch = `<span>紫色粗體是 uo + ruo 最大的 ${s.cms} 格（算 ubuo 用）</span>`;
            } else if (s.kind === 'extend') {
                sub.textContent = s.news.length ? `照索引跳出 ${s.news.length} 個 CUO-IL` : '沒有可以接的';
                const w = s.walk;
                const mark = w ? new Set([w.tid]) : null;
                h = ulBox(s.x, { role: 'X', cls: 'focus', mark, hop: w ? new Set([w.ei]) : null }) +
                    (s.news.length ? '<span class="op">→</span>' + baseBox(s.base, s.x, mark) + s.news.map(nd => ulBox(nd, { cls: 'res', mark })).join('') : '');
                if (w) ch = `<span>第 ${w.ei} 格（${tName(w.tid)}）跳：</span>` + w.path.map(p => arrow + chip(`${cellTxt(p.item, p.idx)}`, 'hop')).join('') + arrow + chip('^') +
                    '<span class="br"></span><span>新格子：</span>' + w.path.map(p => chip(`${esc(sym(p.item))}#${p.at} uo ${f4(p.uo)}`, 'up')).join('') +
                    `<span class="br"></span><span>這次：照索引跳 ${s.hops} 格；逐筆對 tid 要比 ${s.cmps} 次</span>`;
            } else {
                sub.textContent = '全域的 GUO-IL';
                h = s.gl.length ? globals() : '<div class="uls-empty">沒有商品留下來。</div>';
            }
            if (drawLists.last !== h) { $('uls').innerHTML = h; drawLists.last = h; }   // 跟上一步一樣就不重畫
            if (drawLists.lastCh !== ch) { $('chain').innerHTML = ch; drawLists.lastCh = ch; }
        }
        /* ---------- 搜尋樹 ---------- */
        function nodeView(n, s) {
            const last = lastOf(n.items);
            const delta = cfg.d / 100;
            let cls = n.status, tag = '';
            switch (n.status) {
                case 'wait': tag = '待檢查'; break;
                case 'built': tag = `sup ${n.sup}，待檢查`; break;
                case 'done': {
                    const cut = n.verdict === 'sup' ? `✂ ① sup ${n.sup} < ${msTxt(s.n)}`
                        : n.verdict === 'lub' && !n.leaf ? `✂ ② lubuo ${f2(n.lub)} < ${f2(delta)}`
                        : n.verdict === 'ub' && !n.leaf ? `✂ ③ ubuo ${f2(n.ub)} < ${f2(delta)}` : '';
                    if (n.out) { cls = 'hui'; tag = '✓ 輸出' + (cut ? '，' + cut : ''); }
                    else if (cut) { cls = 'cut'; tag = cut; }
                    else if (n.leaf) { cls = 'low'; tag = '不夠，後面也沒商品'; }
                    else { cls = 'go'; tag = '不夠，但上界夠，往下找'; }
                    break;
                }
            }
            if (n.id === s.cur) cls += ' cur';
            else if (s.srcs && s.srcs.includes(n.id)) cls += ' src';
            const vals = n.status === 'done' && n.avg !== null ? `<span class="v">sup <b>${n.sup}</b> · uo <b>${f2(n.avg)}</b></span>` : '';
            return `<div class="tn ${cls}" title="${fmt(n.items)}"><span class="n">${n.items.length > 1 ? '＋' : ''}${esc(nmOf(last))}</span>${vals}<span class="tag">${tag}</span></div>`;
        }
        function drawTree(s) {
            const box = $('tree');
            if (s.phase < 2) {
                const h = `<div class="tree-empty">${s.kind === 'global' ? 'GUO-IL 建好了，下一步從第一個商品開始深度優先搜尋。' : 'GUO-IL 建好之後，這裡會長出搜尋樹。'}</div>`;
                if (drawTree.last !== h) { box.innerHTML = h; drawTree.last = h; }
                return;
            }
            const kids = {};
            s.tree.forEach(n => { (kids[n.parent] = kids[n.parent] || []).push(n); });
            const li = n => `<li>${nodeView(n, s)}${kids[n.id] ? `<ul>${kids[n.id].map(li).join('')}</ul>` : ''}</li>`;
            const h = `<ul class="tr"><li><div class="tn root">∅（${s.n} 筆）</div><ul>${(kids[''] || []).map(li).join('')}</ul></li></ul>`;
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

        /* ---------- 結果與比對次數 ---------- */
        function patChip(p) {
            const el = document.createElement('span');
            el.className = 'pat' + (p.fresh ? ' fresh' : '');
            el.innerHTML = '<span class="nm"></span><span class="n"></span>';
            el.firstChild.textContent = plain(p.items);
            el.lastChild.textContent = `${p.sup} · ${f3(p.uo)}`;
            return el;
        }
        function drawResult(s) {
            const box = $('win');
            const end = s.kind === 'end';
            const sig = `${end}:${s.ok}:${s.pats.length}:${s.pats.map(p => p.fresh ? 1 : 0).join('')}`;
            if (drawResult.sig !== sig || drawResult.box !== box.firstChild) {
                box.className = 'win' + (end ? '' : ' now');
                box.innerHTML = '<div class="win-h"><span class="wn"></span><span class="rg"></span><span class="bf"></span></div><div class="items"></div>';
                box.querySelector('.wn').textContent = '高效益佔有率樣式';
                box.querySelector('.rg').textContent = '小字：支持度 · 平均佔有率';
                const bf = box.querySelector('.bf');
                bf.textContent = end ? (s.ok ? '✓ 跟暴力法一致' : '✗ 跟暴力法不同') : s.phase < 2 ? '還沒開始挖' : '挖掘中…';
                bf.className = 'bf' + (end ? (s.ok ? ' ok' : ' no') : '');
                const items = box.querySelector('.items');
                s.pats.forEach(p => items.appendChild(patChip(p)));
                if (!s.pats.length) items.innerHTML = `<span class="empty">${end ? '（沒有）' : '還沒找到'}</span>`;
                drawResult.sig = sig;
                drawResult.box = box.firstChild;
            }
            const st = s.stats, mx = Math.max(st.hops, st.cmps, 1);
            $('bar-hop').style.width = (st.hops / mx * 100) + '%';
            $('bar-cmp').style.width = (st.cmps / mx * 100) + '%';
            $('cv-hop').textContent = st.hops;
            $('cv-cmp').textContent = st.cmps;
            $('st-guo').textContent = st.guo;
            $('st-cuo').textContent = st.cuo;
            $('st-sup').textContent = st.cutSup;
            $('st-ub').textContent = `${st.cutLub} / ${st.cutUb}`;
        }

        /* ---------- 進度（三段：第 1 次掃描、第 2 次掃描、挖） ---------- */
        const PHASES = ['第 1 次掃描', '第 2 次掃描：建 GUO-IL', '挖：照索引做 CUO-IL'];
        function buildPhases() {
            const box = $('phases');
            box.innerHTML = '';
            PHASES.forEach((label, k) => {
                const at = trace.findIndex(s => s.phase === k);
                if (at < 0) return;
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'phase' + (k === 2 ? ' mine' : '');
                b.id = `ph${k}-first`;            // id 結尾是 first：量高度時按下去會先排隊
                b.dataset.k = k;
                b.textContent = label;
                b.addEventListener('click', () => { stopAuto(); quizClose(); cursor = at; showStep(); });
                box.appendChild(b);
            });
        }
        function renderPhases(s) {
            [...$('phases').children].forEach(b => b.classList.toggle('cur', Number(b.dataset.k) === s.phase));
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
                ? '下載 <a href="code/HUOMIL.java" download>HUOMIL.java</a>　執行 <code>javac HUOMIL.java && java HUOMIL</code>'
                : '下載 <a href="code/huomil.py" download>huomil.py</a>　執行 <code>python3 huomil.py</code>';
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
            $('g-val').textContent = cfg.g + '%';
            $('d-val').textContent = cfg.d + '%';
            $('g-minus').disabled = cfg.g <= 5;
            $('g-plus').disabled = cfg.g >= 100;
            $('d-minus').disabled = cfg.d <= 5;
            $('d-plus').disabled = cfg.d >= 100;
            const n = cfg.db.length;
            $('derived').innerHTML = `minSup = ${n} 筆 × γ = <b>${msTxt(n)}</b>（⌈minSup⌉ = <b>${cmsOf(n, cfg.g)}</b>）　·　minUtilOcc = δ = <b>${f2(cfg.d / 100)}</b>`;
            [...$('ds').children].forEach(x => x.classList.toggle('active', x.dataset.ds === dsKey));
        }
        function setCfg(c) { cfg = c; }
        function loadDataset(k) {
            dsKey = k;
            const d = DATASETS[k];
            setCfg({ items: d.items, emoji: d.emoji, profit: d.profit, db: d.db, g: d.g, d: d.d });
        }

        function rebuild() {
            stopAuto();
            trace = buildTrace(cfg);
            cursor = 0;
            drawResult.box = drawResult.sig = drawLists.last = drawLists.lastCh = drawTree.last = drawDB.last = null;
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
        /* 第 i 步（s = trace[i]）要出的題目：{ q, choices, answer, why, multi?, ask? } 或 null（ask 只給 quiz_test.py 對答案用） */
        function quizFor(s, i) {
            const rnd = quizRng(i + 1);
            const delta = cfg.d / 100;
            switch (s.kind) {
                case 'sup': {
                    const items = Object.keys(s.sup).sort(cmp);
                    const it = quizPick(items, rnd);
                    const qty = cfg.db.reduce((acc, t) => acc + (has(t, it) ? t[it] : 0), 0);
                    return {
                        q: `第 1 次掃描數完，${it} 出現在幾筆交易？`,
                        ...quizNums(s.sup[it], 0, Math.max(s.n, 4), rnd, [qty, s.sup[it] + 1, s.sup[it] - 1]),
                        why: `支持度只看「有沒有出現」：有 ${it} 的交易有 ${s.sup[it]} 筆` + (qty !== s.sup[it] ? `（買的數量加起來是 ${qty}，那不是支持度）` : '') + '。',
                        ask: { type: 'sup', item: it }
                    };
                }
                case 'order': {
                    const items = Object.keys(s.sup).sort(cmp);
                    if (items.length <= 6) {
                        const ch = quizShuffle(items, rnd);
                        const ans = ch.map((x, k) => k).filter(k => lowOf(s.sup[ch[k]], s.n, cfg.g));
                        const mq = {
                            q: `minSup = ${msTxt(s.n)}。哪些商品會被整個刪掉？（都夠就直接按確定）`,
                            choices: ch, answer: ans, multi: true,
                            why: (ans.length ? `${ans.map(k => `${ch[k]} 只出現 ${s.sup[ch[k]]} 次`).join('、')}，< ${msTxt(s.n)}，有它的組合只會更少，刪掉。` : `每個商品都至少出現 ${msTxt(s.n)} 次，一個都不刪。`),
                            ask: { type: 'low' }
                        };
                        return ch.length > 1 ? mq : quizSingle(mq, `minSup = ${msTxt(s.n)}。${ch[0]} 會被刪掉嗎？`);
                    }
                    const o = s.order;
                    if (o.length < 2) return null;
                    return {
                        q: `刪掉不夠的商品之後，照支持度由小到大排（一樣多照名字），排第一個的是哪個？`,
                        ...quizOptions([{ text: o[0] }, { text: o[o.length - 1] }, { text: o[1] }, { text: items[0] }], rnd),
                        why: `${o[0]} 只出現 ${s.sup[o[0]]} 次，是留下來的裡面最少的；最多的 ${o[o.length - 1]}（${s.sup[o[o.length - 1]]} 次）排最後。`,
                        ask: { type: 'first' }
                    };
                }
                case 'tx': {
                    if (s.scan.length < 2) return null;
                    const k = 1 + Math.floor(rnd() * (s.scan.length - 1));
                    const a = s.scan[k];
                    const rev = s.revised.map(x => sym(x)).join(' → ');
                    if (s.tid % 2 === 0) {
                        return {
                            q: `${tName(s.tid)} 排好是 ${rev}，倒著掃。掃到 ${a.item} 時，這一格的 ruo 是多少？`,
                            ...quizDec(a.ruo, [a.ruo + a.uo, a.uo, 1 - a.ruo - a.uo], rnd),
                            why: `ruo = 排在 ${a.item} 後面的商品 uo 加總 = ${f2(a.ruo)}（倒著掃，剛好就是前面累積的），不含自己的 ${f2(a.uo)}。`,
                            ask: { type: 'ruo', tid: s.tid, item: a.item }
                        };
                    }
                    return {
                        q: `${tName(s.tid)} 排好是 ${rev}。${a.item} 這一格的 N.Item 是 ${a.nitem}，N.Idx 要填多少？`,
                        ...quizNums(a.nidx, 1, Math.max(a.nidx + 2, 4), rnd, [a.idx, s.tid + 1, a.nidx - 1]),
                        why: `N.Idx 是「${a.nitem} 的串列第幾格」：${tName(s.tid)} 是有 ${a.nitem} 的第 ${a.nidx} 筆，倒著掃時它那格剛剛加在第 ${a.nidx} 格（不是交易編號、也不是 ${a.item} 自己的第幾格）。`,
                        ask: { type: 'nidx', tid: s.tid, item: a.nitem }
                    };
                }
                case 'check': {
                    const more = s.verdict === 'go' && s.later.length > 0;
                    const nums = s.verdict === 'sup' ? `sup ${s.sup}（minSup ${msTxt(s.n)}）`
                        : `sup ${s.sup}（minSup ${msTxt(s.n)}）、平均 uo ${f3(s.avg)}、lubuo ${f2(s.lub)}` + (s.ub !== null ? `、ubuo ${f2(s.ub)}` : '（ubuo 還沒算）');
                    return {
                        q: `${plain(s.x.items)}：${nums}，δ = ${f2(delta)}，` + (s.later.length ? `後面還有 ${s.later.join('、')}。` : '後面沒有商品了。') + '接下來？',
                        choices: CAT,
                        answer: (s.out ? 0 : 2) + (more ? 0 : 1),
                        why: s.verdict === 'sup' ? `sup ${s.sup} < ${msTxt(s.n)}，① 支持度剪枝：自己不算，加商品只會更少，整個跳過。`
                            : (s.out ? `平均 ${f3(s.avg)} ≥ ${f2(delta)}，輸出；` : `平均 ${f3(s.avg)} < ${f2(delta)}，不輸出；`) +
                            (!s.later.length ? '後面沒有商品，到此為止。'
                                : s.verdict === 'lub' ? `② lubuo ${f2(s.lub)} < ${f2(delta)}，整個分支剪掉。`
                                : s.verdict === 'ub' ? `lubuo 過了，但 ③ ubuo ${f2(s.ub)} < ${f2(delta)}，剪掉。`
                                : `兩個上界都 ≥ ${f2(delta)}，往下展開。`),
                        ask: { type: 'check', items: s.x.items }
                    };
                }
                case 'extend': {
                    const w = s.walk;
                    if (!w) return null;
                    if (s.deep || rnd() < 0.5) {                         // 有前綴一定問（要扣），其他問一半
                        const p = quizPick(w.path, rnd);
                        const items = [...s.x.items, p.item];
                        return {
                            q: `${plain(s.x.items)} 第 ${w.ei} 格（${tName(w.tid)}，uo ${f2(w.xuo)}）跳到 ${plain([...s.x.items.slice(0, -1), p.item])} 那格（uo ${f2(p.cuo)}）` +
                                (s.deep ? `，前綴在這筆的 uo 是 ${f2(w.puo)}` : '') + `。新的 ${plain(items)} 這一格的 uo？`,
                            ...quizDec(p.uo, [w.xuo + p.cuo, p.cuo, w.xuo], rnd),
                            why: s.deep ? `${f2(w.xuo)} + ${f2(p.cuo)} − 前綴的 ${f2(w.puo)} = ${f2(p.uo)}：前綴的佔有率兩邊都算了，要扣掉一次（存在 base-list 裡）。`
                                : `第一層沒有前綴，兩格直接相加：${f2(w.xuo)} + ${f2(p.cuo)} = ${f2(p.uo)}。`,
                            ask: { type: 'cuo', tid: w.tid, items }
                        };
                    }
                    const tot = s.news.length;
                    return {
                        q: `${plain(s.x.items)} 照著每一格的索引往後跳完，總共會做出幾個 CUO-IL（${plain(s.x.items)} 再加一個商品）？`,
                        ...quizNums(tot, 1, Math.max(tot + 2, s.later.length, 4), rnd, [s.later.length, s.x.rows.length]),
                        why: `跳的時候碰到的商品有 ${s.news.map(nd => lastOf(nd.items)).join('、')}，一共 ${tot} 個；後面的商品${s.later.length > tot ? `有 ${s.later.length} 個，但有的從來沒跟 ${plain(s.x.items)} 一起出現，照索引根本不會碰到` : '都碰得到'}。`,
                        ask: { type: 'nlists', items: s.x.items }
                    };
                }
                case 'end': {
                    return {
                        q: `挖完了，一共有幾個高效益佔有率樣式？`,
                        ...quizNums(s.pats.length, 0, Math.max(s.freqCount, s.pats.length + 3), rnd, [s.freqCount]),
                        why: `綠框的 ${s.pats.length} 個；只看支持度會有 ${s.freqCount} 個，佔有率不夠的被刷掉。`,
                        ask: { type: 'count' }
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
        $('g-minus').addEventListener('click', bump('g', -5));
        $('g-plus').addEventListener('click', bump('g', 5));
        $('d-minus').addEventListener('click', bump('d', -5));
        $('d-plus').addEventListener('click', bump('d', 5));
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

# jellyfishkuo.github.io

果汁龍的個人網站與作品集。純靜態、零建置、零框架 —— 每個頁面都是可以直接用瀏覽器打開的單一 HTML 檔。

🔗 **線上瀏覽：** <https://jellyfishkuo.github.io>

---

## 這個 repo 是什麼

一個 GitHub Pages 網站，包含個人簡介、研究方向的互動 Demo、競賽紀錄，以及自己做的小遊戲／小工具。大部分互動專案都有兩個入口：

- **直接試玩** —— 可以立刻操作的成品
- **技術介紹** —— 針對工程師讀者寫的深入剖析，包含演算法推導、設計取捨、實測數據，以及誠實記錄的已知限制

## 專案一覽

| 專案 | 類型 | 試玩 | 技術介紹 |
|---|---|---|---|
| Pentomino 8×8 求解器 | 演算法 / 拖曳互動 | [pentomino.html](games/pentomino.html) | [pentomino-detail.html](games/pentomino-detail.html) |
| 無限井字棋 | 賽局論 / AI | [infinite-tictactoe.html](games/infinite-tictactoe.html) | [infinite-tictactoe-detail.html](games/infinite-tictactoe-detail.html) |
| 立式五子棋 | 重力棋盤 / AI 搜尋 | [vertical-gomoku.html](games/vertical-gomoku.html) | [vertical-gomoku-detail.html](games/vertical-gomoku-detail.html) |
| 西洋棋 Jellyfish Chess | Stockfish WASM 對弈・戰術・分析・開局・殘局 | [games/chess/](games/chess/) | [chess-detail.html](games/chess-detail.html) |
| SET 練功房 | 組合數學 / SVG | [game-set.html](games/game-set.html) | [game-set-detail.html](games/game-set-detail.html) |
| 1A2B 猜數字 | 邏輯推理 / 資訊論 | [1A2B.html](games/1A2B.html) | [1A2B-detail.html](games/1A2B-detail.html) |
| 部落衝突卡牌交易站 | 狀態管理 / localStorage | [coc-card.html](games/coc-card.html) | [coc-card-detail.html](games/coc-card-detail.html) |
| 電費紀錄 | 工具 / Canvas 圖表 | [electricity-tracker/](electricity-tracker/) | [electricity-detail.html](games/electricity-detail.html) |
| 賓果連線 Bingo | 多人連線（WebRTC＋MQTT 備援，最多 8 人）/ 電腦對手 | [bingo.html](games/bingo.html) | [bingo-detail.html](games/bingo-detail.html) |
| 河內塔 | 遞迴教學 | [hanoi.html](games/hanoi.html) | [hanoi-detail.html](games/hanoi-detail.html) |
| 魔術方塊教室 | 十字・F2L・OLL・PLL / 照手上的方塊教到拼完 / 計時 / 用很多顆方塊拼圖案（2×2～7×7，可放照片）/ 3D 方塊（Canvas） | [cube.html](games/cube.html) | [cube-detail.html](games/cube-detail.html) |
| 魔錶 Rubik's Clock | 互動教學 / 1～4 步解謎（查表確認最少步）/ 每日一題 / 完整打亂計時 / 照手上那顆教 / SVG | [clock.html](games/clock.html) | [clock-detail.html](games/clock-detail.html) |
| 踩地雷 | 保證不用猜（出題時先解一次）/ 會說原因的提示 / 反證法 | [minesweeper.html](games/minesweeper.html) | [minesweeper-detail.html](games/minesweeper-detail.html) |
| SQL 練習場 | 在瀏覽器裡跑 SQLite（sql.js / WebAssembly）/ 70 關從 SELECT 學到視窗函式、交易 / 77 條語法速查 / 16 個資料庫觀念小遊戲（正規化、B+ 樹、鎖、死結、當機復原）/ 錯誤訊息翻成中文 | [sql.html](games/sql.html) | [sql-detail.html](games/sql-detail.html) |
| 機械推理 | 26 種小遊戲：機械（齒輪、皮帶、滑輪、行星齒輪…）、結構（桁架、樑、搭橋…）、立體空間（數方塊、三視圖、折紙盒、滾骰子…）/、一般／魔王／地獄三種難度 / 當場出題、答完動給你看 / SVG | [mech.html](games/mech.html) | [mech-detail.html](games/mech-detail.html) |
| 一筆畫 Zip | 隨機出題＋唯一解檢查 / SVG | [zip.html](games/zip.html) | [zip-detail.html](games/zip-detail.html) |
| 數字方格 1→25 | 反應力 / 計時排行榜（全球排行榜：Supabase） | [schulte.html](games/schulte.html) | [leaderboard-detail.html](games/leaderboard-detail.html) |
| 超商店長 | 關聯規則（支持度、信賴度、提升度）/ 模擬 | [store-manager.html](games/store-manager.html) | [store-manager-detail.html](games/store-manager-detail.html) |
| 碩一生模擬器 | 文字冒險 / 數值平衡 | [lab-life.html](games/lab-life.html) | [lab-life-detail.html](games/lab-life-detail.html) |
| 養一隻果汁龍 | 養成 / 串起其他遊戲的獎勵（果汁＋22 個小禮物） | [pet.html](games/pet.html) | [pet-detail.html](games/pet-detail.html) |
| 果汁龍跑酷 | Canvas 跑酷 / 按住跳高（全球排行榜） | [runner.html](games/runner.html) | [leaderboard-detail.html](games/leaderboard-detail.html) |
| 晚餐吃什麼？ | 轉盤 / Canvas | [dinner-wheel.html](games/dinner-wheel.html) | [dinner-wheel-detail.html](games/dinner-wheel-detail.html) |

## 研究互動 Demo

共 35 個（其中 7 個是讀論文做的，頁面附書目與 DOI），大部分用同一份 8 筆超商交易（☕🍞🥛🍙🥚🥔）當例子。每個 Demo 都能一步一步看演算法怎麼跑，Java / Python 程式碼逐行高亮，程式檔放在 [`research/code/`](research/code/) 可直接執行。首頁 Research 區可以點主題標籤篩選。

- [🎓 大學畢業專題：MAMC 多 Actor 多 Critic 強化學習](research/mamc.html)（arXiv:2510.01083）：從格子世界 Q-learning 講起，互動示範「評審為什麼估太高」、分位數怎麼算目標 Q 值、用帕雷托前沿挑 actor、整個演算法逐步走、實驗結果；50 多個名詞都有白話解釋，附 [Python 範例](research/code/mamc_core.py)。
- [強化學習論文地圖](research/rl-map.html)：畢業專題參考的經典論文（TD、Q-learning、DQN、DDPG、TD3、SAC、REDQ…）誰改良自誰；24 篇都用白話寫清楚之前卡在哪、怎麼做、例子、結果，還有跟 MAMC 的關係。跟資料探勘的研究地圖分開。
- [研究闖關](research/quest.html)：35 個 Demo 的「🎯 練習模式」照閱讀路線排成 5 個世界的關卡，答滿 5 題、答對一半以上過關，答對率換星星。
- [研究地圖](research/overview.html)：所有資料探勘演算法「改良自誰」的關係圖、建議閱讀順序、比較表。
- [效能比賽場](research/benchmark.html)：在瀏覽器裡產生上萬筆隨機交易，實際跑頻繁／高效益樣式演算法，畫出門檻對時間的圖。
- [論文書架](research/papers.html)：讀過、做成 Demo 的論文（白話摘要＋DOI），以及每個 Demo 背後的經典原始論文，依年份排、可依主題篩選。

| 主題 | Demo |
|---|---|
| 頻繁樣式 | [Apriori](research/apriori.html)、[FP-Growth](research/fp-growth.html)、[Eclat](research/eclat.html)、[封閉與最大樣式（CHARM）](research/closed-patterns.html)、[週期性頻繁樣式（PFP-tree）](research/periodic.html)、[gSpan 圖形樣式](research/gspan.html) |
| 關聯規則・序列 | [關聯規則：信賴度與提升度](research/association-rules.html)、[序列樣式 PrefixSpan](research/prefixspan.html)、[GSP 與 SPADE](research/gsp-spade.html) |
| 高效益樣式 | [Two-Phase](research/two-phase.html)、[UP-Growth](research/up-growth.html)、[HUI-Miner](research/high-utility.html)、[EFIM](research/efim.html)、[Top-k 高效益樣式](research/top-k-hui.html)、[USpan 高效益序列](research/uspan.html)、[📄 FOTH（Inf. Sci. 2024）](research/foth.html)、[📄 HUOMIL 效益佔有率（IEEE Access 2023）](research/huomil.html) |
| 增量資料庫 | [FUP](research/incremental.html)、[CanTree](research/cantree.html)、[IHUP 增量高效益樣式](research/ihup.html)、[📄 PreTK 增量 Top-k（KBS 2025）](research/pretk.html)、[📄 IUOIL 增量效益佔有率（KBS 2024）](research/iuoil.html) |
| 資料串流 | [滑動視窗](research/sliding-window.html)、[Lossy Counting・Space-Saving](research/stream-counting.html)、[Count-Min Sketch](research/count-min.html)、[Bloom Filter](research/bloom-filter.html)、[HyperLogLog](research/hyperloglog.html)、[📄 HUOPS 滑動視窗佔有率（Inf. Sci. 2025）](research/sw-huop.html)、[📄 SWUPA 滑動視窗不確定樣式（ESWA 2026）](research/uncertain-sw.html)、[📄 DHOPM 衰減視窗佔有率（EAAI 2026）](research/dhopm.html) |
| 空間資料 | [四元樹與共位樣式](research/spatial.html)、[R-tree 與 kNN 查詢](research/rtree.html)、[IR-tree 空間關鍵字查詢](research/ir-tree.html)、[DBSCAN 密度分群](research/dbscan.html)、[Skyline：BNL 與 SFS](research/skyline.html) |

### 幾個從這些專案裡算出來的結果

- **無限井字棋被完整求解了**：116,074 個可達局面、先手必勝、13 手收官，而且<u>只有下四個「邊」格才贏</u> —— 中央與角落都是和局，和標準井字棋的開局理論完全相反。
- **Pentomino** 經典的中央 2×2 缺口共有 **520 個解**，正好等於文獻上的「65 個本質解 × 8 種對稱」。
- **SET** 隨機 12 張檯面平均藏著 2.78 組解，但有 **3.22%** 的機率完全無解（約每 31 副一次）—— 這解釋了為什麼「提示」按鈕必須兼任自動補牌；現在也支援三段難度的電腦對手，以及四位數房間碼、最多 6 人的連線對戰（WebRTC 直連，打不通時改走 MQTT 備援）。
- **1A2B** 解空間 5,040、回饋只有 14 種，資訊論下界是 4 猜；純邏輯推理跑完全部 5,040 個答案的平均成績是 **5.56 猜**。

推導過程與驗證方法都寫在各自的技術介紹頁裡。

## 檔案結構

```
.
├── index.html                 # 首頁（簡介 / 研究 / 技能 / 專案 / 競賽紀錄 / 聯絡）
├── CLAUDE.md                  # 給 AI 助手的專案說明（慣例、踩過的坑、驗證方式）
├── assets/
│   ├── logo.svg / logo.ico    # 站台圖示
│   ├── icons/                 # 每個作品的圖示（svg + 32/180 png）
│   └── me.jpg
├── electricity-tracker/       # 電費紀錄
├── research/                  # 研究互動 Demo（由 tools/research 產生）
│   └── code/                  # 可直接執行的 Java / Python
├── tools/                     # 產生技術介紹頁與研究 Demo 的原始檔、測試（見 tools/README.md）
└── games/
    ├── detail.css             # 所有「技術介紹」頁共用的樣式表
    ├── pentomino.html         # 每日挑戰（拖曳）+ 自由解答（求解器）
    ├── pentomino-detail.html
    ├── infinite-tictactoe.html
    ├── infinite-tictactoe-detail.html
    ├── vertical-gomoku.html   # 9×8 重力式五子棋 + 三段難度 AI
    ├── vertical-gomoku-detail.html
    ├── game-set.html
    ├── game-set-detail.html
    ├── 1A2B.html
    ├── 1A2B-detail.html
    ├── coc-card.html
    ├── coc-card-detail.html
    ├── electricity-detail.html
    ├── hanoi.html
    ├── cube.html
    ├── clock.html
    ├── minesweeper.html
    ├── sql.html
    ├── mech.html
    ├── zip.html
    ├── schulte.html
    ├── bingo.html
    ├── store-manager.html
    ├── lab-life.html
    ├── pet.html
    ├── runner.html
    ├── dinner-wheel.html
    └── chess/                 # Jellyfish Chess（多檔：index.html + js/ + data/ + vendor/，見下方說明）
```

## Jellyfish Chess（games/chess/）

首頁上只是一張普通的遊戲卡，點進去是一套完整的西洋棋工具。因為功能多、還要放 7 MB 的引擎，這是網站裡少數**不是單檔**的作品：

- **對弈**：跟 Stockfish 18（WebAssembly，跑在 Web Worker）下棋，10 段難度、可調思考時間、棋鐘（3+2～30 分），悔棋、提示、認輸，FEN／PGN 載入、PGN 匯出，自動存棋譜、重新整理接回。下完自動復盤，指出你的轉捩點。可以開「教練模式」：顯示評估條，走出大錯時先攔下來讓你重走。
- **戰術**：雙重攻擊、牽制、串擊、閃擊、引離、消除保護者、殺王、防守戰術；多步驟解答、走錯給提示、解完有解析，收藏、錯題重練、正確率，以及戰術積分（Elo，照你的積分挑難度接近的題）。題目由 `tools/chess/gen_tactics.mjs` 用 Stockfish 自我對弈找出來，每一步都是引擎驗證過的唯一好棋。
- **分析**：匯入 PGN，逐步評估、標出 Blunder／Mistake／Inaccuracy、最佳走法、變化，評估曲線可以點；即時 MultiPV 分析；在棋盤上試走會開支線，原本的棋譜保留。
- **開局**：8 個開局（ECO、主線逐步說明、主要變化、目的、典型戰術、常見錯誤、練習模式，並從你的對局找出你離開書上走法的地方來練；「我的開局樹」顯示你每一步走過哪些著法、各幾盤、勝率）。**殘局**：K+Q、K+R、王兵、對位、Lucena、Philidor，直接對 Stockfish 練。
- **健檢**：輸入 Lichess／Chess.com 帳號抓最近的對局，或貼上／開啟 PGN（可以很多盤），Stockfish 在瀏覽器裡一盤一盤分析，整理出輸棋原因（被將死／認輸／超時、一步大錯、領先被翻盤）、哪個階段最容易出錯、常犯的錯（掉子、沒看到殺棋、錯過吃子、沒抓住對手失誤、時間不夠）、各開局成績、最痛的幾步，並依弱點給改善建議與練習入口。最上面是「診斷結果」（你最常輸在哪、勝率都流失到哪裡、你 vs 對手）、能力雷達、每盤輸棋的關鍵一步（迷你棋盤畫出你走的和該走的）、準確度趨勢；「錯題特訓」把你自己犯過的錯變成練習題。
- **我的**：對局、戰術紀錄、收藏、筆記、分析結果存在 IndexedDB，可以下載／還原 JSON 備份。不需要帳號。
- 全部用相對路徑，放在任何子路徑都能跑；Service Worker 會留一份已載入的檔案，離線也能下棋。第三方授權見 [games/chess/LICENSES.md](games/chess/LICENSES.md)。

## 技術與設計原則

**沒有建置流程。** 沒有 npm、沒有打包工具、沒有 CI。改完 HTML 推上 `main`，GitHub Pages 就會部署。唯一的例外是技術介紹頁和研究 Demo：它們由 `tools/` 裡的 Python 腳本產生，要改請改原始檔再重新產生（見 [`tools/README.md`](tools/README.md)）。

- **遊戲頁是自我完備的單檔**：HTML + 內嵌 CSS + 內嵌 JS 全部在同一個檔案裡。優點是任何一頁都能單獨複製、單獨打開；代價是頁面之間有些重複的程式碼（例如粒子背景）。
- **技術介紹頁共用 [`games/detail.css`](games/detail.css)**：所有技術介紹頁的樣式高度一致，各自內嵌會變成多份 900 行的複本，所以抽成共用樣式表。
- **外部依賴只有幾個 CDN 資源**：Google Fonts（Space Mono / Syne 等）、[canvas-confetti](https://github.com/catdad/canvas-confetti)（過關特效）、[MathJax](https://www.mathjax.org/)（技術介紹頁的數學式）、[PeerJS](https://peerjs.com/) 與 [MQTT.js](https://github.com/mqttjs/MQTT.js)（SET 練功房的多人連線與備援通道）。沒有 CDN 也不會壞掉，只是少了特效、排版精緻度，或連線對戰功能。
- **視覺語言**：深色底 + 紫（`#7c3aed`）青（`#06b6d4`）漸層，`Syne` 做標題、`Space Mono` 做等寬與標籤。
- **資料一律留在本機**：卡牌交易站、電費紀錄、晚餐轉盤都存在瀏覽器的 `localStorage`，沒有後端、沒有帳號、沒有追蹤。

## 本機預覽

直接用瀏覽器開 `index.html` 就能看，但建議起一個本機伺服器（`file://` 下沒有 origin，`localStorage` 之類的 API 會受限）：

```bash
# Python 內建就有
python3 -m http.server 8770

# 或 Node
npx serve .
```

然後開 <http://localhost:8770>（測試腳本也預設用這個埠）。

## 想再加一個專案的話

1. 在 `games/` 放 `你的專案.html`（單檔，自我完備）。
2. 想寫技術介紹就在 `tools/detail/content/` 加一份內容、把專案加進 `build_detail.py` 的 `GAMES`，重新產生所有技術介紹頁（側欄交叉連結才會同步）。
3. 在 `index.html` 的 `#projects` 區塊複製一張 `.tile`（圖示、淺色版的小標籤、名稱、一句話說明、「直接玩」與「技術介紹」連結），並把 About 的「自己做的小工具與遊戲」數字加一。
4. 在其他新版技術文章的「其他技術剖析」側欄補上交叉連結，並同步 README 的專案表與檔案樹。
5. 新增的是研究 Demo 的話，照 [`tools/research/BRIEF.md`](tools/research/BRIEF.md) 做；首頁 `#demos` 清單加一列 `.demo`（名稱＋一句話說明），要加 `data-topics` 才篩選得到，README 的研究表也要補上。
6. 記得檢查：
   - `<html lang="zh-Hant">` 與 `<meta name="viewport">` 都要有，且**不要**鎖 `user-scalable=no`（違反 WCAG 1.4.4）
   - favicon 路徑從 `games/` 出發是 `../assets/...`
   - CSS 要有 `html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }`，而且放在字型的 `@import` 後面
   - 在 320 / 390 / 768 / 1280px 四個寬度看一下有沒有水平溢出

## 品質檢查

這個網站沒有測試框架，但改動時會用 Playwright + Chromium（本機伺服器開在 8770 埠）做幾件事：

- **全站掃描**：每頁攔截 JS 例外、驗證所有本地連結與資源是否存在、量測各尺寸下的水平溢出。
- **行為測試**：載入實際頁面模擬點擊與按鍵，驗證遊戲邏輯（例如 SET 的判定重入鎖、1A2B 的 A/B 判定是否自洽）。
- **演算法驗證**：把頁面裡的演算法原封不動抽出來跑窮舉或大量取樣，確認實作與理論一致（例如 SET 的 1,080 組、Pentomino 的 520 個解）；研究 Demo 則用各自的 `test.py` 拿隨機資料跟 Python 版交叉比對。

幾個踩過的坑值得記著：

- macOS 上的 headless Chrome 有 **500px 最小視窗限制**，`--window-size=390` 會變成「用 500px 排版再裁成 390px」，看起來像溢出 bug。要測行動版必須用 CDP 的裝置模擬。
- 測試環境連不到外部字型時，要把 `fonts.googleapis.com` 的請求直接擋掉（`route(..., abort)`），不然頁面會一直等字型。
- 樣式表裡 `@import` 必須是第一條規則，前面多了任何一行，字型就整個載不進來。
- 一步一步播放的說明框、Demo 的每張卡片都要先用最長內容的高度固定住，不然按「下一步」時下面的區塊會跟著跳。

---

© 2026 果汁龍

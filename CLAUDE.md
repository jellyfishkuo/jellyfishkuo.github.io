# 給 Claude 的專案說明

果汁龍（GitHub：jellyfishkuo）的個人網站，GitHub Pages：<https://jellyfishkuo.github.io>。

## 擁有者與溝通

- 擁有者是資料庫系統實驗室的碩一生，研究方向是資料探勘（頻繁／高效益樣式、增量資料庫、資料串流、空間資料）。喜歡自己做小工具、小遊戲。
- **一律用繁體中文（台灣用語）回覆。** 頁面文字也一樣，白話、具體，像在教學弟妹。
- **改完直接推到 `main`，不要開 PR。** 推之前一定要自己驗證（見下方）。
- 大部分使用者用手機看，手機版面優先。
- 不要寫「喝很多咖啡」之類的敘述（擁有者不喝咖啡）。Java 技能那格的 ☕ 是 Java 標誌，保留。

## 網站結構

```
404.html                找不到頁面時 GitHub Pages 顯示的頁面（果汁龍迷路）；路徑一律 / 開頭；從首頁的連結猜使用者要找哪一頁
index.html              首頁：開場 / 作品 / 研究 / 關於我（含技能）/ 競賽 / 聯絡；深色＝A 版面、淺色＝C「果汁龍樂園」版面
assets/theme.js         深色／淺色切換（<head> 同步載入；localStorage `jfk-theme`，沒選過跟系統）；有 a.back 的頁面自動放切換鈕。**左上角回首頁全站統一**：每頁放 `<a class="back" href="…index.html#projects">回果汁龍首頁</a>`（技術介紹頁是 `a.back-link`），theme.js 把內容換成果汁龍＋「回果汁龍首頁」並加 `.jfk-back`；外觀（高 36px，深色紫框膠囊、淺色白底黑框貼紙）只寫在 theme.css 的 `.jfk-back`，頁面自己只管位置。頁面沒有 `.jfk-switch-slot` 時，回首頁和切換鈕會排成最上面一排（`.jfk-topbar`）
assets/theme.css        子頁共用的淺色樣式（後半段由 tools/theme/lightify.py 產生，不要手改）
assets/dragon.svg       沒有底色的果汁龍（首頁開場、導覽列用）
assets/dragon-hold.js   果汁龍手上拿的東西（蘋果汁／牛奶／可樂／檸檬汁／西瓜汁／珍奶／葡萄汁／芒果冰沙，寵物等級解鎖；黃金蘋果汁看禮物數）：`jfkDragonURL(id, opt)` 畫出整隻龍（`opt`：`stage` 1～4 成長階段、`face` 表情 normal/happy/hungry/flat、`acc` 配件 emoji 陣列、`outline` 深色外框、`tall` 上面留帽子空間）、`jfkPetHold()` 讀寵物的 `hold`；寵物頁、首頁那隻、跑酷都用它。身體拆成頭（`HEAD`）和身體（`BODY`）兩組才能依階段改比例，跟 dragon.svg 是同一隻，改身體要兩邊一起改。衣櫃配件畫在 `ACC`（key 是 emoji），新增配件要在這裡畫，沒畫的會退回用 emoji 疊上去
assets/logo.svg|.ico|-32/-180.png   站台圖示（深色底的果汁龍，手拿蘋果汁）
assets/og.png、assets/og/<slug>.jpg   分享預覽圖：首頁用 og.png，其他每頁各一張（tools/og/build_page_og.py 產生）。新增頁面或改標題／說明／圖示後要重跑
assets/pet-mini.js      遊戲頁右下角的小果汁龍（只讀 jfk-pet-v1）：點牠講這頁的話（`PAGE`，key 是檔名）；過關時遊戲呼叫 `if (window.jfkPetCheer) jfkPetCheer('…')`；底下有按鈕就閃到另一邊、兩邊都擋就縮到邊緣（`dodge()`）；「收起來」同一分頁不再出現。新遊戲頁要在 theme.js 後面加 `<script src="../assets/pet-mini.js" defer>`，`PAGE` 補幾句、過關處補 cheer
assets/pet-gifts.js     其他遊戲送果汁龍的果汁＋小禮物：過關處呼叫 `if (window.jfkReward) jfkReward('遊戲', 瓶數, { key: '同一局只算一次', gift: '禮物代號' })`，記在 localStorage `jfk-gifts-v1`（`juice`／`plays`／`gifts`／`keys`）；右下角小果汁龍用 `jfkPetGain()` 在對話框多一行「🧃 +2 瓶・🎁 新禮物」。`GAMES` 是寵物頁來源表的名稱與說明，`GIFTS` 是禮物櫃清單（16 個；有些看遊戲本來的紀錄，例如賓果 `wins`、Zip `solved`）。頁面要在 pet-mini.js 前面載入（`defer`）。目前接上：Pentomino 每日、SET、1A2B、無限井字棋、立式五子棋（只算贏電腦）、河內塔（`hinted` 看過提示就沒有加碼）、西洋棋（`play.js` 的 `petReward()`、戰術題第一次答對）、晚餐轉盤與超商店長（只送禮物）
assets/step-dock.js    研究 Demo 底部固定的「◀ 上一步｜步驟 n / N｜下一步 ▶」（手機、電腦都有；電腦版（≥900px）右邊多放這一步的說明，取自同一張卡的 `.explain`）：捲到 Demo 區但看不到原本的上一步／下一步時才出現（手機要先捲過 80px），按下去就是幫你按原本的按鈕（練習模式、自動播放照舊；跳出題目時會捲到題目）。自己找「下一步」「上一步」按鈕配對，頁面不用改程式，只要模板 `<head>` 在 quest.js 後面加 `<script src="../assets/step-dock.js" defer>`（**新 Demo 也要加**）
assets/game-result.js  遊戲結算卡：`jfkResult({ icon, title, lines, record, again, againLabel })` 從底部滑出（不蓋盤面），剛拿到的果汁（pet-gifts.js 留的 `jfkLastReward`）會多一行並出現「去餵果汁龍」；重新開始時呼叫 `jfkResultHide()`。目前用在無限井字棋、立式五子棋、河內塔（最少步數過關可直接挑戰多一個盤子）；其他遊戲本來就有自己的結算畫面
assets/leaderboard.js  全球排行榜（Supabase 專案 mbqiskktmchazwtsbjnh；網址與 publishable key 是公開值，寫在檔案開頭）：目前只接數字方格（`schulte`）和跑酷（`runner`）。`jfkBoard.uploadUI(el, game, payload, onDone)` 放「🌏 上傳到全球排行榜」（第一次問暱稱，存 `jfk-board-name`；裝置代號 `jfk-board-device`，一台裝置一筆、只留最好的）；`jfkBoard.renderTop(ol, game, fmt, 10)` 一律畫滿 10 列（高度不變）。資料表與檢查成績的函式在 `tools/leaderboard/schema.sql`（只能透過 `submit_score`／`top_scores` 兩個函式讀寫，資料表本身 anon 讀不到；分數合理性檢查也在裡面，新增遊戲要改 `check (game in …)` 和函式）。暱稱不擋髒話（擁有者決定）。給沒學過程式的人看的介紹頁是 `games/leaderboard-detail.html`（`tools/detail/content/leaderboard.py`，首頁數字方格／跑酷卡片的「排行榜介紹」、兩個遊戲頁都連過去；改檢查規則時這頁的數字要一起改）。本機測試：localhost 時 localStorage `jfk-board-test` = `{url,key}` 指到假伺服器（tools/README.md）
最近玩過           theme.js 在遊戲頁（games/*.html 不含技術介紹、games/chess/、electricity-tracker/）記到 localStorage `jfk-recent-v1`（`[{p, t}]`，最多 6 筆），首頁 `#recent` 依首頁作品卡的連結排出最近 4 個
sw.js、manifest.webmanifest   整站離線快取＋加到手機主畫面（theme.js 會自動註冊 sw.js）。**manifest 只放在 index.html，不要每頁都加**：start_url 是首頁，iPhone 在任何一頁按「加入主畫面」都會變成開首頁。iPhone 用全螢幕（網頁 App）打開時，localStorage 跟 Safari 是分開的，所以電費紀錄這類存重要資料的頁面不要做成全螢幕 App。策略是「先抓網路、成功就存；抓不到才用存的」，所以不會卡舊版。**新增遊戲頁要加進 sw.js 的 `CORE`**；改 CORE 或快取規則就把 `VERSION` 加一。App 圖示 assets/app-192/512(.png、-maskable.png)。西洋棋有自己的 games/chess/sw.js
assets/icons/<name>.svg + -32.png + -180.png   每個作品的圖示（64×64、#12121c 圓角深色底、扁平圖形）
games/                  單檔遊戲／工具（HTML+CSS+JS 同一檔），以及 *-detail.html 技術介紹頁（由 tools/detail 產生）。每頁技術介紹第一段是「一分鐘看懂」，說明段落後面附關鍵程式碼（`PAGE['code']`，來源 `tools/detail/snippets/`）；擁有者要求寫到沒學過的人也能照著復刻，但**不要另外開教學分頁**。首頁每個作品都有技術介紹（數字方格、跑酷共用排行榜介紹；Notion 解題筆記除外），新增作品也要寫一頁：`tools/detail/content/<name>.py`＋`snippets/<name>.html`（可以自己打開來玩的簡化版，數字要實際跑過）＋`build_detail.py` 的 `GAMES`＋首頁卡片「技術介紹 →」＋`DETAIL` 台詞＋README＋分享圖
research/               研究互動 Demo（由 tools/research 產生）與 research/code/ 可執行的 Java / Python
electricity-tracker/    電費紀錄（index.html + script.js + style.css）
stock/                  股票庫存（擁有者自己用，不放首頁、不放 README；noindex）。交易存 localStorage `jfk-stock-portfolio-v1`；收盤價由 .github/workflows/stock-quotes.yml 每個交易日 15:40～22:10 跑幾次 tools/stock/fetch_quotes.py 寫進 **`stock-data` 分支**（latest.json、每檔歷史 hist/<代號>.json、names.json；每次 force-push 成只有一個 commit，main 不放資料免得 repo 每天長大），頁面從 `raw.githubusercontent.com/.../stock-data/` 讀（快取最多 5 分鐘）；更早的歷史用 stock-backfill.yml 補
tools/                  產生頁面的原始檔與測試，見 tools/README.md
```

**由原始檔產生的頁面不要直接改 HTML**：`games/*-detail.html` 改 `tools/detail/content/*.py`；`research/*.html` 與 `research/code/*` 改 `tools/research/<page>/*.tpl`。改完重新產生（指令在 `tools/README.md`）。

## 作品一覽與重點

| 頁面 | 重點 / 注意事項 |
|---|---|
| `games/pentomino.html` | 每日挑戰（拖曳；完成的日期記在 `jfk-pentomino-days-v1`，日期旁 `#p-streak` 顯示連續天數，一直佔位置、0 天用 visibility 藏）＋ 自由解答（求解器、可一鍵標出今天日期）。電腦版（≥1024px）三欄：左 `.side-card`（說明、計時、按鈕、`.howto`）｜中盤面｜右 8×8 托盤（`solutionDesktop`，`.` 是空格）或「計算結果」卡；兩個模式三欄一樣寬，切換分頁盤面不動。手機（≤1023px）`.side-card` 是 `display: contents`、用 `order` 排成「表頭→盤面→按鈕」。斷點 JS `SIDE_BY_SIDE_MIN` 和 CSS 1023/1024 要一致 |
| `games/game-set.html` | SET：單人、電腦對手、**多人連線（最多 6 人）**。房主權威制；WebRTC（PeerJS，自訂 iceServers 時要自己列 TURN）打不通 10 秒後改走 MQTT 備援（EMQX、HiveMQ）。暱稱、等待室、全員同意才重新開始、斷線同房號重回（同暱稱合併紀錄）、配對亮 0.8 秒＋上方縮圖提示、同一局鎖定牌面排法。深色版是 `[data-theme="dark"]` 一段覆寫（牌維持白底、`--set-purple` 是牌面顏色不要改，介面上的紫字另外改亮）。 |
| `games/1A2B.html`、`infinite-tictactoe.html`、`vertical-gomoku.html`、`coc-card.html` | 各有技術介紹頁。1A2B 有數字筆記（`notes`，0 不確定／1 排除／2 確定，只是記號）；勝場／最佳存 localStorage `jfk-1a2b-v1`，數字鍵盤上方那行（`#kbLast`）顯示上一次的結果（手機看不到下面的紀錄），重複猜同一組不算次數；無限井字棋、立式五子棋記住對手／難度／先後手（`jfk-ttt-prefs-v1`、`jfk-gomoku-prefs-v1`） |
| `games/bingo.html` | 賓果連線：每人 5×5 填 1～25（隨機排／自己排），輪流喊數字（每次 20 秒，超時系統用 `pickFor()` 代喊），先連成 5 條（房主可改 3 條）線的人贏、同時達標一起贏。跟電腦玩（1～3 隻，`BOT_NAMES`）或多人連線**最多 8 人**（`MAX_PLAYERS`；理由寫在 SET 技術介紹「為什麼最多 6 人」）。連線層照抄 SET（PeerJS＋MQTT 備援、hello／心跳／同名接回／房主重整恢復），topic `jellyfishkuo/bingo/v1/`、PeerJS 前綴 `jellyfish-bingo-room-`。權威端（電腦模式的自己、連線的房主）持有 `G`，每次變動 `publish()` 用 `viewFor(id)` 發給每人各自的畫面（看不到別人的格子，結束時才公開）；畫面一律只照 `V` 畫。中途加入的人觀戰到下一局；大家都離線時暫停。紀錄 localStorage `jfk-bingo-v1`（`games`、`wins`、`juice` 玩完 1 瓶贏 3 瓶、`best`）。測試 `tools/bingo/test_ai.py`、`test_online.py` |
| `games/hanoi.html` | 河內塔：自己玩（盤子可以拖、也可以點兩下；拖曳就是幫你點來源和目標柱，走同一個 `onPegClick`；任意盤面的最佳提示）＋ 看遞迴怎麼解（Python/JS/C++ 逐行高亮、呼叫堆疊） |
| `games/cube.html` | 魔術方塊教室（原 F2L 教室；舊網址 `cube-f2l.html`、`cube-f2l-detail.html` 留成轉址頁，送禮物的代號照舊是 `cube-f2l`，免得舊紀錄對不上）：七個分頁「入門（含握法與手指技巧）／十字／F2L／OLL／PLL／練習／空間感」。十字：只看 4 個白色邊塊，開分頁時 BFS 建 24⁴ 表（`crossTables`，約 0.2 秒、最遠 8 步），`crossSolve` 給最少步數解。OLL 57（`OLL_ALGS`，指紋 `ollSig`；星號＝兩段式 OLL 會用到的）、PLL 21（`PLL_ALGS`）：題目一樣是公式倒著做，F2L／OLL／PLL 三個分頁都由 `makeLibrary()` 產生（`LIB.f2l`／`LIB.oll`／`LIB.pll`）；判斷轉好前先用 `upright()` 把整顆轉回白下綠前（公式可能有 x、r、M）。空間感的「下一題」放在題目上面（使用者嫌要捲下去），電腦按 Enter 也是下一題。空間感：粉紅點標一張貼紙（`view.mark`，key＝`h|原本的面`），問轉完跑到哪（點方塊，`onTap` 用畫的時候記下的 `hits` 四邊形找點到哪張）或選轉法（`view.ring` 標終點，干擾選項保證終點不同），起點終點都在上／前／右三面；紀錄 `store.space`，每答對 10 題 `jfkReward`。模型是 26 顆小方塊（`h` 原位置、`p` 現在位置、`m` 3×3 整數旋轉矩陣），`#region core` 跟 `tools/cube/core.js` 同一份；轉法支援 RLUDFB、小寫寬轉、MES、xyz。顏色：黃上白下、綠前橘右。41 種情況的公式在 `CASE_ALGS`（`tools/cube/triggers.js` 搜尋「U 調整＋三步積木／大錘」最多四組、`pick.js` 挑最短），題目＝公式倒著做（`invertAlg`），載入時再挑一個 U 讓目標兩塊盡量看得到（`withU`、`visible()`），其他做法自動補 U 讓它解同一個擺法。公式下的彩色底線（拿出來／調位置／配對／放進去／準備）由 `segKinds()` 看狀態判斷，不要手寫。canvas 自己畫 3D（遠的先畫、`drawArrow` 用角速度外積算箭頭方向）；上層其他塊灰色（`grayLL`）。說明框／公式框高度由 `P.reserve()` 量全部情況的每一步固定。紀錄 localStorage `jfk-f2l-v1`（`learned`、`solved`、`practiced`、`days`）；練習每 5 題 `jfkReward('cube-f2l', 1)`。OLL／PLL 公式檢查 `node tools/cube/ll.js`。測試 `python3 tools/cube/test.py` |
| `games/zip.html` | 一筆畫（像 LinkedIn Zip）：題目無限多，不做每天一題（使用者要求）。**最後要停在最大的數字上**：走到它（`P.K`）就不能再往前（`canStep`），過關也要求最後一格是它；解題器本來就要求終點是它。出題器：backbite 隨機一筆畫路線 → 放數字、加牆 → 解題器確認唯一解 → 拿掉多餘數字；題號 `#大小-難度-種子` 放網址可分享。紀錄存 localStorage `jfk-zip-v1`。電腦：點一下線的尾端進入「跟隨滑鼠」模式（不用按住），移動時把上一點到這一點的線段切成 0.1 格的小段逐格處理（`traceTo`／`enter`，含 `getCoalescedEvents()`），斜切過角落會補上中間那格（優先正前方那格）；往回收：手指走進線頭旁邊（含斜對角）、最近走過的 3 格之一的中間，就收回到那格（`recentBack`；轉彎處往回斜切過轉角也收得回去），更早的線劃過不收、只有點下去才收；放開時手指在這種格子上就照畫面收回；畫面上線的尾端跟著手指連續伸縮（`finger`＋`linePts()`，只影響畫，不影響哪一格算走過），重畫用 `requestDraw()` 每幀最多一次；方向鍵／WASD 也能走 |
| `games/store-manager.html` | 超商店長：5 週，每週隨機的顧客模型（每週一樣「大家都買」的陷阱商品＋幾條隱藏規則），玩家看 80 張收據、用分析工具看支持度／信賴度／提升度，挑最多兩組優惠（每組廣告費 $150）；效果＝只買其中一樣的客人依「真正的提升度」順手多買。評等是跟每週最佳兩組比的比例。紀錄 localStorage `jfk-store-v1`（`best`、`games`、`juice` 給寵物）；`?seed=` 固定題目方便測試 |
| `games/lab-life.html` | 碩一生模擬器：18 週，每週選一件事（讀 paper、跑實驗、準備 meeting、唸書、休息、出去玩），之後 meeting、第 9／17 週考試、隨機事件（第 13～16 週有投稿相關事件）。實驗進度 = 8 + 知識/4，心情 <30 打六折；體力 0 會病倒一週。6 種結局（圖鑑）。紀錄 localStorage `jfk-lab-v1`（`runs`、`endings`、`juice`）。**不要寫喝咖啡**，補體力用蘋果汁 |
| `games/pet.html` | 養一隻果汁龍：果汁＝其他遊戲紀錄算出來的（Zip 每題 1、研究闖關每顆星 2、超商店長 `juice`、碩一生模擬器 `juice`、跑酷 `juice`、數字方格 `juice`、每日簽到 3，按鈕小字顯示連續簽到天數 `signStreak()`）＋`jfk-gifts-v1` 的 `juice`（`rewardRows()`，用 `assets/pet-gifts.js` 送的）減掉已餵的；有自己紀錄的遊戲改 `sources()`，沒有的就呼叫 `jfkReward` 並在 pet-gifts.js 的 `GAMES` 加一行。禮物櫃：拿到的禮物最多 3 個擺進房間（`pet.shelf`，`SHELF_AT`），從遊戲回來有新禮物會講（`pet.seen`）。手上拿的「黃金蘋果汁」（`gold`）不看等級，收集 `JFK_GOLD_NEED`（8）個禮物才解鎖（`holdOk()`）。餵食長大（蛋→寶寶→小→果汁龍→大，`STAGES`；滿 3 瓶才孵化，判斷一律用 `hatched()`，不要用 `pet.xp` 是不是 0），等級解鎖配件（畫進果汁龍的 SVG，見 dragon-hold.js 的 `ACC`；表情跟著飽足變，摸頭／餵食時開心 1.8 秒）、手上拿的東西（`pet.hold`，清單在 `assets/dragon-hold.js` 的 HOLDS）和背景。飽足每 10 分鐘少 1 格（`DROP`，首頁那隻也寫了一份；`#full-n` 顯示還有多久少 1 格，每 30 秒更新）；掉到 0 不會死，只會「餓扁扁」（`.pet.flat`）。新的蛋從 4/10 開始，蛋的飽足不會掉、可以一直餵到孵化。隱藏彩蛋：4 秒內連點寵物 10 下得 30 瓶（存在 `pet.bonus`，算進 `earned()` 但不列在來源表）；3 秒內連點「飽足」兩個字 5 下切換「無限胃」（`pet.glutton`，吃飽也能餵，開著時標籤顯示「飽足・無限胃」）。兩個都是擁有者要的，不要寫在畫面說明或 README。localStorage `jfk-pet-v1`。首頁也有一隻（index.html 的 `.hpet`，只讀不寫；固定在視窗上，在最下面一條（高 ≤ 140px 或 20%）每秒 22px 慢慢散步、停 2.5～7.5 秒，講話／收起來／餓扁扁／prefers-reduced-motion 時不走；位置用 JS 設 transform，自己有一份 STAGES，改大小規則時兩邊一起改；收起狀態存 `jfk-pet-home`；手機（<600px）小一號（最大 52px）、只在右下角附近走，捲動時躲到螢幕外（`.away`），停 0.9 秒再出來。遊戲頁的 pet-mini.js 手機也縮成 0.8 倍、捲動時一樣躲起來） |
| `games/schulte.html` | 數字方格 1→25（舒爾特方格）：5×5 打亂 1～25，照順序點。按開始倒數 3 秒才翻開、翻開才計時（排行榜公平）；點用 `pointerdown`（快），鍵盤走 click；點錯記失誤不扣時間；切到別的 App 這局作廢。紀錄 localStorage `jfk-schulte-v1`（`runs`、`juice` 每局 1 瓶、`top` 最快 10 筆 `{t,m,d}`）。「我的」排行榜在本機；「🌏 全球」分頁和結束畫面的上傳鈕來自 leaderboard.js，上傳時一併送出 25 下點對的時間（`taps`）讓資料庫檢查 |
| `games/runner.html` | 果汁龍跑酷：canvas，世界座標以畫面高 = 100 計，換螢幕手感不變。點一下跳、按住（最多 0.26 秒）重力變小跳更高；地上 🐛／📅／OOM、空中 ✉️（400m 後才有雙 bug 與 OOM）；🍎 無敵 4 秒。碰撞框比圖小一圈。紀錄 localStorage `jfk-runner-v1`（`best`、`runs`、`juice`，每次最多算 10 瓶給寵物）。結束時畫面底部 `#upBox` 可上傳全球排行榜（送距離＋遊戲秒數，資料庫用速度上下限檢查），下方 `#grankSec` 是全球前 10。切走（`visibilitychange`）會暫停（`state === 'pause'`），點一下繼續；手機跑的時候點畫面下方空白處也能跳 |
| `games/chess/` | Jellyfish Chess（**多檔**，例外於單檔慣例）：`index.html`＋`chess.css`＋`js/`（ES modules：`app.js` 路由與共用 UI、`board.js` 棋盤、`engine.js` Stockfish Worker 包裝、`store.js` IndexedDB＋偏好（DB 版本 2 加了 `meta` store：戰術積分 `puzzleRating`）、`review.js` 失誤分級與整盤評估（分析頁、對弈的「對完自動復盤」、健檢共用；`reconcile()` 讓前後評估一致：走了最佳步時走前分數＝走後分數，評估條不會因為搜尋雜訊亂跳，分析頁、健檢都要過它，對弈教練模式另外沿用走前分數）、`play/tactics/analysis/openings/endgames/my.js` 六個功能，加上 `insights.js`＋`insights-core.js`「健檢」：從 Lichess API（`/api/games/user/`）／Chess.com 公開 API（archives）抓對局或貼 PGN，存 IndexedDB `imports`（DB 版本 3），批次 `evaluateGame` 後彙整輸棋原因、階段、失誤類型（`MOTIF`）、開局成績，`advise()` 依門檻排出建議，`lossBreakdown()`（勝率流失來源）、`skills()`（能力雷達 8 項）、`verdict()`（一句話診斷）、`detailFor()`（每條建議的原因、檢查表、練習菜單、目標、例子）、`dailyMenu()`（今天的訓練菜單）；core 不碰畫面，Node 也能跑；小圖（迷你棋盤、雷達、勝率曲線、趨勢）在 `mini.js`；電腦版（≥1100px）左邊 `.ins-side` 固定的匯入／進度／對局清單、右邊 `.ins-report` 兩欄卡片（`.full` 佔整列）、`.cx-main.dash` 放寬到 1480px；其他有棋盤的頁在 ≥1200px 棋盤照螢幕高度放大（`--bw`）並放在正中間：模組照樣只 append 到 `app.panel`，`app.balance()`（MutationObserver，只在卡片增減、跨斷點時重分）把前面約一半高度的卡片搬到左邊 `#panel-left`，所以不要用 `app.panel.children` 找卡片、要留參照；「我的」兩欄；`drill.js`「錯題特訓」（路由 `#drill`，不在導覽列）把匯入對局裡自己的大錯／錯誤變成題目，走完勝率跟最佳差 6% 以內就算對，紀錄存 meta `drill`；間隔複習：答錯的至少隔 `FAIL_GAP`（6）題才再出，答對的隔 8、16、32…題，最近出過的 4 題不馬上重出）＋`data/`（`tactics.js` 由 `tools/chess/gen_tactics.mjs` 產生、`lichess.js` 由 `tools/chess/import_lichess.mjs`／Actions「Lichess 戰術題匯入」產生，都不要手改；`openings.js`、`endgames.js` 手寫，改完跑 `node tools/chess/check_data.mjs`）＋`vendor/`（chess.js 1.4、Stockfish 18 lite single WASM，不走 CDN）＋`pieces/`（cburnett SVG）＋`sw.js`（network-first 離線快取）。首頁卡片排在第 3 張（前 6 張之內，使用者要求；跟其他卡一樣大）。路徑一律相對（支援子路徑部署）。IndexedDB `jellyfish-chess`、localStorage `jfk-chess-prefs-v1`。chess.js 不會擋「不輪到走的一方被將軍」的 FEN（Stockfish 會回 `bestmove (none)`），載入 FEN 一律先過 `ui.js` 的 `fenProblem()`。測試：`python3 tools/chess/test_chess.py` |
| `games/dinner-wheel.html` | 晚餐轉盤：選項存 localStorage（`dinner-wheel-v1`），新增預設選項時調 `DEFAULTS_VERSION` 與 `ADDED_IN`，舊使用者會自動補上；轉盤文字由 `fitLabel()` 依扇形寬度與中間按鈕縮字，放不下才加「…」 |
| `electricity-tracker/` | 電費紀錄：localStorage `electricityMeterRecords_v1`；4 位數電表 9999→0000 視為繞圈；跨天用電依時間平均分配；匯入時整理 Excel 改過的日期格式 |
| `research/apriori.html`、`fp-growth.html`、`eclat.html`、`closed-patterns.html`、`association-rules.html`、`prefixspan.html`、`two-phase.html`、`up-growth.html`、`high-utility.html`、`top-k-hui.html`、`incremental.html`、`cantree.html`、`sliding-window.html`、`stream-counting.html`、`count-min.html`、`spatial.html`、`rtree.html`、`dbscan.html`、`efim.html`、`gsp-spade.html`、`gspan.html`、`bloom-filter.html`、`skyline.html`、`periodic.html`、`uspan.html`、`ihup.html`、`hyperloglog.html`、`ir-tree.html`、`foth.html`、`sw-huop.html`、`uncertain-sw.html`、`pretk.html`、`iuoil.html`、`dhopm.html`、`huomil.html` | 研究 Demo（35 個；最後 7 個是擁有者讀過的論文做的，頁面有「📄 論文」卡放書目與 DOI，不放 PDF；首頁 Research 的主題標籤可以篩選；新增 Demo 時卡片要加 `data-topics`）：大多用同一份 8 筆超商交易（☕🍞🥛🍙🥚🥔），一步一步看＋Java/Python 逐行高亮＋可下載執行。每個 Demo 都有「🎯 練習模式」（猜下一步，規格見 `tools/research/BRIEF.md`；新 Demo 也要寫自己的 `quizFor` 和 `quiz_test.py`） |
| `research/quest.html`、`assets/quest.js` | 研究闖關：每個研究 Demo 的 `<head>` 載入 `assets/quest.js`（寫在各 `.html.tpl`），它只看畫面（`.quiz` 加上 `done` 就是答一題、有 `miss` 是答錯）把答題記到 localStorage `jfk-quest-v1`，不碰各頁的練習模式程式；網址 `?quiz=1` 自動打開練習模式並顯示右下角進度。同一次答滿 5 題且答對 ≥50% 過關，星星看答對率（50/70/90%）。關卡清單在 quest.html 的 `WORLDS`，**新增 Demo 時要加進去，模板也要加 quest.js** |
| `research/papers.html` | 論文書架：上面是擁有者讀過、做成 Demo 的論文（手寫卡片，新增讀過的論文要加一張）；下面是經典論文，資料在頁面 JS 的 `PAPERS` 陣列（一行一篇，新增 Demo 時補上原始論文），連 Google Scholar 搜尋，不放 DOI（會議論文常沒有）。首頁 Research 標題下方第三個入口 |
| `research/overview.html`、`benchmark.html` | 研究地圖（關係圖＋閱讀路線＋比較表，`tools/research/overview/build.py` 自己有一份演算法清單，新增 Demo 時要補）與效能比賽場（Web Worker 實跑，`tools/research/benchmark/algos.js`）；首頁 Research 標題下方兩個入口 |

首頁 About 的「小遊戲與工具」數字（目前 18；旁邊「研究互動 Demo」35 也要跟著 Demo 數改）在新增 Projects 作品時要跟著改。首頁作品區先只顯示剛好排滿的兩排（`#tiles`，依實際欄數算：電腦 5 欄＝10 張、手機 2 欄×3 排＝6 張；其餘按「看全部」展開），想放在前面的作品就排在前 6 個（手機也看得到）。晚餐轉盤排第 4 張（使用者要求），賓果排第 5 張，數字方格排第 6 張（有全球排行榜，手機也看得到）。首頁開場下方的「最近更新」（`.news`）是手寫的，做了值得一提的新東西就在最上面加一則、保持最多 3 則；第一則下面那行（`#newsLive`）由 leaderboard.js 的 `jfkBoard.top()` 填目前全球第一名。關於我「100+ 演算法解題紀錄」連到擁有者的 Notion 解題筆記（不放在作品區；首頁果汁龍 `SITE` 那組台詞的 key 就是這個連結）。手機版開場下方有一排「跳到」（`.jump`，只在 <600px 顯示）；競賽在手機只先放 PUPC、TOPC，其他 `li.later` 按「再看 3 項競賽」展開（新增競賽時按鈕文字要改）。大頭照用 `<picture>`：`assets/me.webp`（640px 正方形，擁有者指定 IMG_4418 畢業服照、上面天空裁掉；網址帶 `?v=` 版本號，換照片時要改，不然瀏覽器會顯示舊的；電腦放右欄最寬 380px，手機（≤760px）縮成 36% 寬放在第一段文字右邊）＋ `me.jpg` 備援。頁尾不放 email 明碼（擁有者同意，避免被抓去寄垃圾信）。新增作品或研究 Demo 時，`README.md` 的專案表／研究表也要同步。

首頁全站搜尋（導覽列放大鏡，`/` 或 Ctrl+K 打開）：資料**直接從首頁 DOM 讀**（`#tiles` 作品卡與「技術介紹」連結、`#research .hub`、`#demos .demo` 含主題標籤、關於我／競賽／聯絡段落），新增作品或 Demo 不用另外維護清單；`SYN` 是中英互通（tree↔樹…）。首頁果汁龍講話：跟整個網站連起來，不只講會給果汁的遊戲。台詞分類：`SITE`（每個作品一組，key 是首頁卡片的連結）、`DETAIL`（技術介紹冷知識）、`HUB`（研究入口）、研究 Demo（從 `#demos` 隨機挑＋`DEMO_SAY` 換說法）、`OWNER`（競賽、研究、技能、聯絡）、`timeLines()`（時段、週末、深淺色）、`recordLines()`（讀各遊戲 localStorage，只讀）、`LINES.self`；`CATS` 是各類權重。首頁上沒有那個連結的台詞不會講（作品拿掉就自動消失）；最近 15 句不重複（`sessionStorage` `jfk-pet-recent`）；孵蛋、餓了才偶爾提醒；每個分頁進首頁 12 秒後主動講一次（`jfk-pet-said`，收到角落時不講）。**新增作品時在 `SITE` 補一組台詞**，有技術介紹就在 `DETAIL` 補一句；台詞內容要對照頁面寫，不要寫網站上沒有的功能。

分享預覽（og／Twitter 標籤）：新頁面要有 `<title>` 和 `<meta name="description">`，再跑 `python3 tools/og/add_og.py <頁面或研究 Demo 樣板>`；技術介紹頁由 `build_detail.py` 自己產生。分享圖是 `assets/og.png`（1200×630，原始檔 `tools/og/og.html`，用 Playwright 截圖）。分享圖上寫了「35 個研究 Demo」「18 個小遊戲與工具」，數字變了要改 og.html 重新截圖。

## 開發慣例與踩過的坑

- 單檔、零建置、零框架；外部只用 CDN（Google Fonts、PeerJS、MQTT.js、canvas-confetti、MathJax）。例外：西洋棋把 chess.js 和 Stockfish WASM 放在 `games/chess/vendor/`（要離線、要在 Worker 裡跑）。
- 視覺有兩套，用 `assets/theme.js` 切換、`<html data-theme="dark|light">` 決定：
  - 深色（A）：深底、紫 `#7c3aed` / 青 `#06b6d4`，標題 `Syne`、等寬 `Space Mono`，細框，小標「// 01 — PROJECTS」。
  - 淺色（C，果汁龍樂園）：淺綠底 `#e9f7d9`、白卡片、粗黑框 `#1d2b12`＋硬陰影、果汁橘 `#ffb02e`、蘋果紅圓點標題，字型 `Noto Sans TC` 900；程式碼框也用淺色。
  - 兩套版面可以不一樣（使用者要求），只屬於一種主題的元素用 `.only-dark` / `.only-light`。首頁自己寫兩套；研究 Demo 與技術介紹頁用 `assets/theme.css`（淺色共用樣式＋自動算出的 `--lt-*` 顏色）＋ `tools/theme/lightify.py`（把 `<style>` 裡寫死的顏色換成 `var(--lt-xxxx, 原色)`），JS 畫出來的 `fill`/`stroke`/`style=` 顏色由 `theme.js` 在畫面上自動換。新頁面或新顏色要重跑 lightify（見 `tools/README.md`；遊戲頁加 `--root`）。頁面自己的淺色規則寫 `[data-theme="light"] ...`，lightify 不會動它。棋子、牌面等遊戲內容的顏色不要被換：容器加 `data-keep-color`，或整頁 `<meta name="jfk-paint" content="off">`；canvas 要聽 `themechange` 重畫。切換鈕位置：頁面放 `.jfk-switch-slot`（`.corner` 是右上角），沒有就跟 `a.back`／`a.back-link` 同一列。電費紀錄用自己的 style.css 變數切換。研究 Demo 與作品圖示另有淺色版 `-light.svg`（`tools/theme/icons_light.py` 產生；作品圖示要在 `PROJECTS` 寫換色），新增時要重跑。淺色下的彩色字保留原本色相（紫還是紫），由 `tools/theme/palette.py` 壓深。
- **不要用 `top`、`name`、`status`、`parent` 當全域變數或函式名**（`const top` 曾讓整頁掛掉）。
- **內容會變長變短的區塊，不能推動旁邊或下面的其他區塊**（使用者明確要求，所有程式都適用）。一步一步播放的說明框用最長說明的高度固定；Research Demo 的每個 `.card` 由 `reserveBlockHeights()` 把每一步都畫一次、用最高的那次固定（分段量，不卡畫面），新 Demo 也要接上。要切換顯示的提示文字用 `visibility` 切，不要清空內容。驗證：從頭按到尾，每個區塊的位置都不能變。
- 每頁的 CSS 都要有 `html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }`，不然手機瀏覽器會自動放大部分文字，程式碼框的字一行大一行小。**這行要放在字型的 `@import` 後面**（`@import` 必須是樣式表的第一條，前面有任何規則就會失效、字型整個跑掉）。
- 遊戲頁的 CSS 要有 `* { touch-action: manipulation; }`（在 text-size-adjust 那行後面），不然手機連點兩下按鈕會放大畫面；不要用 `user-scalable=no`（兩指縮放要留著）。需要自己處理觸控的 canvas 另外設 `touch-action: none`。
- 程式碼框自動捲動只捲框本身（`pre.scrollTo`），不要 `scrollIntoView` 捲整頁。
- grid 子元素加 `min-width: 0`；寬內容（程式碼、表格）在自己的框內捲動。
- 手機標題用 `nowrap` 時要搭配依螢幕寬度縮放的字級，不然放大字體或窄螢幕會撐破頁面。
- 使用者輸入（暱稱、選項名稱…）一律用 `textContent`，不要塞進 `innerHTML`。
- localStorage 一律包 try/catch，被擋時頁面照樣能用。
- 改 localStorage 的資料格式或預設值時，要處理已經存了舊資料的使用者。

## 驗證（推之前）

- 本機伺服器：`python3 -m http.server 8770`（repo 根目錄），用 Playwright + Chromium 測。外部字型會被擋，測試時 `route("**/fonts.googleapis.com/**", abort)`。
- 至少檢查：沒有 pageerror；手機 375px（必要時 320px、放大字體）`document.documentElement.scrollWidth` 等於視窗寬；截圖自己看過。
- 演算法類：用隨機資料把頁面 JS 跟 Python / 暴力法交叉比對（各 Demo 的 `test.py`）。
- Java：`javac -encoding UTF-8`，執行加 `-Dstdout.encoding=UTF-8`。
- 不要把 `__pycache__`、`*.class`、測試截圖 commit 進去（`.gitignore` 已設）。

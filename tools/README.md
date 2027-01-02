# tools：產生頁面與測試用的原始檔

網站本身沒有建置流程，大部分頁面是手寫的單一 HTML。但有兩類頁面是**由這裡的原始檔產生的**，要改它們請改這裡，再重新產生，不要直接改產出的 HTML：

| 產出 | 原始檔 | 怎麼重新產生 |
|---|---|---|
| `games/*-detail.html`（技術介紹頁） | `detail/content/<name>.py` + `detail/build_detail.py`（共用外框） | `cd tools/detail && python3 -B build_detail.py <name> ...` |
| `research/<page>.html` 與 `research/code/*.java`、`*.py` | `research/<page>/` 裡的 `*.tpl` + `build.py` | `cd tools/research/<page> && python3 -B build.py ../../../research/code` |

需要 Python 3；測試另外需要 `pip install playwright`（瀏覽器用系統裝好的 Chromium 即可）。所有腳本都用相對路徑找 repo 根目錄，從哪裡 clone 都能跑。

## detail/：技術介紹頁

- `build_detail.py`：共用外框（標題、分頁、側欄「其他技術剖析」、Quick Facts）。`GAMES` 清單決定側欄的交叉連結，新增一頁要加進去，然後**重新產生所有頁面**，側欄才會同步。
- `content/<name>.py`：每頁內容，定義 `PAGE = dict(...)`。可用的輔助函式：`case(no, title, symptom, cause, fix, check=None, lesson=None)`、`callout(kind, title, body)`、`table(headers, rows)`。案例編號 `#n` 要連續，新增案例後記得重新編號、檢查內文交叉引用（例如「見問題 #23」）。
- `PAGE` 可選的 `play_href` / `play_label`：試玩按鈕不在 `games/` 裡時用（例如電費紀錄）。
- 程式碼節錄：`PAGE['code'] = {段落 id: [(key, 標題), …]}` 會把程式碼接在那個段落後面。程式碼來自 `snippets/<name>.html`（每頁一個自己就能打開來玩的簡化版，用 `// #region key` … `// #endregion` 標段落；`file:xxx.sql` 是整個檔案）。改了 snippets 要用瀏覽器打開確認能玩、F12 沒有紅字。`code(src, title, lang)` 是程式碼框（右上角「複製」由 detail.js 接上）。每頁第一個分頁最前面還有一段「一分鐘看懂」，給完全沒學過的人。
- `check_detail.py <name>`：開本機伺服器（埠 8770，服務 repo 根目錄）後跑，檢查分頁切換、目錄跳轉、深層連結、手機寬度與 JS 錯誤。
- 寫作原則：寫「遇到什麼問題、怎麼修」，不要寫成貼程式碼；繁體中文、白話。

## research/：研究互動 Demo

每個子資料夾一個 Demo：

- `<Name>.java.tpl`、`<name>.py.tpl`：程式碼模板。每行行尾可以加 `«tag»` 標記，表示這行屬於哪個步驟（例如 `«join»`、`«prune»`）；`«tag{»` … `«}tag»` 標一整段；`«hide»` / `«hide{»…«}hide»` 是只放在下載檔、不顯示在網頁上的部分（import、main）。
- `build.py`：把模板拆成兩份——乾淨的原始碼寫到 `research/code/`（可直接下載執行），以及帶標記的 JSON 嵌進 `<page>.html.tpl` 的 `/*CODE_JSON*/null`，產生 `research/<page>.html`。所以**網頁上高亮的程式碼和下載的檔案永遠同源**。
- `<page>.html.tpl`：頁面本體。JS 裡照同樣的演算法跑一次、把每一步記成 trace，上一步／下一步只是在 trace 裡移動。
- `test.py`：用隨機資料把網頁 JS、Python 版（有的還有暴力法）交叉比對，並逐步走完檢查錯誤與版面。需要本機伺服器在 8770 埠：`cd <repo> && python3 -m http.server 8770`。
- `icon.py`（部分有）：產生 `assets/icons/<page>-32.png`、`-180.png`。
- `BRIEF.md`：做新 Demo 時的共用規格與檢查清單（版面、互動、驗證方式、踩過的坑）。

驗證 Java：`javac -encoding UTF-8 -d /tmp/out research/code/X.java && java -Dstdout.encoding=UTF-8 -cp /tmp/out X`（終端機不是 UTF-8 時中文會變問號）。

## theme/：淺色版（果汁龍樂園）

- `lightify.py`：幫頁面接上淺色。`<head>` 加 `theme.js`／`theme.css`，`<style>` 裡寫死的顏色改成 `var(--lt-xxxx, 原色)`（深色時變數沒定義，照舊），用到的顏色記在 `colors.json`，並重寫 `assets/theme.css` 最後自動產生的那段。可以重複執行。
- `palette.py`：深色→淺色的換色規則（語法高亮、紫青主色有指定，其餘依亮度／飽和度換）。調規則後跑 `python3 lightify.py --css-only`。
- 技術介紹頁的顏色在 `games/detail.css`（`python3 lightify.py ../../games/detail.css`）。
- 研究 Demo 改的是樣板：`cd tools/theme && python3 lightify.py --prefix ../ ../research/*/*.tpl ../../research/*.html`，再重新產生各頁。
- JS 產生的顏色不用改程式：`theme.js` 會把畫面上 `fill`/`stroke`/`style=` 的顏色換成同樣的 `var()`；顏色要先被 lightify 登記過（掃整個檔案）才有淺色值。

- `icons_light.py`：產生圖示的淺色版 `assets/icons/<name>-light.svg`（首頁淺色版用，白底墨框）。研究 Demo 用通用規則換色；作品圖示寫在 `PROJECTS`，逐一指定要換的顏色。新增 Demo／作品或改圖示後重跑。
- `palette.py`：淺色換色規則。彩色字保留色相，只把亮度壓到白底看得清楚（大約 Tailwind 700 色階，見 `text_tone`）；改完跑 `python3 lightify.py --css-only` 重新產生 `theme.css` 的自動區塊。

## set-online/：SET 多人連線的本機測試環境

SET 線上對戰平常用公開的 PeerJS 配對服務和 MQTT 伺服器，測試時改成本機的：

1. `cd tools/set-online && npm install`（裝 `peer`、`aedes`、`ws`）
2. `bash mk.sh`：從 `games/game-set.html` 產生測試版到 `site/`（連線改指向本機；`short.html` 只有 18 張牌方便測結束；`blocked.html` 擋掉直連、強迫走 MQTT 備援）
3. `bash up.sh`：啟動 PeerServer（9000）、MQTT over WebSocket（9001）、測試站（8766）與 repo（8770）
4. 跑測試，例如 `python3 t_mp1.py`、`python3 t_resume.py`（多人、斷線重連、再來一局等情境；`mp.py` / `rx.py` / `harness.py` 是共用的輔助函式）

這些測試腳本是一路修 bug 時寫的，有的還假設舊的 UI；跑失敗時先看是不是腳本跟不上頁面。

SET 和賓果的測試都用 `npm pack` 解開的 peerjs、mqtt 瀏覽器版（開發環境連不到 CDN，測試時用 Playwright 攔下 CDN 的請求換成本機檔案）：`cd tools/set-online && npm pack peerjs@1.5.5 && tar xzf peerjs-1.5.5.tgz && mkdir -p mq && cd mq && npm pack mqtt@5.16.0 && tar xzf mqtt-5.16.0.tgz`。Chromium 新版會擋「公開網頁連 127.0.0.1」，測試瀏覽器要加 `--disable-features=LocalNetworkAccessChecks`。

## bingo/：賓果連線的測試與圖示

- `icon.py`：從 `assets/icons/bingo.svg` 產生 32／180 px 的 PNG。
- `test_ai.py`：跟電腦玩從頭玩到尾（375／320 px、深淺色），檢查區塊位置不動、紀錄、自己排。先開 `python3 -m http.server 8770`。
- `test_online.py`：3 個分頁連線（其中一個擋掉 PeerJS、只走 MQTT 備援），中途重新整理接回同一張格子、20 秒超時代喊、離開房間。先照上面 set-online 的步驟裝好並 `bash tools/set-online/up.sh`；頁面在測試時改指向本機的 PeerServer／MQTT（不用另外產生檔案）。

## og/：分享預覽

- `add_og.py`：依頁面的 `<title>`、description 加上 Open Graph／Twitter 標籤（分享到 LINE、FB、Discord 時的預覽卡）。可以重複執行。`--all` 處理所有手寫頁和研究 Demo 樣板，之後要重新產生研究 Demo。技術介紹頁的標籤寫在 `detail/build_detail.py`。
- `og.html`：首頁分享圖 `assets/og.png` 的原始檔。改完用 Playwright 開 1200×630 的視窗截圖存回 `assets/og.png`。
- `build_page_og.py` + `page.html`：其他每一頁自己的分享圖 `assets/og/<slug>.jpg`（slug＝路徑把 `/` 換成 `-`，例如 `games-zip`、`research-apriori`、`games-1A2B-detail`），內容取頁面的 og:title、og:description 和 SVG 圖示，底色看類別（小遊戲橘、研究綠、小工具藍、技術剖析紫）。會順便把頁面（和研究 Demo 樣板）的 og:image 指過去。新增頁面、改標題或說明、換圖示之後跑：先開 `python3 -m http.server 8770`，再 `python3 tools/og/build_page_og.py`（不給參數＝全部；也可以只給幾個頁面路徑）。`add_og.py` 和 `detail/build_detail.py` 產生的 og:image 也是同一個規則。

## stock/：股票庫存的收盤價

`python3 tools/stock/fetch_quotes.py` 抓證交所（上市）和櫃買中心（上櫃）當天收盤價，寫到 `latest.json`、每檔的歷史 `hist/<代號>.json` 和 `names.json`（代號→名稱，打代號自動帶名稱用）。資料夾由環境變數 `STOCK_DATA_DIR` 指定，沒設就寫到 `stock/data/`（已加進 .gitignore，只給本機測試）。線上的資料放在 **`stock-data` 分支**，`stock/index.html` 從 `raw.githubusercontent.com` 讀；那個分支每次都 force-push 成只有一個 commit，不會越來越大。平常由 GitHub Actions（`.github/workflows/stock-quotes.yml`）每個交易日台灣時間 15:40、17:10、19:40、22:10 各跑一次並推到 stock-data 分支（收盤價用指定日期的 MI_INDEX／櫃買每日行情，還沒公布就等下一次；OpenAPI 傍晚常常還是前一天的，只拿來更新名稱）；要手動補跑就到 Actions 頁按 Run workflow。

更早的歷史用 `python3 tools/stock/backfill.py 2025-01-01`（或 Actions 的「台股歷史收盤價補抓」，填開始日期）補；已經補過的日子會跳過。

## chess/：Jellyfish Chess 的題庫產生器與測試

需要 Node 18+ 與 Python Playwright。引擎直接用網站上的 `games/chess/vendor/stockfish/stockfish-18-lite-single.js`（Node 也能跑），所以測到的就是部署出去的那一份。

- `gen_tactics.mjs [對局數] [平行引擎數]`：產生 `games/chess/data/tactics.js`。Stockfish 低 Skill Level 自我對弈（約 1/3 步數改走淺層搜尋的第 2～6 名）→ 找「只有一步能贏／只有一步不會輸」的局面 → depth 16～18 逐步驗證每一步都是唯一好棋、而且最後真的拿到子力或將死 → `themes.mjs` 依棋盤事實判斷題型並產生中文解析。中間結果在 `out/`，可以中斷後接著跑（已經跑過的對局、驗證過的局面不會重算）。原本打算用 Lichess 公開題庫，但開發環境連不到 database.lichess.org，所以改成自己產生。
- `hand_tactics.mjs`：牽制、串擊、消除保護者在自我對弈裡很少出現，所以另外手擺幾個經典局面（含左右鏡射、黑白對調的變體），走同一套驗證後寫進 `out/hand.json`，`gen_tactics.mjs` 輸出題庫時會一起併進去。**重新產生題庫前先跑這支**。題號由局面＋解答雜湊而來，重新產生時同一題題號不變。
- `import_lichess.mjs`：從 Lichess 公開題庫（CC0）挑題，寫到 `games/chess/data/lichess.js`（網頁把它跟 `tactics.js` 合在一起，自己產生的題不受影響）。挑熱門度 ≥ 85、做過 ≥ 1000 次、評分誤差 ≤ 80 的題，每個題型在 4 個難度區間平均挑，用題號雜湊排序（重跑會挑到大致相同的題）；每題用 chess.js 檢查合法、Stockfish 確認走完是明顯優勢。開發環境連不到 database.lichess.org，所以平常用 GitHub Actions 的「Lichess 戰術題匯入」（`.github/workflows/lichess-puzzles.yml`，手動按 Run workflow）跑；自己電腦上：`curl -L https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | node tools/chess/import_lichess.mjs --per-theme 60`。
- `check_data.mjs`：檢查開局（每條棋譜合法、「典型戰術／常見錯誤」寫的優劣方向跟 Stockfish 一致）、殘局（起始局面合法，要贏的是勝勢、要守和的是和棋）、戰術題（每步合法）。有錯就以非 0 結束。
- `test_chess.py [組名…]`：瀏覽器測試（首頁卡片、棋盤、棋規、Stockfish 對弈、PGN、分析、戰術、開局殘局、IndexedDB 備份還原、手機版、GitHub Pages 子路徑、離線）。先開 `python3 -m http.server 8770`。截圖在 `chess/shots/`。
- `icon.py`：從 `assets/icons/chess.svg` 產生 32／180 px 的 PNG。

## leaderboard/：全球排行榜（數字方格、跑酷）

- `schema.sql`：在 Supabase 的 SQL Editor 整份貼上、按 Run（重複執行沒關係）。建立 `scores` 資料表（一台裝置一款遊戲一筆）和 `submit_score`、`top_scores` 兩個函式；資料表開了 RLS 而且沒有任何 policy，網頁只能呼叫這兩個函式。
- 本機測試（不用連 Supabase）：容器裡的 Postgres 跑一次 `schema.sql`（先建 `anon`、`authenticated` 角色），再起一個把 `POST /rest/v1/rpc/<函式>` 轉成 `select <函式>(…)` 的小伺服器，頁面用 localStorage `jfk-board-test` = `{"url":"http://127.0.0.1:8771","key":"test"}` 指過去（只在 localhost 有效）。


## cube/：魔術方塊教室

- `core.js`：方塊模型（跟 `games/cube.html` 的 `#region core` 同一份），`node t1.js` 做基本檢查（`R U R' U'` 6 次回原樣等）。
- `classify.js`：一個 F2L 公式解的是哪一種情況（右前方角塊、邊塊的位置與方向，轉 0～3 次 U 取最小當指紋）。
- `triggers.js`：把「轉上層（不轉／U／U'／U2）＋積木（R U R' 等 6 種、兩種大錘）」最多四組的約 108 萬種組合全部試一次，每種 F2L 情況留最短的幾條，寫到 `trig_out.json`（約 1 分鐘）；`pick.js` 挑主公式與其他做法，輸出 `final.json`，內容貼進頁面的 `CASE_ALGS`。`search.js`／`run_search.js` 是 IDA* 最短解（只拿來比較）。
- `ll.js`：OLL 57 條、PLL 21 條（跟頁面的 `OLL_ALGS`、`PLL_ALGS` 同一份）：檢查每條不弄亂前兩層、中心回原位、PLL 不改頂面方向，並確認 57／21 種彼此不同（OLL 看頂層黃色朝向、轉 U 取最小；PLL 看前後各轉 0～3 次 U 的置換取最小）。`node ll.js`。
- `test.py`：先開 `python3 -m http.server 8770`。檢查 F2L 41 種、OLL、PLL（公式解得開、彼此不同）、十字最少步數解真的拼好、播放時區塊不動、練習模式照答案按會判定轉好、空間感、帶我拼（隨機打亂 200 顆都拼得完、查表數量、塗色來回與三種錯誤）、認情況、計時、手機寬度與 JS 錯誤；三種螢幕同時跑，約 1 分鐘；截圖在 `/tmp/f2l/`。
- `test_mosaic.py`：「拼圖」分頁（三種螢幕同時跑，約 15 秒）：隨機的面用方塊模型確認真的轉得出來、每個圖案與 2×2～7×7、選方塊與做好了的紀錄、自己畫與復原、拼字、照片、下載、三種難度的「玩」、版面不動；截圖在 `/tmp/mos/`。
- `icon.py`：從 `assets/icons/cube.svg` 產生 32／180 px 的 PNG。

## clock/：魔錶

- `core.js`：魔錶模型、14 步解法、最少步查表（跟 `games/clock.html` 的 `#region core` 同一份，改了兩邊都要改）。
- `check.js`：`node tools/clock/check.js`（約 3 秒）。檢查頁面和 `core.js` 一致、兩面角落互相對應、從哪一面轉結果都一樣、順序不影響結果、隨機 2 萬種 14 步內都解得完而且前面做好的不會散、打亂用的 14 個動作互相獨立（行列式是 1）、題目真的沒有更短的解。
- `test.py`：先開 `python3 -m http.server 8770`。三種螢幕同時跑（約半分鐘）：教學每一頁、拖輪子、點針、解謎步數與復原、提示、完整打亂記號與獎勵、帶我解走到底、輸入自己的魔錶、鍵盤、版面不動；截圖在 `/tmp/clk/`。
- `icon.py`：從 `assets/icons/clock.svg` 產生 32／180 px 的 PNG。

## mines/：踩地雷

- `core.js`：出題與三種推法（跟 `games/minesweeper.html` 的 `#region core` 同一份，改了兩邊都要改）。
- `check.js`：`node tools/mines/check.js`（約 10 秒，四件事同時跑）。檢查頁面和 `core.js` 一致、同一個題號做出同一盤、550 盤一路推到底每一步都跟答案比對（還會隨機先翻別的格子）、5×5 小盤面用暴力法列出所有放法，確認「一定」真的是一定。
- `test.py`：先開 `python3 -m http.server 8770`。四種螢幕同時跑（約 15 秒）：插旗（長按、右鍵、插旗模式）、插錯旗、踩雷說明與接著玩、重新整理接回、一路按提示到過關而且版面不動、一次翻開、零失誤紀錄與獎勵、題號網址、鍵盤、壞掉的紀錄。
- `icon.py`：從 `assets/icons/minesweeper.svg` 產生 32／180 px 的 PNG。

## sql/：SQL 練習場

- `test.py`：先 `mkdir -p /tmp/sqljs && cd /tmp/sqljs && npm pack sql.js@1.13.0 && tar xzf sql.js-1.13.0.tgz`（開發環境連不到 CDN，測試時把 jsdelivr 的請求換成這份），再開 `python3 -m http.server 8770`。五個部分同時跑（約 20 秒，也可以只跑一部分：`test.py lessons`）：`lessons` 70 關的標準答案、填空、「看答案」；`errors` 常見錯誤的中文訊息；`cheat` 語法速查每一條都跑得出結果；`concepts` 16 個小遊戲點到全部完成，B+ 樹和日誌用隨機資料檢查；`misc` 舊存檔、手機打字、自由練習、網址、四種螢幕。每次執行、每點一下都檢查版面沒有動。截圖在 `/tmp/sqlt/`。
- `play.js`：資料庫觀念的自動玩家（test.py 放進頁面）。新增觀念時要在 `play` 加一個玩法。
- `icon.py`：從 `assets/icons/sql.svg` 產生 32／180 px 的 PNG。

## mech/：機械推理

Node 寫的（要能 `require('playwright')`，check.js 不用）：

- `check.js [題數]`：`node tools/mech/check.js`（五個難度同時跑，約 1 分鐘多）。26 種 × 4 難度（4 是魔王）＋13 種地獄（5）各出 1,500 題（轉方向、切一刀 500 題，鐵架、搭橋 300 題，魔王鐵架 30 題），用跟頁面不同的算法重算答案：齒輪把所有順逆組合試過、滑輪用繩長不變、連桿走一圈分類形狀、斜撐解剛性矩陣、水管一滴一滴倒、行星齒輪比咬合點的速度、桁架和搭橋用接點法、哪根多餘用消去法算秩、樑直接解整條的公式、積木樹從上往下傳力、繩子把每一排歪不歪的組合全部試過；立體題：三視圖一塊一塊投影、最多最少用動態規劃算過所有疊法、紙盒改成「正方體在紙底下滾」記頂點、骰子只記六個數字、轉方向把 24 種擺法全部轉出來、切面撒格子點數面積；也檢查齒有沒有對準、有沒有超出畫面、拼齒輪有沒有「接得到但方向相反」的路。直接讀 `games/mech.html` 的 `#region core`，沒有另外一份。後面多給一個參數會印出答案分布。偶爾才出現的問題要 1,500 題才抓得到（「哪根多餘」曾經一千多題才有一題出不了），推之前跑滿。
- `test.js`：先開 `python3 -m http.server 8770`，再 `node tools/mech/test.js`（四種螢幕同時跑，約 1 分鐘；後面加 easy／boss／hell／play／fit 只跑一部分，`fit` 是每種題目出 60 題看文字放不放得下，改文字後先跑這個）。每個遊戲每個難度答對、答錯、提示、看答案，檢查版面不動、文字放得下；真的用手指／滑鼠點完一輪、綜合測驗、獎勵、網址、上一頁、鍵盤、壞掉的紀錄、減少動態效果。截圖在 `/tmp/mech/`。
- `icon.js`：從 `assets/icons/mech.svg` 產生 32／180 px 的 PNG。

PAGE = dict(
    title='技術剖析 | SQL 練習場',
    description='SQL 練習場的技術剖析：怎麼把真的 SQLite 資料庫放進網頁（WebAssembly）、怎麼判斷答案對不對（比結果不比字）、英文錯誤訊息怎麼翻成看得懂的中文、手機上怎麼寫程式，以及 36 關的資料和關卡怎麼設計。',
    h1='SQL 練習場',
    subtitle='資料庫整個在你的瀏覽器裡跑，寫錯了用中文告訴你錯在哪',
    chips=['單檔 <b>HTML</b>', '引擎：<b>SQLite</b>（sql.js，WebAssembly）', '<b>8</b> 章 <b>36</b> 關', '判斷答案：<b>比結果</b>', '錯誤訊息：<b>翻成中文</b>'],
    play='從第 1 關 SELECT * 開始，一關一關往下。卡住先按「提示」，第二次會給填空；真的不會再看答案。',
    play_label='去練習 SQL',
    facts=[('資料庫', 'SQLite 3（sql.js 1.13）'), ('第一次下載', '約 0.7 MB 的 .wasm'), ('資料表', '5 張：商品、顧客、訂單、明細、購物籃'),
           ('關卡', '36 關，8 章'), ('判斷對錯', '比對查出來的結果'), ('紀錄', 'localStorage'), ('外部依賴', 'sql.js（CDN）')],
    tabs=[
        ('core', '🗄️ 資料庫怎麼放進網頁', [
            ('engine', 'I. 真的資料庫，跑在你的瀏覽器裡', '''
<p>一般學 SQL 要先安裝 MySQL 之類的資料庫，光是裝起來就勸退一半的人。這一頁改用 <strong>sql.js</strong>：有人把 SQLite（一個用 C 寫的小型資料庫，手機 App 裡幾乎都有它）用 Emscripten 編譯成 <strong>WebAssembly</strong>，瀏覽器就能直接執行。</p>
<p>所以這一頁沒有伺服器，你寫的每一句 SQL 都是在自己的手機或電腦上跑，結果也跟真的 SQLite 一模一樣（因為它就是 SQLite）。</p>
<p>每次按「執行」都<strong>重新開一個資料庫</strong>、把超商的資料放進去再跑你的指令。資料不到 100 列，開一次不到幾毫秒。好處是：就算你 <code>DELETE FROM products</code> 把表刪光，下一次執行又是完整的資料，不用怕改壞。「自由練習」那一頁則故意留著同一個資料庫，這樣先 INSERT 再 SELECT 才看得到。</p>
''' + callout('warn', '第一次要網路', '<p>SQLite 的 .wasm 檔大約 0.7 MB，從 CDN 下載。下載失敗時，按鈕會變成「載入失敗」並說明原因，而不是按了沒反應。題目和說明不需要資料庫，所以在載入完成前就先畫出來，不用等。</p>')),
            ('run', 'II. 一句一句跑', '''
<p>sql.js 最簡單的用法是 <code>db.exec(sql)</code>，一次跑完回傳所有結果。但它有個坑：<strong>查出 0 列的 SELECT 什麼都不回傳</strong>，連有哪些欄位都不知道。</p>
<p>這在練習題很要命：答案本來就是 0 列（例如「找出 200 元以上的商品」），玩家寫對了，程式卻以為他沒有 SELECT。所以改用 <code>iterateStatements</code> 一句一句跑，每一句都先拿欄位名稱，再一列一列讀。沒有欄位的是 INSERT、UPDATE 這類改資料的指令，就記下改了幾列。</p>
<p>玩家一次寫好幾句時，拿<strong>最後一個有結果的查詢</strong>來比，跟大部分 SQL 工具的習慣一樣。</p>'''),
            ('compare', 'III. 怎麼判斷答對：比結果，不比字', '''
<p>同一題 SQL 可以有很多種寫法：<code>price &lt; 30</code> 和 <code>30 &gt; price</code>、JOIN 和子查詢……比對寫的字一定會誤判。所以每一關都存一句標準答案，兩句都跑一次，<strong>比查出來的表</strong>：</p>
<ol class="steps">
<li>欄數不一樣：直接說「多了 1 欄」或「少了 1 欄」。</li>
<li>每一列變成一個字串（數字先四捨五入到小數 6 位，不然 <code>AVG</code> 的 31.1 和 31.099999 會被當成不同），題目沒要求順序就兩邊先排序再比。</li>
<li>不一樣的話，試試看把欄位換順序（最多 6 欄，720 種）。換了就對，也算過，只是提醒一句。</li>
<li>題目有要求順序、但不排序就對：說「資料都對了，只差順序」。</li>
<li>都不對：數一數多了幾列、少了幾列，多出來的那幾列標成紅色，再附上「想要的結果」給你對照。</li>
</ol>
<p>會改資料的關卡（INSERT、UPDATE、DELETE、CREATE TABLE）沒有查詢結果可以比，所以每關另外寫一句「檢查用的查詢」，例如 <code>SELECT * FROM products ORDER BY id</code>：玩家的指令和標準答案各自跑完後，看兩邊的表是不是變成一樣。</p>
''' + callout('good', '排序題要小心「平手」', '<p>要求排序的題目，如果有兩樣商品一樣價格，排在前面的是誰其實是看資料庫心情，玩家寫對也可能被判錯。所以設計資料時，特意讓 10 樣商品的價格、8 位顧客的年齡、每個人花的總金額都不一樣。程式也會自動檢查每一題的標準答案跑得出來。</p>')),
            ('errors', 'IV. 英文錯誤訊息翻成中文', '''
<p>SQLite 的錯誤訊息很短，例如 <code>near "FORM": syntax error</code>。對初學者來說這跟沒說差不多，所以抓最常見的十幾種翻成中文，而且盡量說出<strong>怎麼改</strong>：</p>
''' + table(['你寫的', 'SQLite 說', '這一頁說'], [
                ['SELECT * FORM products', 'near "FORM": syntax error', 'FORM 是不是要打 FROM？'],
                ['SELECT nmae FROM products', 'no such column: nmae', '找不到叫 nmae 的欄位。是不是 name？'],
                ["WHERE category = 飲料", 'no such column: 飲料', '「飲料」被當成欄位名字了，文字要加單引號'],
                ['SELECT name，price FROM products', 'no such column: name，price', '你打了全形的「，」，SQL 只看得懂半形'],
                ['WHERE COUNT(*) >= 2', 'misuse of aggregate', '統計函式不能放在 WHERE，改用 HAVING'],
                ['SELECT id … JOIN …', 'ambiguous column name: id', '兩張表都有 id，前面加上表名'],
            ]) + '''
<p>「是不是要打…」怎麼猜？算<strong>編輯距離</strong>：從你打的字改成正確的字，最少要改幾個字母（加一個、刪一個、換一個，或兩個相鄰的字母對調）。nmae → name 是兩個字母對調，算 1 步；在所有欄位名字、表名、關鍵字裡找距離最小的，夠近才提出來，不然會亂猜。</p>
<p>全形符號是台灣使用者最常踩的坑：中文輸入法打出來的「，（）＝」看起來很像，電腦卻完全看不懂。所以先把單引號裡的文字拿掉（文字裡本來就可以有全形），再找有沒有全形符號，有的話優先講這件事。</p>'''),
            ('editor', 'V. 在手機上寫程式', '''
<p>這個網站大部分人用手機看，但手機打程式很痛苦。做了三件事：</p>
<ul>
<li><strong>關掉自動修正。</strong>textarea 加上 <code>autocapitalize="off"</code>、<code>autocorrect="off"</code>、<code>spellcheck="false"</code>，不然打 <code>nmae</code> 會被手機「好心」改成別的字。字級 16px，iPhone 才不會一點輸入框就把畫面放大。</li>
<li><strong>打字輔助列。</strong>編輯框下面兩排可以左右滑的按鈕：一排是關鍵字和符號（SELECT、<code>,</code>、<code>\'\'</code>、<code>()</code>…），一排是這一關用得到的表名和欄位名。點一下就插在游標的位置，前後自動補空白；<code>\'\'</code> 和 <code>()</code> 會把游標放在中間。按鈕在 <code>pointerdown</code> 時擋掉預設動作，焦點才不會離開輸入框，鍵盤不會一直收起來又跳出來。</li>
<li><strong>邊打邊上色。</strong>textarea 本身不能上色，所以把它的字設成透明、只留游標，後面墊一個一樣大小的 <code>&lt;pre&gt;</code> 放上色的字。兩層用同一個字型、同一個內距、同一種換行規則，字就剛好疊在一起；textarea 跟著內容長高、不出現捲軸，兩層才不會錯開。</li>
</ul>
''' + callout('warn', '淺色主題差點讓上色失效', '<p>網站的淺色主題會幫所有輸入框加上白底和黑字，結果透明的字又變回黑色，蓋住了底下上色的字。編輯器這兩個屬性要用 <code>!important</code> 鎖住，兩種主題都測過才放心。</p>')),
            ('data', 'VI. 資料和關卡怎麼設計', '''
<p>資料是一間「果汁龍的超商」：10 樣商品、8 位顧客、12 筆訂單、26 筆訂單明細。設計時注意幾件事：</p>
<ul>
<li>有一位顧客沒填城市（練 <code>IS NULL</code>），有一位顧客從來沒買過東西、一樣商品從來沒賣出去（練 <code>LEFT JOIN</code>）。</li>
<li>訂單只記顧客編號、明細只記商品編號，要查名字就一定得 JOIN，這正是真實資料庫的樣子。</li>
<li>第 5 張表 baskets 就是研究 Demo 用的那 8 筆超商交易。最後一章用 GROUP BY 數支持度、HAVING 篩頻繁項目、表自己 JOIN 自己找兩兩組合，算出來跟 Apriori Demo 一模一樣。</li>
</ul>
''' + table(['章', '學什麼', '關數'], [
                ['1', 'SELECT、挑欄位、算式、AS、DISTINCT', '4'],
                ['2', 'WHERE、AND/OR、IN、BETWEEN、LIKE、NULL', '7'],
                ['3', 'ORDER BY、DESC、LIMIT', '3'],
                ['4', 'COUNT、SUM、AVG、GROUP BY、HAVING', '5'],
                ['5', 'JOIN、別名、多表、LEFT JOIN', '6'],
                ['6', '子查詢、IN（子查詢）、CASE', '3'],
                ['7', 'INSERT、UPDATE、DELETE、CREATE TABLE', '4'],
                ['8', '用 SQL 算支持度、頻繁項目、信賴度', '4'],
            ]) + '''
<p>每一關都有：一段白話說明、一個用<strong>別張表</strong>的範例（可以按「跑跑看」，但不會直接是答案）、任務、兩段提示（先講觀念，再給填空）。「想要的結果長怎樣」可以先打開看，知道目標再動手。過一關送果汁龍 1 瓶蘋果汁，同一關只算一次。</p>'''),
        ]),
        ('limits', '⚖️ 取捨與限制', [
            ('l-known', '我知道、但還沒處理的事', '''
<ul>
<li><strong>只比結果，所以可以作弊。</strong>直接寫 <code>SELECT \'布丁\'</code> 也會過關。要擋的話得分析 SQL 的結構，但對練習來說，願意這樣做的人本來就不是來作弊的。</li>
<li><strong>這是 SQLite 的語法。</strong>大部分跟 MySQL、PostgreSQL 一樣，但也有小地方不同，例如 SQLite 整數除整數會捨去小數（最後一關有提醒）、字串比大小看的是字碼。</li>
<li><strong>寫出跑不完的查詢會卡住。</strong>資料庫跟畫面在同一個執行緒，寫出無限遞迴的 <code>WITH RECURSIVE</code> 畫面就會停住。要解決得把資料庫搬到 Web Worker、超時就砍掉；初學的題目碰不到，先不做。</li>
<li><strong>第一次一定要網路。</strong>之後瀏覽器會快取，加到主畫面的話離線也能開，但第一次載入 SQLite 需要下載。</li>
</ul>'''),
        ]),
    ],
)

PAGE['tabs'][0][2].insert(0, ('quick', '一分鐘看懂', callout('good', '一分鐘看懂', '''
<ul>
<li><strong>SQL 是什麼？</strong>跟資料庫說話的語言。「把價格低於 30 元的商品列出來」寫成 <code>SELECT * FROM products WHERE price &lt; 30</code>。</li>
<li><strong>資料庫在哪？</strong>在你的瀏覽器裡。SQLite 被編譯成 WebAssembly，網頁直接執行，沒有伺服器。</li>
<li><strong>怎麼知道我寫對？</strong>你的 SQL 和標準答案各跑一次，比查出來的表一不一樣。寫法不同沒關係，結果對就對。</li>
<li><strong>寫錯怎麼辦？</strong>英文錯誤訊息會翻成中文，還會猜你是不是打錯字、用了全形符號。</li>
<li><strong>想自己做一個？</strong>下面附的程式碼拼起來，就是一個能寫 SQL、會判斷對錯的小練習題。</li>
</ul>''')))

# 各段落後面附的程式碼（來源：tools/detail/snippets/sql.html，簡化版、實際跑過）
PAGE['code'] = {
    'engine': [('load', '載入 SQLite，每次開一個新的資料庫')],
    'run': [('run', '一句一句跑，拿到欄位名稱')],
    'compare': [('compare', '比對結果')],
    'errors': [('errors', '錯誤訊息翻成中文（簡化版）')],
    'editor': [('highlight', '透明 textarea 疊在上色的 pre 上')],
}

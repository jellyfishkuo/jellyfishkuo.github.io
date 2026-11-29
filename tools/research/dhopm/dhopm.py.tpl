"""DHOPM：衰減視窗（damped window）上的高佔有率樣式，一次掃描、DHO-List（Cho et al., EAAI 174, 2026）""" «hide»
 «hide»
EPS = 1e-9                             # 小數比大小時的容許誤差 «hide»
 «hide»
 «hide»
class Entry:
    """DHO-List 的一格：交易編號 TID 和那筆交易的長度 TLen（只記這兩個，DO 要用時再算）"""
    def __init__(self, tid, tlen):
        self.tid, self.tlen = tid, tlen


class Node:
    """一個樣式的 DHO-List 節點：名字、DO（衰減佔有率加總）和一格一格的 entry（TID 由小到大）"""
    def __init__(self, items):
        self.items = items
        self.entries = []
        self.do = 0.0


class DHOPM:
    def __init__(self, f, ratio_pct):
        self.f = f                     # 衰減因子 f（0 < f < 1；f = 1 就是不衰減） «start»
        self.ratio = ratio_pct         # 支持度比例 ∂（%），minSup = 讀過的筆數 × ∂ «start»
        self.gl = {}                   # 全域 DHO-List：商品 -> Node «start»
        self.created = []              # 商品第一次出現的先後（支持度一樣時照這個排） «start»
        self.order = []                # 重建後的順序 «start»
        self.total = 0                 # 讀過幾筆交易 Total_Size «start»
        self.tl = 0                    # 最新一筆的 TID（TL） «start»

    def add_batch(self, batch):
        """新的一批：只掃這一批、接到 DHO-List 後面；之後重建、挖""" «loop»
        for t in batch: «loop»
            self.scan(t) «loop»
        self.total += len(batch) «loop,tl»
        self.min_sup = self.total * self.ratio / 100 «loop,tl»
        self.reconstruct() «loop»
        return self.mine() «loop»

    def scan(self, t):
        """一筆交易：TID 加一，每個商品的節點最後面加一格 <TID, |T|>""" «scan»
        self.tl += 1 «scan»
        for item in t: «scan»
            if item not in self.gl:                    # 第一次看到：開新節點，DO = 0 «scan»
                self.gl[item] = Node([item]) «scan»
                self.created.append(item) «scan»
            self.gl[item].entries.append(Entry(self.tl, len(t))) «scan»

    def reconstruct(self):
        """TL 變了，以前算的 DO 全部作廢：歸零、照新的折扣重算；再照支持度由小到大排""" «do»
        for node in self.gl.values(): «do»
            node.do = 0.0                              # 舊的 DO 不能沿用 «do,reset»
            for e in node.entries: «do»
                node.do += (1 / e.tlen) * self.f ** (self.tl - e.tid)   # 佔有率 × f^(TL − TID) «do»
        first = {i: k for k, i in enumerate(self.created)} «sort»
        self.order = sorted(self.created, key=lambda i: (len(self.gl[i].entries), first[i])) «sort»

    def mine(self):
        result = {} «result»
        self.search([self.gl[i] for i in self.order], result) «result»
        return result «result»

    def search(self, cl, result):
        for k, x in enumerate(cl): «check»
            if len(x.entries) * 100 < self.total * self.ratio:   # Sup < minSup：DO 不可能夠，整個跳過 «check»
                continue «check»
            if x.do >= self.min_sup - EPS:                       # DO ≥ minSup，輸出 «output»
                result[tuple(x.items)] = x.do «output»
            if self.dubo(x) < self.min_sup - EPS:                # DUBO 不夠：所有更長的都不可能，剪掉 «dubo»
                continue «dubo»
            ncl = [] «extend»
            for y in cl[k + 1:]: «extend»
                nc = self.combine(x, y) «extend»
                if nc.entries: «extend»
                    ncl.append(nc) «extend»
            if ncl: «extend»
                self.search(ncl, result)                         # 以 x 為前綴往下找 «extend»

    def dubo(self, x): «dubo{»
        """長度一樣的交易併成一組（幾筆、最新的 TID），由短到長；每一組當起點算一次，取最大"""
        lset = {}
        for e in x.entries:
            g = lset.setdefault(e.tlen, [0, 0])
            g[0] += 1                                  # 這個長度有幾筆
            g[1] = max(g[1], e.tid)                    # 這個長度最新的 TID
        ls = sorted(lset.items())
        best = 0.0
        for k in range(len(ls)):       # 假設更長的樣式長度是 l_k，只可能出現在長度 ≥ l_k 的交易
            lk = ls[k][0]
            s = sum(n * lk / li * self.f ** (self.tl - last) for li, (n, last) in ls[k:])
            best = max(best, s)        # 每筆最多佔 l_k / l_i，折扣用那組最新的 TID（最大的折扣）
        return best «}dubo»

    def combine(self, x, y): «extend{»
        """兩個指標同時往後走，找 x、y 都有的 TID；新節點的 DO 用新樣式的長度重算"""
        nc = Node(x.items + [y.items[-1]])
        a = b = 0
        while a < len(x.entries) and b < len(y.entries):
            ex, ey = x.entries[a], y.entries[b]
            if ex.tid < ey.tid:
                a += 1
            elif ex.tid > ey.tid:
                b += 1
            else:
                nc.entries.append(Entry(ex.tid, ex.tlen))
                nc.do += len(nc.items) / ex.tlen * self.f ** (self.tl - ex.tid)
                a += 1
                b += 1
        return nc «}extend»
 «hide{»


def fmt4(x):
    n = int(x * 10000 + 0.5)           # 自己四捨五入，Java 和 Python 印出來才會一模一樣
    return "%d.%04d" % (n // 10000, n % 10000)


def run(batches, f, ratio_pct):
    """一批一批加進去，每加一批就挖一次；回傳每次的結果"""
    h = DHOPM(f, ratio_pct)
    return [h.add_batch(b) for b in batches]


if __name__ == "__main__":
    batches = [                        # 網站上同一份 8 筆超商交易，分三批進來
        [["咖啡", "麵包", "牛奶"],                                 # DB0：T1～T4
         ["咖啡", "麵包", "茶葉蛋"],
         ["咖啡", "麵包", "牛奶", "飯糰"],
         ["麵包", "牛奶", "洋芋片"]],
        [["咖啡", "牛奶", "茶葉蛋"],                               # DB1：T5～T6
         ["咖啡", "麵包", "牛奶", "茶葉蛋"]],
        [["飯糰", "茶葉蛋", "洋芋片"],                             # DB2：T7～T8
         ["咖啡", "麵包", "飯糰"]],
    ]
    # f = 0.9、∂ = 15%（minSup = 讀過的筆數 × 15%）
    total = 0
    for k, result in enumerate(run(batches, 0.9, 15)):
        total += len(batches[k])
        print("DB" + str(k) + " 進來後（共 " + str(total) + " 筆，minSup = " + fmt4(total * 15 / 100) + "）：")
        for items, do in result.items():
            print("  {" + ", ".join(items) + "} DO = " + fmt4(do)) «}hide»

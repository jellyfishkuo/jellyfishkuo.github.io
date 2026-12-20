"""HUOMIL：用 indexed list 找高效益佔有率樣式（Kim et al., IEEE Access 11, 2023）""" «hide»
import math «hide»
 «hide»
EPS = 1e-9                             # 小數比大小時的容許誤差 «hide»
 «hide»
 «hide»
class Entry:
    """GUO-IL／CUO-IL 的一格（論文的 quadruple entry）：uo、ruo、下一個商品 nitem、它在那個串列的第幾格 nidx（從 1 數）"""
    def __init__(self, tid, uo, ruo=0.0, base=-1):
        self.tid = tid                 # 只拿來印出來對照，演算法不靠它
        self.uo, self.ruo = uo, ruo
        self.nitem, self.nidx = None, 0   # None 就是論文的 ^（這筆交易後面沒有商品了）
        self.base = base               # 條件串列才用：對應 base-list 的第幾格（前綴在這筆的 uo）


class IL:
    """一個樣式的 indexed list：sumUO、sumRUO 和一格一格的 entry"""
    def __init__(self, items):
        self.items = items
        self.entries = []
        self.sum_uo = self.sum_ruo = 0.0

    def add(self, e):
        self.entries.append(e)
        self.sum_uo += e.uo
        self.sum_ruo += e.ruo


class HUOMIL:
    def __init__(self, profit, gamma_pct, delta_pct):
        self.profit = profit
        self.gamma = gamma_pct         # minSup = |QDB| × γ «start»
        self.delta = delta_pct / 100   # minUtilOcc = δ «start»

    def run(self, db):
        """演算法 1：第 1 次掃描數支持度、決定順序；第 2 次掃描建 GUO-IL；再挖""" «start»
        self.n = len(db) «sup»
        sup = {} «sup»
        for t in db: «sup»
            for i in t: «sup»
                sup[i] = sup.get(i, 0) + 1 «sup»
        keep = [i for i in sup if sup[i] * 100 >= self.n * self.gamma]   # 支持度不到 minSup 的商品直接刪掉 «order»
        self.order = sorted(keep, key=lambda i: (sup[i], i))          # 支持度由小到大（一樣多照名字） «order»
        self.rank = {i: k for k, i in enumerate(self.order)} «order»
        guo = self.construct(db) «order»
        result = {} «result»
        self.mine([guo[i] for i in self.order], None, result) «result»
        return result «result»

    def construct(self, db):
        """演算法 2：每筆交易刪掉不夠的商品、照順序排好，從最後一個往前掃，邊掃邊加格子""" «tx»
        guo = {i: IL([i]) for i in self.order} «tx»
        for tid, t in enumerate(db): «tx»
            tu = sum(q * self.profit[i] for i, q in t.items())         # TU 用原本整筆交易算 «tx»
            revised = sorted((i for i in t if i in self.rank), key=self.rank.get) «tx»
            ruo, nitem, nidx = 0.0, None, 0 «tx»
            for i in reversed(revised):                                 # 倒著掃：ruo、下一格在哪都已經知道 «tx»
                e = Entry(tid, t[i] * self.profit[i] / tu, ruo) «tx»
                e.nitem, e.nidx = nitem, nidx «tx»
                guo[i].add(e) «tx»
                ruo += e.uo «tx»
                nitem, nidx = i, len(guo[i].entries)                    # 給前一個商品指過來 «tx»
        return guo «tx»

    def mine(self, cl, base, result):
        """演算法 3：深度優先，三招剪枝；base 是這一層的 base-list（第一層沒有）""" «check»
        cms = -(-self.n * self.gamma // 100)                           # ⌈minSup⌉ «check»
        for x in cl: «check»
            sup = len(x.entries) «check»
            if sup * 100 < self.n * self.gamma:                         # ① 支持度不夠：自己和更長的都不可能 «check»
                continue «check»
            if x.sum_uo / sup >= self.delta - EPS:                      # 平均佔有率夠，輸出 «output»
                result[tuple(x.items)] = (sup, x.sum_uo / sup) «output»
            if (x.sum_uo + x.sum_ruo) / cms < self.delta - EPS:        # ② lubuo 不夠，剪掉 «lub»
                continue «lub»
            if self.ubuo(x, cms) < self.delta - EPS:                    # ③ ubuo 不夠，剪掉 «ub»
                continue «ub»
            ncl, nbase = self.extend(x, cl, base) «extend»
            if ncl: «extend»
                self.mine(ncl, nbase, result)                           # 以 x 為前綴往下找 «extend»

    def ubuo(self, x, cms): «ub{»
        """uo + ruo 最大的 ⌈minSup⌉ 格取平均"""
        vec = sorted((e.uo + e.ruo for e in x.entries), reverse=True)
        return sum(vec[:cms]) / cms «}ub»

    def extend(self, x, cl, base): «extend{»
        """照 x 每一格的索引往後跳，一次做出所有 x 再加一個商品的 CUO-IL"""
        lists = {y.items[-1]: y for y in cl}
        new, nbase = {}, []
        for e in x.entries:
            if e.nitem is None:        # 這筆交易裡 x 後面沒有商品
                continue
            puo = base[e.base].uo if base else 0.0                     # 前綴在這筆的 uo（第一層沒有前綴）
            row = Entry(e.tid, e.uo)   # base-list 加一格：x 在這筆的 uo，給下一層扣
            nbase.append(row)
            prev, it, ix = row, e.nitem, e.nidx
            while it is not None:      # 同一筆交易裡、排在 x 後面的每個商品
                ce = lists[it].entries[ix - 1]
                node = new.setdefault(it, IL(x.items + [it]))
                ne = Entry(e.tid, e.uo + ce.uo - puo, ce.ruo, len(nbase) - 1)   # 前綴兩邊都算了，扣掉一次
                node.add(ne)
                prev.nitem, prev.nidx = it, len(node.entries)           # 前一格指過來
                prev = ne
                it, ix = ce.nitem, ce.nidx
        return sorted(new.values(), key=lambda y: self.rank[y.items[-1]]), nbase «}extend»
 «hide{»


def fmt4(x):
    n = math.floor(x * 10000 + 0.5)    # 自己四捨五入，Java 和 Python 印出來才會一模一樣
    return "%d.%04d" % (n // 10000, n % 10000)


def huomil(db, profit, gamma_pct, delta_pct):
    """回傳 {樣式: (支持度, 平均佔有率)}"""
    return HUOMIL(profit, gamma_pct, delta_pct).run(db)


if __name__ == "__main__":
    profit = {"咖啡": 30, "麵包": 15, "牛奶": 20, "飯糰": 10, "茶葉蛋": 5, "洋芋片": 25}
    db = [                             # 每筆交易：商品 -> 購買數量
        {"咖啡": 4, "麵包": 2, "牛奶": 2},
        {"咖啡": 3, "麵包": 5, "茶葉蛋": 4},
        {"咖啡": 1, "麵包": 1, "牛奶": 2, "飯糰": 2},
        {"麵包": 3, "牛奶": 4, "洋芋片": 5},
        {"咖啡": 3, "牛奶": 2, "茶葉蛋": 2},
        {"咖啡": 1, "麵包": 2, "牛奶": 1, "茶葉蛋": 1},
        {"飯糰": 1, "茶葉蛋": 2, "洋芋片": 2},
        {"咖啡": 1, "麵包": 2, "飯糰": 1},
    ]
    # γ = 30%（minSup = 8 × 30% = 2.4）、δ = 50%
    for items, (sup, uo) in huomil(db, profit, 30, 50).items():
        print("{" + ", ".join(items) + "} sup = " + str(sup) + "  uo = " + fmt4(uo)) «}hide»

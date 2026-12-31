# -*- coding: utf-8 -*-
"""MAMC（多 actor 多 critic）裡「不用訓練神經網路」的那幾個計算，純 Python、不用安裝任何套件。

網頁 research/mamc.html 裡的互動示範用的是同一套算法（JavaScript 版），
tools/research/mamc/test.py 會用隨機資料把兩邊的結果互相比對。

  quantile()            第 q 分位數（線性內插），論文式 (2)(3) 的 Quantile_q
  mamc_target()         TD 目標 y = r + γ · Med_i( Quantile_q_j( Q_j(s', π_i(s')) ) )，式 (1)(2)
  evaluate_actors()     每個 actor 的技術力 J_S（式 8）與創造力 J_C（式 9）
  nondominated_sort()   快速非支配排序（NSGA-II），兩個目標都是越大越好
  crowding_distance()   擁擠距離
  select_candidates()   從第一前沿開始、同前沿先挑擁擠距離大的，挑出 ceil(sqrt(N_A)) 位候選

執行：python3 mamc_core.py
"""
import math
import random

INF = float('inf')


def quantile(xs, q):
    """排序後取第 q 分位（0 ≤ q ≤ 1）。位置 iq = (n-1)·q 落在兩個數中間時按比例內插。"""
    s = sorted(xs)
    iq = (len(s) - 1) * q
    lo = math.floor(iq)
    f = iq - lo
    if lo + 1 >= len(s):
        return s[-1]
    return s[lo] + f * (s[lo + 1] - s[lo])


def median(xs):
    return quantile(xs, 0.5)


def mamc_target(Q, q, r, gamma):
    """Q[i][j]：第 j 個目標 critic 對第 i 個 actor 在 s' 提出的動作打的分數（TD3 版已含目標策略雜訊）。
    回傳 (每個 actor 的 V_i, 中位數 V_A, TD 目標 y)。"""
    V = [quantile(row, q) for row in Q]
    VA = median(V)
    return V, VA, r + gamma * VA


def evaluate_actors(Qb, q):
    """Qb[k][i][j]：批次裡第 k 個狀態、第 i 個 actor 的動作、第 j 個 critic 的分數。
    技術力 J_S = 平均_k Quantile_q_j(Q)；創造力 J_C = 平均_k 平均_j |Q - Quantile_q|。"""
    nb, na = len(Qb), len(Qb[0])
    skill, creat = [0.0] * na, [0.0] * na
    for k in range(nb):
        for i in range(na):
            row = Qb[k][i]
            v = quantile(row, q)
            skill[i] += v / nb
            creat[i] += sum(abs(x - v) for x in row) / len(row) / nb
    return skill, creat


def dominates(a, b):
    """a 每一項都不比 b 差、而且至少一項比 b 好（越大越好）。"""
    return a[0] >= b[0] and a[1] >= b[1] and (a[0] > b[0] or a[1] > b[1])


def nondominated_sort(P):
    """回傳前沿清單：[[第一前沿的編號…], [第二前沿…], …]。"""
    n = len(P)
    beats = [[] for _ in range(n)]   # i 支配誰
    count = [0] * n                  # 有幾個人支配 i
    for i in range(n):
        for j in range(n):
            if i != j and dominates(P[i], P[j]):
                beats[i].append(j)
            elif i != j and dominates(P[j], P[i]):
                count[i] += 1
    fronts = [[i for i in range(n) if count[i] == 0]]
    while fronts[-1]:
        nxt = []
        for i in fronts[-1]:
            for j in beats[i]:
                count[j] -= 1
                if count[j] == 0:
                    nxt.append(j)
        fronts.append(sorted(nxt))
    return fronts[:-1]


def crowding_distance(P, front):
    """回傳 {編號: 擁擠距離}；前沿兩端是無限大。"""
    d = {i: 0.0 for i in front}
    for m in range(2):
        s = sorted(front, key=lambda i: (P[i][m], i))
        d[s[0]] = d[s[-1]] = INF
        rng = P[s[-1]][m] - P[s[0]][m]
        if rng <= 0:
            continue
        for t in range(1, len(s) - 1):
            if d[s[t]] != INF:
                d[s[t]] += (P[s[t + 1]][m] - P[s[t - 1]][m]) / rng
    return d


def select_candidates(P, k=None):
    """從第一前沿開始挑，同一個前沿裡擁擠距離大的先；挑滿 k 位（預設 ceil(sqrt(N_A))）。"""
    if k is None:
        k = math.ceil(math.sqrt(len(P)))
    order = []
    for f in nondominated_sort(P):
        d = crowding_distance(P, f)
        order += sorted(f, key=lambda i: (-d[i], i))
    return order[:k]


if __name__ == '__main__':
    rnd = random.Random(7)
    NA, NC, NB, q = 10, 10, 5, 0.2
    # 假的 critic 分數：每個 actor 有自己的水準 m 和「critics 意見分歧的程度」u
    m = [40 + 15 * rnd.random() for _ in range(NA)]
    u = [0.5 + 4 * rnd.random() for _ in range(NA)]
    off = [rnd.gauss(0, 3) for _ in range(NB)]
    Qb = [[[m[i] + off[k] + rnd.gauss(0, u[i]) for _ in range(NC)] for i in range(NA)] for k in range(NB)]

    V, VA, y = mamc_target(Qb[0], q, r=1.2, gamma=0.99)
    print('每個 actor 的 V_i =', [round(v, 2) for v in V])
    print('V_A（中位數）= %.3f，TD 目標 y = %.3f' % (VA, y))

    skill, creat = evaluate_actors(Qb, q)
    P = list(zip(skill, creat))
    for i, (s, c) in enumerate(P):
        print('A%-2d 技術力 %6.2f  創造力 %5.2f' % (i + 1, s, c))
    print('前沿：', [[i + 1 for i in f] for f in nondominated_sort(P)])
    print('候選：', [i + 1 for i in select_candidates(P)])
    print('最後交出去的 actor（技術力最高）：A%d' % (max(range(NA), key=lambda i: skill[i]) + 1))

import java.util.*; «hide»
 «hide»
/** HUOMIL：用 indexed list 找高效益佔有率樣式（Kim et al., IEEE Access 11, 2023） */ «hide»
public class HUOMIL { «hide»
    static final double EPS = 1e-9;                  // 小數比大小時的容許誤差 «hide»
 «hide»
    /** GUO-IL／CUO-IL 的一格（論文的 quadruple entry）：uo、ruo、下一個商品 nitem、它在那個串列的第幾格 nidx（從 1 數） */
    static class Entry {
        int tid;                                     // 只拿來印出來對照，演算法不靠它
        double uo, ruo;
        String nitem = null; int nidx = 0;           // null 就是論文的 ^（這筆交易後面沒有商品了）
        int base;                                    // 條件串列才用：對應 base-list 的第幾格（前綴在這筆的 uo）
        Entry(int tid, double uo, double ruo, int base) { this.tid = tid; this.uo = uo; this.ruo = ruo; this.base = base; }
    }

    /** 一個樣式的 indexed list：sumUO、sumRUO 和一格一格的 entry */
    static class IL {
        List<String> items;
        List<Entry> entries = new ArrayList<>();
        double sumUO, sumRUO;
        IL(List<String> items) { this.items = items; }
        String last() { return items.get(items.size() - 1); }
        void add(Entry e) { entries.add(e); sumUO += e.uo; sumRUO += e.ruo; }
    }

    Map<String, Integer> profit;
    int gamma;                                       // minSup = |QDB| × γ（γ 用百分比）
    double delta;                                    // minUtilOcc = δ
    int n;
    List<String> order;
    Map<String, Integer> rank = new HashMap<>();

    HUOMIL(Map<String, Integer> profit, int gammaPct, int deltaPct) {
        this.profit = profit;
        this.gamma = gammaPct; «start»
        this.delta = deltaPct / 100.0; «start»
    }

    /** 演算法 1：第 1 次掃描數支持度、決定順序；第 2 次掃描建 GUO-IL；再挖 */
    Map<List<String>, double[]> run(List<Map<String, Integer>> db) {
        n = db.size(); «sup»
        Map<String, Integer> sup = new HashMap<>(); «sup»
        for (Map<String, Integer> t : db) «sup»
            for (String i : t.keySet()) sup.merge(i, 1, Integer::sum); «sup»
        order = new ArrayList<>(); «order»
        for (String i : sup.keySet()) if (sup.get(i) * 100 >= n * gamma) order.add(i);   // 支持度不到 minSup 的商品直接刪掉 «order»
        order.sort(Comparator.comparingInt((String i) -> sup.get(i)).thenComparing(i -> i));   // 支持度由小到大（一樣多照名字） «order»
        for (int k = 0; k < order.size(); k++) rank.put(order.get(k), k); «order»
        Map<String, IL> guo = construct(db); «order»
        Map<List<String>, double[]> result = new LinkedHashMap<>(); «result»
        List<IL> cl = new ArrayList<>(); «result»
        for (String i : order) cl.add(guo.get(i)); «result»
        mine(cl, null, result); «result»
        return result; «result»
    }

    /** 演算法 2：每筆交易刪掉不夠的商品、照順序排好，從最後一個往前掃，邊掃邊加格子 */
    Map<String, IL> construct(List<Map<String, Integer>> db) {
        Map<String, IL> guo = new HashMap<>(); «tx»
        for (String i : order) guo.put(i, new IL(List.of(i))); «tx»
        for (int tid = 0; tid < db.size(); tid++) { «tx»
            Map<String, Integer> t = db.get(tid); «tx»
            int tu = 0;                                                // TU 用原本整筆交易算 «tx»
            for (String i : t.keySet()) tu += t.get(i) * profit.get(i); «tx»
            List<String> revised = new ArrayList<>(); «tx»
            for (String i : t.keySet()) if (rank.containsKey(i)) revised.add(i); «tx»
            revised.sort(Comparator.comparingInt(rank::get)); «tx»
            double ruo = 0; String nitem = null; int nidx = 0; «tx»
            for (int k = revised.size() - 1; k >= 0; k--) {           // 倒著掃：ruo、下一格在哪都已經知道 «tx»
                String i = revised.get(k); «tx»
                Entry e = new Entry(tid, (double) (t.get(i) * profit.get(i)) / tu, ruo, -1); «tx»
                e.nitem = nitem; e.nidx = nidx; «tx»
                guo.get(i).add(e); «tx»
                ruo += e.uo; «tx»
                nitem = i; nidx = guo.get(i).entries.size();          // 給前一個商品指過來 «tx»
            } «tx»
        } «tx»
        return guo; «tx»
    }

    /** 演算法 3：深度優先，三招剪枝；base 是這一層的 base-list（第一層沒有） */
    void mine(List<IL> cl, List<Entry> base, Map<List<String>, double[]> result) {
        int cms = (n * gamma + 99) / 100;                          // ⌈minSup⌉ «check»
        for (IL x : cl) { «check»
            int sup = x.entries.size(); «check»
            if (sup * 100 < n * gamma) continue;                   // ① 支持度不夠：自己和更長的都不可能 «check»
            if (x.sumUO / sup >= delta - EPS)                      // 平均佔有率夠，輸出 «output»
                result.put(x.items, new double[] { sup, x.sumUO / sup }); «output»
            if ((x.sumUO + x.sumRUO) / cms < delta - EPS) continue;   // ② lubuo 不夠，剪掉 «lub»
            if (ubuo(x, cms) < delta - EPS) continue;              // ③ ubuo 不夠，剪掉 «ub»
            List<Entry> nbase = new ArrayList<>(); «extend»
            List<IL> ncl = extend(x, cl, base, nbase); «extend»
            if (!ncl.isEmpty()) mine(ncl, nbase, result);          // 以 x 為前綴往下找 «extend»
        } «check»
    }

    /** uo + ruo 最大的 ⌈minSup⌉ 格取平均 */
    double ubuo(IL x, int cms) { «ub{»
        List<Double> vec = new ArrayList<>();
        for (Entry e : x.entries) vec.add(e.uo + e.ruo);
        vec.sort(Collections.reverseOrder());
        double s = 0;
        for (int k = 0; k < cms; k++) s += vec.get(k);
        return s / cms;
    } «}ub»

    /** 照 x 每一格的索引往後跳，一次做出所有 x 再加一個商品的 CUO-IL */
    List<IL> extend(IL x, List<IL> cl, List<Entry> base, List<Entry> nbase) { «extend{»
        Map<String, IL> lists = new HashMap<>(), fresh = new HashMap<>();
        for (IL y : cl) lists.put(y.last(), y);
        for (Entry e : x.entries) {
            if (e.nitem == null) continue;                         // 這筆交易裡 x 後面沒有商品
            double puo = base == null ? 0 : base.get(e.base).uo;   // 前綴在這筆的 uo（第一層沒有前綴）
            Entry row = new Entry(e.tid, e.uo, 0, -1);             // base-list 加一格：x 在這筆的 uo，給下一層扣
            nbase.add(row);
            Entry prev = row;
            String it = e.nitem; int ix = e.nidx;
            while (it != null) {                                   // 同一筆交易裡、排在 x 後面的每個商品
                Entry ce = lists.get(it).entries.get(ix - 1);
                List<String> items = new ArrayList<>(x.items);
                items.add(it);
                IL node = fresh.computeIfAbsent(it, k -> new IL(items));
                Entry ne = new Entry(e.tid, e.uo + ce.uo - puo, ce.ruo, nbase.size() - 1);   // 前綴兩邊都算了，扣掉一次
                node.add(ne);
                prev.nitem = it; prev.nidx = node.entries.size();  // 前一格指過來
                prev = ne;
                it = ce.nitem; ix = ce.nidx;
            }
        }
        List<IL> out = new ArrayList<>(fresh.values());
        out.sort(Comparator.comparingInt(y -> rank.get(y.last())));
        return out;
    } «}extend»
 «hide{»

    static String fmt4(double x) {
        long n = (long) Math.floor(x * 10000 + 0.5);   // 自己四捨五入，Java 和 Python 印出來才會一模一樣
        return String.format("%d.%04d", n / 10000, n % 10000);
    }

    static Map<String, Integer> tx(Object... kv) {     // 一筆交易：商品, 數量, 商品, 數量…（照寫的順序）
        Map<String, Integer> t = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) t.put((String) kv[i], (Integer) kv[i + 1]);
        return t;
    }

    public static void main(String[] args) {
        Map<String, Integer> profit = Map.of("咖啡", 30, "麵包", 15, "牛奶", 20, "飯糰", 10, "茶葉蛋", 5, "洋芋片", 25);
        List<Map<String, Integer>> db = List.of(               // 每筆交易：商品 -> 購買數量
            tx("咖啡", 4, "麵包", 2, "牛奶", 2),
            tx("咖啡", 3, "麵包", 5, "茶葉蛋", 4),
            tx("咖啡", 1, "麵包", 1, "牛奶", 2, "飯糰", 2),
            tx("麵包", 3, "牛奶", 4, "洋芋片", 5),
            tx("咖啡", 3, "牛奶", 2, "茶葉蛋", 2),
            tx("咖啡", 1, "麵包", 2, "牛奶", 1, "茶葉蛋", 1),
            tx("飯糰", 1, "茶葉蛋", 2, "洋芋片", 2),
            tx("咖啡", 1, "麵包", 2, "飯糰", 1));
        // γ = 30%（minSup = 8 × 30% = 2.4）、δ = 50%
        Map<List<String>, double[]> result = new HUOMIL(profit, 30, 50).run(db);
        result.forEach((items, v) -> System.out.println(
            "{" + String.join(", ", items) + "} sup = " + (int) v[0] + "  uo = " + fmt4(v[1])));
    }
} «}hide»

import java.util.*; «hide»
 «hide»
/** DHOPM：衰減視窗（damped window）上的高佔有率樣式，一次掃描、DHO-List（Cho et al., EAAI 174, 2026） */ «hide»
public class DHOPM { «hide»
    static final double EPS = 1e-9;                  // 小數比大小時的容許誤差 «hide»
 «hide»
    /** DHO-List 的一格：交易編號 TID 和那筆交易的長度 TLen（只記這兩個，DO 要用時再算） */
    static class Entry {
        int tid, tlen;
        Entry(int tid, int tlen) { this.tid = tid; this.tlen = tlen; }
    }

    /** 一個樣式的 DHO-List 節點：名字、DO（衰減佔有率加總）和一格一格的 entry（TID 由小到大） */
    static class Node {
        List<String> items;
        List<Entry> entries = new ArrayList<>();
        double dO;
        Node(List<String> items) { this.items = items; }
    }

    double f;                                        // 衰減因子 f（0 < f < 1；f = 1 就是不衰減）
    int ratio;                                       // 支持度比例 ∂（%），minSup = 讀過的筆數 × ∂
    double minSup;
    Map<String, Node> gl = new HashMap<>();          // 全域 DHO-List：商品 -> Node
    List<String> created = new ArrayList<>();        // 商品第一次出現的先後（支持度一樣時照這個排）
    List<String> order = new ArrayList<>();          // 重建後的順序
    int total = 0, tl = 0;                           // 讀過幾筆交易、最新一筆的 TID（TL）

    DHOPM(double f, int ratioPct) {
        this.f = f; «start»
        this.ratio = ratioPct; «start»
    }

    /** 新的一批：只掃這一批、接到 DHO-List 後面；之後重建、挖 */
    Map<List<String>, Double> addBatch(List<List<String>> batch) { «loop»
        for (List<String> t : batch) scan(t); «loop»
        total += batch.size(); «loop,tl»
        minSup = total * ratio / 100.0; «loop,tl»
        reconstruct(); «loop»
        return mine(); «loop»
    } «loop»

    /** 一筆交易：TID 加一，每個商品的節點最後面加一格 <TID, |T|> */
    void scan(List<String> t) {
        tl++; «scan»
        for (String item : t) { «scan»
            if (!gl.containsKey(item)) {                           // 第一次看到：開新節點，DO = 0 «scan»
                gl.put(item, new Node(List.of(item))); «scan»
                created.add(item); «scan»
            } «scan»
            gl.get(item).entries.add(new Entry(tl, t.size())); «scan»
        } «scan»
    }

    /** TL 變了，以前算的 DO 全部作廢：歸零、照新的折扣重算；再照支持度由小到大排 */
    void reconstruct() {
        for (Node node : gl.values()) { «do»
            node.dO = 0;                                           // 舊的 DO 不能沿用 «do,reset»
            for (Entry e : node.entries) «do»
                node.dO += (1.0 / e.tlen) * Math.pow(f, tl - e.tid);   // 佔有率 × f^(TL − TID) «do»
        } «do»
        order = new ArrayList<>(created);                          // sort 是穩定的：一樣多照第一次出現的先後 «sort»
        order.sort(Comparator.comparingInt((String i) -> gl.get(i).entries.size())); «sort»
    }

    Map<List<String>, Double> mine() {
        Map<List<String>, Double> result = new LinkedHashMap<>(); «result»
        List<Node> cl = new ArrayList<>(); «result»
        for (String i : order) cl.add(gl.get(i)); «result»
        search(cl, result); «result»
        return result; «result»
    }

    void search(List<Node> cl, Map<List<String>, Double> result) {
        for (int k = 0; k < cl.size(); k++) { «check»
            Node x = cl.get(k); «check»
            if (x.entries.size() * 100 < total * ratio) continue;   // Sup < minSup：DO 不可能夠，整個跳過 «check»
            if (x.dO >= minSup - EPS) result.put(x.items, x.dO);    // DO ≥ minSup，輸出 «output»
            if (dubo(x) < minSup - EPS) continue;                   // DUBO 不夠：所有更長的都不可能，剪掉 «dubo»
            List<Node> ncl = new ArrayList<>(); «extend»
            for (Node y : cl.subList(k + 1, cl.size())) { «extend»
                Node nc = combine(x, y); «extend»
                if (!nc.entries.isEmpty()) ncl.add(nc); «extend»
            } «extend»
            if (!ncl.isEmpty()) search(ncl, result);                // 以 x 為前綴往下找 «extend»
        } «check»
    }

    /** 長度一樣的交易併成一組（幾筆、最新的 TID），由短到長；每一組當起點算一次，取最大 */
    double dubo(Node x) { «dubo{»
        TreeMap<Integer, int[]> lset = new TreeMap<>();            // TLen -> {幾筆, 最新的 TID}
        for (Entry e : x.entries) {
            int[] g = lset.computeIfAbsent(e.tlen, k -> new int[2]);
            g[0]++;
            g[1] = Math.max(g[1], e.tid);
        }
        List<Integer> ls = new ArrayList<>(lset.keySet());
        double best = 0;
        for (int k = 0; k < ls.size(); k++) {      // 假設更長的樣式長度是 l_k，只可能出現在長度 ≥ l_k 的交易
            double s = 0;
            for (int i = k; i < ls.size(); i++) {
                int[] g = lset.get(ls.get(i));
                s += g[0] * (double) ls.get(k) / ls.get(i) * Math.pow(f, tl - g[1]);
            }
            best = Math.max(best, s);              // 每筆最多佔 l_k / l_i，折扣用那組最新的 TID（最大的折扣）
        }
        return best;
    } «}dubo»

    /** 兩個指標同時往後走，找 x、y 都有的 TID；新節點的 DO 用新樣式的長度重算 */
    Node combine(Node x, Node y) { «extend{»
        List<String> items = new ArrayList<>(x.items);
        items.add(y.items.get(y.items.size() - 1));
        Node nc = new Node(items);
        int a = 0, b = 0;
        while (a < x.entries.size() && b < y.entries.size()) {
            Entry ex = x.entries.get(a), ey = y.entries.get(b);
            if (ex.tid < ey.tid) a++;
            else if (ex.tid > ey.tid) b++;
            else {
                nc.entries.add(new Entry(ex.tid, ex.tlen));
                nc.dO += (double) items.size() / ex.tlen * Math.pow(f, tl - ex.tid);
                a++;
                b++;
            }
        }
        return nc;
    } «}extend»
 «hide{»

    static String fmt4(double x) {
        long n = (long) Math.floor(x * 10000 + 0.5);   // 自己四捨五入，Java 和 Python 印出來才會一模一樣
        return String.format("%d.%04d", n / 10000, n % 10000);
    }

    public static void main(String[] args) {
        List<List<List<String>>> batches = List.of(   // 網站上同一份 8 筆超商交易，分三批進來
            List.of(List.of("咖啡", "麵包", "牛奶"),                // DB0：T1～T4
                    List.of("咖啡", "麵包", "茶葉蛋"),
                    List.of("咖啡", "麵包", "牛奶", "飯糰"),
                    List.of("麵包", "牛奶", "洋芋片")),
            List.of(List.of("咖啡", "牛奶", "茶葉蛋"),              // DB1：T5～T6
                    List.of("咖啡", "麵包", "牛奶", "茶葉蛋")),
            List.of(List.of("飯糰", "茶葉蛋", "洋芋片"),            // DB2：T7～T8
                    List.of("咖啡", "麵包", "飯糰")));
        // f = 0.9、∂ = 15%（minSup = 讀過的筆數 × 15%）
        DHOPM h = new DHOPM(0.9, 15);
        int total = 0;
        for (int k = 0; k < batches.size(); k++) {
            Map<List<String>, Double> result = h.addBatch(batches.get(k));
            total += batches.get(k).size();
            System.out.println("DB" + k + " 進來後（共 " + total + " 筆，minSup = " + fmt4(total * 15 / 100.0) + "）：");
            result.forEach((items, d) -> System.out.println("  {" + String.join(", ", items) + "} DO = " + fmt4(d)));
        }
    }
} «}hide»

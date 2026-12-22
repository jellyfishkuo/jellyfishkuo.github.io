-- 果汁龍網站的全球排行榜（數字方格 schulte、跑酷 runner）
-- 用法：Supabase 後台 → SQL Editor → 貼上整份 → Run。可以重複執行（會覆蓋函式，不會刪資料）。
--
-- 設計：
-- - 一台裝置（瀏覽器裡隨機產生的 device id）每個遊戲只留最好的一筆；暱稱以最後一次送出的為準。
-- - 網頁只能呼叫兩個函式：submit_score（送成績）、top_scores（讀排行榜）。資料表本身不開放讀寫。
-- - submit_score 在資料庫這邊檢查成績合不合理（太快、過程對不上、送太頻繁都擋掉）。

create table if not exists public.scores (
    game        text        not null check (game in ('schulte', 'runner')),
    device      text        not null,
    name        text        not null,
    score       numeric     not null,          -- schulte：秒（越小越好）；runner：公尺（越大越好）
    misses      int         not null default 0,
    created_at  timestamptz not null default now(),   -- 這筆最佳成績的時間
    last_at     timestamptz not null default now(),   -- 最後一次送出的時間（限制頻率用）
    primary key (game, device)
);
create index if not exists scores_rank_idx on public.scores (game, score);

alter table public.scores enable row level security;
-- 不建立任何 policy：anon 不能直接讀寫資料表，只能透過下面兩個函式
revoke all on public.scores from anon, authenticated;

create or replace function public.submit_score(
    p_game text, p_device text, p_name text, p_score numeric,
    p_misses int default 0, p_taps numeric[] default null, p_secs numeric default null
) returns json
language plpgsql security definer set search_path = public as $$
declare
    v_name text;
    v_row  public.scores%rowtype;
    v_better boolean;
    v_rank int;
    v_total int;
    i int;
begin
    -- 基本格式
    if p_game not in ('schulte', 'runner') then return json_build_object('ok', false, 'why', 'game'); end if;
    if p_device is null or length(p_device) < 8 or length(p_device) > 64 then return json_build_object('ok', false, 'why', 'device'); end if;
    v_name := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g'));
    if length(v_name) < 1 or length(v_name) > 12 then return json_build_object('ok', false, 'why', 'name'); end if;
    if p_score is null or p_misses is null or p_misses < 0 or p_misses > 999 then return json_build_object('ok', false, 'why', 'score'); end if;

    -- 合理範圍與過程
    if p_game = 'schulte' then
        -- 25 次點對的時間（從翻開算起的秒數），要遞增、每下至少 0.05 秒，最後一下要跟成績對得上
        if p_score < 2.5 or p_score > 600 then return json_build_object('ok', false, 'why', 'fast'); end if;
        if p_taps is null or array_length(p_taps, 1) <> 25 then return json_build_object('ok', false, 'why', 'taps'); end if;
        if p_taps[1] < 0.05 then return json_build_object('ok', false, 'why', 'fast'); end if;
        for i in 2..25 loop
            if p_taps[i] - p_taps[i - 1] < 0.05 then return json_build_object('ok', false, 'why', 'fast'); end if;
        end loop;
        if abs(p_taps[25] - p_score) > 0.2 then return json_build_object('ok', false, 'why', 'taps'); end if;
    else
        -- 跑酷：速度每秒 10.5～23.75 公尺（遊戲裡 speed 42～95，距離＝speed/4），用遊戲時間檢查距離
        if p_score < 1 or p_score > 100000 then return json_build_object('ok', false, 'why', 'score'); end if;
        if p_secs is null or p_secs <= 0 or p_secs > 36000 then return json_build_object('ok', false, 'why', 'secs'); end if;
        if p_score > p_secs * 24 + 5 or p_score < p_secs * 10.5 - 5 then return json_build_object('ok', false, 'why', 'speed'); end if;
        p_score := floor(p_score);
    end if;

    -- 同一台裝置 5 秒內只能送一次
    select * into v_row from public.scores where game = p_game and device = p_device;
    if found and v_row.last_at > now() - interval '5 seconds' then
        return json_build_object('ok', false, 'why', 'often');
    end if;

    if not found then
        insert into public.scores (game, device, name, score, misses) values (p_game, p_device, v_name, p_score, p_misses);
        v_better := true;
    else
        v_better := case when p_game = 'schulte' then p_score < v_row.score or (p_score = v_row.score and p_misses < v_row.misses)
                         else p_score > v_row.score end;
        if v_better then
            update public.scores set name = v_name, score = p_score, misses = p_misses, created_at = now(), last_at = now()
             where game = p_game and device = p_device;
        else
            update public.scores set name = v_name, last_at = now() where game = p_game and device = p_device;
        end if;
    end if;

    -- 名次＝比自己的最佳成績更好的人數＋1
    select score into p_score from public.scores where game = p_game and device = p_device;
    if p_game = 'schulte' then
        select count(*) + 1 into v_rank from public.scores where game = p_game and score < p_score;
    else
        select count(*) + 1 into v_rank from public.scores where game = p_game and score > p_score;
    end if;
    select count(*) into v_total from public.scores where game = p_game;
    return json_build_object('ok', true, 'better', v_better, 'best', p_score, 'rank', v_rank, 'total', v_total);
end $$;

create or replace function public.top_scores(p_game text, p_limit int default 20, p_device text default null)
returns json
language sql stable security definer set search_path = public as $$
    select json_build_object(
        'top', coalesce((
            select json_agg(r) from (
                select name, score, misses, created_at::date as d, coalesce(device = p_device, false) as me
                  from public.scores where game = p_game
                 order by case when p_game = 'schulte' then score end asc,
                          case when p_game = 'runner' then score end desc,
                          misses asc, created_at asc
                 limit least(greatest(p_limit, 1), 50)
            ) r), '[]'::json),
        'total', (select count(*) from public.scores where game = p_game)
    );
$$;

revoke all on function public.submit_score(text, text, text, numeric, int, numeric[], numeric) from public;
revoke all on function public.top_scores(text, int, text) from public;
grant execute on function public.submit_score(text, text, text, numeric, int, numeric[], numeric) to anon, authenticated;
grant execute on function public.top_scores(text, int, text) to anon, authenticated;

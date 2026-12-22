-- 1. 成績表：一台裝置在一個遊戲只有一列
create table if not exists public.my_scores (
  game    text not null,
  device  text not null,
  name    text not null,
  score   numeric not null,
  updated timestamptz not null default now(),
  primary key (game, device)
);

-- 2. 把表鎖起來：開啟 RLS、而且不寫任何規則 = 網頁不能直接讀寫
alter table public.my_scores enable row level security;
revoke all on public.my_scores from anon, authenticated;

-- 3. 櫃台一：上傳成績（分數越高越好）
create or replace function public.my_submit(p_game text, p_device text, p_name text, p_score numeric)
returns json
language plpgsql
security definer               -- 用「建立者」的權限執行，所以碰得到鎖起來的表
set search_path = public
as $$
declare
  clean text := btrim(coalesce(p_name, ''));
  best  numeric;
begin
  if char_length(clean) not between 1 and 12 then
    return json_build_object('ok', false, 'why', '暱稱要 1～12 個字');
  end if;
  if p_score is null or p_score < 0 or p_score > 100000 then
    return json_build_object('ok', false, 'why', '分數不合理');
  end if;
  insert into my_scores as s (game, device, name, score)
  values (p_game, p_device, clean, p_score)
  on conflict (game, device) do update
    set name = excluded.name,
        score = greatest(s.score, excluded.score),   -- 只留比較好的
        updated = now();
  select score into best from my_scores where game = p_game and device = p_device;
  return json_build_object('ok', true, 'best', best,
    'rank', (select count(*) + 1 from my_scores where game = p_game and score > best));
end $$;

-- 4. 櫃台二：看前 10 名（不回傳裝置代號）
create or replace function public.my_top(p_game text)
returns json
language sql
security definer
set search_path = public
as $$
  select coalesce(json_agg(t), '[]'::json) from (
    select name, score from my_scores
    where game = p_game order by score desc, updated limit 10
  ) t;
$$;

-- 5. 只開放這兩個櫃台給網頁用
grant execute on function public.my_submit(text, text, text, numeric) to anon, authenticated;
grant execute on function public.my_top(text) to anon, authenticated;

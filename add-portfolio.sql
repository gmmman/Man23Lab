-- รันใน Supabase Dashboard > SQL Editor
create table if not exists public.portfolio_settings (
  id int primary key default 1 check (id = 1),          -- มีได้แถวเดียว (พอร์ตกลางของ workspace)
  initial_capital numeric not null check (initial_capital > 0),
  currency text not null default 'USD',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.portfolio_settings enable row level security;

drop policy if exists "Members can read portfolio" on public.portfolio_settings;
create policy "Members can read portfolio"
on public.portfolio_settings for select to authenticated using (true);

drop policy if exists "Members can insert portfolio" on public.portfolio_settings;
create policy "Members can insert portfolio"
on public.portfolio_settings for insert to authenticated with check (id = 1);

drop policy if exists "Members can update portfolio" on public.portfolio_settings;
create policy "Members can update portfolio"
on public.portfolio_settings for update to authenticated using (true) with check (id = 1);

grant select, insert, update on table public.portfolio_settings to authenticated;

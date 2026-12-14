-- Run this file in Supabase Dashboard > SQL Editor.
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  side text not null check (side in ('BUY','SELL')),
  entry_price numeric not null check (entry_price > 0),
  stop_price numeric not null check (stop_price > 0),
  target_price numeric not null check (target_price > 0),
  exit_price numeric,
  risk_percent numeric not null default 1 check (risk_percent > 0 and risk_percent <= 1),
  linreg_confirmed boolean not null default false,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  status text not null default 'OPEN' check (status in ('OPEN','CLOSED')),
  pnl_r numeric,
  notes text,
  created_by uuid not null references auth.users(id),
  created_by_email text
);

alter table public.trades enable row level security;

-- Shared workspace: any authenticated member can view and manage shared records.
drop policy if exists "Authenticated members can read shared trades" on public.trades;
create policy "Authenticated members can read shared trades"
on public.trades for select to authenticated using (true);

drop policy if exists "Authenticated members can add shared trades" on public.trades;
create policy "Authenticated members can add shared trades"
on public.trades for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists "Authenticated members can update shared trades" on public.trades;
create policy "Authenticated members can update shared trades"
on public.trades for update to authenticated using (true) with check (true);

drop policy if exists "Authenticated members can delete shared trades" on public.trades;
create policy "Authenticated members can delete shared trades"
on public.trades for delete to authenticated using (true);

create index if not exists trades_opened_at_idx on public.trades (opened_at desc);
create index if not exists trades_status_idx on public.trades (status);

-- Recommended Auth settings:
-- Authentication > URL Configuration:
-- Site URL: your GitHub Pages URL
-- Redirect URLs: add https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPOSITORY/**
-- Authentication > Providers > Email: enable Email provider.

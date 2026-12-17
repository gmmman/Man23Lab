-- รันใน Supabase Dashboard > SQL Editor (ต้องรัน add-portfolio.sql มาก่อนแล้ว)
alter table public.trades
  add column if not exists fee_percent numeric not null default 0 check (fee_percent >= 0 and fee_percent <= 5),
  add column if not exists slippage_percent numeric not null default 0 check (slippage_percent >= 0 and slippage_percent <= 5);

alter table public.portfolio_settings
  add column if not exists default_fee_percent numeric not null default 0 check (default_fee_percent >= 0 and default_fee_percent <= 5),
  add column if not exists default_slippage_percent numeric not null default 0 check (default_slippage_percent >= 0 and default_slippage_percent <= 5);

notify pgrst, 'reload schema';

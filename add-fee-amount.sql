-- รันใน Supabase Dashboard > SQL Editor
alter table public.trades
  add column if not exists fee_amount numeric not null default 0 check (fee_amount >= 0);

notify pgrst, 'reload schema';

alter table public.trades add column if not exists entry_reason text;
alter table public.trades add column if not exists what_happened text;
alter table public.trades add column if not exists lessons_learned text;
alter table public.trades add column if not exists to_improve text;

-- คัดลอกหมายเหตุเดิม (ถ้ามี) ไปไว้ในช่องเหตุผลเข้า Order
update public.trades set entry_reason = notes where entry_reason is null and notes is not null;

-- (ไม่บังคับ) ปรับ TP ของรายการเก่าให้เป็น 2R  ไม่กระทบผลลัพธ์ R ที่ปิดไปแล้ว
-- ปรับเฉพาะรายการที่ยังเปิดอยู่:
update public.trades
set target_price = case side
  when 'BUY'  then entry_price + 2 * abs(entry_price - stop_price)
  else             entry_price - 2 * abs(entry_price - stop_price)
end
where status = 'OPEN';

-- ถ้าต้องการปรับทุกรายการรวมที่ปิดแล้ว (แค่ค่า TP ที่แสดง) ให้ลบเงื่อนไข where ด้านบนออก

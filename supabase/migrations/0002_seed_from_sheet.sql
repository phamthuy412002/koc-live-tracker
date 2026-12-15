-- The 4 KOCs from the "Chi phí koc" sheet (tab 1/12), entered once. Safe to re-run: it skips KOCs that exist.
-- Hương Shyn's end date is written 14/12/2025 in the sheet; it is entered as 2026-12-14 and flagged in notes.

do $$
declare k uuid; c uuid;
begin
  -- Xuân Quỳnh
  if not exists (select 1 from koc_kocs where name = 'Xuân Quỳnh') then
    insert into koc_kocs (name, drive_url, notes) values ('Xuân Quỳnh',
      'https://drive.google.com/drive/folders/1xIuQDfAuULsEKLh-J_Fh7xCeebuIqKWW',
      'Đã live độc quyền 26/11/2026. 04/12 quay video teaser tại kho.') returning id into k;
    insert into koc_contracts (koc_id, start_date, end_date, fee_type, fee, vat_pct, coms_pct)
      values (k, '2026-11-20', '2027-01-31', 'total', 230000000, 8, 6) returning id into c;
    insert into koc_payments (contract_id, label, pay_date, amount, paid) values (c, 'Lần 1', '2026-12-04', 124200000, true);
    insert into koc_commitments (contract_id, kind, qty, per, hours_per_session, note) values
      (c, 'live_exclusive', 1, 'month', 3, 'Live độc quyền TikTok KOC'),
      (c, 'live_dealer', 1, 'month', 3, 'Live độc quyền với đại lý trên TikTok KOC'),
      (c, 'video', 6, 'contract', null, 'Video teaser');
    insert into koc_samples (koc_id, batch, name, qty, must_return) values
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'a2 Platinum', 10, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Organic', 5, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Immune', 10, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Gentle Gold', 10, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Túi Full Cream', 5, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Ô gấp', 5, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'Hộp Full Cream', 1, true),
      (k, 'Đợt 1 (thu về sau 3 tháng)', 'UHT 150ml', 1, true);
    insert into koc_samples (koc_id, batch, name, qty, must_return, due_date) values
      (k, 'Đợt 2', 'Bình nước a2 (3 màu)', 30, true, '2026-12-16'),
      (k, 'Đợt 2', 'Túi 4 màu', 40, true, '2026-12-16'),
      (k, 'Đợt 2', 'Túi Full Cream', 20, true, '2026-12-16'),
      (k, 'Đợt 2', 'Thùng sữa tươi', 15, true, '2026-12-16'),
      (k, 'Đợt 2', 'Lon Platinum', 20, true, '2026-12-16'),
      (k, 'Đợt 2', 'Lon Full Cream', 15, true, '2026-12-16'),
      (k, 'Đợt 2', 'Lon Genesis', 20, true, '2026-12-16'),
      (k, 'Đợt 2', 'Lon sữa bầu', 10, true, '2026-12-16');
  end if;

  -- Ngọc Mai
  if not exists (select 1 from koc_kocs where name = 'Ngọc Mai') then
    insert into koc_kocs (name, drive_url, notes) values ('Ngọc Mai',
      'https://drive.google.com/drive/folders/1iQoHECIzW3ITr90cZG7CxRezQfwmU5E2',
      'Đã live độc quyền 25/09/2026 và 21/10/2026. Ngoài 2 phiên độc quyền có live thêm.') returning id into k;
    insert into koc_contracts (koc_id, start_date, end_date, fee_type, fee, vat_pct, coms_pct, ads_pct)
      values (k, '2026-10-07', '2027-01-07', 'total', 76050000, 0, 5, 3) returning id into c;
    insert into koc_commitments (contract_id, kind, qty, per, hours_per_session, note) values
      (c, 'live_exclusive', 2, 'month', null, 'Live độc quyền'),
      (c, 'video', 3, 'month', null, 'Video tháng'),
      (c, 'video', 30, 'contract', null, 'Vietbaby fair: video TikTok'),
      (c, 'post', 30, 'contract', null, 'Vietbaby fair: bài post');
    insert into koc_samples (koc_id, batch, name, qty, must_return) values
      (k, 'Thu về', 'Immune', 1, true), (k, 'Thu về', 'a2 Platinum số 3', 1, true), (k, 'Thu về', 'a2 Gentle số 4', 1, true),
      (k, 'Thu về', 'a2 Organic', 1, true), (k, 'Thu về', 'Túi sữa a2 Full Cream', 1, true), (k, 'Thu về', 'Ô a2 Milk tím', 1, true),
      (k, 'Thu về', 'Bình 20/10', 1, true), (k, 'Thu về', 'Hộp thực phẩm a2 Summer', 1, true),
      (k, 'Không thu về', 'Set 3 hộp sữa UHT', 1, false), (k, 'Không thu về', 'UHT 200ml (HSD 12/2026)', 2, false),
      (k, 'Không thu về', 'Sữa tắm Gaia', 1, false), (k, 'Không thu về', 'Bình lắc', 1, false);
  end if;

  -- Hương Shyn
  if not exists (select 1 from koc_kocs where name = 'Hương Shyn') then
    insert into koc_kocs (name, drive_url, notes) values ('Hương Shyn',
      'https://drive.google.com/drive/folders/1ofJAZmo7536HIOZTEzXj3gSy0q35Edrq',
      'Sheet ghi hạn hợp đồng 14/12/2025, đã nhập 14/12/2026: cần xác nhận. Đã nhận mẫu, hết lịch live, còn video và ảnh.') returning id into k;
    insert into koc_contracts (koc_id, start_date, end_date, fee_type, fee, vat_pct, coms_pct, ads_pct)
      values (k, '2026-11-11', '2026-12-14', 'monthly', 5000000, 0, 8, 3) returning id into c;
    insert into koc_commitments (contract_id, kind, qty, per, hours_per_session, allow_merge, note) values
      (c, 'live_exclusive', 25, 'month', null, true, 'Live độc quyền, ghép giờ live'),
      (c, 'video', 0, 'contract', null, false, 'Video và ảnh (số lượng chưa ghi)');
    insert into koc_samples (koc_id, batch, name, qty, must_return, due_date) values
      (k, 'Thu về', 'Bình trung thu', 4, true, null), (k, 'Thu về', 'Immune', 1, true, null), (k, 'Thu về', 'Gentle', 1, true, null),
      (k, 'Thu về', 'Organic', 1, true, null), (k, 'Thu về', 'Full Cream', 1, true, null), (k, 'Thu về', 'Genesis số 3', 1, true, null),
      (k, 'Thu về', 'Thùng sữa UHT 150ml', 1, true, null), (k, 'Thu về', 'Bình 20/10', 1, true, null), (k, 'Thu về', 'Sữa tắm Gaia', 1, true, null),
      (k, 'Không thu về', 'Bình trung thu', 1, false, null), (k, 'Không thu về', 'Thùng UHT (date 8/12)', 2, false, null);
  end if;

  -- Thuỷ Thảo
  if not exists (select 1 from koc_kocs where name = 'Thuỷ Thảo') then
    insert into koc_kocs (name, drive_url, notes) values ('Thuỷ Thảo',
      'https://drive.google.com/drive/folders/1n5I7SgxM8bYdPAwnvIzoFS3J3li7uxc9',
      'Đã nhận mẫu, đã gửi brief, bắt đầu live từ 3/12 (trước ngày hợp đồng 5/12).') returning id into k;
    insert into koc_contracts (koc_id, start_date, end_date, fee_type, fee, vat_pct, coms_pct, ads_pct)
      values (k, '2026-12-05', '2027-03-05', 'total', 18000000, 8, 5, 3) returning id into c;
    insert into koc_commitments (contract_id, kind, qty, per, hours_per_session, slot, days_off, allow_merge, note) values
      (c, 'live_exclusive', 26, 'month', 1, '13:00–14:00', 'Chủ nhật', true, 'Có thể ghép giờ nếu ngày sale');
    insert into koc_samples (koc_id, batch, name, qty, must_return) values
      (k, 'Không thu về', 'a2 Platinum số 4', 1, false), (k, 'Không thu về', 'Immune', 1, false),
      (k, 'Không thu về', 'Full Cream', 1, false), (k, 'Không thu về', 'Thùng UHT', 1, false),
      (k, 'Không thu về', 'Bình lắc', 1, false), (k, 'Không thu về', 'Sữa tắm Gaia', 1, false);
  end if;
end $$;

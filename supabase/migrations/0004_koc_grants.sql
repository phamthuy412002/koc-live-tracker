-- This project does not grant new tables to the Data API roles. Signed-in users reach koc_ tables
-- only through RLS (koc_is_member / koc_is_admin); anon gets nothing; shop tokens stay service-role only.
do $$
declare t text;
begin
  foreach t in array array['koc_members','koc_kocs','koc_contracts','koc_payments','koc_commitments','koc_samples',
                           'koc_content','koc_sessions','koc_tiktok_accounts','koc_sync_logs','koc_settings']
  loop
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant select on koc_shop_status to authenticated;
grant usage, select on sequence koc_sync_logs_id_seq to authenticated;
grant execute on function koc_is_member(), koc_is_admin() to authenticated;

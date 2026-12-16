-- Only admins update samples, return status included: drop the members' side door from 0007.
-- (Admins write koc_samples directly under koc_samples_admin_write.)
drop function if exists koc_mark_sample_returned(uuid, numeric);

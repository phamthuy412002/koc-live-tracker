-- Sessions recorded by watching public TikTok channels every 5 minutes.
alter table koc_sessions drop constraint if exists koc_sessions_source_check;
alter table koc_sessions add constraint koc_sessions_source_check check (source in ('api', 'manual', 'watch'));
alter table koc_sessions add column if not exists live_now boolean not null default false;
create index if not exists koc_sessions_live_now_idx on koc_sessions (live_now) where live_now;

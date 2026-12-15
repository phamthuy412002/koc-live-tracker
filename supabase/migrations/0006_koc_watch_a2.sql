-- Watched sessions: is it an a2 live (title/hashtags), and how often the room had a shopping cart.
alter table koc_sessions
  add column if not exists brand_match text check (brand_match in ('a2_title', 'none')),
  add column if not exists watch_checks integer not null default 0,
  add column if not exists watch_cart_checks integer not null default 0;
-- The session recorded before this rule: its title says a2.
update koc_sessions set brand_match = case when note ~* '(^|[^a-z0-9])a2([^a-z0-9]|$)|a2milk' then 'a2_title' else 'none' end
where source = 'watch' and brand_match is null;

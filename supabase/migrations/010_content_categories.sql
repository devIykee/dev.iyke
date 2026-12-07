-- 010_content_categories.sql
-- Explicit category for every project and collaboration, so the public pages
-- read one column instead of inferring the section from tags.
--   dev_projects.category   'dev'      built or coded (homepage, /projects)
--                           'security' bug hunt, disclosure, audit or hunt
--                                      tooling (/security-research)
--   collaborations.section  'dev'       client, hackathon or build work
--                           'community' clubs, contests, community work
--                           'security'  bounty, disclosure or audit
--   ('motion' and 'writing' are allowed for future cross-persona rows.)
-- collaborations already has a free-text `category` column used as the
-- display label (Client, Hackathon, ...), so the routing field is `section`.
-- Tags are left exactly as they are.
-- Idempotent: safe to re-run.

alter table public.dev_projects
  add column if not exists category text not null default 'dev';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dev_projects_category_check') then
    alter table public.dev_projects add constraint dev_projects_category_check
      check (category in ('dev', 'security', 'motion', 'writing'));
  end if;
end $$;

alter table public.collaborations
  add column if not exists section text not null default 'dev';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'collaborations_section_check') then
    alter table public.collaborations add constraint collaborations_section_check
      check (section in ('dev', 'security', 'community', 'motion', 'writing'));
  end if;
end $$;

-- Backfill: anything tagged security-research is security research.
update public.dev_projects set category = 'security'
  where 'security-research' = any(tags) and category <> 'security';

-- Backfill collaborations from their existing display label.
update public.collaborations set section = 'security'
  where category = 'Security Research';
update public.collaborations set section = 'community'
  where category = 'Community';

-- 013_motion_sort_order.sql
-- Reel order is an editable sort_order. The first row is the lead video on
-- /motion; the rest follow in the same list. Admin reorders with up/down.
alter table public.motion_projects
  add column if not exists sort_order integer not null default 0;

-- Current public order, matched by title so this is safe to re-run.
update public.motion_projects set sort_order = 0 where title ilike 'skimflow%';
update public.motion_projects set sort_order = 1 where title ilike 'oiko%';
update public.motion_projects set sort_order = 2 where title = 'CT Life';
update public.motion_projects set sort_order = 3 where title ilike 'ct life at breakpoint%';
update public.motion_projects set sort_order = 4 where title ilike 'covenant%';
update public.motion_projects set sort_order = 5 where title ilike 'tradeguard%';

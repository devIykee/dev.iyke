-- 008_collaboration_details.sql
-- Optional longer write-up shown in the collaboration modal on the homepage.
-- Idempotent: safe to re-run.
alter table public.collaborations
  add column if not exists details text;

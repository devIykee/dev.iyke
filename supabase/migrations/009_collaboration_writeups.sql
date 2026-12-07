-- 009_collaboration_writeups.sql
-- Structured write-up for each collaboration, shown as sections in the
-- homepage collaboration modal:
--   about_company  what the company or organisation is
--   about_project  what the collaboration was about
--   what_i_did     what I actually did
--   personal_take  my own take, in my own words (written by hand only)
-- The older free-form `details` column (008) is kept as an optional extra note.
-- Idempotent: safe to re-run.
alter table public.collaborations
  add column if not exists about_company text,
  add column if not exists about_project text,
  add column if not exists what_i_did text,
  add column if not exists personal_take text;

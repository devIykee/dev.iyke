-- Motion projects can embed YouTube, Vimeo or X (Twitter) videos.
-- youtube_id keeps holding the provider's video/status id (legacy column name).
-- privacy_hash is the unlisted hash on some Vimeo links.
-- source_url is the canonical URL, required for a faithful X embed.

alter table public.motion_projects
  add column if not exists provider text not null default 'youtube';

alter table public.motion_projects
  add column if not exists privacy_hash text;

alter table public.motion_projects
  add column if not exists source_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'motion_projects_provider_check'
  ) then
    alter table public.motion_projects
      add constraint motion_projects_provider_check
      check (provider in ('youtube', 'vimeo', 'x'));
  end if;
end$$;

update public.motion_projects
set source_url = 'https://youtu.be/' || youtube_id
where source_url is null
  and provider = 'youtube'
  and youtube_id is not null
  and length(youtube_id) > 0;

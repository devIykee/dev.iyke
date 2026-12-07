-- Per-persona public display settings: whether the full hero shows, the name
-- used in nav and titles, and the slim intro shown when the hero is off.
-- URLs (/motion, /writer) are unchanged; only the visible name is stored here.

create table if not exists public.persona_settings (
  persona      text primary key check (persona in ('developer', 'motion', 'writer')),
  show_hero    boolean not null default true,
  display_name text not null,
  intro_title  text not null default '',
  intro_line   text not null default '',
  updated_at   timestamptz not null default now()
);

alter table public.persona_settings enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'persona_settings public read') then
    create policy "persona_settings public read" on public.persona_settings for select using (true);
  end if;
end$$;

-- Motion and Writer ship with the hero off. Display names stay as they are
-- until they are renamed in admin. Intro copy is taken from the live content.
insert into public.persona_settings (persona, show_hero, display_name, intro_title, intro_line)
values
  ('developer', true,  'Developer', 'Developer', ''),
  (
    'motion',
    false,
    'Motion',
    'Motion',
    'Demo videos of products I built for hackathons: Covenant on Stacks, Skimflow on Arc, and TradeGuard on Binance Agent OS.'
  ),
  (
    'writer',
    false,
    'Writer',
    'Writer',
    'I write about security research: bugs I found, how I rated them, and tools I have built. Every piece says what I tested and where the claim stops.'
  )
on conflict (persona) do nothing;

# Database

All content lives in Supabase Postgres, schema `public`. `supabase/schema.sql` creates everything for a fresh project; the numbered files in `supabase/migrations/` upgrade an existing database. Every file is idempotent and safe to re-run.

Uploaded images live in Supabase Storage, in a public bucket named `media`. The bucket is not created by the SQL files; create it once in the Supabase dashboard.

## Row Level Security

RLS is enabled on every table with a single policy: anyone may `select`. There are no insert, update or delete policies, so writes only work through the service-role key used by `/api/admin/*`.

Because the select policy is `using (true)`, draft articles are readable by anyone who holds the project's anon key and queries the table directly. The app hides drafts, but the database does not. Do not store anything in a draft that must stay private (see [content guidelines](content-guidelines.md)).

## Tables

### dev_projects

Projects and security findings. One table, split by `category`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key, `gen_random_uuid()` |
| `title` | text, not null | Card title |
| `description` | text, not null, default `''` | Card text |
| `screenshot_url` | text | Image URL, usually an upload in `media` |
| `link` | text | Outbound link |
| `tags` | text[], default `{}` | Tag slugs. Drive `/tags/<slug>` pages only, never the section a card lists in (migration 004) |
| `featured` | boolean, default false | Pinned to the homepage Featured row; up to 3 are shown (migration 005) |
| `severity` | text, nullable | `High`, `Medium`, `Trust` or `Tooling`. Only meaningful for `category = 'security'`; empty shows under Tooling (migration 006) |
| `category` | text, not null, default `'dev'` | `dev`, `security`, `motion` or `writing`, enforced by `dev_projects_category_check` (migration 010) |
| `created_at` | timestamptz, default now() | |

`dev` rows show on `/` and `/projects`; `security` rows show on `/security-research`, grouped by severity. `motion` and `writing` are accepted values for projects that belong with those personas.

### collaborations

Organisations I worked with, shown as a logo strip with a popup.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `org` | text, not null | Organisation name |
| `role` | text, not null, default `''` | One-line summary under the name |
| `logo_url` | text | Logo mark; falls back to the name as text |
| `link_url` | text | Optional link (site or blog post) shown as Visit / Read more |
| `category` | text | Display label pill: Client, Security Research, Hackathon, Open Source, Community, Partner, Organization (migration 007) |
| `details` | text | Older free-form notes, shown last as "Notes" (migration 008) |
| `about_company` | text | Write-up: what the company is. Shown as "About <org>" (migration 009) |
| `about_project` | text | Write-up: what the collaboration was about. Shown as "The work" (migration 009) |
| `what_i_did` | text | Write-up: what I did. Shown as "What I did" (migration 009) |
| `personal_take` | text | My own reflection, written only by me. Shown as "My take" (migration 009) |
| `section` | text, not null, default `'dev'` | `dev`, `security`, `community`, `motion` or `writing`, enforced by `collaborations_section_check` (migration 010) |
| `sort_order` | integer, default 0 | Manual order |

`category` is only a label; `section` decides placement. `dev` and `community` show in the homepage strip; `security` shows on `/security-research`. Empty write-up fields are hidden in the popup.

### motion_projects

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `title` | text, not null | |
| `description` | text, not null, default `''` | |
| `youtube_id` | text, not null | The provider's video or post id. The column name is leftover from when only YouTube was supported |
| `provider` | text, not null, default `youtube` | `youtube`, `vimeo` or `x` (migration 012) |
| `privacy_hash` | text | Unlisted hash on some Vimeo links |
| `source_url` | text | Canonical URL used to rebuild the admin field and the X embed |
| `thumbnail_url` | text | Optional. Auto-filled on save from YouTube or Vimeo oEmbed; X falls back to a generated cover. Public pages embed the player and do not display this |
| `tags` | text[], default `{}` | |
| `sort_order` | integer, default `0` | Public order on `/motion`. The first row is the lead video; change it in admin with the up/down controls (migration 013) |
| `created_at` | timestamptz | |

### writer_posts

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `title` | text, not null | |
| `slug` | text, not null, unique | URL: `/writer/<slug>` |
| `date` | date, default today | Shown and used for ordering (newest first) |
| `excerpt` | text, default `''` | Shown on lists |
| `body` | text, default `''` | Markdown (GitHub-flavoured) |
| `status` | text, default `'published'` | `draft` or `published` (check constraint, migration 002). Drafts never render publicly |
| `tags` | text[], default `{}` | |
| `created_at` | timestamptz | |

### toolkit_items

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `name` | text, not null | Tool name |
| `icon_key` | text, default `'code'` | Material Symbols name from the curated list in `lib/icons.ts` |
| `sort_order` | integer, default 0 | Manual order |

### hero_tags

The small tag chips under each persona's hero.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `persona` | text, not null | `developer`, `motion` or `writer` |
| `label` | text, not null | Text on the chip |
| `slug` | text, not null | Links to `/tags/<slug>`; unique per persona |
| `sort_order` | integer, default 0 | |
| `created_at` | timestamptz | |

### tag_showcases

Optional intro and pins for a `/tags/<slug>` page.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `tag_slug` | text, not null, unique | |
| `intro_blurb` | text, default `''` | Intro paragraph |
| `project_ids` | text[], default `{}` | Pinned item ids shown first; tagged items are appended automatically |
| `resume_url` | text | Optional role-specific resume link (migration 004) |
| `created_at` | timestamptz | |

### persona_settings

Per-persona public display settings (migration 011). The routes stay `/`, `/motion` and `/writer`; only the visible name and intro change.

| Column | Type | Notes |
| --- | --- | --- |
| `persona` | text, primary key | `developer`, `motion` or `writer` |
| `show_hero` | boolean, not null, default true | When false, the persona home shows a slim intro instead of the full-page hero |
| `display_name` | text, not null | Used in the nav, page titles, metadata and "Back to …" links |
| `intro_title` | text, default `''` | Heading on the slim intro; falls back to `display_name` if empty |
| `intro_line` | text, default `''` | One or two sentences under the intro heading |
| `updated_at` | timestamptz, default now() | |

Shipping defaults: Developer has the hero on; Motion and Writer have it off, keep the names "Motion" and "Writer", and use intro copy taken from the live videos and articles.

## Migrations

| File | What it does |
| --- | --- |
| `001_toolkit_and_collaborations.sql` | Adds `toolkit_items` and the collaboration logo, link and sort columns |
| `002_blog_status.sql` | Adds `writer_posts.status` (draft / published) |
| `003_hero_tags_and_showcases.sql` | Adds `hero_tags` and `tag_showcases` with public-read RLS |
| `004_content_tags.sql` | Adds `tags` arrays to projects, motion and writer posts so tag pages populate themselves; adds `tag_showcases.resume_url` |
| `005_featured_projects.sql` | Adds `dev_projects.featured` |
| `006_finding_severity.sql` | Adds `dev_projects.severity` and backfills it from old title suffixes |
| `007_collaboration_category.sql` | Adds the collaboration display label `category` |
| `008_collaboration_details.sql` | Adds `collaborations.details` |
| `009_collaboration_writeups.sql` | Adds `about_company`, `about_project`, `what_i_did`, `personal_take` |
| `010_content_categories.sql` | Adds `dev_projects.category` and `collaborations.section` with check constraints, and backfills them from the `security-research` tag and the Security Research / Community labels |
| `011_persona_settings.sql` | Adds `persona_settings` with public-read RLS, and seeds Developer (hero on), Motion and Writer (hero off, current names, intro copy from the live content) |

To apply: open the Supabase SQL editor and run each new file in order, or apply it with the Supabase CLI or MCP. Run migrations before merging code that reads the new columns. Remember that data changes made this way do not trigger page revalidation (see [architecture](architecture.md#caching-and-revalidation)).

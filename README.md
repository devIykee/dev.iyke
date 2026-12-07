# iyke.dev

The portfolio of Iyke (devIykee): one site that covers four kinds of work, each with its own page and look.

| Area | Route | What it shows |
| --- | --- | --- |
| Developer | `/`, `/projects` | Things I built: software products, the full product list, toolkit, collaborations with dev teams and communities |
| Security Research | `/security-research` | Bug hunts, disclosures and audits grouped by severity, plus the teams I disclosed to |
| Motion | `/motion`, `/motion/work` | Motion design reel and videos |
| Writer | `/writer`, `/writer/articles`, `/writer/[slug]` | Articles and case studies written in Markdown |

Content lives in Supabase and is edited through a private, passcode-gated admin panel at `/admin`.

![Homepage](docs/images/home.png)

![Admin panel: stories list](docs/images/admin-stories.png)

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS with semantic colour tokens and a light/dark theme toggle
- Supabase: Postgres for content, Storage (`media` bucket) for uploaded images
- `jose` for the signed admin session cookie
- `react-markdown` + `remark-gfm` for articles
- Vercel hosting, with `@vercel/analytics` and `@vercel/speed-insights`
- Playwright smoke tests in `tests/e2e`

## Features

- Separate sections per kind of work. Projects carry an explicit `category` (dev, security, motion, writing) and collaborations an explicit `section` (dev, security, community, motion, writing); each page reads only its own section.
- Security findings grouped by severity (High, Medium, Trust, Tooling).
- Collaboration popups with a structured write-up: About the company, The work, What I did, My take. Empty sections are hidden.
- Tag pages (`/tags/[slug]`) that collect every project, video and article carrying that tag.
- Writer articles with draft/published status; drafts never render on public routes.
- Admin panel: a writing dashboard with a sidebar, search, filters, a full-width Markdown story editor with preview, publish and unpublish, slug conflict checks, unsaved-change guards, image and logo uploads, reordering, and per-persona hero photos.
- If Supabase is not configured or a query fails, public pages fall back to bundled seed content so the site still builds and renders.

## Quick start

```bash
git clone https://github.com/devIykee/dev.iyke.git
cd dev.iyke
npm install
cp .env.local.example .env.local   # then fill in the values (see below)
npm run dev                        # http://localhost:3000
```

Production build:

```bash
npm run build
npm run start
```

### Environment variables

Set these in `.env.local` locally and in the Vercel project settings for deploys. Never commit real values.

| Name | Required | Used for |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Server-side public reads (RLS allows select only) |
| `SUPABASE_SERVICE_ROLE_KEY` | for admin writes | Server-only. Used by `/api/admin/*` and hero photo lookup. Without it the admin is read-only and writes return 503 |
| `ADMIN_PASSCODE` | for admin | The passcode typed into the `/admin` sign-in form |
| `ADMIN_SESSION_SECRET` | for admin | Signs the session cookie. At least 16 characters; use a long random string |
| `NEXT_PUBLIC_SITE_URL` | optional | Absolute URLs for Open Graph, sitemap and robots. Falls back to the Vercel URL |

### Database

For a fresh Supabase project, run `supabase/schema.sql` in the SQL editor, then create a public Storage bucket named `media` for uploads. For an existing database, run the files in `supabase/migrations/` in order; each one is idempotent. See [docs/database.md](docs/database.md).

## Deploy

The site deploys on Vercel from the `main` branch; every pull request gets a preview deployment. Content is stored in Supabase rather than the filesystem, so admin edits persist across serverless instances. Database migrations are not run by the deploy: apply them in Supabase before merging code that depends on them. Details in [docs/deployment.md](docs/deployment.md).

## Documentation

- [Architecture](docs/architecture.md): routes, data flow, caching and revalidation
- [Database](docs/database.md): every table and column, and the migrations
- [Admin panel guide](docs/admin-guide.md): signing in, each section, writing and publishing
- [Content guidelines](docs/content-guidelines.md): categories, severity, and what is safe to publish
- [Contributing and deployment](docs/deployment.md)

## Project layout

```
app/
  (developer)/page.tsx     Developer homepage
  projects/                All engineering projects
  security-research/       Findings by severity + security collaborations
  motion/, motion/work/    Motion section (display name is editable in admin)
  writer/, writer/articles/, writer/[slug]/   Writer section and articles (display name is editable in admin)
  tags/[slug]/             Tag showcase pages
  resume/security-research Security research resume
  admin/                   Sign-in form, dashboard, ResourceManager, TagsManager, HeroManager
  api/admin/               Session-guarded write routes, login, logout, upload, hero, persona-settings
  components/              Shared UI (PersonaNav, PersonaChrome, CollabStrip, ThemeToggle, ...)
lib/                       Data layer, Supabase clients, auth, rate limit, categories, severity, seed
supabase/                  schema.sql and numbered migrations
design/                    Design reference
tests/e2e/                 Playwright smoke tests
docs/                      This documentation
```

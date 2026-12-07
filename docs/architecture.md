# Architecture

## Overview

iyke.dev is a Next.js 15 App Router site. Public pages are React Server Components that read content from Supabase Postgres on the server. The admin panel is a client application at `/admin` that writes through session-guarded API routes under `/api/admin/*`. Uploaded images go to the Supabase Storage bucket `media`.

```
Browser ──> Next.js server components ──(anon key, select only)──> Supabase Postgres
Browser ──> /admin (client) ──> /api/admin/* ──(session check, service-role key)──> Supabase Postgres / Storage
                                      └─> revalidatePath(...) refreshes the affected public pages
```

## Routes

| Route | File | Rendering | Content |
| --- | --- | --- | --- |
| `/` | `app/(developer)/page.tsx` | Static, ISR every 600 s | Hero, featured projects, projects peek, toolkit, collaborations with section `dev` or `community` |
| `/projects` | `app/projects/page.tsx` | Static, ISR every 600 s | Every project with category `dev` |
| `/security-research` | `app/security-research/page.tsx` | Static, ISR every 600 s | Hero intro and buttons, with a compact cycling How I work wheel on the right (and under the buttons on mobile); full step descriptions stay in `#methodology` below the stats; findings grouped High, Medium, Trust, Tooling, each with a 16:9 cover; collaborations with section `security` under "Disclosed to" |
| `/motion` | `app/motion/page.tsx` | Static (no interval) | Reel and videos; full hero or a slim intro, depending on `persona_settings.show_hero` |
| `/motion/work` | `app/motion/work/page.tsx` | Static (no interval) | All motion projects |
| `/writer` | `app/writer/page.tsx` | Static (no interval) | Published articles; full hero or a slim intro, depending on `persona_settings.show_hero` |
| `/writer/articles` | `app/writer/articles/page.tsx` | Static (no interval) | All published articles |
| `/writer/[slug]` | `app/writer/[slug]/page.tsx` | Dynamic (every request) | One published article rendered from Markdown |
| `/tags/[slug]` | `app/tags/[slug]/page.tsx` | Dynamic | Every project, motion project and published article carrying the tag, plus the tag's showcase intro |
| `/resume/security-research` | `app/resume/security-research/page.tsx` | Static | Security research resume |
| `/admin` | `app/admin/page.tsx` | Dynamic | Sign-in form, or the dashboard when the session cookie is valid |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | `app/sitemap.ts` etc. | Static | Metadata; uses `NEXT_PUBLIC_SITE_URL` |

### Layout and navigation

Every public page is wrapped in `PersonaNav` (`app/components/PersonaNav.tsx`), a server wrapper around the client `PersonaChrome`. It renders the theme toggle, a menu drawer with links to the three personas and to Security Research, and a floating pill nav of in-page section anchors. Persona labels in the drawer come from `persona_settings.display_name`. The pill only appears when a page passes two or more sections, so sub-pages (`/projects`, `/motion/work`, `/writer/articles`, `/writer/[slug]`) pass none and show a Back link instead. Default section lists and taglines are in `lib/personas.ts`.

The theme is stored on `<html data-theme>` and in localStorage, set before paint by a script in the root layout. Colours come from semantic tokens (`bg-base`, `surface`, `ink`, `muted`, `border`, `accent`) defined as CSS variables, so components do not hardcode light or dark colours.

## Data layer

All reads go through `lib/data.ts`, which is server-only:

- `getDevProjects`, `getEngineeringProjects` (category `dev`), `getSecurityProjects` (category `security`), `getFeaturedProjects`
- `getCollaborations`, `getCollaborationsIn(sections)`
- `getMotionProjects`, `getWriterPosts` (drafts filtered out), `getWriterPostBySlug` (returns null for drafts)
- `getToolkitItems`, `getHeroTags`, `getHeroTagsBySlug`, `getTagShowcase`, `getAllTagSlugs`
- `getAllPersonaSettings`, `getPersonaSetting` (hero visibility, display names and intro copy; falls back to `DEFAULT_PERSONA_SETTINGS` in `lib/personas.ts`)

Routing between sections uses the explicit columns, `dev_projects.category` and `collaborations.section`. `projectCategory()` and `collabSection()` fall back to the older signals (the `security-research` tag, or the collaboration label "Security Research" / "Community") only for rows where the column is empty. Tags are never used to decide which list a card appears in.

If Supabase env vars are missing or a query errors, each function logs the error and returns the seed data in `lib/seed.ts`, so builds and pages never fail on a database outage.

Hero photos are read by `lib/hero.ts` from Storage path `hero/<persona>` in the `media` bucket using the service-role client, with `/iyke-profile.jpg` as the fallback. The URL carries a version query from the file's update time so a replacement busts caches.

### Clients

`lib/supabase.ts` creates two clients:

- the anon client, used for all public reads. Row Level Security allows `select` on every content table and nothing else.
- the service-role client, used only inside `/api/admin/*` and `lib/hero.ts`. It bypasses RLS and must never reach the browser.

## Admin writes

Each content type has a route under `app/api/admin/`: `dev-projects`, `motion-projects`, `writer-posts`, `collaborations`, `toolkit-items`, `hero-tags`, `tag-showcases`, `hero`, `persona-settings`, `upload`, plus `login` and `logout`. Every write route starts with `requireAdmin()` (`lib/admin-api.ts`), which returns 401 without a valid session and 503 when the service-role key is not configured. Input is validated server-side (for example severity through `lib/severity.ts` and category or section through `parseChoice` in `lib/categories.ts`).

## Caching and revalidation

Three pages use time-based ISR with `revalidate = 600`: `/`, `/projects` and `/security-research`. Others are fully static until revalidated, or dynamic as listed above.

Admin API routes call `revalidatePath` after a successful write:

| Route | Revalidates |
| --- | --- |
| `dev-projects` | `/`, `/projects`, `/security-research` |
| `collaborations` | `/`, `/security-research` |
| `toolkit-items` | `/` |
| `motion-projects` | `/motion` |
| `writer-posts` | `/writer`, `/writer/<slug>` |
| `hero-tags` | the persona's page and `/tags/<slug>`; reorder and delete revalidate `/`, `/motion`, `/writer` |
| `tag-showcases` | `/tags/<slug>` |
| `persona-settings` | layout-level `/`, plus `/`, `/projects`, `/security-research`, `/motion`, `/motion/work`, `/writer`, `/writer/articles` |
| `hero` | the persona's home page (`/` , `/motion` or `/writer`) |

Known gaps, documented as the code behaves today:

- Direct database writes (Supabase SQL editor, scripts, migrations) skip revalidation entirely. ISR pages pick the change up within 10 minutes; the static pages without an interval (`/motion`, `/motion/work`, `/writer`, `/writer/articles`) keep the old content until the next admin write that revalidates them, or the next deploy.
- `writer-posts` does not revalidate `/writer/articles`, and `motion-projects` does not revalidate `/motion/work`, so those two listing pages can lag behind admin edits until a redeploy.

After saving, the admin client also calls `router.refresh()` so the dashboard itself shows fresh rows.

## Auth

See the [admin guide](admin-guide.md#signing-in) for the user-facing flow. Technically:

- `POST /api/admin/login` compares the passcode with `ADMIN_PASSCODE` and, on success, sets an HttpOnly, SameSite=Lax cookie (`Secure` in production) holding a JWT signed with `ADMIN_SESSION_SECRET` (HS256 via `jose`), valid for 7 days.
- Failed attempts are rate-limited per client IP by an in-memory limiter (`lib/rate-limit.ts`): 5 failures within 15 minutes locks that IP out for 15 minutes. Because it is in memory, the limit is per serverless instance.
- `middleware.ts` guards any `/admin/*` sub-path; `/admin` itself stays open so it can render the sign-in form. API routes re-check the session themselves, so the middleware is defence in depth.
- `POST /api/admin/logout` clears the cookie.

## Tests

`tests/e2e` holds Playwright smoke tests. `npm run test:e2e` builds and starts the production server, or runs against `E2E_BASE_URL` when set.

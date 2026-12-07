# Contributing and deployment

## Local development

```bash
npm install
cp .env.local.example .env.local   # fill in values; see the README for each variable
npm run dev                        # http://localhost:3000
```

Without Supabase variables the site renders seed content from `lib/seed.ts`. To use the admin locally you need `ADMIN_PASSCODE` and `ADMIN_SESSION_SECRET`; to save changes you also need `SUPABASE_SERVICE_ROLE_KEY`. Without the service-role key, the local dev server shows the admin read-only using the anon key; in production it shows an empty read-only dashboard.

Never commit `.env.local` or any key. `.env.local.example` lists variable names only.

## Checks before opening a pull request

```bash
npx tsc --noEmit     # type check
npm run build        # production build
npm run test:e2e     # Playwright smoke tests (run `npx playwright install` once)
```

There is no ESLint config committed yet, so `npm run lint` will ask to set one up; type checking and the build are the required checks.

Check UI changes at desktop and phone widths and in both light and dark themes. Use the semantic colour tokens (`bg-base`, `surface`, `ink`, `muted`, `border`, `accent`) rather than fixed colours so both themes work.

## Branches and pull requests

- Branch from `main`, keep one change per pull request, and describe what changed and how it was verified.
- Vercel builds a preview deployment for every pull request and reports it as a check.
- Pull requests are squash-merged into `main`.

## Database changes

1. Add a new numbered, idempotent file in `supabase/migrations/` (`add column if not exists`, guarded constraints).
2. Mirror the change in `supabase/schema.sql` so fresh installs match.
3. Update `lib/types.ts`, the data layer and the admin API validation.
4. Apply the migration to the Supabase project before merging code that reads the new column. Deploys do not run migrations.
5. Update [database.md](database.md).

Changes made directly in the database do not revalidate cached pages; see [architecture](architecture.md#caching-and-revalidation).

## Production deployment

- Hosting: Vercel, connected to the GitHub repository. Merging to `main` triggers a production deployment.
- Data: Supabase Postgres and Storage. Create a public Storage bucket named `media` for uploads and hero photos.
- Environment variables (Vercel, Project Settings, Environment Variables): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`, and optionally `NEXT_PUBLIC_SITE_URL`. Changing a variable needs a redeploy to take effect.
- Analytics: `@vercel/analytics` and `@vercel/speed-insights` are mounted in the root layout.

After a deploy, check that `/`, `/projects`, `/security-research`, `/motion`, `/writer` and `/admin` return 200.

## Security

The admin is protected by a passcode, a signed session cookie, per-route server checks and a login rate limit. Never weaken these to make testing easier, never log or commit the passcode or keys, and keep the service-role key server-side (never in a `NEXT_PUBLIC_` variable or a client component). Report security issues privately to the owner rather than in a public issue.

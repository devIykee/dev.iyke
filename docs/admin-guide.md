# Admin panel guide

The admin panel lives at `/admin`. There is no link to it anywhere on the public site; type the address directly.

![Stories list](images/admin-stories.png)

## Signing in

1. Open `/admin`. You see a single passcode field.
2. Enter the passcode configured in the `ADMIN_PASSCODE` environment variable. The passcode itself is never stored in the repository or the docs; whoever runs the deployment sets it in Vercel.
3. On success you stay signed in for 7 days on that browser (a signed, HttpOnly session cookie). "Log out" at the bottom of the sidebar ends the session.

Lockout: each wrong passcode shows how many attempts remain. After 5 wrong attempts within 15 minutes from the same IP address, sign-in is locked for 15 minutes and the form says "Too many attempts". The counter resets after a successful sign-in. The limiter is held in server memory, so a cold start or a different serverless instance starts with a fresh count; it slows guessing, it is not a hard guarantee.

If the server is missing `ADMIN_PASSCODE` or `ADMIN_SESSION_SECRET`, sign-in returns "Admin is not configured". If `SUPABASE_SERVICE_ROLE_KEY` is missing, the dashboard opens read-only with a notice and every save returns 503.

## Layout

- Left sidebar (a scrolling row of pills on phones) grouped as:
  - Write: Stories
  - Portfolio: Projects, Security findings, Motion
  - Collaborations: Dev & community, Security
  - Site: Toolkit, Tags, Hero & sections
- Each item shows a live count; Stories also shows how many drafts exist.
- Bottom of the sidebar: View site, the light/dark toggle, Log out.

Every list page has a title, a New button, filter tabs with counts, and a search box. Each row shows the title, a summary, status and tag pills and the date. Hover a row (always visible on phones) for quick actions: Preview, Publish/Unpublish, Edit, Delete, and up/down reorder arrows where order matters.

Sections you have opened stay loaded while you switch between them, so a half-written editor is not lost. Leaving an editor or closing the tab with unsaved changes asks for confirmation first.

## Writing and publishing an article

![Story editor](images/admin-writer-editor.png)

1. Stories, then New story.
2. Type the title in the large title field, then write the body in Markdown. Use the Write / Preview toggle to check formatting. A word count shows in the top bar.
3. In Story settings on the right:
   - Status: new stories start as Draft.
   - URL slug: leave empty to generate it from the title. The field shows the final URL (`/writer/<slug>`) and warns in red if another story already uses it; saving is blocked until the slug is unique. Changing the slug of a published story changes its URL.
   - Excerpt: one or two sentences for the story list.
   - Date and Tags (comma separated; existing tags are suggested as chips).
4. Save draft keeps it private. Publish sets the status to Published and saves. Once published, the button reads Update.
5. From the list you can Preview any story in a modal (nothing is published by previewing) and Publish or Unpublish in one click.

Published stories appear on `/writer`, at `/writer/<slug>` and on the tag pages for their tags. Drafts never render on public pages, but see the content guidelines about what belongs in a draft.

## Adding a project or a security finding

Projects and security findings share one table and one form; the sidebar shows them as two lists.

1. Projects (things you built) or Security findings, then New.
2. Fill Title, Description and an optional Screenshot (paste a URL or Upload). Findings on `/security-research` show the screenshot as a 16:9 cover at the top of the card; if it is empty the card shows a blank placeholder.
3. In Settings:
   - Section: Developer, Security research, Motion or Writing. This decides where the card is listed. New entries from Security findings default to Security research; from Projects, to Developer. Changing it moves the card to the other list.
   - Severity (only for Security research): High, Medium, Trust model, Tooling, or Not set (shown under Tooling). This is the heading the card sits under on `/security-research`.
   - Homepage (only for non-security projects): Featured puts the project in the homepage Featured row; up to 3 are shown.
   - Link and Tags. Tags only feed `/tags/<slug>` pages; they do not move a card between sections.
4. Save. The homepage, `/projects` and `/security-research` refresh immediately.

The Security findings list has filters for High, Medium, Trust and Tooling.

## Collaboration write-ups

![Collaboration editor](images/admin-collab-editor.png)

Collaborations > Dev & community covers the homepage logo strip; Collaborations > Security covers the "Disclosed to" strip on `/security-research`.

Fields:

- Organisation and One-line summary (shown under the name in the popup).
- Write-up:
  - About the company: what the organisation is.
  - The work: what the collaboration was about.
  - What I did: concrete and bounded.
  - Your take (in your own words): highlighted on purpose. Only you write this; it shows as "My take".
  - Extra notes: the older free-form field, shown last as "Notes".
- Settings: Section (Developer, Security, Community, Motion, Writing) decides which strip it appears in; Label is the small pill (Client, Hackathon, and so on); Logo; Link.

Any empty write-up field is hidden in the public popup. Rows show "No write-up", "Write-up n/3" or "Write-up done", and a "Your take missing" pill; the "Needs your take" filter lists them. Use the arrows to reorder the strip.

## Logos and image uploads

Image fields accept a pasted URL or an Upload button. Uploads go to Supabase Storage (`media` bucket) and the returned public URL fills the field. Limits: 5 MB, PNG, JPEG, WebP, SVG or GIF. Collaboration logos are drawn as a single-colour mark in the strip, so a transparent SVG or PNG of just the mark works best; without a logo the name is shown as text.

## Hero and sections

Hero & sections has one card each for Developer, Motion and Writer.

- Photo: choose a file to replace that persona's hero photo (same 5 MB and format limits). The file is stored at a fixed path per persona. Until a photo is uploaded the bundled profile photo is used.
- Show hero: when on, the persona home shows the full-page photo and greeting. When off, it shows a slim intro instead (title, a short line, and a count such as "7 articles"). Motion and Writer ship with the hero off; Developer ships with it on.
- Display name: the name visitors see in the menu, page titles, metadata and "Back to …" links. Changing it does not change the URL: Motion stays at `/motion` and Writer at `/writer`.
- Intro title and intro line: the heading and one or two sentences on the slim intro. The title falls back to the display name if you leave it empty.

Save on each card writes the settings and refreshes every public page, including the nav. Rename a section here when you have chosen a new name; do not change the path by hand.

## Tags

- Tag pills: add, edit, delete and reorder the chips under each persona's hero. Each pill links to `/tags/<slug>`.
- Showcases: pick a tag, write the intro paragraph, optionally pin items to show first, and optionally add a role-specific resume link. Anything carrying the tag is listed on that page automatically.

## Motion and Toolkit

- Motion: title, description, a video URL, optional thumbnail and tags. Use the up and down arrows to set the public order on `/motion`; the first video is the large lead, and the rest follow in the same list. The thumbnail is what the grid cards show: YouTube uses the video still automatically, and an X post should have a poster uploaded (or it falls back to a generated cover with the title). Clicking a card opens the embed. The same video field accepts:
  - YouTube: `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/embed/…`, `youtube.com/shorts/…`, or an 11-character video ID
  - Vimeo: `vimeo.com/<id>`, `vimeo.com/<id>/<hash>` (unlisted), or `player.vimeo.com/video/<id>?h=<hash>`
  - X / Twitter: `x.com/…/status/<id>` or `twitter.com/…/status/<id>` (the public page uses the official X embed)
  The provider is detected automatically and a preview appears under the field. If you leave the thumbnail blank, a YouTube or Vimeo thumbnail is stored on save; an X post uses a generated cover.
- Toolkit: tool name and an icon from a curated list; reorder with the arrows.

# Content guidelines

## One section per item

Every project has a `category` and every collaboration a `section`. Pick the one that matches the work, not its tags:

| Value | Use it for | Where it shows |
| --- | --- | --- |
| Developer (`dev`) | Things I built or coded: apps, programs, client builds, hackathon builds | Projects: `/` and `/projects`. Collaborations: homepage strip |
| Security research (`security`) | Bug hunts, disclosures, audits, and hunt tooling | `/security-research` |
| Community (`community`, collaborations only) | Clubs, community programmes, bounty platforms I took part in | Homepage strip |
| Motion (`motion`), Writing (`writing`) | Work that belongs with those personas | Accepted values; reserved for those personas |

Never mix categories in one list. A security finding is not a "project" on the developer pages, and a build is not a finding, even when both carry the same tag. If something is both (for example, a tool built for hunting), choose where a reader would look for it; hunt tooling belongs with security.

Tags are for discovery only. They build `/tags/<slug>` pages and never decide which section a card appears in.

## Severity

Security findings are grouped on `/security-research` in this order:

- High: a proven path to loss of funds or equivalent impact.
- Medium: real impact under narrower conditions.
- Trust: centralisation or trust-model findings (for example a single key that controls an oracle) rather than an exploitable bug.
- Tooling: hunt tooling and anything without a severity.

Use the severity the program accepted, not the one first claimed. If a team downgraded a report (for example to Informational), say so in the description; an Informational result currently has no heading of its own and shows under Tooling when severity is left empty.

## The public-safe rule for security content

Only publish what is already safe to be public:

- Do not publish a finding that is undisclosed, unfixed, or still inside a program's disclosure window. Do not describe its mechanism, affected code, or a reproduction path anywhere on the site.
- When a program allows acknowledging the work but not the details, publish a summary only: the program, the number and tier of accepted findings, and the outcome. No mechanism.
- Respect each program's disclosure terms, and get permission where the terms require it.
- Never publish exploit code against live deployments, private keys, credentials, or anything that helps someone attack users today.
- Do not claim payouts, results, dates or relationships that cannot be shown. If a status is unknown (for example whether a fix shipped), say that it is unknown.

Drafts are not a safe place for sensitive material. The app hides drafts from public pages, but the database's read policy allows selecting every row, including drafts, to anyone holding the project's public anon key. Keep undisclosed details out of the site entirely until they are safe to publish.

## Collaboration write-ups

- About the company: what the organisation is, from its own site or public material.
- The work: what the collaboration was about.
- What I did: specific and bounded; say how it was verified and where it stops. Leave it empty rather than guess.
- Your take: personal, written only by me in my own words.

Keep each field to a few sentences. Empty fields are hidden, so a partial write-up is fine.

## Articles

- Lead with the honest summary, then go deeper.
- Pair claims with their limits and say how things were verified.
- The excerpt is one or two sentences; the slug is short and stable once published.

import type { Metadata } from "next";
import PersonaHeader from "@/app/components/PersonaHeader";
import PersonaNav from "@/app/components/PersonaNav";
import PersonaFooter from "@/app/components/PersonaFooter";
import Reveal from "@/app/components/Reveal";
import CollabStrip from "@/app/components/CollabStrip";
import AutoScrollX from "@/app/components/AutoScrollX";
import {
  ToolkitChip,
  EmptyRow,
  DevProjectCard,
} from "@/app/components/ContentCards";
import TerminalContact from "@/app/components/TerminalContact";
import Link from "next/link";
import SectionIntro from "@/app/components/SectionIntro";
import {
  getFeaturedProjects,
  getEngineeringProjects,
  getCollaborationsIn,
  getToolkitItems,
  getHeroTags,
  getPersonaSetting,
} from "@/lib/data";
import { getHeroImage } from "@/lib/hero";

// The homepage shows a short Software Products row rather than the whole
// catalogue, so it stays scannable. Below it, the next few products peek out
// blurred and faded; clicking the peek opens the full list at /projects.
// Security research is excluded entirely; it has its own portfolio at
// /security-research.
const FEATURED_LIMIT = 3;
// Content lives in Supabase and these pages prerender at build time. Next keeps
// the build-time data reads in .next/cache, which Vercel restores between
// deploys, so a database edit made outside /admin can otherwise stay invisible
// until the cache is cleared by hand. Revalidating puts a ceiling on that.
// Admin writes still call revalidatePath for an immediate refresh.
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPersonaSetting("developer");
  return {
    title: settings.display_name,
    description: "Architecting scalable, logic-driven systems.",
  };
}

export default async function DeveloperPage() {
  const [featured, allEngineering, collaborations, toolkit, heroImage, tags, settings] =
    await Promise.all([
      getFeaturedProjects(FEATURED_LIMIT),
      getEngineeringProjects(),
      // Dev and community collaborations only; security ones live on
      // /security-research.
      getCollaborationsIn(["dev", "community"]),
      getToolkitItems(),
      getHeroImage("developer"),
      getHeroTags("developer"),
      getPersonaSetting("developer"),
    ]);
  const featuredIds = new Set(featured.map((p) => p.id));
  const peek = allEngineering.filter((p) => !featuredIds.has(p.id)).slice(0, 3);

  return (
    <div
      data-persona="developer"
      className="relative min-h-screen bg-base font-mono text-ink"
    >
      {/* Chrome is a sibling of the animated/clipped content so its fixed nav is
          truly viewport-fixed (an ancestor transform/overflow would trap it). */}
      <PersonaNav persona="developer" />

      <div className="page-enter overflow-x-hidden pb-28">
        {settings.show_hero ? (
          <PersonaHeader persona="developer" imageSrc={heroImage} tags={tags} />
        ) : (
          <SectionIntro
            persona="developer"
            title={settings.intro_title.trim() || settings.display_name}
            line={settings.intro_line}
          />
        )}

        <main
          className={`mx-auto max-w-bento px-4 md:px-margin ${
            settings.show_hero ? "pt-16" : "pt-10 md:pt-12"
          }`}
        >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* PROJECTS — full width, internal 3-col grid */}
          <Reveal
            as="section"
            id="projects"
            className="col-span-1 flex flex-col gap-6 rounded-2xl border border-t-4 border-border border-t-accent p-6 md:col-span-12"
          >
            <header className="flex items-end justify-between border-b border-border pb-4">
              <h3 className="m-0 text-h3 uppercase tracking-widest text-ink">
                <span className="mr-2 text-accent">//</span> Software Products
              </h3>
            </header>
            {featured.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {featured.map((p, i) => (
                  <Reveal key={p.id} delay={i * 60}>
                    <DevProjectCard p={p} />
                  </Reveal>
                ))}
              </div>
            ) : (
              <EmptyRow label="No software products yet." />
            )}
            {peek.length > 0 && (
              // Top half of the next few cards sliding under a fold: same card
              // frame as the featured row, lightly blurred and faded out. The
              // cards are decoration (inert, hidden from assistive tech); the
              // overlay link is the real control and goes to /projects.
              <div className="group relative -mt-3 h-[11.5rem] overflow-hidden">
                <div
                  aria-hidden="true"
                  inert
                  className="pointer-events-none h-full select-none opacity-80 blur-[2.5px] transition-[filter,opacity] duration-300 group-hover:opacity-95 group-hover:blur-[1.5px]"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(to bottom, #000 25%, transparent 100%)",
                    maskImage:
                      "linear-gradient(to bottom, #000 25%, transparent 100%)",
                  }}
                >
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    {peek.map((p, i) => (
                      <div key={p.id} className={i > 0 ? "hidden md:block" : ""}>
                        <DevProjectCard p={p} />
                      </div>
                    ))}
                  </div>
                </div>
                <Link
                  href="/projects"
                  aria-label="View all software products"
                  className="absolute inset-0 flex items-end justify-center pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-base/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-ink backdrop-blur-sm transition-colors duration-200 group-hover:border-accent group-hover:text-accent">
                    View all software products
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[16px]"
                    >
                      arrow_forward
                    </span>
                  </span>
                </Link>
              </div>
            )}
          </Reveal>

          {/* COLLABORATIONS — full width, ABOVE Toolkit. A "Collaborated with"
              strip of monochrome marks; each opens a details modal. */}
          <Reveal
            as="section"
            id="collaborations"
            className="col-span-1 flex flex-col rounded-2xl border border-border px-5 py-4 md:col-span-12 md:px-6"
          >
            {collaborations.length > 0 ? (
              <CollabStrip collaborations={collaborations} />
            ) : (
              <EmptyRow label="No collaborations listed yet." />
            )}
          </Reveal>

          {/* TOOLKIT — full width, BELOW Collaborations. Single horizontal strip,
              auto-scrolls horizontally once items overflow. */}
          <Reveal
            as="section"
            id="toolkit"
            className="col-span-1 rounded-2xl border border-border p-6 md:col-span-12"
          >
            <header className="mb-6 border-b border-border pb-4">
              <h3 className="m-0 text-h3 uppercase tracking-widest text-ink">
                <span className="mr-2 text-accent">//</span> Toolkit
              </h3>
            </header>
            {toolkit.length > 0 ? (
              <AutoScrollX>
                {toolkit.map((item) => (
                  <ToolkitChip key={item.id} item={item} />
                ))}
              </AutoScrollX>
            ) : (
              <EmptyRow label="No tools listed yet." />
            )}
          </Reveal>

          {/* CONTACT / terminal decorative block — full width */}
          <Reveal
            as="section"
            id="contact"
            className="relative col-span-1 overflow-hidden rounded-2xl border border-border bg-surface p-6 md:col-span-12"
          >
            <div className="absolute left-2 top-2 flex gap-1">
              <div className="h-2 w-2 bg-border" />
              <div className="h-2 w-2 bg-border" />
              <div className="h-2 w-2 bg-border" />
            </div>
            <TerminalContact />
          </Reveal>
        </div>
      </main>

        <PersonaFooter persona="developer" />
      </div>
    </div>
  );
}

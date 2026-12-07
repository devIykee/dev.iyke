"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  DevProject,
  MotionProject,
  WriterPost,
  Collaboration,
  ToolkitItem,
  HeroTag,
  TagShowcase,
  Persona,
  PersonaSettings,
} from "@/lib/types";
import { SEVERITY_OPTIONS } from "@/lib/severity";
import { formatVideoInput } from "@/lib/video";
import { TOOLKIT_ICON_KEYS, TOOLKIT_ICON_LABELS } from "@/lib/icons";
import {
  CATEGORY_LABEL,
  COLLAB_SECTION_OPTIONS,
  PROJECT_CATEGORY_OPTIONS,
} from "@/lib/categories";
import ThemeToggle from "@/app/components/ThemeToggle";
import ResourceManager, { type Badge, type ResourceConfig, type Scope } from "./ResourceManager";
import HeroManager from "./HeroManager";
import TagsManager from "./TagsManager";

type Tab =
  | "writer"
  | "dev"
  | "security"
  | "motion"
  | "collab-home"
  | "collab-security"
  | "toolkit"
  | "tags"
  | "hero";

const hasTag = (row: Record<string, unknown>, tag: string) =>
  Array.isArray(row.tags) && (row.tags as unknown[]).includes(tag);

// ---- Sections (migration 010). Defined once at module level so the scoped
// managers get a stable object and don't recompute on every render.
const inferProjectCategory = (r: Record<string, unknown>) =>
  hasTag(r, "security-research") ? "security" : "dev";
const inferCollabSection = (r: Record<string, unknown>) =>
  r.category === "Security Research" ? "security" : r.category === "Community" ? "community" : "dev";

const DEV_SCOPE: Scope = {
  field: "category",
  values: ["dev", "motion", "writing"],
  defaultValue: "dev",
  infer: inferProjectCategory,
};
const SECURITY_SCOPE: Scope = {
  field: "category",
  values: ["security"],
  defaultValue: "security",
  infer: inferProjectCategory,
};
const COLLAB_HOME_SCOPE: Scope = {
  field: "section",
  values: ["dev", "community", "motion", "writing"],
  defaultValue: "dev",
  infer: inferCollabSection,
};
const COLLAB_SECURITY_SCOPE: Scope = {
  field: "section",
  values: ["security"],
  defaultValue: "security",
  infer: inferCollabSection,
};

const sev = (row: Record<string, unknown>) =>
  typeof row.severity === "string" ? row.severity.trim() : "";

function projectConfig(kind: "dev" | "security"): ResourceConfig {
  return {
    key: kind === "dev" ? "dev-projects" : "security-projects",
    endpoint: "/api/admin/dev-projects",
    singular: kind === "dev" ? "Project" : "Finding",
    plural: kind === "dev" ? "Projects" : "Security findings",
    primaryField: "title",
    secondaryField: "description",
    searchFields: ["link", "severity"],
    badges: (row) => {
      const out: Badge[] = [];
      if (kind === "security") {
        out.push(
          sev(row)
            ? { label: sev(row), tone: sev(row) === "High" ? "warn" : "neutral" }
            : { label: "No severity (Tooling)", tone: "neutral" }
        );
      } else if (typeof row.category === "string" && row.category !== "dev") {
        out.push({ label: CATEGORY_LABEL[row.category] ?? row.category });
      }
      if (row.featured === true) out.push({ label: "Featured", tone: "good" });
      if (Array.isArray(row.tags))
        (row.tags as string[]).slice(0, 3).forEach((t) => out.push({ label: `#${t}` }));
      return out;
    },
    filters:
      kind === "dev"
        ? [
            { label: "Featured", test: (r) => r.featured === true },
            { label: "No screenshot", test: (r) => !r.screenshot_url },
          ]
        : [
            { label: "High", test: (r) => sev(r) === "High" },
            { label: "Medium", test: (r) => sev(r) === "Medium" },
            { label: "Trust", test: (r) => sev(r) === "Trust" },
            { label: "Tooling", test: (r) => !sev(r) || sev(r) === "Tooling" },
          ],
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        rows: 5,
        help:
          kind === "security"
            ? "Plain summary for the card. No exploit detail for anything still under disclosure."
            : "Shown on the card.",
      },
      { name: "screenshot_url", label: "Screenshot", type: "image" },
      {
        name: "category",
        label: "Section",
        type: "select",
        side: true,
        options: PROJECT_CATEGORY_OPTIONS,
        help: "Decides where the card is listed. Changing it moves the card to the other list.",
      },
      {
        name: "severity",
        label: "Severity",
        type: "select",
        side: true,
        options: SEVERITY_OPTIONS,
        visibleWhen: (form) => form.category === "security",
        help: "Groups the card on /security-research. Not set shows it under Tooling.",
      },
      {
        name: "featured",
        label: "Homepage",
        type: "select",
        side: true,
        options: [
          { value: "false", label: "Not featured" },
          { value: "true", label: "Featured (up to 3 on the homepage)" },
        ],
        visibleWhen: (form) => form.category !== "security",
      },
      { name: "link", label: "Link", type: "url", side: true },
      {
        name: "tags",
        label: "Tags",
        type: "text",
        side: true,
        placeholder: "comma, separated",
        help: "Tags drive /tags pages only. The section above decides where the card lists.",
      },
    ],
  };
}

const DEV_CONFIG = projectConfig("dev");
const SECURITY_CONFIG = projectConfig("security");

const MOTION_CONFIG: ResourceConfig = {
  key: "motion",
  endpoint: "/api/admin/motion-projects",
  singular: "Motion project",
  plural: "Motion",
  primaryField: "title",
  secondaryField: "description",
  reorderable: true,
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "description", label: "Description", type: "textarea", rows: 5 },
    {
      name: "youtube",
      label: "Video URL",
      type: "video",
      required: true,
      placeholder: "YouTube, Vimeo or X post URL",
      help: "YouTube (watch, youtu.be, shorts, or an 11-character ID), Vimeo (including unlisted hash links), or an X/Twitter status URL.",
      readValue: (row) => formatVideoInput(row),
      side: true,
    },
    { name: "thumbnail_url", label: "Thumbnail (optional)", type: "image", side: true, help: "Shown on the /motion grid. YouTube fills this from the video if left empty. For an X post, upload a still or keep the stored poster; otherwise the card shows a generated cover with the title." },
    { name: "tags", label: "Tags", type: "text", side: true, placeholder: "comma, separated" },
  ],
};

const WRITER_CONFIG: ResourceConfig = {
  key: "writer",
  endpoint: "/api/admin/writer-posts",
  singular: "Story",
  plural: "Stories",
  layout: "writer",
  primaryField: "title",
  secondaryField: "excerpt",
  dateField: "date",
  searchFields: ["slug", "body"],
  badges: (row) => {
    const out: Badge[] = [
      row.status === "draft"
        ? { label: "Draft", tone: "warn" }
        : { label: "Published", tone: "good" },
    ];
    if (Array.isArray(row.tags))
      (row.tags as string[]).slice(0, 3).forEach((t) => out.push({ label: `#${t}` }));
    return out;
  },
  filters: [
    { label: "Drafts", test: (r) => r.status === "draft" },
    { label: "Published", test: (r) => r.status !== "draft" },
  ],
  preview: { bodyField: "body", dateField: "date", excerptField: "excerpt" },
  statusToggle: { field: "status", draft: "draft", published: "published" },
  fields: [
    { name: "title", label: "Title", type: "text", required: true, variant: "title" },
    { name: "body", label: "Story", type: "markdown" },
    {
      name: "status",
      label: "Status",
      type: "select",
      side: true,
      options: [
        { value: "draft", label: "Draft (hidden from public)" },
        { value: "published", label: "Published (live on /writer)" },
      ],
    },
    {
      name: "slug",
      label: "URL slug",
      type: "text",
      side: true,
      placeholder: "auto from title",
      slug: { from: "title", prefix: "/writer/" },
      help: "Changing the slug of a published story changes its URL.",
    },
    {
      name: "excerpt",
      label: "Excerpt",
      type: "textarea",
      side: true,
      rows: 4,
      help: "One or two sentences shown on the story list.",
    },
    { name: "date", label: "Date", type: "date", side: true },
    { name: "tags", label: "Tags", type: "text", side: true, placeholder: "comma, separated" },
  ],
};

const TOOLKIT_CONFIG: ResourceConfig = {
  key: "toolkit",
  endpoint: "/api/admin/toolkit-items",
  singular: "Tool",
  plural: "Toolkit",
  primaryField: "name",
  reorderable: true,
  iconField: "icon_key",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    {
      name: "icon_key",
      label: "Icon",
      type: "select",
      options: TOOLKIT_ICON_KEYS.map((k) => ({ value: k, label: TOOLKIT_ICON_LABELS[k] })),
    },
  ],
};

const writeupCount = (r: Record<string, unknown>) =>
  ["about_company", "about_project", "what_i_did"].filter(
    (k) => typeof r[k] === "string" && (r[k] as string).trim()
  ).length;

function collabConfig(kind: "home" | "security"): ResourceConfig {
  return {
    key: kind === "home" ? "collab-home" : "collab-security",
    endpoint: "/api/admin/collaborations",
    singular: "Collaboration",
    plural: "Collaborations",
    primaryField: "org",
    secondaryField: "role",
    reorderable: true,
    logoField: "logo_url",
    searchFields: ["about_company", "about_project", "what_i_did", "personal_take"],
    badges: (row) => {
      const out: Badge[] = [];
      if (typeof row.category === "string" && row.category) out.push({ label: row.category });
      const n = writeupCount(row);
      out.push(
        n === 3
          ? { label: "Write-up done", tone: "good" }
          : n === 0
            ? { label: "No write-up", tone: "warn" }
            : { label: `Write-up ${n}/3`, tone: "warn" }
      );
      if (!(typeof row.personal_take === "string" && row.personal_take.trim()))
        out.push({ label: "Your take missing" });
      return out;
    },
    filters: [
      ...(kind === "home"
        ? [
            { label: "Dev", test: (r: Record<string, unknown>) => (r.section ?? inferCollabSection(r)) === "dev" },
            { label: "Community", test: (r: Record<string, unknown>) => (r.section ?? inferCollabSection(r)) === "community" },
          ]
        : []),
      { label: "Needs your take", test: (r) => !(typeof r.personal_take === "string" && r.personal_take.trim()) },
    ],
    fields: [
      { name: "org", label: "Organisation", type: "text", required: true },
      {
        name: "role",
        label: "One-line summary",
        type: "text",
        help: "Shown under the name in the popup.",
      },
      {
        name: "about_company",
        label: "About the company",
        type: "textarea",
        rows: 3,
        group: "Write-up",
        help: "What the company or organisation is. Shown as “About <name>”.",
      },
      {
        name: "about_project",
        label: "The work",
        type: "textarea",
        rows: 3,
        help: "What the collaboration was about.",
      },
      {
        name: "what_i_did",
        label: "What I did",
        type: "textarea",
        rows: 4,
        help: "Concrete and bounded: what you did, how it was verified, where it stops.",
      },
      {
        name: "personal_take",
        label: "Your take (in your own words)",
        type: "textarea",
        rows: 4,
        emphasis: true,
        placeholder: "How it felt, what you learned, what you would do differently…",
        help: "Only you write this. It is shown as “My take” and hidden while empty.",
      },
      {
        name: "details",
        label: "Extra notes (optional)",
        type: "textarea",
        rows: 2,
        help: "Older free-form field. Shown last as “Notes” when filled.",
      },
      {
        name: "section",
        label: "Section",
        type: "select",
        side: true,
        options: COLLAB_SECTION_OPTIONS,
        help: "Dev and Community show on the homepage strip; Security shows on /security-research.",
      },
      {
        name: "category",
        label: "Label",
        type: "select",
        side: true,
        options: [
          { value: "", label: "None" },
          { value: "Client", label: "Client" },
          { value: "Security Research", label: "Security Research" },
          { value: "Hackathon", label: "Hackathon" },
          { value: "Open Source", label: "Open Source" },
          { value: "Community", label: "Community" },
          { value: "Partner", label: "Partner" },
          { value: "Organization", label: "Organization" },
        ],
        help: "The small pill shown in the popup.",
      },
      {
        name: "logo_url",
        label: "Logo",
        type: "image",
        side: true,
        help: "Shown as a single-colour mark. A transparent SVG or PNG works best; falls back to the name.",
      },
      {
        name: "link_url",
        label: "Link (optional)",
        type: "url",
        side: true,
        help: "A blog post or site; adds a Visit / Read more link.",
      },
    ],
  };
}

const COLLAB_HOME_CONFIG = collabConfig("home");
const COLLAB_SECURITY_CONFIG = collabConfig("security");

const NAV: { group: string; items: { id: Tab; label: string; icon: string }[] }[] = [
  { group: "Write", items: [{ id: "writer", label: "Stories", icon: "edit_note" }] },
  {
    group: "Portfolio",
    items: [
      { id: "dev", label: "Projects", icon: "code" },
      { id: "security", label: "Security findings", icon: "shield" },
      { id: "motion", label: "Motion", icon: "movie_filter" },
    ],
  },
  {
    group: "Collaborations",
    items: [
      { id: "collab-home", label: "Dev & community", icon: "handshake" },
      { id: "collab-security", label: "Security", icon: "verified_user" },
    ],
  },
  {
    group: "Site",
    items: [
      { id: "toolkit", label: "Toolkit", icon: "construction" },
      { id: "tags", label: "Tags", icon: "sell" },
      { id: "hero", label: "Hero & sections", icon: "photo_camera" },
    ],
  },
];

export default function AdminDashboard({
  supabaseReady,
  initialDev,
  initialMotion,
  initialWriter,
  initialToolkit,
  initialCollaborations,
  initialHeroes,
  initialTags,
  initialShowcases,
  initialSettings,
}: {
  supabaseReady: boolean;
  initialDev: DevProject[];
  initialMotion: MotionProject[];
  initialWriter: WriterPost[];
  initialToolkit: ToolkitItem[];
  initialCollaborations: Collaboration[];
  initialHeroes: Record<Persona, string>;
  initialTags: HeroTag[];
  initialShowcases: TagShowcase[];
  initialSettings: PersonaSettings[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("writer");
  const [visited, setVisited] = useState<Set<Tab>>(new Set(["writer"]));

  const count = (items: Record<string, unknown>[], scope?: Scope) =>
    scope
      ? items.filter((r) =>
          scope.values.includes(String(r[scope.field] ?? "").trim() || scope.infer?.(r) || scope.defaultValue)
        ).length
      : items.length;

  const [counts, setCounts] = useState<Partial<Record<Tab, number>>>(() => ({
    writer: initialWriter.length,
    dev: count(initialDev as unknown as Record<string, unknown>[], DEV_SCOPE),
    security: count(initialDev as unknown as Record<string, unknown>[], SECURITY_SCOPE),
    motion: initialMotion.length,
    "collab-home": count(initialCollaborations as unknown as Record<string, unknown>[], COLLAB_HOME_SCOPE),
    "collab-security": count(initialCollaborations as unknown as Record<string, unknown>[], COLLAB_SECURITY_SCOPE),
    toolkit: initialToolkit.length,
    tags: initialTags.length,
  }));
  const [drafts, setDrafts] = useState(
    initialWriter.filter((p) => p.status === "draft").length
  );

  const setCount = useCallback((id: Tab, n: number) => {
    setCounts((cur) => (cur[id] === n ? cur : { ...cur, [id]: n }));
  }, []);

  function openTab(id: Tab) {
    setTab(id);
    setVisited((cur) => (cur.has(id) ? cur : new Set(cur).add(id)));
    window.scrollTo({ top: 0 });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  // The list/editor views stay mounted once opened (just hidden), so text typed
  // into an editor is not lost when switching sections.
  const managers: {
    id: Tab;
    config: ResourceConfig;
    items: { id: string }[];
    scope?: Scope;
    title?: string;
    description?: string;
  }[] = [
    {
      id: "writer",
      config: WRITER_CONFIG,
      items: initialWriter,
      description: "Drafts stay private until you publish them to /writer.",
    },
    {
      id: "dev",
      config: DEV_CONFIG,
      items: initialDev,
      scope: DEV_SCOPE,
      description: "Things you built. Listed on the homepage and /projects.",
    },
    {
      id: "security",
      config: SECURITY_CONFIG,
      items: initialDev,
      scope: SECURITY_SCOPE,
      description: "Bug hunts, disclosures and audits. Listed on /security-research by severity.",
    },
    { id: "motion", config: MOTION_CONFIG, items: initialMotion, description: "Videos on /motion." },
    {
      id: "collab-home",
      config: COLLAB_HOME_CONFIG,
      items: initialCollaborations,
      scope: COLLAB_HOME_SCOPE,
      title: "Collaborations",
      description: "Dev and community work, shown in the homepage strip.",
    },
    {
      id: "collab-security",
      config: COLLAB_SECURITY_CONFIG,
      items: initialCollaborations,
      scope: COLLAB_SECURITY_SCOPE,
      title: "Security collaborations",
      description: "Bounties, disclosures and audits, shown on /security-research.",
    },
    { id: "toolkit", config: TOOLKIT_CONFIG, items: initialToolkit, description: "The tool strip on the homepage." },
  ];

  return (
    <div data-persona="developer" className="min-h-screen bg-base font-app text-ink antialiased">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Sidebar (desktop) */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-border px-4 py-6 md:flex">
          <div className="mb-8 px-2">
            <p className="m-0 text-[17px] font-semibold tracking-tight">Iyke.dev</p>
            <p className="m-0 mt-0.5 text-[12px] text-muted">Content studio</p>
          </div>
          <nav className="flex flex-1 flex-col gap-6 overflow-y-auto" aria-label="Admin sections">
            {NAV.map((g) => (
              <div key={g.group}>
                <p className="m-0 mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  {g.group}
                </p>
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                  {g.items.map((it) => {
                    const on = tab === it.id;
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => openTab(it.id)}
                          aria-current={on ? "page" : undefined}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[14px] transition-colors ${
                            on ? "bg-surface font-medium text-ink" : "text-muted hover:bg-surface/60 hover:text-ink"
                          }`}
                        >
                          <span
                            className="material-symbols-outlined text-[18px]"
                            style={on ? { fontVariationSettings: "'FILL' 1" } : undefined}
                            aria-hidden="true"
                          >
                            {it.icon}
                          </span>
                          <span className="flex-1">{it.label}</span>
                          {it.id === "writer" && drafts > 0 && (
                            <span className="rounded-full bg-amber-500/15 px-1.5 text-[11px] text-amber-700 [[data-theme=dark]_&]:text-amber-400">
                              {drafts} draft{drafts === 1 ? "" : "s"}
                            </span>
                          )}
                          {counts[it.id] !== undefined && (
                            <span className="text-[12px] tabular-nums text-muted">{counts[it.id]}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-4 flex items-center gap-2 border-t border-border px-1 pt-4">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-lg px-1 py-1.5 text-[13px] text-muted hover:text-ink"
            >
              View site ↗
            </a>
            <ThemeToggle className="h-8 w-8 rounded-lg border border-border text-muted hover:text-ink" />
            <button
              type="button"
              onClick={logout}
              className="rounded-lg px-2 py-1.5 text-[13px] text-muted hover:bg-surface hover:text-ink"
            >
              Log out
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Top bar (mobile) */}
          <div className="sticky top-0 z-30 border-b border-border bg-base/95 backdrop-blur md:hidden">
            <div className="flex items-center justify-between px-5 py-3">
              <p className="m-0 text-[16px] font-semibold tracking-tight">Iyke.dev studio</p>
              <div className="flex items-center gap-1">
                <ThemeToggle className="h-9 w-9 rounded-lg text-muted" />
                <button type="button" onClick={logout} className="rounded-lg px-2 py-1.5 text-[13px] text-muted">
                  Log out
                </button>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-4 pb-2.5 no-scrollbar" aria-label="Admin sections">
              {NAV.flatMap((g) => g.items).map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => openTab(it.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] ${
                    tab === it.id ? "bg-ink text-[rgb(var(--c-base))]" : "bg-surface text-muted"
                  }`}
                >
                  {it.label}
                  {counts[it.id] !== undefined && <span className="ml-1 opacity-70">{counts[it.id]}</span>}
                </button>
              ))}
            </nav>
          </div>

          <main className="px-5 py-8 md:px-10 md:py-10">
            {!supabaseReady && (
              <p className="m-0 mb-8 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[13px] text-amber-700 [[data-theme=dark]_&]:text-amber-300">
                Supabase is not fully configured, so this view is read-only. Saving needs{" "}
                <code>SUPABASE_SERVICE_ROLE_KEY</code> on the server and returns 503 until then.
              </p>
            )}

            {managers.map(
              (m) =>
                visited.has(m.id) && (
                  <div key={m.id} hidden={tab !== m.id}>
                    <ResourceManager
                      config={m.config}
                      initialItems={m.items}
                      scope={m.scope}
                      title={m.title}
                      description={m.description}
                      onItemsChange={(rows) => {
                        setCount(m.id, rows.length);
                        if (m.id === "writer")
                          setDrafts(rows.filter((r) => r.status === "draft").length);
                      }}
                    />
                  </div>
                )
            )}
            {tab === "tags" && (
              <div>
                <h1 className="m-0 mb-6 text-[28px] font-semibold tracking-tight md:text-[32px]">Tags</h1>
                <TagsManager
                  initialTags={initialTags}
                  initialShowcases={initialShowcases}
                  devProjects={initialDev}
                  motionProjects={initialMotion}
                  writerPosts={initialWriter}
                />
              </div>
            )}
            {tab === "hero" && (
              <div>
                <h1 className="m-0 mb-6 text-[28px] font-semibold tracking-tight md:text-[32px]">Hero & sections</h1>
                <HeroManager initial={initialHeroes} initialSettings={initialSettings} />
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

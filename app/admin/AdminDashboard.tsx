"use client";

import { useState } from "react";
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
} from "@/lib/types";
import { SEVERITY_OPTIONS } from "@/lib/severity";
import { TOOLKIT_ICON_KEYS, TOOLKIT_ICON_LABELS } from "@/lib/icons";
import ResourceManager, { type Badge, type ResourceConfig } from "./ResourceManager";
import HeroManager from "./HeroManager";
import TagsManager from "./TagsManager";

type Tab =
  | "developer"
  | "motion"
  | "writer"
  | "toolkit"
  | "collaborations"
  | "tags"
  | "hero";

const hasTag = (row: Record<string, unknown>, tag: string) =>
  Array.isArray(row.tags) && (row.tags as unknown[]).includes(tag);

const DEV_CONFIG: ResourceConfig = {
  key: "developer",
  endpoint: "/api/admin/dev-projects",
  singular: "Project",
  primaryField: "title",
  secondaryField: "description",
  searchFields: ["link", "severity"],
  badges: (row) => {
    const out: Badge[] = [];
    if (hasTag(row, "security-research")) {
      out.push({ label: "Security page", tone: "neutral" });
      const sev = typeof row.severity === "string" ? row.severity.trim() : "";
      out.push(
        sev
          ? { label: sev, tone: sev === "High" ? "warn" : "neutral" }
          : { label: "No severity (Tooling)", tone: "warn" }
      );
    }
    if (row.featured === true) out.push({ label: "Featured", tone: "good" });
    return out;
  },
  filters: [
    { label: "Featured", test: (r) => r.featured === true },
    { label: "Security", test: (r) => hasTag(r, "security-research") },
    { label: "Engineering", test: (r) => !hasTag(r, "security-research") },
  ],
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      help: "Shown on the card. For security cards: plain summary, no exploit detail for anything still under disclosure.",
    },
    { name: "screenshot_url", label: "Screenshot", type: "image" },
    { name: "link", label: "Project link", type: "url" },
    {
      name: "tags",
      label: "Tags (comma-separated)",
      type: "text",
      tagSuggestions: ["security-research"],
      help: "Tag security-research to move this card from the engineering list to /security-research.",
    },
    {
      name: "severity",
      label: "Severity (security cards)",
      type: "select",
      options: SEVERITY_OPTIONS,
      visibleWhen: (form) =>
        (form.tags ?? "")
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .includes("security-research"),
      help: "Groups the card on /security-research. Not set shows it under Tooling. Appears only when the security-research tag is present.",
    },
    {
      name: "featured",
      label: "Homepage",
      type: "select",
      options: [
        { value: "false", label: "Not featured" },
        { value: "true", label: "Featured (up to 3 on the homepage)" },
      ],
    },
  ],
};

const MOTION_CONFIG: ResourceConfig = {
  key: "motion",
  endpoint: "/api/admin/motion-projects",
  singular: "Motion project",
  primaryField: "title",
  secondaryField: "description",
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "description", label: "Description", type: "textarea" },
    {
      name: "youtube",
      label: "YouTube URL or video ID",
      type: "text",
      required: true,
      // The row stores youtube_id; prefill the editable field from it.
      readFrom: "youtube_id",
    },
    { name: "thumbnail_url", label: "Thumbnail (optional)", type: "image" },
    {
      name: "tags",
      label: "Tags (comma-separated, e.g. security-research)",
      type: "text",
    },
  ],
};

const WRITER_CONFIG: ResourceConfig = {
  key: "writer",
  endpoint: "/api/admin/writer-posts",
  singular: "Post",
  primaryField: "title",
  secondaryField: "excerpt",
  searchFields: ["slug", "body"],
  badges: (row) => {
    const out: Badge[] = [
      row.status === "draft"
        ? { label: "Draft", tone: "warn" }
        : { label: "Published", tone: "good" },
    ];
    if (typeof row.date === "string" && row.date) out.push({ label: row.date });
    return out;
  },
  filters: [
    { label: "Drafts", test: (r) => r.status === "draft" },
    { label: "Published", test: (r) => r.status !== "draft" },
  ],
  preview: { bodyField: "body", dateField: "date", excerptField: "excerpt" },
  statusToggle: { field: "status", draft: "draft", published: "published" },
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    {
      name: "slug",
      label: "Slug (optional — auto from title)",
      type: "text",
      slug: { from: "title", prefix: "/writer/" },
      help: "Changing the slug of a published post changes its URL.",
    },
    { name: "date", label: "Date", type: "date" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        { value: "published", label: "Published (live on /writer)" },
        { value: "draft", label: "Draft (hidden from public)" },
      ],
    },
    {
      name: "excerpt",
      label: "Excerpt",
      type: "textarea",
      help: "One or two sentences shown on the post list.",
    },
    { name: "body", label: "Body (Markdown)", type: "markdown" },
    {
      name: "tags",
      label: "Tags (comma-separated, e.g. security-research)",
      type: "text",
    },
  ],
};

const TOOLKIT_CONFIG: ResourceConfig = {
  key: "toolkit",
  endpoint: "/api/admin/toolkit-items",
  singular: "Toolkit item",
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

const COLLAB_CONFIG: ResourceConfig = {
  key: "collaborations",
  endpoint: "/api/admin/collaborations",
  singular: "Collaboration",
  primaryField: "org",
  secondaryField: "role",
  reorderable: true,
  logoField: "logo_url",
  fields: [
    { name: "org", label: "Organization", type: "text", required: true },
    { name: "role", label: "Role / Contribution", type: "text" },
    {
      name: "logo_url",
      label: "Logo (optional, falls back to the name as text)",
      type: "image",
      help: "Shown as a single-colour mark in the homepage strip. A transparent SVG or PNG of just the logo works best.",
    },
    {
      name: "details",
      label: "Details (shown when the logo is clicked)",
      type: "textarea",
      help: "Optional longer write-up for the popup. Plain text; blank lines make paragraphs.",
    },
    {
      name: "category",
      label: "Category",
      type: "select",
      options: [
        { value: "Client", label: "Client" },
        { value: "Security Research", label: "Security Research" },
        { value: "Hackathon", label: "Hackathon" },
        { value: "Open Source", label: "Open Source" },
        { value: "Community", label: "Community" },
        { value: "Partner", label: "Partner" },
        { value: "Organization", label: "Organization" },
      ],
    },
    {
      name: "link_url",
      label: "Link URL (optional — e.g. a blog post; makes the org clickable)",
      type: "url",
    },
  ],
};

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
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("developer");
  const [visited, setVisited] = useState<Set<Tab>>(new Set(["developer"]));

  function openTab(id: Tab) {
    setTab(id);
    setVisited((cur) => (cur.has(id) ? cur : new Set(cur).add(id)));
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "developer", label: "Developer" },
    { id: "motion", label: "Motion" },
    { id: "writer", label: "Writer / Blog" },
    { id: "toolkit", label: "Toolkit" },
    { id: "collaborations", label: "Collaborations" },
    { id: "tags", label: "Tags" },
    { id: "hero", label: "Hero Photos" },
  ];

  return (
    <div className="min-h-screen bg-neutral-950 font-chrome text-neutral-100">
      <header className="flex items-center justify-between border-b border-neutral-800 px-6 py-4">
        <div>
          <h1 className="m-0 text-lg font-bold tracking-widest">CONTENT ADMIN</h1>
          <p className="m-0 mt-0.5 text-xs text-neutral-500">
            Iyke.dev — manage all three personas
          </p>
        </div>
        <button
          onClick={logout}
          className="rounded-lg border border-neutral-700 px-4 py-2 text-xs uppercase tracking-wider text-neutral-300 transition-colors hover:border-neutral-400 hover:text-white"
        >
          Log out
        </button>
      </header>

      {!supabaseReady && (
        <p className="m-6 border border-yellow-700 bg-yellow-950/40 p-4 text-xs text-yellow-300">
          Supabase is not fully configured. Reads and writes need{" "}
          <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code>. Until then, saving will return a
          503 and the public site shows seed placeholder content.
        </p>
      )}

      <nav className="flex gap-1 border-b border-neutral-800 px-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => openTab(t.id)}
            className={`-mb-px border-b-2 px-4 py-3 text-sm uppercase tracking-wider transition-colors ${
              tab === t.id
                ? "border-neutral-100 text-white"
                : "border-transparent text-neutral-500 hover:text-neutral-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {/* The list/form tabs stay mounted once opened (just hidden), so text typed
            into a form is not lost when switching tabs. */}
        {(
          [
            ["developer", DEV_CONFIG, initialDev],
            ["motion", MOTION_CONFIG, initialMotion],
            ["writer", WRITER_CONFIG, initialWriter],
            ["toolkit", TOOLKIT_CONFIG, initialToolkit],
            ["collaborations", COLLAB_CONFIG, initialCollaborations],
          ] as [Tab, ResourceConfig, { id: string }[]][]
        ).map(
          ([id, config, items]) =>
            visited.has(id) && (
              <div key={id} hidden={tab !== id}>
                <ResourceManager config={config} initialItems={items} />
              </div>
            )
        )}
        {tab === "tags" && (
          <TagsManager
            initialTags={initialTags}
            initialShowcases={initialShowcases}
            devProjects={initialDev}
            motionProjects={initialMotion}
            writerPosts={initialWriter}
          />
        )}
        {tab === "hero" && <HeroManager initial={initialHeroes} />}
      </main>
    </div>
  );
}

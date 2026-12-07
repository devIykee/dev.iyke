"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BrandIcon from "@/lib/BrandIcon";
import { slugify } from "@/lib/slug";
import VideoField from "./VideoField";

export type FieldType =
  | "text"
  | "textarea"
  | "url"
  | "date"
  | "markdown"
  | "select"
  | "image"
  | "video";

export interface SelectOption {
  value: string;
  label: string;
}

export interface FieldConfig {
  name: string; // key sent to the API
  label: string;
  type: FieldType;
  required?: boolean;
  readFrom?: string; // key to prefill from when editing (defaults to `name`)
  /** Override prefill (used to rebuild a YouTube/Vimeo/X URL from stored parts). */
  readValue?: (row: Record<string, unknown>) => string;
  options?: SelectOption[]; // for type: "select"
  /** Small helper text shown under the input. */
  help?: string;
  placeholder?: string;
  /**
   * Show the field only while this returns true. A hidden field is not sent at
   * all, so the stored value is left untouched by the API.
   */
  visibleWhen?: (form: Record<string, string>) => boolean;
  /** Slug field: shows the resulting URL and warns about duplicates. */
  slug?: { from: string; prefix: string };
  /** Tags field: shows existing tags (plus these) as click-to-add chips. */
  tagSuggestions?: string[];
  /** Render in the editor's right-hand settings panel instead of the canvas. */
  side?: boolean;
  /** Visible rows for textarea fields. */
  rows?: number;
  /** "title" renders a large borderless headline input (writer layout). */
  variant?: "title";
  /** Optional small heading printed above this field on the canvas. */
  group?: string;
  /** Visually set apart (e.g. the personal take). */
  emphasis?: boolean;
}

export interface Badge {
  label: string;
  tone?: "neutral" | "warn" | "good";
}

export interface FilterConfig {
  label: string;
  test: (row: Record<string, unknown>) => boolean;
}

export interface ResourceConfig {
  key: string;
  endpoint: string;
  singular: string;
  /** Plural heading for the list ("Stories", "Projects"). */
  plural?: string;
  primaryField: string; // shown as row title
  secondaryField?: string; // shown as row subtitle
  /** Shown as the row's date column (falls back to created_at). */
  dateField?: string;
  fields: FieldConfig[];
  /** Enables up/down reorder (PATCH { order: string[] }). */
  reorderable?: boolean;
  /** Row row-icon preview: a Material Symbols key stored in this field. */
  iconField?: string;
  /** Row logo preview: an image URL stored in this field. */
  logoField?: string;
  /** Extra text columns the list search looks at (title/secondary/tags always are). */
  searchFields?: string[];
  /** Small status chips shown on each row. */
  badges?: (row: Record<string, unknown>) => Badge[];
  /** Filter tabs above the list (an "All" tab is added automatically). */
  filters?: FilterConfig[];
  /**
   * Adds an admin-only "Preview" button that renders the row's Markdown body in
   * a modal. Nothing is published; it only reads the row already loaded here.
   */
  preview?: { bodyField: string; dateField?: string; excerptField?: string };
  /** Adds a one-click Publish / Move to drafts button using a select field. */
  statusToggle?: { field: string; draft: string; published: string };
  /** "writer" = distraction-free story editor; default = canvas + settings panel. */
  layout?: "writer" | "form";
}

/**
 * Restricts a manager to one section of a table (e.g. projects with
 * category "security"). New entries get `defaultValue` in `field`.
 */
export interface Scope {
  field: string;
  values: string[];
  defaultValue: string;
  /** Section value for rows that predate the column. */
  infer?: (row: Record<string, unknown>) => string;
}

type Row = Record<string, unknown> & { id: string };

function emptyForm(fields: FieldConfig[], scope?: Scope): Record<string, string> {
  const out: Record<string, string> = Object.fromEntries(
    fields.map((f) => [f.name, f.type === "select" ? f.options?.[0]?.value ?? "" : ""])
  );
  if (scope && scope.field in out) out[scope.field] = scope.defaultValue;
  return out;
}

function rowToForm(fields: FieldConfig[], row: Row): Record<string, string> {
  const next: Record<string, string> = {};
  for (const f of fields) {
    const val = f.readValue ? f.readValue(row) : row[f.readFrom ?? f.name];
    next[f.name] = val == null ? "" : Array.isArray(val) ? val.join(", ") : String(val);
  }
  return next;
}

function splitTags(v: string): string[] {
  return v
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""))
    .filter(Boolean);
}

function formatDate(v: unknown): string {
  if (typeof v !== "string" || !v) return "";
  const d = new Date(v.length === 10 ? `${v}T00:00:00` : v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const PILL_TONE: Record<NonNullable<Badge["tone"]>, string> = {
  neutral: "border-border text-muted",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-600 [[data-theme=dark]_&]:text-amber-400",
  good: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 [[data-theme=dark]_&]:text-emerald-400",
};

export function Pill({ b }: { b: Badge }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 ${
        PILL_TONE[b.tone ?? "neutral"]
      }`}
    >
      {b.label}
    </span>
  );
}

const inputClass =
  "w-full rounded-lg border border-border bg-base px-3 py-2 text-[14px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-ink/40 focus:ring-2 focus:ring-ink/10";

const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-[rgb(var(--c-base))] transition-opacity hover:opacity-85 disabled:opacity-40",
  secondary:
    "inline-flex items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-40",
  ghost:
    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40",
  danger:
    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-40 [[data-theme=dark]_&]:text-red-400",
};

/**
 * List + editor for one admin resource, laid out like a writing dashboard:
 * a calm list of rows (title, status, date, quick actions) and, on New / Edit,
 * a full-width editor with a settings panel. All requests hit the resource's
 * admin endpoint, which re-checks the session server-side.
 */
export default function ResourceManager({
  config,
  initialItems,
  scope,
  title,
  description,
  onItemsChange,
}: {
  config: ResourceConfig;
  // Concrete row interfaces have an id but no index signature; cast internally.
  initialItems: { id: string }[];
  scope?: Scope;
  title?: string;
  description?: string;
  onItemsChange?: (items: Row[]) => void;
}) {
  const router = useRouter();
  const [allItems, setAllItems] = useState<Row[]>(initialItems as Row[]);
  const [view, setView] = useState<"list" | "edit">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>(emptyForm(config.fields, scope));
  const [baseline, setBaseline] = useState<Record<string, string>>(
    emptyForm(config.fields, scope)
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filterIdx, setFilterIdx] = useState(-1); // -1 = All
  const [previewRow, setPreviewRow] = useState<Row | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  const inScope = (r: Row) => {
    if (!scope) return true;
    const raw = String(r[scope.field] ?? "").trim();
    const v = raw || scope.infer?.(r) || scope.defaultValue;
    return scope.values.includes(v);
  };
  const items = useMemo(() => allItems.filter(inScope), [allItems, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onItemsChange?.(items);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const plural = config.plural ?? `${config.singular}s`;
  const writer = config.layout === "writer";

  const dirty = useMemo(
    () => config.fields.some((f) => (form[f.name] ?? "") !== (baseline[f.name] ?? "")),
    [form, baseline, config.fields]
  );

  // Warn before closing/reloading the tab with unsaved typing.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!previewRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewRow(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewRow]);

  async function refresh() {
    const res = await fetch(config.endpoint, { cache: "no-store" });
    if (res.ok) {
      const { data } = await res.json();
      setAllItems((data as Row[]) ?? []);
    }
    router.refresh(); // revalidate public pages view
  }

  function confirmDiscard(): boolean {
    return !dirty || confirm("You have unsaved changes. Discard them?");
  }

  function scrollTop() {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startCreate() {
    if (view === "edit" && !confirmDiscard()) return;
    const empty = emptyForm(config.fields, scope);
    setEditingId(null);
    setForm(empty);
    setBaseline(empty);
    setError(null);
    setView("edit");
    scrollTop();
  }

  function startEdit(row: Row) {
    if (view === "edit" && editingId !== row.id && !confirmDiscard()) return;
    const next = rowToForm(config.fields, row);
    setEditingId(row.id);
    setError(null);
    setForm(next);
    setBaseline(next);
    setView("edit");
    scrollTop();
  }

  function backToList() {
    if (!confirmDiscard()) return;
    setForm(baseline);
    setError(null);
    setView("list");
  }

  function visibleFields(f: Record<string, string> = form) {
    return config.fields.filter((x) => !x.visibleWhen || x.visibleWhen(f));
  }

  /** Returns the duplicate-slug row, if any, for a slug field. */
  function slugConflict(f: FieldConfig, values: Record<string, string> = form): Row | undefined {
    if (!f.slug) return undefined;
    const effective = slugify(values[f.name] || values[f.slug.from] || "") || "post";
    return allItems.find((r) => r.id !== editingId && String(r[f.name] ?? "") === effective);
  }

  async function save(overrides: Record<string, string> = {}) {
    setError(null);
    setNotice(null);
    const values = { ...form, ...overrides };
    for (const f of config.fields) {
      const conflict = slugConflict(f, values);
      if (conflict) {
        setError(
          `The slug "${slugify(values[f.name] || values[f.slug!.from] || "") || "post"}" is already used by "${String(
            conflict[config.primaryField] ?? "another entry"
          )}". Change the slug and save again. Your text is kept.`
        );
        return;
      }
    }
    setBusy(true);
    try {
      const payload: Record<string, string> = {};
      for (const f of visibleFields(values)) payload[f.name] = values[f.name] ?? "";
      const method = editingId ? "PUT" : "POST";
      if (editingId) payload.id = editingId;
      const res = await fetch(config.endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Form values are kept so nothing has to be retyped.
        setForm(values);
        setError(data.error ?? "Save failed.");
        return;
      }
      const saved = data.data as Row | undefined;
      const next = saved ? rowToForm(config.fields, saved) : values;
      setForm(next);
      setBaseline(next);
      if (saved?.id) setEditingId(saved.id);
      const label = String(values[config.primaryField] ?? "").trim();
      setNotice(`${editingId ? "Saved" : "Created"}${label ? ` "${label}"` : ""}.`);
      await refresh();
    } catch {
      setForm(values);
      setError("Network error. Your text is still in the editor.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    const name = String(row[config.primaryField] ?? "").trim();
    if (
      !confirm(
        `Delete ${config.singular.toLowerCase()}${name ? ` "${name}"` : ""}? This cannot be undone.`
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${config.endpoint}?id=${encodeURIComponent(row.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Delete failed.");
        return;
      }
      if (editingId === row.id) {
        const empty = emptyForm(config.fields, scope);
        setEditingId(null);
        setForm(empty);
        setBaseline(empty);
        setView("list");
      }
      setNotice(`Deleted${name ? ` "${name}"` : ""}.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  // Publish / move back to drafts without opening the editor. Sends the whole
  // row (the PUT endpoints overwrite every field) with only the status changed.
  async function toggleStatus(row: Row) {
    const t = config.statusToggle;
    if (!t) return;
    const isDraft = String(row[t.field]) === t.draft;
    const to = isDraft ? t.published : t.draft;
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, string> = { ...rowToForm(config.fields, row), id: row.id };
      payload[t.field] = to;
      const res = await fetch(config.endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not change status.");
        return;
      }
      setNotice(
        `"${String(row[config.primaryField] ?? "")}" is now ${isDraft ? "published" : "a draft"}.`
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const filtering = query.trim() !== "" || filterIdx !== -1;

  // Reorder by swapping with the neighbour, then persist the full id order.
  // Disabled while searching/filtering so positions always match the list.
  async function move(id: string, dir: -1 | 1) {
    const index = items.findIndex((r) => r.id === id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= items.length) return;
    const a = items[index].id;
    const b = items[target].id;
    const reordered = [...allItems];
    const ia = reordered.findIndex((r) => r.id === a);
    const ib = reordered.findIndex((r) => r.id === b);
    [reordered[ia], reordered[ib]] = [reordered[ib], reordered[ia]];
    setAllItems(reordered); // optimistic
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(config.endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: reordered.map((r) => r.id) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Reorder failed.");
        await refresh(); // revert to server truth
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filter = filterIdx >= 0 ? config.filters?.[filterIdx] : undefined;
    return items.filter((row) => {
      if (filter && !filter.test(row)) return false;
      if (!q) return true;
      const keys = [
        config.primaryField,
        config.secondaryField,
        "tags",
        ...(config.searchFields ?? []),
      ].filter(Boolean) as string[];
      return keys.some((k) => {
        const v = row[k];
        const text = Array.isArray(v) ? v.join(" ") : String(v ?? "");
        return text.toLowerCase().includes(q);
      });
    });
  }, [items, query, filterIdx, config]);

  const existingTags = useMemo(() => {
    const set = new Set<string>();
    for (const r of allItems) {
      const t = r.tags;
      if (Array.isArray(t)) t.forEach((x) => set.add(String(x)));
    }
    return set;
  }, [allItems]);

  const status = config.statusToggle;
  const formIsDraft = status ? form[status.field] === status.draft : false;

  // ---------------------------------------------------------------- editor
  if (view === "edit") {
    const fields = visibleFields();
    const main = fields.filter((f) => !f.side);
    const side = fields.filter((f) => f.side);
    const words = (() => {
      const md = config.preview ? form[config.preview.bodyField] ?? "" : "";
      return md.trim() ? md.trim().split(/\s+/).length : 0;
    })();

    return (
      <div ref={topRef} className="scroll-mt-20">
        {/* Editor bar */}
        <div className="relative z-20 -mx-5 mb-8 md:sticky md:top-0 flex flex-wrap items-center gap-2 border-b border-border bg-base/90 px-5 py-3 backdrop-blur md:-mx-10 md:px-10">
          <button type="button" onClick={backToList} className={btn.ghost}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            {plural}
          </button>
          <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
          <span className="text-[13px] text-muted">
            {editingId ? `Editing ${config.singular.toLowerCase()}` : `New ${config.singular.toLowerCase()}`}
          </span>
          {status && <Pill b={formIsDraft ? { label: "Draft", tone: "warn" } : { label: "Published", tone: "good" }} />}
          <span
            className={`text-[12px] ${dirty ? "text-amber-600 [[data-theme=dark]_&]:text-amber-400" : "text-muted"}`}
            aria-live="polite"
          >
            {dirty ? "Unsaved changes" : editingId ? "All changes saved" : ""}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {words > 0 && <span className="hidden text-[12px] text-muted md:inline">{words} words</span>}
            {config.preview && (
              <button
                type="button"
                className={btn.secondary}
                onClick={() => setPreviewRow({ ...(form as Record<string, unknown>), id: editingId ?? "new" })}
              >
                Preview
              </button>
            )}
            {status && formIsDraft ? (
              <>
                <button type="button" disabled={busy} onClick={() => save()} className={btn.secondary}>
                  {busy ? "Saving…" : "Save draft"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => save({ [status.field]: status.published })}
                  className={btn.primary}
                >
                  Publish
                </button>
              </>
            ) : (
              <button type="button" disabled={busy} onClick={() => save()} className={btn.primary}>
                {busy ? "Saving…" : editingId ? (status ? "Update" : "Save") : "Create"}
              </button>
            )}
          </div>
        </div>

        {(notice || error) && (
          <p
            role={error ? "alert" : "status"}
            className={`m-0 mb-6 rounded-lg border px-3 py-2 text-[13px] ${
              error
                ? "border-red-500/30 bg-red-500/10 text-red-700 [[data-theme=dark]_&]:text-red-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 [[data-theme=dark]_&]:text-emerald-300"
            }`}
          >
            {error ?? notice}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className={`grid gap-10 ${side.length ? "lg:grid-cols-[minmax(0,1fr)_300px]" : ""}`}
        >
          <div className={`flex min-w-0 flex-col gap-7 ${writer ? "mx-auto w-full max-w-[720px]" : "max-w-[760px]"}`}>
            {main.map((f) => (
              <FieldView
                key={f.name}
                f={f}
                form={form}
                setForm={setForm}
                config={config}
                conflict={slugConflict(f)}
                existingTags={existingTags}
              />
            ))}
          </div>
          {side.length > 0 && (
            <aside className="flex flex-col gap-6 rounded-2xl border border-border bg-surface/50 p-5 lg:sticky lg:top-20 lg:self-start">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                {writer ? "Story settings" : "Settings"}
              </p>
              {side.map((f) => (
                <FieldView
                  key={f.name}
                  f={f}
                  form={form}
                  setForm={setForm}
                  config={config}
                  conflict={slugConflict(f)}
                  existingTags={existingTags}
                  compact
                />
              ))}
              {editingId && (
                <div className="border-t border-border pt-4">
                  <button
                    type="button"
                    className={btn.danger}
                    disabled={busy}
                    onClick={() => {
                      const row = allItems.find((r) => r.id === editingId);
                      if (row) remove(row);
                    }}
                  >
                    Delete {config.singular.toLowerCase()}
                  </button>
                </div>
              )}
            </aside>
          )}
          {/* Enter in a text field submits; the bar holds the visible buttons. */}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>

        {previewRow && config.preview && (
          <PreviewModal
            row={previewRow}
            config={config}
            badges={config.badges?.(previewRow) ?? []}
            onClose={() => setPreviewRow(null)}
          />
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------ list
  return (
    <div ref={topRef} className="scroll-mt-20">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-[28px] font-semibold leading-tight tracking-tight text-ink md:text-[32px]">
            {title ?? plural}
          </h1>
          {description && <p className="m-0 mt-1.5 max-w-xl text-[14px] text-muted">{description}</p>}
        </div>
        <button type="button" onClick={startCreate} className={btn.primary}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          New {config.singular.toLowerCase()}
        </button>
      </header>

      <div className="mb-2 flex flex-col gap-3 border-b border-border md:flex-row md:items-end md:justify-between">
        <div className="-mb-px flex gap-5 overflow-x-auto no-scrollbar" role="tablist">
          {[{ label: "All" }, ...(config.filters ?? [])].map((f, i) => {
            const idx = i - 1;
            const count =
              idx === -1 ? items.length : items.filter((r) => config.filters![idx].test(r)).length;
            const on = filterIdx === idx;
            return (
              <button
                key={f.label}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilterIdx(idx)}
                className={`whitespace-nowrap border-b-2 pb-2.5 text-[14px] transition-colors ${
                  on ? "border-ink font-medium text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {f.label} <span className="text-muted">{count}</span>
              </button>
            );
          })}
        </div>
        <label className="relative mb-2.5 block md:w-64">
          <span className="material-symbols-outlined pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-muted" aria-hidden="true">
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${plural.toLowerCase()}`}
            aria-label={`Search ${plural.toLowerCase()}`}
            className={`${inputClass} rounded-full py-1.5 pl-9`}
          />
        </label>
      </div>

      {(notice || error) && (
        <p
          role={error ? "alert" : "status"}
          className={`m-0 my-3 rounded-lg border px-3 py-2 text-[13px] ${
            error
              ? "border-red-500/30 bg-red-500/10 text-red-700 [[data-theme=dark]_&]:text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 [[data-theme=dark]_&]:text-emerald-300"
          }`}
        >
          {error ?? notice}
        </p>
      )}

      <ul className="m-0 list-none p-0">
        {visibleItems.map((row) => {
          const index = items.findIndex((r) => r.id === row.id);
          const badges = config.badges?.(row) ?? [];
          const isDraft = status && String(row[status.field]) === status.draft;
          const date = formatDate(row[config.dateField ?? "created_at"]);
          const secondary = config.secondaryField ? String(row[config.secondaryField] ?? "") : "";
          return (
            <li
              key={row.id}
              className="group flex items-start gap-4 border-b border-border-soft py-4 md:items-center"
            >
              {config.reorderable && (
                <div className="flex shrink-0 flex-col opacity-60 transition-opacity group-hover:opacity-100">
                  <button
                    aria-label="Move up"
                    title={filtering ? "Clear search and filters to reorder" : "Move up"}
                    onClick={() => move(row.id, -1)}
                    disabled={busy || filtering || index === 0}
                    className="leading-none text-muted hover:text-ink disabled:opacity-20"
                  >
                    <span className="material-symbols-outlined text-[18px]">keyboard_arrow_up</span>
                  </button>
                  <button
                    aria-label="Move down"
                    title={filtering ? "Clear search and filters to reorder" : "Move down"}
                    onClick={() => move(row.id, 1)}
                    disabled={busy || filtering || index === items.length - 1}
                    className="leading-none text-muted hover:text-ink disabled:opacity-20"
                  >
                    <span className="material-symbols-outlined text-[18px]">keyboard_arrow_down</span>
                  </button>
                </div>
              )}

              {config.iconField && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border">
                  <BrandIcon brand={String(row[config.iconField] ?? "")} className="text-ink" size={20} />
                </span>
              )}
              {config.logoField &&
                (row[config.logoField] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={String(row[config.logoField])}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1.5"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-[13px] font-semibold text-muted">
                    {String(row[config.primaryField] ?? "?").charAt(0)}
                  </span>
                ))}

              <button
                type="button"
                onClick={() => startEdit(row)}
                className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
              >
                <span className="block truncate text-[16px] font-semibold leading-snug text-ink group-hover:underline group-hover:decoration-border group-hover:underline-offset-4">
                  {String(row[config.primaryField] ?? "(untitled)")}
                </span>
                {secondary && (
                  <span className="mt-0.5 block truncate text-[14px] text-muted">{secondary}</span>
                )}
                <span className="mt-2 flex flex-wrap items-center gap-1.5">
                  {badges.map((b) => (
                    <Pill key={b.label} b={b} />
                  ))}
                  {date && <span className="text-[12px] text-muted">{date}</span>}
                </span>
              </button>

              <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                {config.preview && (
                  <button onClick={() => setPreviewRow(row)} className={btn.ghost}>
                    Preview
                  </button>
                )}
                {status && (
                  <button onClick={() => toggleStatus(row)} disabled={busy} className={btn.ghost}>
                    {isDraft ? "Publish" : "Unpublish"}
                  </button>
                )}
                <button onClick={() => startEdit(row)} className={btn.ghost}>
                  Edit
                </button>
                <button onClick={() => remove(row)} disabled={busy} className={btn.danger}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
        {items.length === 0 && (
          <li className="py-14 text-center text-[14px] text-muted">
            Nothing here yet.{" "}
            <button type="button" className="font-medium text-ink underline underline-offset-4" onClick={startCreate}>
              Add the first {config.singular.toLowerCase()}
            </button>
          </li>
        )}
        {items.length > 0 && visibleItems.length === 0 && (
          <li className="py-14 text-center text-[14px] text-muted">
            No {plural.toLowerCase()} match.{" "}
            <button
              type="button"
              className="font-medium text-ink underline underline-offset-4"
              onClick={() => {
                setQuery("");
                setFilterIdx(-1);
              }}
            >
              Clear search
            </button>
          </li>
        )}
      </ul>

      {previewRow && config.preview && (
        <PreviewModal
          row={previewRow}
          config={config}
          badges={config.badges?.(previewRow) ?? []}
          onClose={() => setPreviewRow(null)}
        />
      )}
    </div>
  );
}

/** One field, rendered for the canvas or (compact) the settings panel. */
function FieldView({
  f,
  form,
  setForm,
  config,
  conflict,
  existingTags,
  compact = false,
}: {
  f: FieldConfig;
  form: Record<string, string>;
  setForm: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  config: ResourceConfig;
  conflict: Row | undefined;
  existingTags: Set<string>;
  compact?: boolean;
}) {
  const set = (v: string) => setForm((cur) => ({ ...cur, [f.name]: v }));
  const value = form[f.name] ?? "";
  const id = `fld-${config.key}-${f.name}`;

  if (f.variant === "title") {
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="sr-only">
          {f.label}
        </label>
        <textarea
          id={id}
          rows={1}
          // Re-measure on every render so long titles wrap fully on load too.
          ref={(t) => {
            if (t) {
              t.style.height = "auto";
              t.style.height = `${t.scrollHeight}px`;
            }
          }}
          value={value}
          placeholder={f.placeholder ?? "Title"}
          onChange={(e) => set(e.target.value.replace(/\n/g, " "))}
          onInput={(e) => {
            const t = e.currentTarget;
            t.style.height = "auto";
            t.style.height = `${t.scrollHeight}px`;
          }}
          className="w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[34px] font-semibold leading-[1.15] tracking-tight text-ink outline-none placeholder:text-muted/50 md:text-[42px]"
        />
        {f.help && <span className="text-[12px] text-muted">{f.help}</span>}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${f.emphasis ? "rounded-xl border-l-2 border-ink/60 bg-surface/60 py-3 pl-4 pr-3" : ""}`}>
      {f.group && (
        <p className="m-0 mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{f.group}</p>
      )}
      <label htmlFor={id} className={`font-medium text-ink ${compact ? "text-[13px]" : "text-[14px]"}`}>
        {f.label}
        {f.required && <span className="text-red-500"> *</span>}
      </label>
      {f.type === "textarea" ? (
        <textarea
          id={id}
          rows={f.rows ?? 3}
          value={value}
          placeholder={f.placeholder}
          onChange={(e) => set(e.target.value)}
          className={`${inputClass} leading-relaxed`}
        />
      ) : f.type === "markdown" ? (
        <MarkdownField id={id} value={value} onChange={set} large={config.layout === "writer"} />
      ) : f.type === "select" ? (
        <div className="flex items-center gap-3">
          {config.iconField === f.name && (
            <BrandIcon brand={value || ""} className="shrink-0 text-ink" size={22} />
          )}
          <select id={id} value={value} onChange={(e) => set(e.target.value)} className={inputClass}>
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : f.type === "image" ? (
        <ImageField id={id} value={value} onChange={set} />
      ) : f.type === "video" ? (
        <VideoField id={id} value={value} onChange={set} placeholder={f.placeholder} inputClass={inputClass} />
      ) : (
        <input
          id={id}
          type={f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}
          value={value}
          placeholder={f.placeholder}
          onChange={(e) => set(e.target.value)}
          className={inputClass}
        />
      )}

      {f.slug && (
        <span className={`text-[12px] ${conflict ? "text-red-600 [[data-theme=dark]_&]:text-red-400" : "text-muted"}`}>
          {conflict
            ? `Already used by "${String(conflict[config.primaryField] ?? "another entry")}". Pick a different slug.`
            : `URL: ${f.slug.prefix}${slugify(form[f.name] || form[f.slug.from] || "") || "post"}`}
        </span>
      )}

      {f.name === "tags" && (
        <TagChips
          value={value}
          onChange={set}
          suggestions={[...new Set([...(f.tagSuggestions ?? []), ...existingTags])]}
        />
      )}

      {f.help && <span className="text-[12px] leading-relaxed text-muted">{f.help}</span>}
    </div>
  );
}

/** Rendered Markdown with self-contained styling (admin only). */
function MarkdownView({ source }: { source: string }) {
  if (!source.trim()) {
    return <p className="m-0 text-[13px] text-muted">Nothing to preview yet.</p>;
  }
  return (
    <div className="text-[16px] leading-[1.75] text-ink [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted [&_code]:rounded [&_code]:bg-surface [&_code]:px-1 [&_h1]:mb-3 [&_h1]:mt-8 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:mt-7 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold [&_hr]:my-8 [&_hr]:border-border [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-surface [&_pre]:p-3 [&_table]:my-3 [&_td]:border [&_td]:border-border [&_td]:px-2 [&_th]:border [&_th]:border-border [&_th]:px-2 [&_ul]:list-disc [&_ul]:pl-6">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{source}</ReactMarkdown>
    </div>
  );
}

/** Markdown body with a Write / Preview toggle and a word count. */
function MarkdownField({
  id,
  value,
  onChange,
  large = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  large?: boolean;
}) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-full border border-border p-0.5">
          {(["write", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors ${
                mode === m ? "bg-ink text-[rgb(var(--c-base))]" : "text-muted hover:text-ink"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-muted">
          {words} words · Markdown
        </span>
      </div>
      {mode === "write" ? (
        <textarea
          id={id}
          rows={large ? 24 : 14}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={
            large
              ? "min-h-[60vh] w-full resize-y border-0 border-t border-border-soft bg-transparent px-0 pt-5 text-[17px] leading-[1.8] text-ink outline-none placeholder:text-muted/60"
              : `${inputClass} font-mono text-[13px]`
          }
          placeholder={large ? "Tell your story…" : "Markdown supported"}
        />
      ) : (
        <div className={large ? "min-h-[60vh] border-t border-border-soft pt-5" : "min-h-[18rem] rounded-lg border border-border bg-base p-4"}>
          <MarkdownView source={value} />
        </div>
      )}
    </div>
  );
}

/** Click-to-add chips for existing tags; clicking a selected one removes it. */
function TagChips({
  value,
  onChange,
  suggestions,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
}) {
  const current = splitTags(value);
  if (suggestions.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1.5 pt-1">
      {suggestions.sort().map((tag) => {
        const on = current.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onChange((on ? current.filter((t) => t !== tag) : [...current, tag]).join(", "));
            }}
            className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
              on ? "border-ink bg-ink text-[rgb(var(--c-base))]" : "border-border text-muted hover:text-ink"
            }`}
          >
            {tag}
          </button>
        );
      })}
    </span>
  );
}

function PreviewModal({
  row,
  config,
  badges,
  onClose,
}: {
  row: Row;
  config: ResourceConfig;
  badges: Badge[];
  onClose: () => void;
}) {
  const p = config.preview!;
  const date = p.dateField ? formatDate(row[p.dateField]) : "";
  const excerpt = p.excerptField ? String(row[p.excerptField] ?? "") : "";
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm md:p-10"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Preview"
    >
      <div
        className="w-full max-w-[760px] rounded-2xl border border-border bg-base p-6 shadow-2xl md:p-12"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-8 flex items-center justify-between gap-4">
          <p className="m-0 text-[12px] text-muted">
            Admin-only preview. Drafts stay hidden from visitors.
          </p>
          <button onClick={onClose} className={btn.ghost}>
            Close
          </button>
        </div>
        <h2 className="m-0 text-[34px] font-semibold leading-tight tracking-tight text-ink">
          {String(row[config.primaryField] ?? "(untitled)")}
        </h2>
        {excerpt && <p className="mb-0 mt-3 text-[19px] leading-relaxed text-muted">{excerpt}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          {date && <span>{date}</span>}
          {badges.map((b) => (
            <Pill key={b.label} b={b} />
          ))}
        </div>
        <div className="mt-8 border-t border-border pt-4">
          <MarkdownView source={String(row[p.bodyField] ?? "")} />
        </div>
      </div>
    </div>
  );
}

/**
 * URL input paired with a direct file upload (Supabase Storage). Either paste a
 * URL or upload a file; on success the returned public URL fills the field.
 * Shows a small live preview when a URL is present.
 */
function ImageField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function upload(file: File) {
    setErr(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data.error ?? "Upload failed.");
        return;
      }
      onChange(data.url);
    } catch {
      setErr("Network error during upload.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://… or upload"
          className={inputClass}
        />
        <label className={`${btn.secondary} shrink-0 cursor-pointer py-1.5`}>
          {uploading ? "Uploading…" : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {err && <p className="m-0 text-[12px] text-red-600">{err}</p>}
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="preview"
          className="h-20 max-w-full rounded-lg border border-border bg-white object-contain p-1"
        />
      )}
    </div>
  );
}

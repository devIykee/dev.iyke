"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BrandIcon from "@/lib/BrandIcon";
import { slugify } from "@/lib/slug";

export type FieldType =
  | "text"
  | "textarea"
  | "url"
  | "date"
  | "markdown"
  | "select"
  | "image";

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
  primaryField: string; // shown as row title
  secondaryField?: string; // shown as row subtitle
  fields: FieldConfig[];
  /** Enables up/down reorder (PATCH { order: string[] }). */
  reorderable?: boolean;
  /** Row row-icon preview: a Material Symbols key stored in this field. */
  iconField?: string;
  /** Row logo preview: an image URL stored in this field. */
  logoField?: string;
  /** Extra text columns the list search looks at (title/secondary/tags always are). */
  searchFields?: string[];
  /** Small status chips shown under each row's title. */
  badges?: (row: Record<string, unknown>) => Badge[];
  /** Filter chips above the list (an "All" chip is added automatically). */
  filters?: FilterConfig[];
  /**
   * Adds an admin-only "Preview" button that renders the row's Markdown body in
   * a modal. Nothing is published; it only reads the row already loaded here.
   */
  preview?: { bodyField: string; dateField?: string; excerptField?: string };
  /** Adds a one-click Publish / Move to drafts button using a select field. */
  statusToggle?: { field: string; draft: string; published: string };
}

type Row = Record<string, unknown> & { id: string };

function emptyForm(fields: FieldConfig[]): Record<string, string> {
  return Object.fromEntries(
    fields.map((f) => [
      f.name,
      f.type === "select" ? f.options?.[0]?.value ?? "" : "",
    ])
  );
}

function rowToForm(fields: FieldConfig[], row: Row): Record<string, string> {
  const next: Record<string, string> = {};
  for (const f of fields) {
    const val = row[f.readFrom ?? f.name];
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

const BADGE_TONE: Record<NonNullable<Badge["tone"]>, string> = {
  neutral: "border-neutral-700 text-neutral-400",
  warn: "border-yellow-700 text-yellow-300",
  good: "border-emerald-800 text-emerald-300",
};

/**
 * Generic add/edit/delete/reorder manager. Renders existing rows (with optional
 * icon/logo preview, badges, search/filter and up/down controls) and a single
 * form that toggles between "create" and "edit <id>". All requests hit the
 * resource's admin endpoint, which enforces the session server-side.
 */
export default function ResourceManager({
  config,
  initialItems,
}: {
  config: ResourceConfig;
  // Concrete row interfaces have an id but no index signature; cast internally.
  initialItems: { id: string }[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<Row[]>(initialItems as Row[]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>(emptyForm(config.fields));
  const [baseline, setBaseline] = useState<Record<string, string>>(emptyForm(config.fields));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filterIdx, setFilterIdx] = useState(-1); // -1 = All
  const [previewRow, setPreviewRow] = useState<Row | null>(null);
  const formRef = useRef<HTMLElement | null>(null);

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
      setItems((data as Row[]) ?? []);
    }
    router.refresh(); // revalidate public pages view
  }

  function confirmDiscard(): boolean {
    return !dirty || confirm("You have unsaved changes in the form. Discard them?");
  }

  function resetForm() {
    const empty = emptyForm(config.fields);
    setEditingId(null);
    setForm(empty);
    setBaseline(empty);
    setError(null);
  }

  function startCreate() {
    if (!confirmDiscard()) return;
    resetForm();
  }

  function startEdit(row: Row) {
    if (editingId !== row.id && !confirmDiscard()) return;
    const next = rowToForm(config.fields, row);
    setEditingId(row.id);
    setError(null);
    setForm(next);
    setBaseline(next);
    // On narrow screens the form sits below the list; bring it into view.
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function visibleFields() {
    return config.fields.filter((f) => !f.visibleWhen || f.visibleWhen(form));
  }

  /** Returns the duplicate-slug row, if any, for a slug field. */
  function slugConflict(f: FieldConfig): Row | undefined {
    if (!f.slug) return undefined;
    const effective = slugify(form[f.name] || form[f.slug.from] || "") || "post";
    return items.find(
      (r) => r.id !== editingId && String(r[f.name] ?? "") === effective
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    for (const f of config.fields) {
      const conflict = slugConflict(f);
      if (conflict) {
        setError(
          `The slug "${slugify(form[f.name] || form[f.slug!.from] || "") || "post"}" is already used by "${String(
            conflict[config.primaryField] ?? "another entry"
          )}". Change the slug and save again. Your text is kept.`
        );
        return;
      }
    }
    setBusy(true);
    try {
      const payload: Record<string, string> = {};
      for (const f of visibleFields()) payload[f.name] = form[f.name] ?? "";
      const method = editingId ? "PUT" : "POST";
      if (editingId) payload.id = editingId;
      const res = await fetch(config.endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // Form values are kept so nothing has to be retyped.
        setError(data.error ?? "Save failed.");
        return;
      }
      const label = String(form[config.primaryField] ?? "").trim();
      resetForm();
      setNotice(`${editingId ? "Updated" : "Created"}${label ? ` "${label}"` : ""}.`);
      await refresh();
    } catch {
      setError("Network error. Your text is still in the form.");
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
      if (editingId === row.id) resetForm();
      setNotice(`Deleted${name ? ` "${name}"` : ""}.`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  // Publish / move back to drafts without opening the form. Sends the whole row
  // (the PUT endpoints overwrite every field) with only the status changed.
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
  // Disabled while searching/filtering so positions always match the full list.
  async function move(id: string, dir: -1 | 1) {
    const index = items.findIndex((r) => r.id === id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setItems(reordered); // optimistic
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
    for (const r of items) {
      const t = r.tags;
      if (Array.isArray(t)) t.forEach((x) => set.add(String(x)));
    }
    return set;
  }, [items]);

  const inputClass =
    "w-full rounded-lg border border-neutral-700 bg-black px-3 py-2 text-sm text-neutral-100 outline-none focus:border-neutral-400";

  const showSearch = items.length > 5 || (config.filters?.length ?? 0) > 0;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {/* Existing items */}
      <section>
        <h2 className="m-0 mb-4 text-xs uppercase tracking-widest text-neutral-500">
          {filtering
            ? `${visibleItems.length} of ${items.length}`
            : items.length}{" "}
          {config.singular.toLowerCase()}
          {items.length === 1 ? "" : "s"}
        </h2>

        {showSearch && (
          <div className="mb-3 flex flex-col gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${config.singular.toLowerCase()}s…`}
              aria-label={`Search ${config.singular.toLowerCase()}s`}
              className={inputClass}
            />
            {config.filters && config.filters.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {[{ label: "All" }, ...config.filters].map((f, i) => {
                  const idx = i - 1;
                  const count =
                    idx === -1
                      ? items.length
                      : items.filter((r) => config.filters![idx].test(r)).length;
                  return (
                    <button
                      key={f.label}
                      type="button"
                      onClick={() => setFilterIdx(idx)}
                      className={`rounded-full border px-3 py-1 text-xs uppercase tracking-wider transition-colors ${
                        filterIdx === idx
                          ? "border-neutral-100 text-white"
                          : "border-neutral-700 text-neutral-500 hover:text-neutral-300"
                      }`}
                    >
                      {f.label} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {visibleItems.map((row) => {
            const index = items.findIndex((r) => r.id === row.id);
            const badges = config.badges?.(row) ?? [];
            const isDraft =
              config.statusToggle &&
              String(row[config.statusToggle.field]) === config.statusToggle.draft;
            return (
              <li
                key={row.id}
                className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                  editingId === row.id ? "border-neutral-400" : "border-neutral-800"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {config.reorderable && (
                    <div className="flex flex-col">
                      <button
                        aria-label="Move up"
                        title={filtering ? "Clear search/filter to reorder" : undefined}
                        onClick={() => move(row.id, -1)}
                        disabled={busy || filtering || index === 0}
                        className="leading-none text-neutral-500 hover:text-white disabled:opacity-20"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          keyboard_arrow_up
                        </span>
                      </button>
                      <button
                        aria-label="Move down"
                        title={filtering ? "Clear search/filter to reorder" : undefined}
                        onClick={() => move(row.id, 1)}
                        disabled={busy || filtering || index === items.length - 1}
                        className="leading-none text-neutral-500 hover:text-white disabled:opacity-20"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          keyboard_arrow_down
                        </span>
                      </button>
                    </div>
                  )}

                  {config.iconField && (
                    <BrandIcon
                      brand={String(row[config.iconField] ?? "")}
                      className="shrink-0 text-neutral-300"
                      size={20}
                    />
                  )}
                  {config.logoField &&
                    (row[config.logoField] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={String(row[config.logoField])}
                        alt=""
                        className="h-6 w-6 shrink-0 rounded-sm border border-neutral-700 object-contain"
                      />
                    ) : (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-neutral-700 text-[10px] text-neutral-500">
                        {String(row[config.primaryField] ?? "?").charAt(0)}
                      </span>
                    ))}

                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-bold text-neutral-100">
                      {String(row[config.primaryField] ?? "(untitled)")}
                    </p>
                    {badges.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {badges.map((b) => (
                          <span
                            key={b.label}
                            className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                              BADGE_TONE[b.tone ?? "neutral"]
                            }`}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    )}
                    {config.secondaryField && (
                      <p className="m-0 mt-0.5 truncate text-xs text-neutral-500">
                        {String(row[config.secondaryField] ?? "")}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-x-3 gap-y-1">
                  {config.preview && (
                    <button
                      onClick={() => setPreviewRow(row)}
                      className="text-xs uppercase text-neutral-400 hover:text-white"
                    >
                      Preview
                    </button>
                  )}
                  {config.statusToggle && (
                    <button
                      onClick={() => toggleStatus(row)}
                      disabled={busy}
                      className="text-xs uppercase text-neutral-400 hover:text-white disabled:opacity-40"
                    >
                      {isDraft ? "Publish" : "Unpublish"}
                    </button>
                  )}
                  <button
                    onClick={() => startEdit(row)}
                    className="text-xs uppercase text-neutral-400 hover:text-white"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => remove(row)}
                    disabled={busy}
                    className="text-xs uppercase text-red-400 hover:text-red-300 disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
          {items.length === 0 && (
            <li className="rounded-lg border border-dashed border-neutral-800 p-4 text-xs text-neutral-600">
              Nothing yet. Add your first {config.singular.toLowerCase()} →
            </li>
          )}
          {items.length > 0 && visibleItems.length === 0 && (
            <li className="rounded-lg border border-dashed border-neutral-800 p-4 text-xs text-neutral-600">
              No {config.singular.toLowerCase()}s match.{" "}
              <button
                type="button"
                className="underline"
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
      </section>

      {/* Form */}
      <section ref={formRef} className="scroll-mt-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="m-0 text-xs uppercase tracking-widest text-neutral-500">
            {editingId ? `Edit ${config.singular}` : `New ${config.singular}`}
            {dirty && <span className="ml-2 text-yellow-400">· unsaved</span>}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={startCreate}
              className="text-xs uppercase text-neutral-400 hover:text-white"
            >
              + New instead
            </button>
          )}
        </div>

        {notice && (
          <p
            role="status"
            className="m-0 mb-4 rounded-lg border border-emerald-800 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300"
          >
            {notice}
          </p>
        )}

        <form onSubmit={submit} className="flex flex-col gap-4">
          {visibleFields().map((f) => {
            const conflict = slugConflict(f);
            const set = (v: string) => setForm((cur) => ({ ...cur, [f.name]: v }));
            return (
              <label key={f.name} className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-wider text-neutral-400">
                  {f.label}
                  {f.required && <span className="text-red-400"> *</span>}
                </span>
                {f.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={form[f.name] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => set(e.target.value)}
                    className={inputClass}
                  />
                ) : f.type === "markdown" ? (
                  <MarkdownField
                    value={form[f.name] ?? ""}
                    onChange={set}
                    inputClass={inputClass}
                  />
                ) : f.type === "select" ? (
                  <div className="flex items-center gap-3">
                    {/* Live preview for icon selects */}
                    {config.iconField === f.name && (
                      <BrandIcon
                        brand={form[f.name] || ""}
                        className="shrink-0 text-neutral-200"
                        size={22}
                      />
                    )}
                    <select
                      value={form[f.name] ?? ""}
                      onChange={(e) => set(e.target.value)}
                      className={inputClass}
                    >
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : f.type === "image" ? (
                  <ImageField
                    value={form[f.name] ?? ""}
                    onChange={set}
                    inputClass={inputClass}
                  />
                ) : (
                  <input
                    type={f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}
                    value={form[f.name] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => set(e.target.value)}
                    className={inputClass}
                  />
                )}

                {f.slug && (
                  <span
                    className={`text-xs ${conflict ? "text-red-400" : "text-neutral-500"}`}
                  >
                    {conflict
                      ? `Already used by "${String(conflict[config.primaryField] ?? "another entry")}". Pick a different slug.`
                      : `URL: ${f.slug.prefix}${
                          slugify(form[f.name] || form[f.slug.from] || "") || "post"
                        }`}
                  </span>
                )}

                {f.name === "tags" && (
                  <TagChips
                    value={form[f.name] ?? ""}
                    onChange={set}
                    suggestions={[
                      ...new Set([...(f.tagSuggestions ?? []), ...existingTags]),
                    ]}
                  />
                )}

                {f.help && <span className="text-xs text-neutral-500">{f.help}</span>}
              </label>
            );
          })}

          {error && (
            <p role="alert" className="m-0 text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-neutral-100 bg-neutral-100 px-4 py-2 text-sm font-bold uppercase tracking-wider text-black transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Saving…" : editingId ? "Update" : "Create"}
            </button>
            {dirty && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm("Discard your changes to this form?")) resetForm();
                }}
                className="rounded-lg border border-neutral-700 px-4 py-2 text-sm uppercase tracking-wider text-neutral-300 hover:border-neutral-400 hover:text-white"
              >
                {editingId ? "Cancel" : "Clear"}
              </button>
            )}
          </div>
        </form>
      </section>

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

/** Rendered Markdown with self-contained styling (admin only). */
function MarkdownView({ source }: { source: string }) {
  if (!source.trim()) {
    return <p className="m-0 text-xs text-neutral-600">Nothing to preview yet.</p>;
  }
  return (
    <div
      className="text-sm leading-relaxed text-neutral-200 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-neutral-600 [&_blockquote]:pl-3 [&_blockquote]:text-neutral-400 [&_code]:rounded [&_code]:bg-neutral-800 [&_code]:px-1 [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-bold [&_hr]:my-6 [&_hr]:border-neutral-700 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-neutral-900 [&_pre]:p-3 [&_table]:my-3 [&_td]:border [&_td]:border-neutral-700 [&_td]:px-2 [&_th]:border [&_th]:border-neutral-700 [&_th]:px-2 [&_ul]:list-disc [&_ul]:pl-6"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{source}</ReactMarkdown>
    </div>
  );
}

/** Markdown textarea with a Write / Preview toggle and a word count. */
function MarkdownField({
  value,
  onChange,
  inputClass,
}: {
  value: string;
  onChange: (v: string) => void;
  inputClass: string;
}) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {(["write", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full border px-3 py-1 text-xs uppercase tracking-wider ${
                mode === m
                  ? "border-neutral-100 text-white"
                  : "border-neutral-700 text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="text-xs text-neutral-600">{words} words</span>
      </div>
      {mode === "write" ? (
        <textarea
          rows={14}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} font-mono`}
          placeholder="# Markdown supported"
        />
      ) : (
        <div className="min-h-[18rem] rounded-lg border border-neutral-700 bg-black p-4">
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
            className={`rounded-full border px-2 py-0.5 text-[11px] ${
              on
                ? "border-neutral-100 text-white"
                : "border-neutral-700 text-neutral-500 hover:text-neutral-300"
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
  const date = p.dateField ? String(row[p.dateField] ?? "") : "";
  const excerpt = p.excerptField ? String(row[p.excerptField] ?? "") : "";
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 md:p-10"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Preview"
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-neutral-700 bg-neutral-950 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <p className="m-0 text-xs text-yellow-300">
            Admin-only preview. This is not a public page; drafts stay hidden from visitors.
          </p>
          <button
            onClick={onClose}
            className="shrink-0 text-xs uppercase text-neutral-400 hover:text-white"
          >
            Close
          </button>
        </div>
        <h2 className="m-0 text-2xl font-bold text-neutral-100">
          {String(row[config.primaryField] ?? "(untitled)")}
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          {date && <span>{date}</span>}
          {badges.map((b) => (
            <span
              key={b.label}
              className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                BADGE_TONE[b.tone ?? "neutral"]
              }`}
            >
              {b.label}
            </span>
          ))}
        </div>
        {excerpt && <p className="mb-0 mt-4 text-sm italic text-neutral-400">{excerpt}</p>}
        <div className="mt-4 border-t border-neutral-800 pt-4">
          <MarkdownView source={String(row[p.bodyField] ?? "")} />
        </div>
      </div>
    </div>
  );
}

/**
 * URL input paired with a direct file upload (Supabase Storage). Either paste a
 * URL or upload a file — on success the returned public URL fills the field.
 * Shows a small live preview when a URL is present.
 */
function ImageField({
  value,
  onChange,
  inputClass,
}: {
  value: string;
  onChange: (v: string) => void;
  inputClass: string;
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
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://… or upload →"
          className={inputClass}
        />
        <label className="shrink-0 cursor-pointer rounded-lg border border-neutral-700 px-3 py-2 text-xs uppercase text-neutral-300 transition-colors hover:border-neutral-400 hover:text-white">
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
      {err && <p className="m-0 text-xs text-red-400">{err}</p>}
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="preview"
          className="h-16 w-16 rounded border border-neutral-700 object-contain"
        />
      )}
    </div>
  );
}

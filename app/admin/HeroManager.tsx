"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Persona, PersonaSettings } from "@/lib/types";
import { DEFAULT_PERSONA_SETTINGS } from "@/lib/personas";

const PERSONAS: { id: Persona; label: string; hint: string }[] = [
  { id: "developer", label: "Developer", hint: "Homepage at /" },
  { id: "motion", label: "Motion", hint: "Page at /motion — the URL does not change if you rename this section." },
  { id: "writer", label: "Writer", hint: "Page at /writer — the URL does not change if you rename this section." },
];

function merged(
  initial: PersonaSettings[] | undefined,
  id: Persona
): PersonaSettings {
  const row = initial?.find((s) => s.persona === id);
  return row
    ? {
        persona: id,
        show_hero: Boolean(row.show_hero),
        display_name: row.display_name || DEFAULT_PERSONA_SETTINGS[id].display_name,
        intro_title: row.intro_title ?? "",
        intro_line: row.intro_line ?? "",
      }
    : { ...DEFAULT_PERSONA_SETTINGS[id] };
}

/**
 * Per-persona hero photo, display name, and intro. Each persona can hide the
 * full-page hero and show a short intro at the top of the section instead.
 */
export default function HeroManager({
  initial,
  initialSettings,
}: {
  initial: Record<Persona, string>;
  initialSettings: PersonaSettings[];
}) {
  const router = useRouter();
  const [images, setImages] = useState<Record<Persona, string>>(initial);
  const [busyPhoto, setBusyPhoto] = useState<Persona | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(persona: Persona, file: File) {
    setError(null);
    setBusyPhoto(persona);
    try {
      const fd = new FormData();
      fd.append("persona", persona);
      fd.append("file", file);
      const res = await fetch("/api/admin/hero", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }
      setImages((prev) => ({ ...prev, [persona]: data.url }));
      router.refresh();
    } catch {
      setError("Network error during upload.");
    } finally {
      setBusyPhoto(null);
    }
  }

  return (
    <div>
      <p className="m-0 mb-8 max-w-2xl text-sm text-muted">
        The display name is what visitors see in the menu, page titles and
        headings. Turning the hero off replaces the full-page photo and greeting
        with a short intro. Paths stay /motion and /writer even if the name
        changes.
      </p>

      {error && <p className="mb-4 text-xs text-red-400">{error}</p>}

      <div className="flex flex-col gap-8">
        {PERSONAS.map((p) => (
          <SectionCard
            key={p.id}
            meta={p}
            image={images[p.id]}
            initial={merged(initialSettings, p.id)}
            busyPhoto={busyPhoto}
            onUpload={(file) => upload(p.id, file)}
            onError={setError}
            onSaved={() => router.refresh()}
          />
        ))}
      </div>
    </div>
  );
}

function SectionCard({
  meta,
  image,
  initial,
  busyPhoto,
  onUpload,
  onError,
  onSaved,
}: {
  meta: (typeof PERSONAS)[number];
  image: string;
  initial: PersonaSettings;
  busyPhoto: Persona | null;
  onUpload: (file: File) => void;
  onError: (msg: string | null) => void;
  onSaved: () => void;
}) {
  const [baseline, setBaseline] = useState(initial);
  const [showHero, setShowHero] = useState(initial.show_hero);
  const [displayName, setDisplayName] = useState(initial.display_name);
  const [introTitle, setIntroTitle] = useState(initial.intro_title);
  const [introLine, setIntroLine] = useState(initial.intro_line);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const dirty =
    showHero !== baseline.show_hero ||
    displayName !== baseline.display_name ||
    introTitle !== baseline.intro_title ||
    introLine !== baseline.intro_line;

  async function save() {
    onError(null);
    setSavedAt(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/persona-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: meta.id,
          show_hero: showHero,
          display_name: displayName,
          intro_title: introTitle,
          intro_line: introLine,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(data.error ?? "Save failed.");
        return;
      }
      setBaseline({
        persona: meta.id,
        show_hero: showHero,
        display_name: displayName.trim() || displayName,
        intro_title: introTitle,
        intro_line: introLine,
      });
      setSavedAt("Saved.");
      onSaved();
    } catch {
      onError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border p-5 md:p-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="flex w-full shrink-0 flex-col gap-3 md:w-44">
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-border bg-surface md:w-44">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={`${displayName || meta.label} hero`}
              className="h-full w-full object-cover"
            />
          </div>
          <label className="cursor-pointer rounded-lg border border-border px-3 py-2 text-center text-[13px] font-medium text-ink transition-colors hover:border-accent hover:text-ink">
            {busyPhoto === meta.id ? "Uploading…" : "Replace photo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              disabled={busyPhoto !== null}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="m-0 text-[15px] font-semibold text-ink">{meta.label}</h2>
            <p className="m-0 text-xs text-muted">{meta.hint}</p>
          </div>

          <div className="mb-5 flex items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={showHero}
              aria-label={`Show hero on the ${meta.label} page`}
              onClick={() => setShowHero((v) => !v)}
              className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                showHero ? "bg-accent" : "bg-border"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-base shadow-sm transition-transform ${
                  showHero ? "translate-x-5" : ""
                }`}
              />
            </button>
            <div>
              <p className="m-0 text-[13px] font-medium text-ink">Show hero</p>
              <p className="m-0 mt-0.5 text-xs text-muted">
                {showHero
                  ? "The full-page photo and greeting will show at the top of this section."
                  : "A short intro will show at the top instead of the photo and greeting."}
              </p>
            </div>
          </div>

          <div className="grid gap-4">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-muted">
                Display name
              </span>
              <input
                type="text"
                value={displayName}
                maxLength={40}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-border bg-base px-3 py-2 text-[14px] text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-muted">
                Intro title
              </span>
              <input
                type="text"
                value={introTitle}
                maxLength={80}
                onChange={(e) => setIntroTitle(e.target.value)}
                placeholder={displayName || meta.label}
                className="w-full rounded-lg border border-border bg-base px-3 py-2 text-[14px] text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-muted">
                Intro line
              </span>
              <textarea
                value={introLine}
                maxLength={500}
                rows={3}
                onChange={(e) => setIntroLine(e.target.value)}
                placeholder="One or two sentences that introduce the work on this page."
                className="w-full resize-y rounded-lg border border-border bg-base px-3 py-2 text-[14px] leading-relaxed text-ink outline-none focus:border-accent"
              />
            </label>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={saving || !dirty}
              className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-accent-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            {savedAt && !dirty && (
              <span className="text-xs text-muted">{savedAt}</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

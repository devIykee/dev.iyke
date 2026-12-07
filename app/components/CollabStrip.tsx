"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Collaboration } from "@/lib/types";

/**
 * Collaborations as a "Collaborated with" strip: one monochrome mark per
 * collaboration, nothing else. Each mark is a button that opens a modal with
 * the full details. A collaboration with no logo uploaded falls back to its
 * name set as a wordmark so the strip never has a gap or a broken image.
 */

function Mark({ c, large = false }: { c: Collaboration; large?: boolean }) {
  if (c.logo_url) {
    return (
      // Plain <img>: small vector marks recoloured by the CSS filter in
      // globals.css (.collab-mark). Fixed height keeps the row uniform.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={c.logo_url}
        alt=""
        draggable={false}
        className={`collab-mark w-auto object-contain ${
          large ? "h-12 max-w-[10rem]" : "h-[22px] max-w-[96px]"
        }`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={
        large
          ? "collab-wordmark text-[24px] font-bold tracking-tight"
          : "collab-wordmark whitespace-nowrap text-[15px] font-semibold leading-[22px] tracking-[0.01em]"
      }
    >
      {c.org}
    </span>
  );
}

function paragraphs(text: string) {
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * The write-up sections shown in the modal, in reading order. Empty ones are
 * skipped, so a collaboration with only a role still opens a tidy card.
 */
function writeupSections(c: Collaboration): { key: string; heading: string; text: string }[] {
  const out = [
    { key: "about_company", heading: `About ${c.org}`, text: c.about_company ?? "" },
    { key: "about_project", heading: "The work", text: c.about_project ?? "" },
    { key: "what_i_did", heading: "What I did", text: c.what_i_did ?? "" },
    { key: "personal_take", heading: "My take", text: c.personal_take ?? "" },
    { key: "details", heading: "Notes", text: c.details ?? "" },
  ];
  return out.filter((s) => s.text.trim() !== "");
}

export default function CollabStrip({
  collaborations,
  label = "Collaborated with:",
}: {
  collaborations: Collaboration[];
  /** Lead-in text before the marks, e.g. "Disclosed to:" on /security-research. */
  label?: string;
}) {
  const [active, setActive] = useState<Collaboration | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setActive(null);
    openerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [active, close]);

  return (
    <>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
        <p className="m-0 shrink-0 whitespace-nowrap text-[11px] font-semibold uppercase leading-none tracking-widest text-muted">
          {label}
        </p>
        <div className="collab-marquee relative min-w-0 flex-1 overflow-hidden">
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              className={`collab-track m-0 flex list-none items-center p-0 ${
                copy === 1 ? "collab-dup" : ""
              }`}
              aria-label={copy === 0 ? "Collaborations" : undefined}
              aria-hidden={copy === 1 ? true : undefined}
            >
              {collaborations.map((c) => (
                <li key={c.id} className="shrink-0 pr-10">
                  <button
                    type="button"
                    tabIndex={copy === 1 ? -1 : undefined}
                    onClick={(e) => {
                      openerRef.current = e.currentTarget;
                      setActive(c);
                    }}
                    aria-label={`${c.org}: view collaboration details`}
                    aria-haspopup="dialog"
                    className="collab-btn flex h-9 items-center rounded-md text-ink opacity-55 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Mark c={c} />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      {active &&
        createPortal(
        <div
          data-persona="developer"
          className="fixed inset-0 z-[100] font-mono flex items-end justify-center p-0 sm:items-center sm:p-6"
          role="presentation"
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={close}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="collab-title"
            className="relative flex max-h-[88vh] w-full max-w-xl flex-col gap-6 overflow-y-auto rounded-t-2xl border border-border bg-base p-6 text-ink shadow-2xl sm:rounded-2xl"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>

            <div className="flex min-h-14 items-center border-b border-border pb-5 pr-8">
              <Mark c={active} large />
            </div>

            <div className="flex flex-col gap-2">
              <h4
                id="collab-title"
                className="m-0 text-h3 font-bold text-ink"
              >
                {active.org}
              </h4>
              {active.category &&
                active.category.trim().toLowerCase() !== "security research" && (
                <span className="w-fit rounded-full border border-border px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-muted">
                  {active.category}
                </span>
              )}
            </div>

            {active.role && (
              <p className="m-0 text-[15px] font-medium leading-relaxed text-ink">
                {active.role}
              </p>
            )}

            {writeupSections(active).map((sec) => (
              <section
                key={sec.key}
                className={`flex flex-col gap-2 ${
                  sec.key === "personal_take"
                    ? "rounded-xl border-l-2 border-accent bg-surface/60 py-3 pl-4 pr-3"
                    : ""
                }`}
              >
                <h5 className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                  {sec.heading}
                </h5>
                {paragraphs(sec.text).map((t, i) => (
                  <p
                    key={i}
                    className="m-0 max-w-[62ch] text-[15px] leading-[1.7] text-muted"
                  >
                    {t}
                  </p>
                ))}
              </section>
            ))}

            {active.link_url && (
              <a
                href={active.link_url}
                {...(/^https?:/.test(active.link_url)
                  ? { target: "_blank", rel: "noreferrer noopener" }
                  : {})}
                className="inline-flex w-fit items-center gap-2 text-sm font-bold uppercase text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {/^https?:/.test(active.link_url) ? "Visit" : "Read more"}
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_outward
                </span>
              </a>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

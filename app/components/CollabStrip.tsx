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
      // Plain <img>: these are small vector marks and the CSS filter in
      // globals.css (.collab-mark) recolours them for the active theme.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={c.logo_url}
        alt=""
        draggable={false}
        className={`collab-mark w-auto object-contain ${
          large ? "h-12 max-w-[10rem]" : "h-7 max-w-[7.5rem] md:h-8"
        }`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`collab-wordmark whitespace-nowrap font-bold tracking-tight ${
        large ? "text-[24px]" : "text-[16px] md:text-[18px]"
      }`}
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

export default function CollabStrip({
  collaborations,
}: {
  collaborations: Collaboration[];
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
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-8">
        <p className="m-0 shrink-0 text-xs font-semibold uppercase tracking-widest text-muted">
          Collaborated with:
        </p>
        <ul
          className="collab-scroll [mask-image:linear-gradient(to_right,#000_88%,transparent)] md:[mask-image:none] m-0 flex list-none items-center gap-x-9 gap-y-6 overflow-x-auto p-0 pb-2 md:flex-wrap md:overflow-visible md:pb-0"
          aria-label="Collaborations"
        >
          {collaborations.map((c) => (
            <li key={c.id} className="shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  openerRef.current = e.currentTarget;
                  setActive(c);
                }}
                aria-label={`${c.org}: view collaboration details`}
                aria-haspopup="dialog"
                className="collab-btn flex h-11 items-center rounded-md px-1 text-ink opacity-60 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Mark c={c} />
              </button>
            </li>
          ))}
        </ul>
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
            className="relative flex max-h-[85vh] w-full max-w-lg flex-col gap-5 overflow-y-auto rounded-t-2xl border border-border bg-base p-6 text-ink shadow-2xl sm:rounded-2xl"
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
              {active.category && (
                <span className="w-fit rounded-full border border-border px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-muted">
                  {active.category}
                </span>
              )}
            </div>

            {active.role && (
              <p className="m-0 text-sm leading-relaxed text-ink">{active.role}</p>
            )}

            {active.details &&
              paragraphs(active.details).map((t, i) => (
                <p key={i} className="m-0 text-sm leading-relaxed text-muted">
                  {t}
                </p>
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

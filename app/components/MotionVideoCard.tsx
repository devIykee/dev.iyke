"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import VideoEmbed from "./VideoEmbed";
import {
  videoFromProject,
  youTubeThumb,
  youTubeThumbFallback,
} from "@/lib/video";
import type { MotionProject } from "@/lib/types";

function YouTubePoster({ id, alt }: { id: string; alt: string }) {
  const primary = youTubeThumb(id);
  const fallback = youTubeThumbFallback(id);
  const [src, setSrc] = useState(primary);

  return (
    // Plain img so we can swap maxresdefault → hqdefault without next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover"
      onLoad={(e) => {
        const img = e.currentTarget;
        if (src === primary && img.naturalWidth > 0 && img.naturalWidth <= 120) {
          setSrc(fallback);
        }
      }}
      onError={() => {
        if (src !== fallback) setSrc(fallback);
      }}
    />
  );
}

function GeneratedCover({ title }: { title: string }) {
  const name = title.split(":")[0].trim() || title;
  return (
    <div className="relative flex h-full w-full items-end bg-[#141214] p-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <span className="relative text-xl font-extrabold tracking-tight text-white sm:text-2xl">
        {name}
      </span>
    </div>
  );
}

function Poster({ p }: { p: MotionProject }) {
  const alt = `Still from ${p.title}`;
  if (p.thumbnail_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={p.thumbnail_url}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    );
  }
  const provider = p.provider === "vimeo" || p.provider === "x" ? p.provider : "youtube";
  if (provider === "youtube" && p.youtube_id) {
    return <YouTubePoster id={p.youtube_id} alt={alt} />;
  }
  return <GeneratedCover title={p.title} />;
}

export default function MotionVideoCard({ p }: { p: MotionProject }) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const video = videoFromProject(p);
  const isX = video.provider === "x";
  const postUrl = isX
    ? video.sourceUrl || `https://x.com/i/status/${video.id}`
    : null;

  const close = useCallback(() => {
    setOpen(false);
    openerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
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
  }, [open, close]);

  return (
    <>
      <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface transition-transform duration-200 hover:-translate-y-1">
        <div className="relative aspect-video bg-elevated">
          <button
            ref={openerRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Play ${p.title}`}
            className="absolute inset-0 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
          >
            <Poster p={p} />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/25"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-white shadow-md">
                <span className="material-symbols-outlined text-[28px] leading-none">
                  play_arrow
                </span>
              </span>
            </span>
          </button>
          {postUrl && (
            <a
              href={postUrl}
              target="_blank"
              rel="noreferrer noopener"
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 right-3 z-10 inline-flex items-center whitespace-nowrap rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              View post on X
            </a>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            openerRef.current?.focus();
            setOpen(true);
          }}
          className="flex flex-1 flex-col p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <h4 className="mb-2 text-lg font-extrabold text-ink">{p.title}</h4>
          <p className="line-clamp-3 text-sm text-muted">{p.description}</p>
        </button>
      </article>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6"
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
              aria-labelledby={`reel-title-${p.id}`}
              className="relative w-full max-w-3xl overflow-hidden rounded-t-2xl border border-border bg-base text-ink shadow-2xl sm:rounded-2xl"
            >
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label="Close"
                className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
              <VideoEmbed {...video} />
              <div className="flex flex-col gap-2 p-5">
                <h4 id={`reel-title-${p.id}`} className="m-0 text-lg font-extrabold text-ink">
                  {p.title}
                </h4>
                {p.description && (
                  <p className="m-0 text-sm text-muted">{p.description}</p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

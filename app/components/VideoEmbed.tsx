"use client";

import { useEffect, useState } from "react";
import type { VideoProvider } from "@/lib/video";
import { vimeoEmbedSrc, youtubeEmbedSrc } from "@/lib/video";

const TWITTER_SCRIPT = "https://platform.twitter.com/widgets.js";

function currentTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

function loadTwitterScript(): Promise<void> {
  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${TWITTER_SCRIPT}"]`
  );
  const w = window as unknown as { twttr?: { widgets?: { load: (el?: HTMLElement) => void } } };
  if (w.twttr?.widgets) return Promise.resolve();
  if (existing) {
    return new Promise((resolve) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      // Already loaded before we attached the listener.
      if (w.twttr?.widgets) resolve();
    });
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = TWITTER_SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load the X embed script."));
    document.body.appendChild(s);
  });
}

function XPostEmbed({ url }: { url: string }) {
  const [theme, setTheme] = useState<"light" | "dark">(currentTheme);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setTheme(currentTheme());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadTwitterScript()
      .then(() => {
        if (cancelled) return;
        const w = window as unknown as {
          twttr?: { widgets?: { load: (el?: HTMLElement) => void } };
        };
        w.twttr?.widgets?.load();
      })
      .catch(() => {
        /* The blockquote link remains clickable if the script fails. */
      });
    return () => {
      cancelled = true;
    };
  }, [url, theme]);

  return (
    <div className="flex justify-center px-2 py-4">
      <blockquote
        key={`${url}-${theme}`}
        className="twitter-tweet"
        data-theme={theme}
        data-dnt="true"
      >
        <a href={url}>View post on X</a>
      </blockquote>
    </div>
  );
}

export default function VideoEmbed({
  provider,
  id,
  privacyHash,
  sourceUrl,
  title,
}: {
  provider: VideoProvider;
  id: string;
  privacyHash?: string | null;
  sourceUrl?: string | null;
  title: string;
}) {
  if (provider === "x") {
    const url = sourceUrl || `https://x.com/i/status/${id}`;
    return <XPostEmbed url={url} />;
  }

  const src =
    provider === "vimeo"
      ? vimeoEmbedSrc(id, privacyHash ?? undefined)
      : youtubeEmbedSrc(id);

  return (
    <div className="aspect-video w-full bg-base">
      <iframe
        className="h-full w-full"
        src={src}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  );
}

/**
 * Parse a YouTube, Vimeo or X (Twitter) video URL (or a bare YouTube ID) into
 * a provider, id, optional Vimeo privacy hash, and a canonical source URL.
 */

export type VideoProvider = "youtube" | "vimeo" | "x";

export interface ParsedVideo {
  provider: VideoProvider;
  id: string;
  privacyHash?: string;
  sourceUrl: string;
}

const YT_ID = /^[a-zA-Z0-9_-]{11}$/;
const DIGITS = /^\d+$/;

function hostname(url: URL): string {
  return url.hostname.replace(/^(www|m|mobile)\./, "").toLowerCase();
}

function asUrl(input: string): URL | null {
  try {
    return new URL(input);
  } catch {
    try {
      return new URL(`https://${input}`);
    } catch {
      return null;
    }
  }
}

function parseYouTube(url: URL): ParsedVideo | null {
  const host = hostname(url);
  if (
    host !== "youtu.be" &&
    host !== "youtube.com" &&
    host !== "youtube-nocookie.com" &&
    !host.endsWith(".youtube.com") &&
    !host.endsWith(".youtube-nocookie.com")
  ) {
    return null;
  }

  let id: string | undefined;
  if (host === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0];
  } else {
    id =
      url.searchParams.get("v") ||
      url.pathname.match(/\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/)?.[1];
  }
  if (!id || !YT_ID.test(id)) return null;
  return { provider: "youtube", id, sourceUrl: `https://youtu.be/${id}` };
}

function parseVimeo(url: URL): ParsedVideo | null {
  const host = hostname(url);
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;

  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | undefined;
  let pathHash: string | undefined;
  for (let i = 0; i < parts.length; i++) {
    if (DIGITS.test(parts[i])) {
      id = parts[i];
      const next = parts[i + 1];
      if (next && !DIGITS.test(next) && /^[a-zA-Z0-9]+$/.test(next)) {
        pathHash = next;
      }
      break;
    }
  }
  if (!id) return null;
  const privacyHash = url.searchParams.get("h") || pathHash;
  const sourceUrl = privacyHash
    ? `https://vimeo.com/${id}/${privacyHash}`
    : `https://vimeo.com/${id}`;
  return { provider: "vimeo", id, privacyHash: privacyHash || undefined, sourceUrl };
}

function parseX(url: URL): ParsedVideo | null {
  const host = hostname(url);
  if (host !== "x.com" && host !== "twitter.com" && host !== "t.co") return null;
  const m = url.pathname.match(/\/status(?:es)?\/(\d+)/);
  if (!m) return null;
  return {
    provider: "x",
    id: m[1],
    sourceUrl: `https://x.com/i/status/${m[1]}`,
  };
}

export function parseVideoUrl(input: string): ParsedVideo | null {
  const value = (input ?? "").trim();
  if (!value) return null;

  // Existing rows and the admin field may hold a bare 11-character YouTube ID.
  if (YT_ID.test(value)) {
    return { provider: "youtube", id: value, sourceUrl: `https://youtu.be/${value}` };
  }

  const url = asUrl(value);
  if (!url) return null;
  return parseYouTube(url) || parseVimeo(url) || parseX(url);
}

/** Reconstruct a pasteable URL from a stored motion-project row. */
export function formatVideoInput(row: {
  provider?: string | null;
  youtube_id?: string | null;
  privacy_hash?: string | null;
  source_url?: string | null;
}): string {
  if (row.source_url?.trim()) return row.source_url.trim();
  const id = (row.youtube_id ?? "").trim();
  if (!id) return "";
  const provider = (row.provider ?? "youtube") as VideoProvider;
  if (provider === "vimeo") {
    return row.privacy_hash ? `https://vimeo.com/${id}/${row.privacy_hash}` : `https://vimeo.com/${id}`;
  }
  if (provider === "x") return `https://x.com/i/status/${id}`;
  return `https://youtu.be/${id}`;
}

export function youTubeThumb(id: string): string {
  return `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
}

export function youTubeThumbFallback(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function vimeoEmbedSrc(id: string, privacyHash?: string): string {
  const base = `https://player.vimeo.com/video/${id}`;
  return privacyHash ? `${base}?h=${encodeURIComponent(privacyHash)}` : base;
}

export function youtubeEmbedSrc(id: string): string {
  return `https://www.youtube.com/embed/${id}`;
}

/** @deprecated Prefer parseVideoUrl. Kept for existing imports. */
export function parseYouTubeId(input: string): string | null {
  const parsed = parseVideoUrl(input);
  return parsed?.provider === "youtube" ? parsed.id : null;
}

/** Shape a motion-project row into embed props, defaulting a missing provider to YouTube. */
export function videoFromProject(p: {
  youtube_id: string;
  provider?: string | null;
  privacy_hash?: string | null;
  source_url?: string | null;
  title: string;
}) {
  const provider: VideoProvider =
    p.provider === "vimeo" || p.provider === "x" ? p.provider : "youtube";
  return {
    provider,
    id: p.youtube_id,
    privacyHash: p.privacy_hash,
    sourceUrl: p.source_url,
    title: p.title,
  };
}

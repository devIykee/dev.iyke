import { NextResponse } from "next/server";
import { requireAdmin, readJson, parseTags } from "@/lib/admin-api";
import { parseVideoUrl, youTubeThumb, type ParsedVideo } from "@/lib/video";
import { revalidatePath } from "next/cache";

const TABLE = "motion_projects";
const X_COVER = "/video-covers/x.svg";

type Body = {
  id?: string;
  title?: string;
  description?: string;
  video?: string;
  youtube?: string; // legacy field name from the admin form
  thumbnail_url?: string;
  tags?: string;
};

function revalidateMotion() {
  revalidatePath("/motion");
  revalidatePath("/motion/work");
}

async function fetchVimeoThumbnail(sourceUrl: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(sourceUrl)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { thumbnail_url?: unknown };
    return typeof data.thumbnail_url === "string" ? data.thumbnail_url : null;
  } catch {
    return null;
  }
}

async function resolveThumbnail(parsed: ParsedVideo, provided?: string): Promise<string | null> {
  const given = provided?.trim();
  if (given) return given;
  if (parsed.provider === "youtube") return youTubeThumb(parsed.id);
  if (parsed.provider === "vimeo") return (await fetchVimeoThumbnail(parsed.sourceUrl)) ?? null;
  return X_COVER;
}

function parsedFrom(body: Body): ParsedVideo | null {
  return parseVideoUrl(body.video ?? body.youtube ?? "");
}

const URL_ERROR =
  "Paste a YouTube, Vimeo or X (Twitter) URL, or an 11-character YouTube video ID.";

export async function GET() {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const { data, error } = await guard.client
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<Body>(req);
  if (!body?.title?.trim()) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }
  const parsed = parsedFrom(body);
  if (!parsed) {
    return NextResponse.json({ error: URL_ERROR }, { status: 400 });
  }
  const thumbnail_url = await resolveThumbnail(parsed, body.thumbnail_url);
  const { data, error } = await guard.client
    .from(TABLE)
    .insert({
      title: body.title.trim(),
      description: body.description?.trim() ?? "",
      youtube_id: parsed.id,
      provider: parsed.provider,
      privacy_hash: parsed.privacyHash ?? null,
      source_url: parsed.sourceUrl,
      thumbnail_url,
      tags: parseTags(body.tags),
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateMotion();
  return NextResponse.json({ data }, { status: 201 });
}

export async function PUT(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<Body>(req);
  if (!body?.id) {
    return NextResponse.json({ error: "id is required." }, { status: 400 });
  }
  const parsed = parsedFrom(body);
  if (!parsed) {
    return NextResponse.json({ error: URL_ERROR }, { status: 400 });
  }
  const thumbnail_url = await resolveThumbnail(parsed, body.thumbnail_url);
  const { data, error } = await guard.client
    .from(TABLE)
    .update({
      title: body.title?.trim(),
      description: body.description?.trim() ?? "",
      youtube_id: parsed.id,
      provider: parsed.provider,
      privacy_hash: parsed.privacyHash ?? null,
      source_url: parsed.sourceUrl,
      thumbnail_url,
      tags: parseTags(body.tags),
    })
    .eq("id", body.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateMotion();
  return NextResponse.json({ data });
}

export async function DELETE(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });
  const { error } = await guard.client.from(TABLE).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateMotion();
  return NextResponse.json({ ok: true });
}

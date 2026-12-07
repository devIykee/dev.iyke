import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin, readJson } from "@/lib/admin-api";
import { revalidatePath } from "next/cache";
import { COLLAB_SECTIONS, parseChoice } from "@/lib/categories";

const TABLE = "collaborations";

type CollabBody = {
  id?: string;
  org?: string;
  role?: string;
  logo_url?: string;
  link_url?: string;
  category?: string;
  details?: string;
  about_company?: string;
  about_project?: string;
  what_i_did?: string;
  personal_take?: string;
  section?: string;
};

/** Optional long-text field: trimmed, empty becomes null, absent is left alone. */
function longText(v: unknown): string | null | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== "string") return null;
  return v.trim() || null;
}

/** Write-up fields + section, only the keys the form actually sent. */
function writeupFields(body: CollabBody): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  for (const k of ["details", "about_company", "about_project", "what_i_did", "personal_take"] as const) {
    const v = longText(body[k]);
    if (v !== undefined) out[k] = v;
  }
  const section = parseChoice(body.section, COLLAB_SECTIONS);
  if (section === "invalid") return { error: "Section must be dev, community, security, motion or writing." };
  if (section) out.section = section;
  return out;
}

function revalidateCollabPages() {
  revalidatePath("/");
  revalidatePath("/security-research");
}

export async function GET() {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const { data, error } = await guard.client
    .from(TABLE)
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

async function nextOrder(client: SupabaseClient) {
  const { data } = await client
    .from(TABLE)
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.sort_order ?? -1) + 1;
}

export async function POST(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<CollabBody>(req);
  if (!body?.org?.trim()) {
    return NextResponse.json({ error: "Organization is required." }, { status: 400 });
  }
  const extra = writeupFields(body);
  if ("error" in extra) return NextResponse.json({ error: extra.error }, { status: 400 });
  const sort_order = await nextOrder(guard.client);
  const { data, error } = await guard.client
    .from(TABLE)
    .insert({
      org: body.org.trim(),
      role: body.role?.trim() ?? "",
      logo_url: body.logo_url?.trim() || null,
      link_url: body.link_url?.trim() || null,
      category: body.category?.trim() || null,
      ...extra,
      sort_order,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateCollabPages();
  return NextResponse.json({ data }, { status: 201 });
}

export async function PUT(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<CollabBody>(req);
  if (!body?.id) {
    return NextResponse.json({ error: "id is required." }, { status: 400 });
  }
  const extra = writeupFields(body);
  if ("error" in extra) return NextResponse.json({ error: extra.error }, { status: 400 });
  const { data, error } = await guard.client
    .from(TABLE)
    .update({
      org: body.org?.trim(),
      role: body.role?.trim() ?? "",
      logo_url: body.logo_url?.trim() || null,
      link_url: body.link_url?.trim() || null,
      category: body.category?.trim() || null,
      ...extra,
    })
    .eq("id", body.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateCollabPages();
  return NextResponse.json({ data });
}

// PATCH — reorder. Body: { order: string[] } (ids in desired order).
export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<{ order?: string[] }>(req);
  if (!Array.isArray(body?.order)) {
    return NextResponse.json({ error: "order[] is required." }, { status: 400 });
  }
  const results = await Promise.all(
    body.order.map((id, index) =>
      guard.client.from(TABLE).update({ sort_order: index }).eq("id", id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    return NextResponse.json({ error: failed.error.message }, { status: 500 });
  }
  revalidateCollabPages();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });
  const { error } = await guard.client.from(TABLE).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateCollabPages();
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { requireAdmin, readJson } from "@/lib/admin-api";
import { revalidatePath } from "next/cache";
import type { Persona } from "@/lib/types";

const TABLE = "persona_settings";
const PERSONAS: Persona[] = ["developer", "motion", "writer"];

const NAME_MAX = 40;
const TITLE_MAX = 80;
const LINE_MAX = 500;

function revalidateAll() {
  // Display names appear in the nav on every public page, so layout-level
  // revalidation is required. Explicit paths cover pages that also render
  // the intro or a "Back to <name>" link.
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/security-research");
  revalidatePath("/motion");
  revalidatePath("/motion/work");
  revalidatePath("/writer");
  revalidatePath("/writer/articles");
  revalidatePath("/tags", "layout");
}

export async function GET() {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const { data, error } = await guard.client.from(TABLE).select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

export async function PUT(req: Request) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await readJson<{
    persona?: string;
    show_hero?: unknown;
    display_name?: unknown;
    intro_title?: unknown;
    intro_line?: unknown;
  }>(req);

  const persona = String(body?.persona ?? "") as Persona;
  if (!PERSONAS.includes(persona)) {
    return NextResponse.json({ error: "Invalid persona." }, { status: 400 });
  }

  const display_name = String(body?.display_name ?? "").trim();
  if (!display_name) {
    return NextResponse.json({ error: "Display name is required." }, { status: 400 });
  }
  if (display_name.length > NAME_MAX) {
    return NextResponse.json(
      { error: `Display name must be ${NAME_MAX} characters or fewer.` },
      { status: 400 }
    );
  }

  const intro_title = String(body?.intro_title ?? "").trim();
  if (intro_title.length > TITLE_MAX) {
    return NextResponse.json(
      { error: `Intro title must be ${TITLE_MAX} characters or fewer.` },
      { status: 400 }
    );
  }

  const intro_line = String(body?.intro_line ?? "").trim();
  if (intro_line.length > LINE_MAX) {
    return NextResponse.json(
      { error: `Intro line must be ${LINE_MAX} characters or fewer.` },
      { status: 400 }
    );
  }

  if (typeof body?.show_hero !== "boolean") {
    return NextResponse.json({ error: "Show hero must be true or false." }, { status: 400 });
  }

  const { data, error } = await guard.client
    .from(TABLE)
    .upsert({
      persona,
      show_hero: body.show_hero,
      display_name,
      intro_title,
      intro_line,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  revalidateAll();
  return NextResponse.json({ data });
}

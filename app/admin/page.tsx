import type { Metadata } from "next";
import { isAuthenticated } from "@/lib/auth";
import { getServiceClient, getAnonClient, isSupabaseConfigured } from "@/lib/supabase";
import { getAllHeroImages } from "@/lib/hero";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";
import type {
  DevProject,
  MotionProject,
  WriterPost,
  ToolkitItem,
  Collaboration,
  HeroTag,
  TagShowcase,
  PersonaSettings,
} from "@/lib/types";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

// Always render fresh; never cache the admin view.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authed = await isAuthenticated();

  if (!authed) {
    const configured = Boolean(
      process.env.ADMIN_PASSCODE && process.env.ADMIN_SESSION_SECRET
    );
    return <AdminLogin configured={configured} />;
  }

  // Authenticated: load current content with the service client for the dashboard.
  // Local development without a service-role key can still render the
  // dashboard read-only through the public (RLS read) anon client. Production
  // always uses the service client; writes go through /api/admin, which
  // requires the service role regardless.
  const serviceClient = getServiceClient();
  const client =
    serviceClient ?? (process.env.NODE_ENV !== "production" ? getAnonClient() : null);
  let dev: DevProject[] = [];
  let motion: MotionProject[] = [];
  let writer: WriterPost[] = [];
  let toolkit: ToolkitItem[] = [];
  let collaborations: Collaboration[] = [];
  let heroTags: HeroTag[] = [];
  let tagShowcases: TagShowcase[] = [];
  let personaSettings: PersonaSettings[] = [];

  if (client) {
    const [d, m, w, t, c, ht, ts, ps] = await Promise.all([
      client.from("dev_projects").select("*").order("created_at", { ascending: false }),
      client.from("motion_projects").select("*").order("created_at", { ascending: false }),
      client.from("writer_posts").select("*").order("date", { ascending: false }),
      client.from("toolkit_items").select("*").order("sort_order", { ascending: true }),
      client.from("collaborations").select("*").order("sort_order", { ascending: true }),
      client
        .from("hero_tags")
        .select("*")
        .order("persona", { ascending: true })
        .order("sort_order", { ascending: true }),
      client.from("tag_showcases").select("*"),
      client.from("persona_settings").select("*"),
    ]);
    dev = (d.data as DevProject[]) ?? [];
    motion = (m.data as MotionProject[]) ?? [];
    writer = (w.data as WriterPost[]) ?? [];
    toolkit = (t.data as ToolkitItem[]) ?? [];
    collaborations = (c.data as Collaboration[]) ?? [];
    heroTags = (ht.data as HeroTag[]) ?? [];
    tagShowcases = (ts.data as TagShowcase[]) ?? [];
    personaSettings = (ps.data as PersonaSettings[]) ?? [];
  }

  const heroes = await getAllHeroImages();

  return (
    <AdminDashboard
      supabaseReady={isSupabaseConfigured() && Boolean(serviceClient)}
      initialDev={dev}
      initialMotion={motion}
      initialWriter={writer}
      initialToolkit={toolkit}
      initialCollaborations={collaborations}
      initialHeroes={heroes}
      initialTags={heroTags}
      initialShowcases={tagShowcases}
      initialSettings={personaSettings}
    />
  );
}

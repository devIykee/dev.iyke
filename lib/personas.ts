import type { Persona, PersonaSettings } from "./types";

export interface NavSection {
  label: string;
  href: string; // in-page anchor
  /** Hidden from the pill navbar on mobile (still shown on desktop). */
  desktopOnly?: boolean;
}

export interface PersonaConfig {
  id: Persona;
  /** Label shown in the drawer switcher. */
  name: string;
  /** Route path. */
  path: string;
  /** H2 suffix line under the constant "Hello, I'm Iyke" H1. */
  tagline: string;
  /** Bottom pill navbar section links (exact established copy). */
  sections: NavSection[];
  /** Material Symbols icon name for the drawer entry. */
  icon: string;
}

// Exact copy locked from the approved reference — do not invent new labels.
export const PERSONAS: Record<Persona, PersonaConfig> = {
  motion: {
    id: "motion",
    name: "Motion",
    path: "/motion",
    tagline: "...I design motion that guides attention.",
    icon: "movie_filter",
    sections: [
      { label: "Reel", href: "#reel" },
      { label: "Case Studies", href: "#case-studies" },
      { label: "Behind the Scenes", href: "#behind-the-scenes", desktopOnly: true },
      { label: "Contact", href: "#contact" },
    ],
  },
  developer: {
    id: "developer",
    name: "Developer",
    path: "/",
    tagline: "...I ship production Solana programs in Rust, and I build the full-stack apps around them.",
    icon: "code",
    sections: [
      { label: "Projects", href: "#projects" },
      { label: "Toolkit", href: "#toolkit", desktopOnly: true },
      { label: "Collaborations", href: "#collaborations" },
      { label: "Contact", href: "#contact" },
    ],
  },
  writer: {
    id: "writer",
    name: "Writer",
    path: "/writer",
    tagline: "...I write to explain, not to impress.",
    icon: "edit_note",
    sections: [
      { label: "Articles", href: "#articles" },
      { label: "Case Studies", href: "#case-studies" },
      { label: "Publications", href: "#publications", desktopOnly: true },
      { label: "Contact", href: "#contact" },
    ],
  },
};

export const PERSONA_ORDER: Persona[] = ["motion", "developer", "writer"];

/** Fallback display settings when Supabase is unset or the query fails. */
export const DEFAULT_PERSONA_SETTINGS: Record<Persona, PersonaSettings> = {
  developer: {
    persona: "developer",
    show_hero: true,
    display_name: "Developer",
    intro_title: "Developer",
    intro_line: "",
  },
  motion: {
    persona: "motion",
    show_hero: false,
    display_name: "Motion",
    intro_title: "Motion",
    intro_line:
      "Demo videos of products I built for hackathons: Covenant on Stacks, Skimflow on Arc, and TradeGuard on Binance Agent OS.",
  },
  writer: {
    persona: "writer",
    show_hero: false,
    display_name: "Writer",
    intro_title: "Writer",
    intro_line:
      "I write about security research: bugs I found, how I rated them, and tools I have built. Every piece says what I tested and where the claim stops.",
  },
};

export function siteTitleFrom(
  settings: Record<Persona, PersonaSettings>
): string {
  return `Iyke: ${settings.developer.display_name} · ${settings.motion.display_name} · ${settings.writer.display_name}`;
}

export function displayNamesFrom(
  settings: Record<Persona, PersonaSettings>
): Record<Persona, string> {
  return {
    developer: settings.developer.display_name,
    motion: settings.motion.display_name,
    writer: settings.writer.display_name,
  };
}

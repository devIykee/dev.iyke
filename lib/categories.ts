/**
 * Explicit sections for projects and collaborations (migration 010). Public
 * pages route on these columns, never on tags.
 *   dev_projects.category  dev | security | motion | writing
 *   collaborations.section dev | security | community | motion | writing
 */
export const PROJECT_CATEGORIES = ["dev", "security", "motion", "writing"] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const COLLAB_SECTIONS = ["dev", "security", "community", "motion", "writing"] as const;
export type CollabSection = (typeof COLLAB_SECTIONS)[number];

export const PROJECT_CATEGORY_OPTIONS: { value: ProjectCategory; label: string }[] = [
  { value: "dev", label: "Dev — built or coded (homepage, /projects)" },
  { value: "security", label: "Security — bug hunt, disclosure or audit (/security-research)" },
  { value: "motion", label: "Motion" },
  { value: "writing", label: "Writing" },
];

export const COLLAB_SECTION_OPTIONS: { value: CollabSection; label: string }[] = [
  { value: "dev", label: "Dev — client, hackathon or build work (homepage)" },
  { value: "community", label: "Community — clubs and contests (homepage)" },
  { value: "security", label: "Security — bounty, disclosure or audit (/security-research)" },
  { value: "motion", label: "Motion" },
  { value: "writing", label: "Writing" },
];

export const CATEGORY_LABEL: Record<string, string> = {
  dev: "Dev",
  security: "Security",
  community: "Community",
  motion: "Motion",
  writing: "Writing",
};

/** Returns a valid category, "invalid", or undefined when not sent. */
export function parseChoice<T extends string>(
  input: unknown,
  allowed: readonly T[]
): T | "invalid" | undefined {
  if (input === undefined || input === null || input === "") return undefined;
  if (typeof input !== "string") return "invalid";
  const v = input.trim().toLowerCase();
  return (allowed as readonly string[]).includes(v) ? (v as T) : "invalid";
}

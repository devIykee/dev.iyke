/**
 * Finding severities for dev_projects.severity. These are exactly the values
 * app/security-research/page.tsx groups by; anything else renders under
 * "Tooling" there, so the admin only offers these.
 */
export const SEVERITIES = ["High", "Medium", "Trust", "Tooling"] as const;
export type SeverityValue = (typeof SEVERITIES)[number];

export const SEVERITY_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Not set (shows under Tooling)" },
  { value: "High", label: "High" },
  { value: "Medium", label: "Medium" },
  { value: "Trust", label: "Trust model" },
  { value: "Tooling", label: "Tooling" },
];

/**
 * Normalises a severity value from the admin form.
 *  - undefined -> field was not sent, leave the column untouched
 *  - null      -> clear it
 *  - string    -> one of SEVERITIES
 *  - "invalid" -> not an accepted value
 */
export function parseSeverity(input: unknown): string | null | undefined | "invalid" {
  if (input === undefined) return undefined;
  if (input === null) return null;
  if (typeof input !== "string") return "invalid";
  const v = input.trim();
  if (!v) return null;
  return (SEVERITIES as readonly string[]).includes(v) ? v : "invalid";
}

/** True when a Postgres/PostgREST error means the severity column is absent. */
export function isMissingSeverityColumn(err: { code?: string; message?: string }): boolean {
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    /column .*severity.* does not exist/i.test(err.message ?? "") ||
    /'severity' column/i.test(err.message ?? "")
  );
}

import PersonaChrome from "./PersonaChrome";
import { getAllPersonaSettings } from "@/lib/data";
import { displayNamesFrom } from "@/lib/personas";
import type { NavSection } from "@/lib/personas";
import type { Persona } from "@/lib/types";

/**
 * Server wrapper around the client chrome. Loads the public display names so
 * the persona switcher (and any caller) stays in sync with admin edits.
 */
export default async function PersonaNav({
  persona,
  sections,
}: {
  persona: Persona;
  sections?: NavSection[];
}) {
  const settings = await getAllPersonaSettings();
  return (
    <PersonaChrome
      persona={persona}
      sections={sections}
      displayNames={displayNamesFrom(settings)}
    />
  );
}

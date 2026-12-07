import type { Persona } from "@/lib/types";

/**
 * Slim page intro used when a persona's full hero is turned off. Title, a
 * short line, and an optional real count (e.g. "7 articles"). Tight top
 * padding so the content starts near the top, below the fixed theme toggle.
 */
export default function SectionIntro({
  persona,
  title,
  line,
  countLabel,
}: {
  persona: Persona;
  title: string;
  line: string;
  countLabel?: string;
}) {
  const writer = persona === "writer";
  const frame = writer
    ? "mx-auto max-w-reading px-6 pt-24 md:pt-28"
    : "mx-auto max-w-bento px-4 pt-24 md:px-margin md:pt-28";
  const heading = writer
    ? "font-serif text-4xl font-bold leading-tight sm:text-5xl"
    : "text-4xl font-black tracking-tight sm:text-5xl";
  const body = writer
    ? "text-lg leading-relaxed"
    : "text-base leading-relaxed sm:text-lg";

  return (
    <header className={frame}>
      {countLabel ? (
        <p className="m-0 text-label uppercase tracking-wider text-muted">
          {countLabel}
        </p>
      ) : null}
      <h1 className={`m-0 text-ink ${heading} ${countLabel ? "mt-3" : ""}`}>
        {title}
      </h1>
      {line ? (
        <p className={`m-0 mt-4 max-w-xl text-muted ${body}`}>{line}</p>
      ) : null}
    </header>
  );
}

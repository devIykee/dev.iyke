"use client";

import { useMemo } from "react";
import VideoEmbed from "@/app/components/VideoEmbed";
import { parseVideoUrl } from "@/lib/video";

export default function VideoField({
  id,
  value,
  onChange,
  placeholder,
  inputClass,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputClass: string;
}) {
  const parsed = useMemo(() => parseVideoUrl(value), [value]);
  const providerLabel =
    parsed?.provider === "vimeo" ? "Vimeo" : parsed?.provider === "x" ? "X" : parsed ? "YouTube" : null;

  return (
    <div className="flex flex-col gap-3">
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        autoComplete="off"
      />
      {value.trim() && !parsed ? (
        <span className="text-[12px] text-red-600 [[data-theme=dark]_&]:text-red-400">
          Not a recognised YouTube, Vimeo or X URL.
        </span>
      ) : null}
      {parsed ? (
        <div className="overflow-hidden rounded-lg border border-border bg-base">
          <p className="m-0 border-b border-border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {providerLabel} preview
          </p>
          <VideoEmbed
            provider={parsed.provider}
            id={parsed.id}
            privacyHash={parsed.privacyHash}
            sourceUrl={parsed.sourceUrl}
            title={`${providerLabel} preview`}
          />
        </div>
      ) : null}
    </div>
  );
}

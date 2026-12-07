"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { METHODOLOGY } from "@/lib/security-methodology";

const INTERVAL_MS = 2800;
const PITCH = 84;
const VISIBLE = 2;

function circularOffset(index: number, active: number, count: number): number {
  let delta = ((index - active) % count) + count;
  delta %= count;
  if (delta > count / 2) delta -= count;
  return delta;
}

function firstSentence(body: string): string {
  const match = body.match(/^.+?[.](?=\s|$)/);
  return (match ? match[0] : body).trim();
}

export default function HowIWorkWheel() {
  const steps = METHODOLOGY;
  const count = steps.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const lastOffsets = useRef(steps.map((_, i) => circularOffset(i, 0, count)));

  useLayoutEffect(() => {
    lastOffsets.current = steps.map((_, i) => circularOffset(i, active, count));
  }, [active, count, steps]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches || paused) return;
    const id = window.setInterval(() => {
      setActive((current) => (current + 1) % count);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, count]);

  function goTo(index: number) {
    setActive(((index % count) + count) % count);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      goTo(active + 1);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(active - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(count - 1);
    }
  }

  function pauseIfLeaving(event: FocusEvent<HTMLElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setPaused(false);
  }

  const current = steps[active];

  return (
    <div
      className="mx-auto flex w-full max-w-md flex-col items-center text-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={pauseIfLeaving}
    >
      <h2 className="m-0 text-sm font-bold uppercase tracking-widest text-ink">
        <span className="mr-2 text-accent">//</span> How I work
      </h2>
      <p className="m-0 mt-3 text-sm text-muted">The steps I run on every hunt.</p>

      {/* Static list for reduced motion: all titles, no rotation. */}
      <ol className="m-0 mt-5 hidden w-full list-none p-0 motion-reduce:block">
        {steps.map((step) => (
          <li
            key={step.step}
            className="flex items-baseline justify-center gap-3 border-t border-border py-2 first:border-t-0 first:pt-0 last:pb-0"
          >
            <span className="text-sm font-bold tabular-nums text-accent">
              {step.step}
            </span>
            <span className="text-sm leading-relaxed text-ink">{step.title}</span>
          </li>
        ))}
      </ol>

      <div className="mt-1 w-full motion-reduce:hidden">
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={`How I work, step ${current.step} of ${steps[count - 1].step}: ${current.title}`}
          data-active-step={current.step}
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="how-i-work-window relative mt-4 h-[280px] w-full cursor-default overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-accent lg:h-[320px]"
          style={{ perspective: "900px" }}
        >
          {steps.map((step, index) => {
            const offset = circularOffset(index, active, count);
            const previous = lastOffsets.current[index] ?? offset;
            const jumped = Math.abs(offset - previous) > VISIBLE;
            const hidden = Math.abs(offset) > VISIBLE;
            const isActive = offset === 0;
            const scale = isActive ? 1 : Math.abs(offset) === 1 ? 0.9 : 0.8;
            const opacity = hidden ? 0 : isActive ? 1 : Math.abs(offset) === 1 ? 0.55 : 0.22;
            return (
              <button
                key={step.step}
                type="button"
                tabIndex={-1}
                aria-hidden={hidden || !isActive}
                aria-current={isActive ? "true" : undefined}
                disabled={hidden}
                onClick={() => goTo(index)}
                className="absolute left-0 right-0 mx-auto flex w-full flex-col items-center justify-center px-4 text-center"
                style={{
                  top: "50%",
                  height: 84,
                  transform: `translateY(calc(-50% + ${offset * PITCH}px)) scale(${scale}) rotateX(${offset * -11}deg)`,
                  opacity,
                  zIndex: 10 - Math.abs(offset),
                  pointerEvents: hidden ? "none" : "auto",
                  transformOrigin: "center center",
                  transition: jumped
                    ? "none"
                    : "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease, height 500ms ease",
                }}
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
                  {isActive ? `${step.step} / ${steps[count - 1].step}` : step.step}
                </span>
                <span
                  className={`mt-1 font-bold leading-snug text-ink ${
                    isActive ? "text-lg lg:text-xl" : "text-sm lg:text-base"
                  }`}
                >
                  {step.title}
                </span>
                {isActive ? (
                  <span className="mt-1.5 line-clamp-2 max-w-sm text-pretty text-[13px] leading-relaxed text-muted sm:text-sm">
                    {firstSentence(step.body)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex w-full flex-col gap-2">
          <div
            className="h-px w-full overflow-hidden bg-border"
            aria-hidden="true"
          >
            <div
              key={active}
              className={`how-i-work-progress h-full bg-accent ${paused ? "is-paused" : ""}`}
            />
          </div>
          <div className="flex items-center justify-center gap-2" role="group" aria-label="How I work steps">
            {steps.map((step, index) => (
              <button
                key={step.step}
                type="button"
aria-label={`Step ${step.step}, ${step.title}`}
                onClick={() => goTo(index)}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-base ${
                  index === active ? "w-5 bg-accent" : "w-1.5 bg-border hover:bg-muted"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

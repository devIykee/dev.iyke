"use client";

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import { METHODOLOGY } from "@/lib/security-methodology";

const HALF_PERIOD_MS = 3000;
const AMPLITUDE_DEG = 10;
const CROSSFADE_MS = 280;

function firstSentence(body: string): string {
  const match = body.match(/^.+?[.](?=\s|$)/);
  return (match ? match[0] : body).trim();
}

function angleAt(elapsedMs: number): number {
  return -AMPLITUDE_DEG * Math.cos((Math.PI * elapsedMs) / HALF_PERIOD_MS);
}

export default function HowIWorkWheel() {
  const steps = METHODOLOGY;
  const count = steps.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [angle, setAngle] = useState(-AMPLITUDE_DEG);
  const [fading, setFading] = useState(false);
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const prevAngleRef = useRef(-AMPLITUDE_DEG);
  const skipCrossRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const activeRef = useRef(0);
  activeRef.current = active;

  function goTo(index: number, { fromSwing = false }: { fromSwing?: boolean } = {}) {
    const next = ((index % count) + count) % count;
    if (next === activeRef.current) return;
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    setFading(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setActive(next);
      setFading(false);
      fadeTimerRef.current = null;
    }, CROSSFADE_MS);
    if (!fromSwing) skipCrossRef.current = true;
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(media.matches);
      if (media.matches) setAngle(0);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // Reduced motion: no swing, just a crossfade every half-period.
  useEffect(() => {
    if (!reduced || paused) return;
    const id = window.setInterval(() => goTo(activeRef.current + 1, { fromSwing: true }), HALF_PERIOD_MS);
    return () => window.clearInterval(id);
  }, [reduced, paused, count]);

  // Cosine pendulum: slow at the extremes, fastest through center.
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const tick = (now: number) => {
      if (lastTsRef.current == null) lastTsRef.current = now;
      if (!paused) {
        elapsedRef.current += now - lastTsRef.current;
        const nextAngle = angleAt(elapsedRef.current);
        const prev = prevAngleRef.current;
        const crossed =
          (prev <= 0 && nextAngle > 0) || (prev >= 0 && nextAngle < 0);
        if (crossed) {
          if (skipCrossRef.current) skipCrossRef.current = false;
          else goTo(activeRef.current + 1, { fromSwing: true });
        }
        prevAngleRef.current = nextAngle;
        setAngle(nextAngle);
      }
      lastTsRef.current = now;
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [reduced, paused, count]);

  useEffect(() => () => {
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
  }, []);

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

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || event.pointerType === "pen") setPaused(true);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || event.pointerType === "pen") setPaused(false);
  }

  const current = steps[active];

  return (
    <div
      className="mx-auto flex w-full flex-col items-center text-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={pauseIfLeaving}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <h2 className="m-0 text-sm font-bold uppercase tracking-widest text-ink">
        <span className="mr-2 text-accent">//</span> How I work
      </h2>
      <p className="m-0 mt-3 text-sm text-muted">The steps I run on every hunt.</p>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={`How I work, step ${current.step} of ${steps[count - 1].step}: ${current.title}`}
        data-active-step={current.step}
        data-angle={angle.toFixed(1)}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="mt-6 w-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <div
          className="mx-auto flex w-full flex-col items-center"
          style={{
            transformOrigin: "50% 5px",
            transform: reduced ? undefined : `rotate(${angle}deg)`,
            willChange: reduced ? undefined : "transform",
          }}
        >
          <span
            className="relative z-10 block h-2.5 w-2.5 rounded-full bg-accent"
            aria-hidden="true"
          />
          <span
            className="-mt-0.5 block h-14 w-px bg-ink/35"
            aria-hidden="true"
          />
          <article className="w-[88%] rounded-2xl border border-border bg-surface px-5 py-5 sm:px-6">
            <div
              className="flex min-h-[7.5rem] flex-col items-center justify-center transition-opacity"
              style={{
                opacity: fading ? 0 : 1,
                transitionDuration: `${CROSSFADE_MS}ms`,
              }}
            >
              <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
                {current.step} / {steps[count - 1].step}
              </p>
              <h3 className="m-0 mt-2 text-lg font-bold leading-snug text-ink lg:text-xl">
                {current.title}
              </h3>
              <p className="m-0 mt-2 line-clamp-2 max-w-prose text-pretty text-sm leading-relaxed text-muted">
                {firstSentence(current.body)}
              </p>
            </div>
          </article>
        </div>
      </div>

      <div
        className="mt-5 flex w-full items-center justify-center gap-2"
        role="group"
        aria-label="How I work steps"
      >
        {steps.map((step, index) => (
          <button
            key={step.step}
            type="button"
            aria-label={`Step ${step.step}, ${step.title}`}
            aria-current={index === active ? "true" : undefined}
            onClick={() => goTo(index)}
            className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-base ${
              index === active ? "w-5 bg-accent" : "w-1.5 bg-border hover:bg-muted"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import HalftoneWipe from "@/components/portfolio/HalftoneWipe";
import ProjectGallery from "@/components/portfolio/ProjectGallery";
import Timeline from "@/components/portfolio/Timeline";
import { contacts, profile, stages } from "@/data/portfolio";

const Scene3D = lazy(() => import("@/components/portfolio/Scene3D"));
const GlassShatterTransition = lazy(
  () => import("@/components/portfolio/GlassShatterTransition"),
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${profile.name} — ${profile.role}` },
      {
        name: "description",
        content: `${profile.name} is a ${profile.role.toLowerCase()}. ${profile.intro}`,
      },
      { property: "og:title", content: `${profile.name} — ${profile.role}` },
      {
        property: "og:description",
        content: `${profile.headline} A swipeable timeline of the projects I have built.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const LAST = stages.length - 1;

function Index() {
  const hydrated = useHydrated();
  const [index, setIndex] = useState(0);
  const lockRef = useRef(0);

  const stage = stages[index] ?? stages[0]!;
  const next = stages[index + 1];

  const goTo = useCallback((i: number) => {
    setIndex(Math.min(LAST, Math.max(0, i)));
  }, []);

  const bump = useCallback((dir: number) => {
    const now = Date.now();
    if (now - lockRef.current < 700) return;
    lockRef.current = now;
    setIndex((p) => Math.min(LAST, Math.max(0, p + dir)));
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 14) bump(e.deltaY > 0 ? 1 : -1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") bump(1);
      if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") bump(-1);
    };

    let startY = 0;
    const onTouchStart = (e: TouchEvent) => {
      startY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const endY = e.changedTouches[0]?.clientY ?? startY;
      if (startY - endY > 48) bump(1);
      else if (endY - startY > 48) bump(-1);
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [bump]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <div className="fixed inset-0 z-0">
        {hydrated && (
          <Suspense fallback={null}>
            <Scene3D stage={stage} stageIndex={index} stageCount={stages.length} />
          </Suspense>
        )}
      </div>

      <div aria-hidden="true" className="halftone-strip pointer-events-none fixed inset-y-0 left-0 z-10 w-[26vw]" />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[52vh] bg-gradient-to-t from-background via-background/85 to-transparent"
      />

      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-4 font-mono text-xs sm:px-8 sm:py-5">
        <span className="tracking-tight text-foreground">{profile.name}</span>
        <nav className="flex items-center gap-4 sm:gap-7">
          {contacts.links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer noopener"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="pointer-events-none relative z-20 flex h-full flex-col justify-end px-5 pb-28 sm:px-8 sm:pb-36">
        <div key={stage.id} className="pointer-events-auto rise-in max-w-md">
          {stage.id === "hi" ? (
            <>
              <h1 className="font-display text-[1.35rem] leading-[1.12] tracking-tight sm:text-5xl">
                {profile.headline}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
                {profile.intro}
              </p>
              <button
                type="button"
                onClick={() => goTo(1)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-85 sm:mt-7"
              >
                Start at {stages[1]?.label} ↓
              </button>
              <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                or swipe up
              </p>
            </>
          ) : (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                {stage.period}
              </p>
              <h2 className="mt-2 font-display text-xl leading-tight tracking-tight sm:text-4xl">
                {stage.title}
              </h2>
              <p className="mt-1 font-mono text-xs text-muted-foreground">{stage.org}</p>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
                {stage.blurb}
              </p>
            </>
          )}

          {next && (
            <button
              type="button"
              onClick={() => bump(1)}
              className="mt-5 inline-flex items-center gap-2 font-mono text-xs text-foreground underline underline-offset-4 transition-opacity hover:opacity-70 sm:mt-7"
            >
              Next: {next.label} ↓
            </button>
          )}
        </div>
      </main>

      {stage.project && <ProjectGallery project={stage.project} title={stage.title} />}

      <HalftoneWipe trigger={stage.id} />
      {hydrated && (
        <Suspense fallback={null}>
          <GlassShatterTransition />
        </Suspense>
      )}

      <Timeline stages={stages} index={index} onSelect={goTo} />
    </div>
  );
}

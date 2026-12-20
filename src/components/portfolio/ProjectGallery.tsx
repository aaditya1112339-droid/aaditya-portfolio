import { useEffect, useState } from "react";

import type { Project } from "@/data/portfolio";

interface ProjectGalleryProps {
  project: Project;
  title: string;
}

export default function ProjectGallery({ project, title }: ProjectGalleryProps) {
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    setSelected(0);
  }, [project.url]);

  const active = project.shots[selected] ?? project.shots[0];
  if (!active) return null;

  return (
    <section
      aria-label={`${title} screenshots`}
      className="fixed inset-x-5 top-20 z-20 sm:inset-x-auto sm:right-8 sm:top-[12vh] sm:w-[47vw] sm:max-w-[640px] lg:right-[5vw]"
    >
      <div className="overflow-hidden rounded-lg border border-border/70 bg-background/75 shadow-2xl">
        <img
          key={active.src}
          src={active.src}
          alt={active.alt}
          className="rise-in aspect-[16/9] w-full object-cover"
          decoding="async"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex gap-2" aria-label={`Choose a ${title} screenshot`}>
          {project.shots.map((shot, shotIndex) => (
            <button
              key={shot.src}
              type="button"
              aria-label={`Show ${title} screenshot ${shotIndex + 1}`}
              aria-pressed={selected === shotIndex}
              onClick={() => setSelected(shotIndex)}
              className={`h-8 w-12 overflow-hidden rounded border transition-opacity hover:opacity-100 ${
                selected === shotIndex
                  ? "border-foreground opacity-100"
                  : "border-border opacity-45"
              }`}
            >
              <img
                src={shot.src}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>

        <a
          href={project.url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`Open the ${title} live site in a new tab`}
          className="shrink-0 font-mono text-[11px] text-foreground underline underline-offset-4 transition-opacity hover:opacity-70"
        >
          Visit live site ↗
        </a>
      </div>
    </section>
  );
}

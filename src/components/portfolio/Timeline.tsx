import { useCallback, useRef, useState } from "react";
import type { Stage } from "@/data/portfolio";

interface TimelineProps {
  stages: Stage[];
  index: number;
  onSelect: (index: number) => void;
}

export default function Timeline({ stages, index, onSelect }: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const last = Math.max(1, stages.length - 1);
  const pct = (i: number) => `${(i / last) * 100}%`;

  const pick = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      onSelect(Math.round(t * last));
    },
    [last, onSelect],
  );

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-5 pb-5 sm:px-8 sm:pb-7">
      <div
        ref={trackRef}
        role="slider"
        aria-label="Career timeline"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        tabIndex={0}
        className="relative h-8 cursor-ew-resize touch-none select-none"
        onPointerDown={(e) => {
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging) pick(e.clientX);
        }}
        onPointerUp={(e) => {
          setDragging(false);
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onSelect(Math.min(last, index + 1));
          if (e.key === "ArrowLeft") onSelect(Math.max(0, index - 1));
        }}
      >
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        {stages.map((s, i) => (
          <span
            key={s.id}
            className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/60"
            style={{ left: pct(i) }}
          />
        ))}
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow-[0_0_18px_rgba(255,255,255,0.45)] transition-[left] duration-500 ease-out"
          style={{ left: pct(index) }}
        />
      </div>

      <div className="mt-2 flex justify-between font-mono text-[10px] tracking-tight sm:text-[11px]">
        {stages.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(i)}
            className={
              i === index
                ? "text-foreground transition-colors"
                : "text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useRef } from "react";

/**
 * A sweeping field of white dots that wipes across the screen whenever the
 * career stage changes, echoing the screentone transitions in the reference.
 */
export default function HalftoneWipe({ trigger }: { trigger: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const start = performance.now();
    const duration = 820;
    let raf = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      ctx.clearRect(0, 0, w, h);

      const gap = 15;
      const wave = p * (w + 520) - 260;
      const fade = p < 0.5 ? 1 : Math.max(0, 1 - (p - 0.5) * 2);

      ctx.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const d = Math.max(0, 1 - Math.abs(x - wave) / 250);
          if (d <= 0.03) continue;
          const r = d * d * gap * 0.66;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [trigger]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}

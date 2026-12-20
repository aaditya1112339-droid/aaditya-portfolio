import { describe, expect, it } from "vitest";

import { createGlassCells } from "@/components/portfolio/glass-shatter-geometry";

describe("glass shatter geometry", () => {
  it("creates hundreds of finite, non-empty fragments across the viewport", () => {
    const cells = createGlassCells(12, 7, 42, 220);

    expect(cells.length).toBeGreaterThanOrEqual(200);
    for (const cell of cells) {
      expect(cell.polygon.length).toBeGreaterThanOrEqual(3);
      expect(cell.area).toBeGreaterThan(0);
      expect(Number.isFinite(cell.center.x)).toBe(true);
      expect(Number.isFinite(cell.center.y)).toBe(true);
      for (const point of cell.polygon) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
        expect(Math.abs(cell.center.x + point.x)).toBeLessThanOrEqual(6.0001);
        expect(Math.abs(cell.center.y + point.y)).toBeLessThanOrEqual(3.5001);
      }
    }
  });

  it("repeats the same crack pattern for a seed and changes it for a new stop", () => {
    const first = createGlassCells(8, 10, 123, 190);
    const repeated = createGlassCells(8, 10, 123, 190);
    const different = createGlassCells(8, 10, 124, 190);

    expect(first).toEqual(repeated);
    expect(first).not.toEqual(different);
  });

  it("returns no invalid geometry for an unusable viewport", () => {
    expect(createGlassCells(0, 10, 1)).toEqual([]);
    expect(createGlassCells(Number.NaN, 10, 1)).toEqual([]);
  });
});

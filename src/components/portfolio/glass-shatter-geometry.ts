export interface GlassPoint {
  x: number;
  y: number;
}

export interface GlassCell {
  /** Cell centre in world units, with the viewport centred on (0, 0). */
  center: GlassPoint;
  /** Convex polygon vertices relative to the cell centre, in counter-clockwise order. */
  polygon: GlassPoint[];
  area: number;
}

const EPSILON = 1e-8;

/** Deterministic randomness keeps a transition stable across renders and tests. */
export function createSeededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Clips a convex polygon to the half-plane owned by `origin` between two seeds.
 * Repeating this for every neighbouring seed produces a Voronoi crack network.
 */
function clipToBisector(polygon: GlassPoint[], origin: GlassPoint, other: GlassPoint) {
  if (polygon.length === 0) return polygon;

  const nx = other.x - origin.x;
  const ny = other.y - origin.y;
  const limit = (other.x * other.x + other.y * other.y - origin.x * origin.x - origin.y * origin.y) / 2;
  const result: GlassPoint[] = [];

  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i]!;
    const next = polygon[(i + 1) % polygon.length]!;
    const currentDistance = current.x * nx + current.y * ny - limit;
    const nextDistance = next.x * nx + next.y * ny - limit;
    const currentInside = currentDistance <= EPSILON;
    const nextInside = nextDistance <= EPSILON;

    if (currentInside !== nextInside) {
      const denominator = currentDistance - nextDistance;
      const t = Math.abs(denominator) < EPSILON ? 0 : currentDistance / denominator;
      result.push({
        x: current.x + (next.x - current.x) * t,
        y: current.y + (next.y - current.y) * t,
      });
    }
    if (nextInside) result.push(next);
  }

  return result;
}

function measurePolygon(polygon: GlassPoint[]) {
  let twiceArea = 0;
  let x = 0;
  let y = 0;

  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i]!;
    const next = polygon[(i + 1) % polygon.length]!;
    const cross = current.x * next.y - next.x * current.y;
    twiceArea += cross;
    x += (current.x + next.x) * cross;
    y += (current.y + next.y) * cross;
  }

  if (Math.abs(twiceArea) < EPSILON) return null;
  const area = twiceArea / 2;
  return {
    center: { x: x / (6 * area), y: y / (6 * area) },
    area: Math.abs(area),
  };
}

/**
 * Creates hundreds of irregular convex shards. A jittered grid covers the full
 * viewport while extra seeds around the impact produce the tighter radial cracks
 * seen in fractured glass. All work happens once at the start of a transition.
 */
export function createGlassCells(width: number, height: number, seed = 1, target = 220): GlassCell[] {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return [];

  const random = createSeededRandom(seed);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const aspect = width / height;
  const columns = Math.max(6, Math.round(Math.sqrt(target * aspect)));
  const rows = Math.max(6, Math.ceil(target / columns));
  const seeds: GlassPoint[] = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const cellWidth = width / columns;
      const cellHeight = height / rows;
      seeds.push({
        x: -halfWidth + (column + 0.5 + (random() - 0.5) * 0.82) * cellWidth,
        y: -halfHeight + (row + 0.5 + (random() - 0.5) * 0.82) * cellHeight,
      });
    }
  }

  const impact = { x: width * 0.07, y: height * 0.08 };
  const impactSeeds = Math.max(20, Math.round(target * 0.12));
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < impactSeeds; i++) {
    const angle = i * goldenAngle + random() * 0.35;
    const radius = Math.pow((i + 1) / impactSeeds, 1.45) * Math.min(width, height) * 0.42;
    seeds.push({
      x: Math.max(-halfWidth, Math.min(halfWidth, impact.x + Math.cos(angle) * radius)),
      y: Math.max(-halfHeight, Math.min(halfHeight, impact.y + Math.sin(angle) * radius)),
    });
  }

  const cells: GlassCell[] = [];
  const minimumArea = width * height * 1e-7;

  for (let i = 0; i < seeds.length; i++) {
    const origin = seeds[i]!;
    let polygon: GlassPoint[] = [
      { x: -halfWidth, y: -halfHeight },
      { x: halfWidth, y: -halfHeight },
      { x: halfWidth, y: halfHeight },
      { x: -halfWidth, y: halfHeight },
    ];

    for (let j = 0; j < seeds.length && polygon.length > 0; j++) {
      if (i === j) continue;
      polygon = clipToBisector(polygon, origin, seeds[j]!);
    }
    if (polygon.length < 3) continue;

    const metrics = measurePolygon(polygon);
    if (!metrics || metrics.area < minimumArea) continue;
    cells.push({
      center: metrics.center,
      area: metrics.area,
      polygon: polygon.map((point) => ({
        x: point.x - metrics.center.x,
        y: point.y - metrics.center.y,
      })),
    });
  }

  return cells;
}

import * as THREE from "three";
import type { SceneKind } from "@/data/portfolio";

const WHITE = new THREE.Color(0xffffff);
const GREY = new THREE.Color(0x7d838c);
const FLARE = new THREE.Color(0xff6a1f);

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

const _euler = new THREE.Euler();
const _v = new THREE.Vector3();

function place(
  p: [number, number, number],
  rot: [number, number, number],
  off: [number, number, number],
): [number, number, number] {
  _euler.set(rot[0], rot[1], rot[2], "YXZ");
  _v.set(p[0], p[1], p[2]).applyEuler(_euler);
  return [_v.x + off[0], _v.y + off[1], _v.z + off[2]];
}

class Cloud {
  pos: number[] = [];
  col: number[] = [];

  add(x: number, y: number, z: number, c: THREE.Color) {
    this.pos.push(x, y, z);
    this.col.push(c.r, c.g, c.b);
  }

  build(size = 0.022, drift = false): THREE.Points {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    const mat = new THREE.PointsMaterial({
      size,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    if (drift) {
      // Each grain floats on its own slow loop; Scene3D advances uTime every frame.
      const uTime = { value: 0 };
      points.userData.uTime = uTime;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uTime;
        shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float ph = position.x * 2.3 + position.y * 1.7 + position.z * 3.1;
          transformed.x += sin(uTime * 0.6 + ph) * 0.03;
          transformed.y += cos(uTime * 0.5 + ph * 1.3) * 0.025 + sin(uTime * 0.25 + position.x * 3.0) * 0.015;
          transformed.z += sin(uTime * 0.45 + ph * 0.7) * 0.04;`,
        );
      };
    }
    return points;
  }
}

interface RectSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rows: number;
  cols: number;
  color: THREE.Color;
  rotX?: number;
  rotY?: number;
}

function rect(cloud: Cloud, s: RectSpec) {
  const rotX = s.rotX ?? 0;
  const rotY = s.rotY ?? 0;
  const rows = Math.max(2, s.rows);
  const cols = Math.max(2, s.cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = r / (rows - 1) - 0.5;
      const v = c / (cols - 1) - 0.5;
      const [x, y, z] = place(
        [v * s.w + rand(-0.008, 0.008), -u * s.h + rand(-0.008, 0.008), 0],
        [rotX, rotY, 0],
        [s.x, s.y, s.z],
      );
      cloud.add(x, y, z, s.color);
    }
  }
}

function line(
  cloud: Cloud,
  a: [number, number, number],
  b: [number, number, number],
  count: number,
  color: THREE.Color,
) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    cloud.add(
      a[0] + (b[0] - a[0]) * t + rand(-0.012, 0.012),
      a[1] + (b[1] - a[1]) * t + rand(-0.012, 0.012),
      a[2] + (b[2] - a[2]) * t + rand(-0.012, 0.012),
      color,
    );
  }
}

function ellipse(
  cloud: Cloud,
  s: {
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rotX: number;
    count: number;
    color: THREE.Color;
  },
) {
  for (let i = 0; i < s.count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.72 + Math.random() * 0.28;
    const [x, y, z] = place(
      [Math.cos(a) * s.rx * r, Math.sin(a) * s.ry * r, 0],
      [s.rotX, 0, 0],
      [s.x, s.y, s.z],
    );
    cloud.add(x, y, z, s.color);
  }
}

function workspace(cloud: Cloud, accent: boolean) {
  rect(cloud, {
    x: -1.15,
    y: 1.4,
    z: -0.15,
    w: 1.1,
    h: 0.9,
    rows: 24,
    cols: 30,
    color: WHITE,
    rotX: -0.22,
    rotY: 0.45,
  });
  line(cloud, [-1.15, 0.95, -0.15], [-1.55, 0.05, 0.3], 70, GREY);
  line(cloud, [-1.15, 0.95, -0.15], [-0.75, 0.05, 0.35], 70, GREY);

  rect(cloud, {
    x: 0.95,
    y: 1.6,
    z: -0.35,
    w: 1.25,
    h: 0.8,
    rows: 20,
    cols: 34,
    color: WHITE,
    rotX: -0.1,
    rotY: -0.4,
  });
  line(cloud, [0.95, 1.2, -0.35], [0.95, 0.78, -0.25], 34, GREY);

  rect(cloud, {
    x: 0.1,
    y: 0.74,
    z: 0.75,
    w: 1.0,
    h: 0.34,
    rows: 7,
    cols: 30,
    color: GREY,
    rotX: -Math.PI / 2 + 0.12,
    rotY: 0.1,
  });

  ellipse(cloud, {
    x: -0.85,
    y: 0.8,
    z: 0.7,
    rx: 0.34,
    ry: 0.22,
    rotX: -Math.PI / 2 + 0.1,
    count: 800,
    color: WHITE,
  });

  line(
    cloud,
    [0.45, 0.82, 0.55],
    [1.15, 1.08, 0.2],
    100,
    accent ? FLARE : WHITE,
  );
}

function cards(cloud: Cloud, accent: boolean) {
  const specs = [
    { x: -1.5, y: 1.95, z: -0.4, w: 1.15, h: 0.8, rotX: -0.15, rotY: 0.5 },
    { x: 0.0, y: 2.4, z: -1.0, w: 1.3, h: 0.9, rotX: -0.2, rotY: -0.1 },
    { x: 1.5, y: 1.8, z: -0.2, w: 1.1, h: 0.75, rotX: -0.1, rotY: -0.55 },
    { x: -0.7, y: 1.15, z: 0.5, w: 0.95, h: 0.6, rotX: -0.35, rotY: 0.25 },
    { x: 0.9, y: 1.0, z: 0.6, w: 1.0, h: 0.65, rotX: -0.3, rotY: -0.3 },
  ];
  specs.forEach((s, i) => {
    rect(cloud, {
      ...s,
      rows: 13,
      cols: 26,
      color: accent && i === 1 ? FLARE : WHITE,
    });
  });
}

function charts(cloud: Cloud, accent: boolean) {
  const bars = [0.5, 1.1, 0.8, 1.6, 1.25, 1.9, 1.45, 2.2];
  bars.forEach((h, i) => {
    const x = -1.75 + i * 0.5;
    const count = Math.floor(h * 460);
    const last = i === bars.length - 1;
    for (let k = 0; k < count; k++) {
      const t = Math.random();
      const y = 0.35 + t * h;
      const a = Math.random() * Math.PI * 2;
      const r = 0.11 * (0.85 + Math.random() * 0.15);
      cloud.add(
        x + Math.cos(a) * r,
        y,
        Math.sin(a) * r,
        accent && last ? FLARE : WHITE,
      );
    }
  });

  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([-2.0 + t * 4.0, 1.15 + Math.sin(t * 6.2) * 0.42 + t * 0.75, -0.9]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a && b) line(cloud, a, b, 14, accent ? FLARE : WHITE);
  }

  line(cloud, [-2.1, 0.32, 0.1], [2.1, 0.32, 0.1], 140, GREY);
}

/**
 * Turns the hero image into a floating dust cloud: brighter pixels get more grains
 * and the dark gaps (the figure) stay empty. Alpha cuts away the black frame.
 */
function photoPortrait(cloud: Cloud, photo: HTMLImageElement, accent: boolean) {
  const W = window.innerWidth < 720 ? 150 : 230;
  const H = Math.round((W * photo.naturalHeight) / Math.max(1, photo.naturalWidth));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(photo, 0, 0, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);

  const worldH = 3.6;
  const scale = worldH / H;
  const baseY = 0.25;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if ((data[i + 3] ?? 0) <= 128) continue;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const tone = Math.min(1, Math.pow(lum, 0.75) * 1.35);
      if (Math.random() > 0.25 + tone * 0.75) continue;

      const px = (x - W / 2) * scale + rand(-0.004, 0.004);
      const py = baseY + (H - y) * scale + rand(-0.004, 0.004);
      const pz = rand(-0.3, 0.3) * (0.35 + tone);
      const flare = accent && Math.random() < 0.03;
      const c = flare ? FLARE : new THREE.Color().setScalar(0.4 + tone * 0.6);
      cloud.add(px, py, pz, c);
    }
  }
}

/** A tall paper receipt: vendor header, rows of item and price dashes, a torn edge and a scan beam. */
function receipt(cloud: Cloud, accent: boolean) {
  const cy = 1.7;
  const P = (x: number, y: number, z = 0): [number, number, number] =>
    place([x, y - cy, z], [0, -0.28, 0], [0, cy, 0]);
  const top = 3.05;
  const bottom = 0.4;
  const hw = 0.68;
  const seg = (a: [number, number], b: [number, number], n: number, c: THREE.Color) =>
    line(cloud, P(a[0], a[1]), P(b[0], b[1]), n, c);

  seg([-hw, top], [hw, top], 70, WHITE);
  seg([-hw, top], [-hw, bottom], 150, WHITE);
  seg([hw, top], [hw, bottom], 150, WHITE);
  // torn zig-zag bottom edge
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const x0 = -hw + (i / teeth) * hw * 2;
    const x1 = -hw + ((i + 1) / teeth) * hw * 2;
    const mid = (x0 + x1) / 2;
    seg([x0, bottom], [mid, bottom - 0.1], 8, WHITE);
    seg([mid, bottom - 0.1], [x1, bottom], 8, WHITE);
  }
  // vendor header
  seg([-0.35, top - 0.28], [0.35, top - 0.28], 60, WHITE);
  seg([-0.22, top - 0.42], [0.22, top - 0.42], 36, GREY);
  // item rows: name on the left, amount on the right
  const rows = 12;
  for (let i = 0; i < rows; i++) {
    const y = top - 0.75 - i * 0.16;
    const len = rand(0.35, 0.75);
    seg([-hw + 0.12, y], [-hw + 0.12 + len, y], Math.round(len * 60), i % 2 ? GREY : WHITE);
    seg([hw - 0.34, y], [hw - 0.12, y], 14, WHITE);
  }
  // total
  const ty = bottom + 0.3;
  seg([-hw + 0.12, ty + 0.1], [hw - 0.12, ty + 0.1], 80, GREY);
  seg([-hw + 0.12, ty - 0.02], [-0.1, ty - 0.02], 24, WHITE);
  seg([hw - 0.4, ty - 0.02], [hw - 0.12, ty - 0.02], 20, accent ? FLARE : WHITE);
  // AI scan beam sweeping across the paper
  const beam = top - 1.55;
  seg([-hw - 0.25, beam], [hw + 0.25, beam], 110, accent ? FLARE : WHITE);
}

export function buildScene(
  kind: SceneKind,
  accent: boolean,
  photo?: HTMLImageElement | null,
): THREE.Points {
  const cloud = new Cloud();
  switch (kind) {
    case "portrait":
      if (photo) photoPortrait(cloud, photo, accent);
      break;
    case "workspace":
      workspace(cloud, accent);
      break;
    case "cards":
      cards(cloud, accent);
      break;
    case "charts":
      charts(cloud, accent);
      break;
    case "receipt":
      receipt(cloud, accent);
      break;
  }
  return cloud.build(kind === "portrait" ? (window.innerWidth < 720 ? 0.024 : 0.017) : 0.016, kind === "portrait");
}

const LABEL_W = 2048;
const LABEL_H = 512;

export function drawLabel(ctx: CanvasRenderingContext2D, text: string) {
  ctx.clearRect(0, 0, LABEL_W, LABEL_H);

  // Soft dark band behind the lettering so it still reads over the particle figure.
  const vg = ctx.createLinearGradient(0, 0, 0, LABEL_H);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(0.28, "rgba(0,0,0,0.72)");
  vg.addColorStop(0.72, "rgba(0,0,0,0.72)");
  vg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, LABEL_W, LABEL_H);

  ctx.globalCompositeOperation = "destination-out";
  const hg = ctx.createLinearGradient(0, 0, LABEL_W, 0);
  hg.addColorStop(0, "rgba(0,0,0,1)");
  hg.addColorStop(0.05, "rgba(0,0,0,0)");
  hg.addColorStop(0.95, "rgba(0,0,0,0)");
  hg.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, LABEL_W, LABEL_H);
  ctx.globalCompositeOperation = "source-over";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  let size = 300;
  ctx.font = `400 ${size}px "Archivo Black", "Arial Black", sans-serif`;
  const measured = ctx.measureText(text).width;
  if (measured > LABEL_W * 0.86) {
    size = Math.max(60, Math.floor(size * ((LABEL_W * 0.86) / measured)));
    ctx.font = `400 ${size}px "Archivo Black", "Arial Black", sans-serif`;
  }

  for (let i = 16; i > 0; i--) {
    ctx.fillStyle = `rgba(120, 128, 140, ${0.16 + i * 0.012})`;
    ctx.fillText(text, LABEL_W / 2 + i * 1.1, LABEL_H / 2 + i * 1.1);
  }
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(255,255,255,0.6)";
  ctx.shadowBlur = 30;
  ctx.fillText(text, LABEL_W / 2, LABEL_H / 2);
  ctx.shadowBlur = 0;
}

export { LABEL_W, LABEL_H };

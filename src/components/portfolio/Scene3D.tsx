import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Stage } from "@/data/portfolio";
import { buildScene, drawLabel, LABEL_H, LABEL_W } from "./scene-builders";

interface Scene3DProps {
  stage: Stage;
  stageIndex: number;
  stageCount: number;
}

interface SceneState {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  podium: THREE.Group;
  labelMesh: THREE.Mesh;
  labelCtx: CanvasRenderingContext2D;
  labelTexture: THREE.CanvasTexture;
  cloudGroup: THREE.Group;
  fading: THREE.Points[];
  targetZ: number;
  /** Y-rotation amplitude (radians) of the particle figure; the portrait only drifts slightly. */
  sway: number;
  lookY: number;
  raf: number;
}

/**
 * Places the lettering and the particle figure so they never sit on top of the
 * copy block: offset to the right on wide screens, stacked above it on narrow ones.
 */
function layoutScene(state: SceneState, camera: THREE.PerspectiveCamera) {
  const narrow = camera.aspect < 1;

  const dist = Math.max(0.5, camera.position.z - state.labelMesh.position.z);
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
  const byWidth = 2 * halfH * camera.aspect * 0.9;
  const byHeight = 2 * halfH * 0.3;
  const w = Math.min(narrow ? 4.2 : 4.4, byWidth, byHeight);
  state.labelMesh.scale.set(w, w, 1);

  const offsetX = narrow ? 0 : 1.45;

  // Tilting the camera further down on narrow screens lifts the whole
  // composition into the upper half, leaving the copy block clear.
  state.lookY = narrow ? 0.4 : 1.35;

  state.podium.position.x = offsetX;
  state.cloudGroup.position.set(offsetX, 0, narrow ? -2.0 : 0);
  state.cloudGroup.scale.setScalar(narrow ? 0.8 : 1);
  state.labelMesh.position.set(offsetX, narrow ? 1.05 : 0.62, 1.7);
}

function buildTunnel(scene: THREE.Scene) {
  const near = new THREE.Color(0x2b3138);
  const far = new THREE.Color(0x14181c);

  const floor = new THREE.GridHelper(48, 48, near, far);
  floor.position.y = 0;
  scene.add(floor);

  const ceiling = new THREE.GridHelper(48, 48, near, far);
  ceiling.position.y = 6;
  scene.add(ceiling);

  const wallL = new THREE.GridHelper(48, 48, near, far);
  wallL.rotation.z = Math.PI / 2;
  wallL.position.x = -11;
  scene.add(wallL);

  const wallR = new THREE.GridHelper(48, 48, near, far);
  wallR.rotation.z = Math.PI / 2;
  wallR.position.x = 11;
  scene.add(wallR);

  const back = new THREE.GridHelper(48, 48, near, far);
  back.rotation.x = Math.PI / 2;
  back.position.z = -18;
  scene.add(back);
}

function buildPodium(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();

  const outer = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.012, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.02;
  group.add(outer);

  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.008, 6, 120),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }),
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.02;
  group.add(inner);

  const spokes: number[] = [];
  const count = 64;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    spokes.push(Math.cos(a) * 1.55, 0.02, Math.sin(a) * 1.55);
    spokes.push(Math.cos(a) * 2.45, 0.02, Math.sin(a) * 2.45);
  }
  const spokeGeo = new THREE.BufferGeometry();
  spokeGeo.setAttribute("position", new THREE.Float32BufferAttribute(spokes, 3));
  group.add(
    new THREE.LineSegments(
      spokeGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14 }),
    ),
  );

  scene.add(group);
  return group;
}

function buildLabel(scene: THREE.Scene): {
  mesh: THREE.Mesh;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement("canvas");
  canvas.width = LABEL_W;
  canvas.height = LABEL_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;

  // 1 x 0.25 matches the 2048x512 canvas aspect; scaled to the viewport at runtime.
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.25),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.position.set(0, 1.12, 1.7);
  scene.add(mesh);

  return { mesh, ctx, texture };
}

export default function Scene3D({ stage, stageIndex, stageCount }: Scene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<SceneState | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = `${import.meta.env.BASE_URL}images/aaditya-portrait.png`;
    img
      .decode()
      .then(() => {
        if (!cancelled) setPhoto(img);
      })
      .catch(() => {
        // Without the photo the portrait stops stay empty rather than breaking the scene.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setClearColor(0x000000, 1);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.05);

    const camera = new THREE.PerspectiveCamera(
      52,
      mount.clientWidth / Math.max(1, mount.clientHeight),
      0.1,
      120,
    );
    camera.position.set(0, 1.75, 7.4);
    camera.lookAt(0, 1.35, 0);

    buildTunnel(scene);
    const podium = buildPodium(scene);
    const label = buildLabel(scene);
    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);

    const state: SceneState = {
      renderer,
      scene,
      camera,
      podium,
      labelMesh: label.mesh,
      labelCtx: label.ctx,
      labelTexture: label.texture,
      cloudGroup,
      fading: [],
      targetZ: 7.4,
      sway: 0.22,
      lookY: 1.35,
      raf: 0,
    };
    stateRef.current = state;
    layoutScene(state, camera);

    let last = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      state.podium.rotation.y += dt * 0.14;
      state.cloudGroup.rotation.y = Math.sin(elapsed * 0.28) * state.sway;

      state.camera.position.z += (state.targetZ - state.camera.position.z) * 0.05;
      state.camera.position.y += (1.75 - state.camera.position.y) * 0.05;
      state.camera.lookAt(0, state.lookY, 0);
      layoutScene(state, camera);

      for (const p of state.cloudGroup.children) {
        const mat = (p as THREE.Points).material as THREE.PointsMaterial;
        mat.opacity += (1 - mat.opacity) * 0.06;
        const uTime = (p.userData as { uTime?: { value: number } }).uTime;
        if (uTime) uTime.value = elapsed;
      }

      for (let i = state.fading.length - 1; i >= 0; i--) {
        const p = state.fading[i];
        if (!p) continue;
        const mat = p.material as THREE.PointsMaterial;
        mat.opacity -= 0.05;
        if (mat.opacity <= 0.01) {
          state.cloudGroup.remove(p);
          p.geometry.dispose();
          mat.dispose();
          state.fading.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      state.raf = requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth;
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      layoutScene(state, camera);
    });
    ro.observe(mount);

    return () => {
      cancelAnimationFrame(state.raf);
      ro.disconnect();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      state.labelTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      stateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;

    const points = buildScene(stage.scene, stage.accent, photo);
    state.cloudGroup.add(points);

    for (const child of state.cloudGroup.children) {
      if (child !== points) {
        state.fading.push(child as THREE.Points);
      }
    }
    for (const child of [...state.cloudGroup.children]) {
      if (child !== points) state.cloudGroup.remove(child);
    }

    state.sway = stage.scene === "portrait" ? 0.12 : 0.22;

    drawLabel(state.labelCtx, stage.ringText);
    state.labelTexture.needsUpdate = true;

    const span = Math.max(1, stageCount - 1);
    state.targetZ = 7.4 - (stageIndex / span) * 2.6;
  }, [stage, stageIndex, stageCount, photo]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (cancelled || !stateRef.current) return;
      drawLabel(stateRef.current.labelCtx, stage.ringText);
      stateRef.current.labelTexture.needsUpdate = true;
    });
    return () => {
      cancelled = true;
    };
  }, [stage.ringText]);

  return <div ref={mountRef} className="h-full w-full" />;
}

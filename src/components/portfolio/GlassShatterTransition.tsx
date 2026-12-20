import { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  createGlassCells,
  createSeededRandom,
  type GlassCell,
  type GlassPoint,
} from "./glass-shatter-geometry";

interface RuntimeShard {
  center: GlassPoint;
  surfaceStart: number;
  surfaceCount: number;
  edgeStart: number;
  edgeCount: number;
  trailStart: number;
  direction: GlassPoint;
  travel: number;
  depth: number;
  gravity: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  delay: number;
  duration: number;
  motion: { progress: number };
}

interface ShardObjects {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  edges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  trails: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  shards: RuntimeShard[];
  localPositions: Float32Array;
  localNormals: Float32Array;
  localEdges: Float32Array;
}

interface Engine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  glassMaterial: THREE.MeshPhysicalMaterial;
  edgeMaterial: THREE.LineBasicMaterial;
  trailMaterial: THREE.LineBasicMaterial;
  impactRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  impactLight: THREE.PointLight;
  environmentTarget: THREE.WebGLRenderTarget;
}

interface AnimationState {
  reveal: number;
  fade: number;
  flight: number;
  ring: number;
}

function hashTrigger(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createEngine(mount: HTMLDivElement): Engine {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  // Transmission is rendered at half resolution: the glass keeps its refraction
  // without allocating a full-DPR off-screen target on high-density phones.
  renderer.transmissionResolutionScale = 0.5;
  renderer.domElement.className = "block h-full w-full";
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, 0);

  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentTarget = pmrem.fromScene(room, 0.04);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.85;
  room.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-3, 5, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdde4ef, 1.5);
  rim.position.set(4, -2, 3);
  scene.add(rim);
  const impactLight = new THREE.PointLight(0xffffff, 12, 18, 2);
  impactLight.position.set(0, 0, 2.5);
  scene.add(impactLight);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe8edf3,
    metalness: 0.08,
    roughness: 0.07,
    transmission: 0.9,
    thickness: 0.11,
    ior: 1.52,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.65,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    specularIntensity: 1.15,
    attenuationColor: new THREE.Color(0xdde4ed),
    attenuationDistance: 1.8,
  });

  // A lightweight depth-of-field approximation: out-of-focus shards get softer
  // reflections and lower contrast. It avoids a costly full-screen bokeh pass.
  glassMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vGlassDepth;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvGlassDepth = -mvPosition.z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlassDepth;")
      .replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
        float glassAlphaDefocus = smoothstep(1.0, 5.0, abs(vGlassDepth - 7.6));
        diffuseColor.a *= 1.0 - glassAlphaDefocus * 0.42;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float glassRoughnessDefocus = smoothstep(1.0, 5.0, abs(vGlassDepth - 7.6));
        roughnessFactor = mix(roughnessFactor, 0.65, glassRoughnessDefocus * 0.65);`,
      );
  };
  glassMaterial.customProgramCacheKey = () => "portfolio-glass-dof-v1";

  const edgeMaterial = new THREE.LineBasicMaterial({
    color: 0xf5f7fb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const trailMaterial = new THREE.LineBasicMaterial({
    color: 0xcbd3df,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const impactMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.034, 64), impactMaterial);
  impactRing.renderOrder = 4;
  impactRing.frustumCulled = false;
  scene.add(impactRing);

  return {
    renderer,
    scene,
    camera,
    glassMaterial,
    edgeMaterial,
    trailMaterial,
    impactRing,
    impactLight,
    environmentTarget,
  };
}

function createShardObjects(cells: GlassCell[], engine: Engine, seed: number): ShardObjects {
  const random = createSeededRandom(seed ^ 0x9e3779b9);
  const localPositions: number[] = [];
  const localNormals: number[] = [];
  const localEdges: number[] = [];
  const shards: RuntimeShard[] = [];
  const impact = { x: 0, y: 0 };

  const pushVertex = (
    positions: number[],
    normals: number[] | null,
    point: [number, number, number],
    normal: [number, number, number],
  ) => {
    positions.push(point[0], point[1], point[2]);
    normals?.push(normal[0], normal[1], normal[2]);
  };

  for (const cell of cells) {
    const polygon = cell.polygon;
    if (polygon.length < 3) continue;
    const thickness = 0.018 + random() * 0.026;
    const front = thickness / 2;
    const back = -front;
    const surfaceStart = localPositions.length / 3;
    const edgeStart = localEdges.length / 3;

    const addTriangle = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      normal: [number, number, number],
    ) => {
      pushVertex(localPositions, localNormals, a, normal);
      pushVertex(localPositions, localNormals, b, normal);
      pushVertex(localPositions, localNormals, c, normal);
    };

    for (let i = 1; i < polygon.length - 1; i++) {
      const a = polygon[0]!;
      const b = polygon[i]!;
      const c = polygon[i + 1]!;
      addTriangle([a.x, a.y, front], [b.x, b.y, front], [c.x, c.y, front], [0, 0, 1]);
      addTriangle([a.x, a.y, back], [c.x, c.y, back], [b.x, b.y, back], [0, 0, -1]);
    }

    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i]!;
      const b = polygon[(i + 1) % polygon.length]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.max(EPSILON, Math.hypot(dx, dy));
      const normal: [number, number, number] = [dy / length, -dx / length, 0];
      const aFront: [number, number, number] = [a.x, a.y, front];
      const bFront: [number, number, number] = [b.x, b.y, front];
      const aBack: [number, number, number] = [a.x, a.y, back];
      const bBack: [number, number, number] = [b.x, b.y, back];
      addTriangle(aFront, bBack, bFront, normal);
      addTriangle(aFront, aBack, bBack, normal);

      // Front, back, and corner seams give every fragment a silver solid edge.
      localEdges.push(
        a.x, a.y, front, b.x, b.y, front,
        a.x, a.y, back, b.x, b.y, back,
        a.x, a.y, front, a.x, a.y, back,
      );
    }

    let dx = cell.center.x - impact.x;
    let dy = cell.center.y - impact.y;
    let distance = Math.hypot(dx, dy);
    if (distance < 0.001) {
      const angle = random() * Math.PI * 2;
      dx = Math.cos(angle);
      dy = Math.sin(angle);
      distance = 1;
    }

    shards.push({
      center: cell.center,
      surfaceStart,
      surfaceCount: localPositions.length / 3 - surfaceStart,
      edgeStart,
      edgeCount: localEdges.length / 3 - edgeStart,
      trailStart: shards.length * 2,
      direction: { x: dx / distance, y: dy / distance },
      travel: 3.6 + random() * 5.8,
      depth: random() < 0.22 ? -(1.5 + random() * 3.5) : 3.2 + random() * 7.6,
      gravity: 0.45 + random() * 1.35,
      spinX: (random() - 0.5) * 6.4,
      spinY: (random() - 0.5) * 6.4,
      spinZ: (random() - 0.5) * 4.2,
      delay: Math.min(0.24, distance * 0.035) + random() * 0.07,
      duration: 0.92 + random() * 0.48,
      motion: { progress: 0 },
    });
  }

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(localPositions.length);
  const normals = new Float32Array(localNormals.length);
  const positionAttribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const normalAttribute = new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("normal", normalAttribute);

  const edgeGeometry = new THREE.BufferGeometry();
  const edgePositions = new Float32Array(localEdges.length);
  edgeGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(edgePositions, 3).setUsage(THREE.DynamicDrawUsage),
  );

  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(shards.length * 6), 3).setUsage(THREE.DynamicDrawUsage),
  );

  const mesh = new THREE.Mesh(geometry, engine.glassMaterial);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const edges = new THREE.LineSegments(edgeGeometry, engine.edgeMaterial);
  edges.frustumCulled = false;
  edges.renderOrder = 3;
  const trails = new THREE.LineSegments(trailGeometry, engine.trailMaterial);
  trails.frustumCulled = false;
  trails.renderOrder = 1;
  engine.scene.add(trails, mesh, edges);

  return {
    mesh,
    edges,
    trails,
    shards,
    localPositions: new Float32Array(localPositions),
    localNormals: new Float32Array(localNormals),
    localEdges: new Float32Array(localEdges),
  };
}

const EPSILON = 1e-8;

export default function GlassShatterTransition() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const objectsRef = useRef<ShardObjects | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const disposeObjects = useCallback(() => {
    const engine = engineRef.current;
    const objects = objectsRef.current;
    if (engine && objects) {
      engine.scene.remove(objects.mesh, objects.edges, objects.trails);
      objects.mesh.geometry.dispose();
      objects.edges.geometry.dispose();
      objects.trails.geometry.dispose();
    }
    objectsRef.current = null;
  }, []);

  const stopTransition = useCallback(() => {
    timelineRef.current?.kill();
    timelineRef.current = null;
    disposeObjects();
    const mount = mountRef.current;
    if (mount) {
      mount.style.visibility = "hidden";
      mount.style.opacity = "0";
      mount.dataset["phase"] = "idle";
    }
    engineRef.current?.renderer.clear();
  }, [disposeObjects]);

  const startTransition = useCallback(() => {
    const mount = mountRef.current;
    if (!mount) return;

    try {
      const engine = engineRef.current ?? createEngine(mount);
      engineRef.current = engine;
      stopTransition();

      const width = Math.max(1, mount.clientWidth);
      const height = Math.max(1, mount.clientHeight);
      engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 640 ? 1.25 : 1.5));
      engine.renderer.setSize(width, height, false);
      engine.camera.aspect = width / height;
      engine.camera.position.z = 8;
      engine.camera.updateProjectionMatrix();

      const distance = engine.camera.position.z;
      const worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(engine.camera.fov / 2)) * distance;
      const worldWidth = worldHeight * engine.camera.aspect;
      const seed = hashTrigger("initial-page-load");
      const cells = createGlassCells(worldWidth, worldHeight, seed, width < 640 ? 190 : 220);
      if (cells.length === 0) return;

      const objects = createShardObjects(cells, engine, seed);
      objectsRef.current = objects;
      mount.dataset["shards"] = String(objects.shards.length);
      mount.dataset["phase"] = "crack";
      mount.style.visibility = "visible";
      mount.style.opacity = "1";

      const impact = { x: worldWidth * 0.07, y: worldHeight * 0.08 };
      engine.impactRing.position.set(impact.x, impact.y, 0.08);
      engine.impactRing.scale.setScalar(1);
      engine.impactLight.position.set(impact.x, impact.y, 2.5);

      const state: AnimationState = { reveal: 0, fade: 1, flight: 0, ring: 0 };
      const vector = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const quaternion = new THREE.Quaternion();
      const euler = new THREE.Euler();

      const render = () => {
        const surfacePositions = objects.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
        const surfaceNormals = objects.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
        const edgePositions = objects.edges.geometry.getAttribute("position") as THREE.BufferAttribute;
        const trailPositions = objects.trails.geometry.getAttribute("position") as THREE.BufferAttribute;
        const surfaceArray = surfacePositions.array as Float32Array;
        const normalArray = surfaceNormals.array as Float32Array;
        const edgeArray = edgePositions.array as Float32Array;
        const trailArray = trailPositions.array as Float32Array;

        for (const shard of objects.shards) {
          const progress = shard.motion.progress;
          const travelled = shard.travel * progress;
          const x = shard.center.x + shard.direction.x * travelled;
          const y = shard.center.y + shard.direction.y * travelled - shard.gravity * progress * progress;
          const z = shard.depth * progress;
          euler.set(shard.spinX * progress, shard.spinY * progress, shard.spinZ * progress, "YXZ");
          quaternion.setFromEuler(euler);

          for (let i = 0; i < shard.surfaceCount; i++) {
            const vertexIndex = shard.surfaceStart + i;
            const offset = vertexIndex * 3;
            vector
              .set(
                objects.localPositions[offset]!,
                objects.localPositions[offset + 1]!,
                objects.localPositions[offset + 2]!,
              )
              .applyQuaternion(quaternion);
            normal
              .set(
                objects.localNormals[offset]!,
                objects.localNormals[offset + 1]!,
                objects.localNormals[offset + 2]!,
              )
              .applyQuaternion(quaternion);
            surfaceArray[offset] = vector.x + x;
            surfaceArray[offset + 1] = vector.y + y;
            surfaceArray[offset + 2] = vector.z + z;
            normalArray[offset] = normal.x;
            normalArray[offset + 1] = normal.y;
            normalArray[offset + 2] = normal.z;
          }

          for (let i = 0; i < shard.edgeCount; i++) {
            const vertexIndex = shard.edgeStart + i;
            const offset = vertexIndex * 3;
            vector
              .set(
                objects.localEdges[offset]!,
                objects.localEdges[offset + 1]!,
                objects.localEdges[offset + 2]!,
              )
              .applyQuaternion(quaternion);
            edgeArray[offset] = vector.x + x;
            edgeArray[offset + 1] = vector.y + y;
            edgeArray[offset + 2] = vector.z + z;
          }

          // Short geometric streaks suggest motion blur without another render pass.
          const trailOffset = shard.trailStart * 3;
          const trailStrength = progress * 0.16;
          trailArray[trailOffset] = x;
          trailArray[trailOffset + 1] = y;
          trailArray[trailOffset + 2] = z;
          trailArray[trailOffset + 3] = x - shard.direction.x * trailStrength;
          trailArray[trailOffset + 4] = y - shard.direction.y * trailStrength;
          trailArray[trailOffset + 5] = z - shard.depth * 0.018 * progress;
        }

        surfacePositions.needsUpdate = true;
        surfaceNormals.needsUpdate = true;
        edgePositions.needsUpdate = true;
        trailPositions.needsUpdate = true;
        engine.glassMaterial.opacity = 0.2 * state.reveal * state.fade;
        engine.edgeMaterial.opacity = 0.52 * state.reveal * state.fade;
        engine.trailMaterial.opacity = 0.13 * state.flight * state.fade;
        engine.impactRing.material.opacity = 0.62 * (1 - state.ring) * state.fade;
        engine.impactRing.scale.setScalar(1 + state.ring * 95);
        engine.impactLight.intensity = 12 + 20 * (1 - state.ring) * state.reveal * state.fade;
        engine.camera.lookAt(0, 0, 0);
        engine.renderer.render(engine.scene, engine.camera);
      };

      const timeline = gsap.timeline({
        onUpdate: render,
        onComplete: stopTransition,
      });
      timelineRef.current = timeline;
      timeline.to(state, { reveal: 1, duration: 0.2, ease: "power2.out" }, 0);
      timeline.to(state, { ring: 1, duration: 0.58, ease: "power2.out" }, 0);
      timeline.to(engine.camera.position, { z: 7.55, duration: 1.5, ease: "power2.out" }, 0);
      timeline.call(() => {
        mount.dataset["phase"] = "burst";
      }, [], 0.24);
      timeline.to(state, { flight: 1, duration: 0.38, ease: "power1.out" }, 0.24);

      for (const shard of objects.shards) {
        timeline.to(
          shard.motion,
          { progress: 1, duration: shard.duration, ease: "power3.in" },
          0.2 + shard.delay,
        );
      }

      timeline.call(() => {
        mount.dataset["phase"] = "reveal";
      }, [], 1.25);
      timeline.to(state, { fade: 0, duration: 0.65, ease: "power2.inOut" }, 1.3);
    } catch {
      // Navigation remains fully usable if WebGL is unavailable or context creation fails.
      mount.dataset["phase"] = "unsupported";
      mount.style.visibility = "hidden";
      mount.style.opacity = "0";
    }
  }, [stopTransition]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    // Schedule once after mounting, never in response to timeline navigation.
    // Checking the preference directly avoids a first-frame reduced-motion flash.
    const frame = media.matches ? null : window.requestAnimationFrame(startTransition);
    const update = () => {
      setReducedMotion(media.matches);
      if (media.matches) {
        if (frame !== null) window.cancelAnimationFrame(frame);
        stopTransition();
      }
    };
    media.addEventListener("change", update);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      media.removeEventListener("change", update);
      stopTransition();
    };
  }, [startTransition, stopTransition]);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      disposeObjects();
      const engine = engineRef.current;
      if (engine) {
        engine.impactRing.geometry.dispose();
        engine.impactRing.material.dispose();
        engine.glassMaterial.dispose();
        engine.edgeMaterial.dispose();
        engine.trailMaterial.dispose();
        engine.environmentTarget.dispose();
        engine.renderer.dispose();
        engine.renderer.domElement.remove();
        engineRef.current = null;
      }
    };
  }, [disposeObjects]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      data-testid="glass-shatter"
      data-phase="idle"
      data-reduced-motion={reducedMotion}
      className="pointer-events-none invisible fixed inset-0 z-50 h-full w-full opacity-0"
    />
  );
}

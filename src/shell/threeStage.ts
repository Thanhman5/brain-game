import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { DisposeBag } from "./dom";

export { THREE };

/**
 * Three.js stage. Importing this module pulls Three.js into the
 * category chunk only, so DOM/2D/audio games never download it.
 */
export class ThreeStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  controls: OrbitControls | null = null;
  private readonly bag = new DisposeBag();
  private raf = 0;
  private lastTime = 0;
  private elapsed = 0;
  private updateHandler: ((dt: number, elapsed: number) => void) | null = null;

  constructor(root: HTMLElement, options: { orbit?: boolean; background?: number } = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.className = "game-canvas game-canvas-3d";
    this.renderer.domElement.setAttribute("aria-label", "Khu vực chơi 3D");
    root.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(options.background ?? 0x0b1020);
    this.camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100);
    this.camera.position.set(0, 3.4, 9);
    this.camera.lookAt(0, 1.2, 0);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.9);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(5, 9, 6);
    this.scene.add(key);

    if (options.orbit) {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.target.set(0, 1.2, 0);
      this.controls.enableDamping = true;
      this.controls.enablePan = false;
      this.controls.minDistance = 4;
      this.controls.maxDistance = 18;
    }

    this.resize(root);
    const observer = new ResizeObserver(() => this.resize(root));
    observer.observe(root);
    this.bag.add(() => observer.disconnect());
  }

  private resize(root: HTMLElement): void {
    const width = Math.max(280, Math.min(root.clientWidth || 800, 920));
    const height = Math.round(width * 0.62);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  onUpdate(handler: (dt: number, elapsed: number) => void): void {
    this.updateHandler = handler;
  }

  render(): void {
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  }

  startLoop(): void {
    const tick = (time: number) => {
      if (this.bag.isDisposed) return;
      const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 0;
      this.lastTime = time;
      this.elapsed += dt;
      this.updateHandler?.(dt, this.elapsed);
      this.render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    this.bag.add(() => cancelAnimationFrame(this.raf));
  }

  /** Raycast helper for tap-to-select games. */
  pick(event: PointerEvent, objects: THREE.Object3D[]): THREE.Object3D | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, this.camera);
    const hits = raycaster.intersectObjects(objects, true);
    return hits[0]?.object ?? null;
  }

  onTap(handler: (event: PointerEvent) => void): void {
    let down: { x: number; y: number; time: number } | null = null;
    this.bag.listen(this.renderer.domElement, "pointerdown", (event: PointerEvent) => {
      down = { x: event.clientX, y: event.clientY, time: performance.now() };
    });
    this.bag.listen(this.renderer.domElement, "pointerup", (event: PointerEvent) => {
      if (!down) return;
      const dx = event.clientX - down.x;
      const dy = event.clientY - down.y;
      const wasTap = dx * dx + dy * dy <= 81 && performance.now() - down.time <= 700;
      down = null;
      if (wasTap) handler(event);
    });
  }

  dispose(): void {
    this.bag.dispose();
    this.controls?.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function box(color: number, w = 1, h = 1, d = 1): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.08 }),
  );
}

export function sphere(color: number, radius = 0.5): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05 }),
  );
}

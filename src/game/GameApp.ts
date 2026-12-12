import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { Hud } from "../ui/hud";
import { GAME_CONFIG } from "./config";
import { nextTargetPosition, type TargetPosition } from "./logic";
import { loadBestScore, saveBestScore } from "./storage";

const INITIAL_TARGET: TargetPosition = { x: 0, y: 2.1, z: 0 };

export class GameApp {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly hud: Hud;
  private readonly target: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private readonly decoys: THREE.Mesh[] = [];
  private readonly particles: THREE.Points;
  private readonly resizeObserver: ResizeObserver;

  private animationFrame = 0;
  private elapsed = 0;
  private score = 0;
  private bestScore = loadBestScore();
  private pointerDown: { x: number; y: number; time: number } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, GAME_CONFIG.renderer.maxPixelRatio),
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.camera.fov,
      1,
      GAME_CONFIG.camera.near,
      GAME_CONFIG.camera.far,
    );
    this.camera.position.set(...GAME_CONFIG.camera.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.8, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 16;
    this.controls.maxPolarAngle = Math.PI * 0.52;

    this.hud = new Hud(() => this.reset());
    this.target = this.createTarget();
    this.particles = this.createParticles();

    this.setupScene();
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
    this.reset();
  }

  start(): void {
    this.clock.start();
    this.animate();
  }

  dispose(): void {
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);

    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private setupScene(): void {
    this.scene.background = new THREE.Color(GAME_CONFIG.colors.background);
    this.scene.fog = new THREE.Fog(GAME_CONFIG.colors.fog, 14, 30);

    const hemisphere = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.8);
    this.scene.add(hemisphere);

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight(GAME_CONFIG.colors.decoy, 18, 18);
    rimLight.position.set(-6, 4, -3);
    this.scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 64),
      new THREE.MeshStandardMaterial({
        color: GAME_CONFIG.colors.floor,
        roughness: 0.82,
        metalness: 0.08,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(15, 30, 0x334155, 0x1e293b);
    grid.position.y = 0.01;
    this.scene.add(grid);

    this.scene.add(this.createCenterpiece());
    this.scene.add(this.particles);
    this.scene.add(this.target);
    this.createDecoys().forEach((decoy) => {
      this.decoys.push(decoy);
      this.scene.add(decoy);
    });
  }

  private createCenterpiece(): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.05, 0.28, 160, 24),
      new THREE.MeshStandardMaterial({
        color: GAME_CONFIG.colors.accent,
        roughness: 0.28,
        metalness: 0.18,
        transparent: true,
        opacity: 0.72,
      }),
    );
    mesh.position.set(0, 2.15, -2.8);
    mesh.castShadow = true;
    mesh.name = "centerpiece";
    return mesh;
  }

  private createTarget(): THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial> {
    const target = new THREE.Mesh(
      new THREE.SphereGeometry(GAME_CONFIG.target.radius, 40, 28),
      new THREE.MeshStandardMaterial({
        color: GAME_CONFIG.colors.target,
        emissive: GAME_CONFIG.colors.targetEmissive,
        emissiveIntensity: 1.35,
        roughness: 0.24,
        metalness: 0.05,
      }),
    );
    target.castShadow = true;
    target.name = "target";
    return target;
  }

  private createDecoys(): THREE.Mesh[] {
    const geometries: THREE.BufferGeometry[] = [
      new THREE.IcosahedronGeometry(0.52, 0),
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.BoxGeometry(0.82, 0.82, 0.82),
      new THREE.ConeGeometry(0.55, 1.05, 5),
      new THREE.TorusGeometry(0.48, 0.17, 14, 32),
    ];
    const positions: TargetPosition[] = [
      { x: -3.4, y: 1.15, z: -0.8 },
      { x: 3.35, y: 1.35, z: -1.15 },
      { x: -2.55, y: 3.25, z: -2.1 },
      { x: 2.7, y: 3.35, z: -2.25 },
      { x: 0, y: 0.85, z: 1.9 },
    ];

    return geometries.map((geometry, index) => {
      const decoy = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color: GAME_CONFIG.colors.decoy,
          emissive: 0x075985,
          emissiveIntensity: 0.35,
          roughness: 0.34,
          metalness: 0.12,
        }),
      );
      const position = positions[index];
      decoy.position.set(position.x, position.y, position.z);
      decoy.castShadow = true;
      decoy.name = "decoy";
      return decoy;
    });
  }

  private createParticles(): THREE.Points {
    const count = 420;
    const positions = new Float32Array(count * 3);

    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = (Math.random() - 0.5) * 22;
      positions[index * 3 + 1] = Math.random() * 9;
      positions[index * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    return new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.035,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
  }

  private bindEvents(): void {
    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.pointerDown = { x: event.clientX, y: event.clientY, time: performance.now() };
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.pointerDown) return;

    const dx = event.clientX - this.pointerDown.x;
    const dy = event.clientY - this.pointerDown.y;
    const wasTap = dx * dx + dy * dy <= 64 && performance.now() - this.pointerDown.time <= 600;
    this.pointerDown = null;
    if (!wasTap) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects([this.target, ...this.decoys], false);
    const firstHit = hits[0]?.object;
    if (firstHit === this.target) {
      this.hitTarget();
    } else if (firstHit) {
      this.hud.setMessage("Đó là khối đánh lạc hướng. Tìm quả cầu màu cam phát sáng.");
    }
  };

  private readonly onVisibilityChange = (): void => {
    if (!document.hidden) this.clock.getDelta();
  };

  private hitTarget(): void {
    this.score += 1;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }

    const next = nextTargetPosition({
      x: this.target.position.x,
      y: this.target.position.y,
      z: this.target.position.z,
    });
    this.target.position.set(next.x, next.y, next.z);
    this.hud.setScore(this.score, this.bestScore);
    this.hud.setMessage(`Chính xác! Điểm hiện tại: ${this.score}.`);
  }

  private reset(): void {
    this.score = 0;
    this.target.position.set(INITIAL_TARGET.x, INITIAL_TARGET.y, INITIAL_TARGET.z);
    this.hud.setScore(this.score, this.bestScore);
    this.hud.setMessage("Chạm vào quả cầu phát sáng. Kéo để xoay cảnh, cuộn/chụm để phóng to.");
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private animate = (): void => {
    this.animationFrame = requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;

    const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.08;
    this.target.scale.setScalar(pulse);
    this.target.rotation.y += delta * 1.4;

    this.decoys.forEach((decoy, index) => {
      decoy.rotation.x += delta * (0.35 + index * 0.06);
      decoy.rotation.y -= delta * (0.45 + index * 0.05);
    });

    const centerpiece = this.scene.getObjectByName("centerpiece");
    if (centerpiece) {
      centerpiece.rotation.x = Math.sin(this.elapsed * 0.35) * 0.18;
      centerpiece.rotation.y += delta * 0.22;
    }

    this.particles.rotation.y += delta * 0.012;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };
}

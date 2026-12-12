import { DisposeBag } from "./dom";

/**
 * Canvas 2D stage with a fixed logical coordinate system (default
 * 800x520). The canvas scales to its container; pointer coordinates
 * are converted back to logical units. DPR is capped at 2.
 */
export class CanvasStage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  private readonly bag = new DisposeBag();
  private raf = 0;
  private lastTime = 0;
  private drawHandler: ((dt: number, elapsed: number) => void) | null = null;
  private elapsed = 0;

  constructor(root: HTMLElement, width = 800, height = 520) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Khu vực chơi 2D");
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D không khả dụng");
    this.ctx = ctx;
    root.appendChild(this.canvas);
    this.resize();
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(root);
    this.bag.add(() => observer.disconnect());
  }

  private resize(): void {
    const parentWidth = this.canvas.parentElement?.clientWidth || this.width;
    const scale = Math.min(parentWidth / this.width, 1.25);
    const cssWidth = Math.max(280, Math.floor(this.width * scale));
    const cssHeight = Math.floor(cssWidth * (this.height / this.width));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.canvas.width = Math.floor(cssWidth * dpr);
    this.canvas.height = Math.floor(cssHeight * dpr);
    const unit = this.canvas.width / this.width;
    this.ctx.setTransform(unit, 0, 0, unit, 0, 0);
    if (this.drawHandler) this.drawHandler(0, this.elapsed);
  }

  onDraw(handler: (dt: number, elapsed: number) => void): void {
    this.drawHandler = handler;
    handler(0, 0);
  }

  startLoop(): void {
    const tick = (time: number) => {
      if (this.bag.isDisposed) return;
      const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 0;
      this.lastTime = time;
      this.elapsed += dt;
      this.drawHandler?.(dt, this.elapsed);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    this.bag.add(() => cancelAnimationFrame(this.raf));
  }

  pointerPosition(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.width,
      y: ((event.clientY - rect.top) / rect.height) * this.height,
    };
  }

  onPointer(type: "pointerdown" | "pointermove" | "pointerup", handler: (pos: { x: number; y: number }, event: PointerEvent) => void): void {
    this.bag.listen(this.canvas, type, (event: PointerEvent) => {
      if (type === "pointerdown") this.canvas.setPointerCapture?.(event.pointerId);
      handler(this.pointerPosition(event), event);
    });
  }

  clear(color = "#0f172a"): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  dispose(): void {
    this.bag.dispose();
    this.canvas.remove();
  }
}

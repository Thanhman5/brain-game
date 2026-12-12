import { CanvasStage } from "../shell/canvas";
import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import type { MiniGameContext, MiniGameFactory, MiniGameResult } from "../shell/types";

/** #121–132: motor, coordination and dual-task games (pointer/touch/keyboard). */

const W = 800;
const H = 520;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

function finisher(ctx: MiniGameContext) {
  let done = false;
  return (result: MiniGameResult) => {
    if (done) return;
    done = true;
    ctx.finish(result);
  };
}

interface StageGame {
  bag: DisposeBag;
  stage: CanvasStage;
  feedback: HTMLDivElement;
  wrap: HTMLDivElement;
  finish: (result: MiniGameResult) => void;
}

function stageGame(root: HTMLElement, ctx: MiniGameContext, prompt: string): StageGame {
  const bag = new DisposeBag();
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(prompt));
  const holder = el("div");
  holder.style.width = "100%";
  const feedback = feedbackBox();
  wrap.append(holder, feedback);
  root.appendChild(wrap);
  const stage = new CanvasStage(holder, W, H);
  stage.canvas.dataset.testid = "primary-action";
  stage.canvas.tabIndex = 0;
  stage.canvas.setAttribute("aria-label", prompt);
  bag.add(() => stage.dispose());
  return { bag, stage, feedback, wrap, finish: finisher(ctx) };
}

function addFinishButton(g: StageGame, label: string, onClick: () => void): HTMLButtonElement {
  const btn = button(label, "btn btn-primary", onClick);
  g.wrap.appendChild(btn);
  return btn;
}

function text(c: CanvasRenderingContext2D, value: string, x: number, y: number, size = 22, color = "#e2e8f0", align: CanvasTextAlign = "center") {
  c.fillStyle = color;
  c.font = `700 ${size}px system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(value, x, y);
}

function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 3;
    c.stroke();
  }
}

/* 121 — Steady Hand Trace */
const steadyHandTrace: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Nhấn giữ và kéo theo đường cong từ trái sang phải, cố gắng không ra ngoài dải đường.");
  const halfWidth = [34, 26, 18][ctx.difficulty - 1];
  const waves = [1.4, 2.1, 2.8][ctx.difficulty - 1];
  const phase = ctx.rng.float(0, Math.PI * 2);
  const pathY = (x: number) => H / 2 + Math.sin(((x - 60) / (W - 120)) * Math.PI * 2 * waves + phase) * 130;
  let dragging = false;
  let progressX = 60;
  let samples = 0;
  let deviationSum = 0;
  let outside = 0;
  let startedAt = 0;
  let elapsed = 0;
  let pointer = { x: 60, y: pathY(60) };

  const complete = () => {
    const completion = clamp((progressX - 60) / (W - 120), 0, 1);
    const avgDev = samples ? deviationSum / samples : halfWidth * 2;
    const accuracy = clamp(1 - avgDev / (halfWidth * 1.6), 0, 1);
    const score = Math.round(100 * completion * (0.35 + 0.65 * accuracy));
    g.finish({
      score, maxScore: 100, correct: Math.round(completion * 100), total: 100,
      message: `Đi được ${Math.round(completion * 100)}% đường, lệch trung bình ${avgDev.toFixed(1)}px, ra ngoài dải ${outside} lần.`,
      details: { avgDeviationPx: Number(avgDev.toFixed(1)), outsideSamples: outside, seconds: Number(elapsed.toFixed(1)) },
    });
  };
  addFinishButton(g, "Kết thúc lượt", complete);
  ctx.setStatus("Bắt đầu ở chấm xanh bên trái.");
  ctx.setProgress(0, 100);

  g.stage.onPointer("pointerdown", (pos) => {
    dragging = true;
    pointer = pos;
    if (!startedAt) startedAt = performance.now();
  });
  g.stage.onPointer("pointermove", (pos) => {
    pointer = pos;
    if (!dragging) return;
    if (pos.x > progressX - 30) progressX = Math.max(progressX, Math.min(pos.x, W - 60));
    const dev = Math.abs(pos.y - pathY(clamp(pos.x, 60, W - 60)));
    samples += 1;
    deviationSum += dev;
    if (dev > halfWidth) outside += 1;
    ctx.setProgress(Math.round(((progressX - 60) / (W - 120)) * 100), 100);
    if (progressX >= W - 62) complete();
  });
  g.stage.onPointer("pointerup", () => { dragging = false; });

  g.stage.onDraw((dt) => {
    if (startedAt && dragging) elapsed += dt;
    const c = g.stage.ctx;
    g.stage.clear();
    c.beginPath();
    for (let x = 60; x <= W - 60; x += 6) {
      const y = pathY(x);
      if (x === 60) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = "rgba(56,189,248,.35)";
    c.lineWidth = halfWidth * 2;
    c.lineCap = "round";
    c.stroke();
    c.strokeStyle = "#38bdf8";
    c.lineWidth = 3;
    c.stroke();
    circle(c, 60, pathY(60), 14, "#22c55e", "#fff");
    circle(c, W - 60, pathY(W - 60), 14, "#f97316", "#fff");
    circle(c, pointer.x, pointer.y, 10, dragging ? "#facc15" : "#e2e8f0", "#0f172a");
    text(c, `Tiến độ ${Math.round(((progressX - 60) / (W - 120)) * 100)}% · lệch TB ${samples ? (deviationSum / samples).toFixed(0) : 0}px`, W / 2, 34, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 122 — Precision Drag */
const precisionDrag: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Kéo hình vào đúng bóng đích. Nhấn R hoặc nút Xoay để chỉnh hướng hình.");
  const total = [4, 6, 8][ctx.difficulty - 1];
  const tolerance = [46, 34, 24][ctx.difficulty - 1];
  const kinds = ["circle", "square", "triangle", "diamond"] as const;
  let round = 0;
  let score = 0;
  let errors = 0;
  let dragging = false;
  let item = { x: 150, y: 390, angle: 0, kind: kinds[0] as string };
  let target = { x: 620, y: 170, angle: 0 };
  const startedAt = performance.now();

  const setup = () => {
    item = { x: ctx.rng.float(110, 240), y: ctx.rng.float(340, 430), angle: ctx.rng.int(0, 7) * 45, kind: ctx.rng.pick(kinds) };
    target = { x: ctx.rng.float(500, 690), y: ctx.rng.float(110, 300), angle: ctx.rng.int(0, 7) * 45 };
    ctx.setProgress(round, total);
    ctx.setStatus(`Hình ${round + 1}/${total} · điểm ${score}`);
  };
  const drawShape = (c: CanvasRenderingContext2D, x: number, y: number, angle: number, kind: string, fill: string, ghost = false) => {
    c.save();
    c.translate(x, y);
    c.rotate((angle * Math.PI) / 180);
    c.beginPath();
    if (kind === "circle") c.arc(0, 0, 34, 0, Math.PI * 2);
    else if (kind === "square") c.rect(-30, -30, 60, 60);
    else if (kind === "triangle") { c.moveTo(0, -38); c.lineTo(34, 28); c.lineTo(-34, 28); c.closePath(); }
    else { c.moveTo(0, -40); c.lineTo(28, 0); c.lineTo(0, 40); c.lineTo(-28, 0); c.closePath(); }
    if (ghost) { c.strokeStyle = fill; c.lineWidth = 3; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]); }
    else { c.fillStyle = fill; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke(); }
    c.restore();
    // orientation tick
    c.save();
    c.translate(x, y);
    c.rotate((angle * Math.PI) / 180);
    c.fillStyle = ghost ? fill : "#0f172a";
    c.fillRect(-3, -42, 6, 14);
    c.restore();
  };
  const tryPlace = () => {
    const d = dist(item.x, item.y, target.x, target.y);
    const angleDiff = item.kind === "circle" ? 0 : Math.min(Math.abs(item.angle - target.angle) % 360, 360 - (Math.abs(item.angle - target.angle) % 360));
    if (d <= tolerance && angleDiff <= 22.5) {
      const earned = Math.max(4, Math.round(10 - d / tolerance * 4 - angleDiff / 22.5 * 2));
      score += earned;
      ctx.audio.feedback("good");
      setFeedback(g.feedback, `Đặt đúng! +${earned} điểm (lệch ${d.toFixed(0)}px, góc ${angleDiff.toFixed(0)}°).`, "good");
      round += 1;
      if (round >= total) {
        g.finish({ score, maxScore: total * 10, correct: total, total, message: `Đặt đủ ${total} hình, ${errors} lần thả sai.`, details: { errors, seconds: Number(((performance.now() - startedAt) / 1000).toFixed(1)) } });
      } else setup();
    } else {
      errors += 1;
      ctx.audio.feedback("bad");
      setFeedback(g.feedback, d > tolerance ? "Chưa vào bóng đích, kéo tiếp nhé." : "Vị trí ổn nhưng hướng chưa khớp — xoay hình thêm.", "bad");
    }
  };
  const rotateBtn = addFinishButton(g, "Xoay hình 45° (R)", () => { item.angle = (item.angle + 45) % 360; });
  rotateBtn.classList.remove("btn-primary");
  g.bag.listen(window, "keydown", (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === "r") item.angle = (item.angle + 45) % 360;
  });
  g.stage.onPointer("pointerdown", (pos) => { dragging = dist(pos.x, pos.y, item.x, item.y) < 70; });
  g.stage.onPointer("pointermove", (pos) => { if (dragging) { item.x = clamp(pos.x, 45, W - 45); item.y = clamp(pos.y, 45, H - 45); } });
  g.stage.onPointer("pointerup", () => { if (dragging) { dragging = false; tryPlace(); } });
  setup();
  g.stage.onDraw(() => {
    const c = g.stage.ctx;
    g.stage.clear();
    drawShape(c, target.x, target.y, target.angle, item.kind, "#38bdf8", true);
    drawShape(c, item.x, item.y, item.angle, item.kind, "#f97316");
    text(c, `Hình ${Math.min(round + 1, total)}/${total} · điểm ${score}`, W / 2, 32, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 123 — Balance Tilt */
const balanceTilt: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Di chuột/kéo sang trái–phải (hoặc phím ← →) để nghiêng ván, giữ bóng trong vùng xanh càng lâu càng tốt.");
  const duration = 25;
  const wind = [55, 95, 140][ctx.difficulty - 1];
  let tilt = 0;
  let ballX = 0; // -1..1 along beam
  let ballV = 0;
  let elapsed = 0;
  let inZone = 0;
  let falls = 0;
  let gust = 0;
  let gustTimer = 0;
  const keys = new Set<string>();

  g.stage.onPointer("pointermove", (pos) => { tilt = clamp((pos.x / W) * 2 - 1, -1, 1); });
  g.stage.onPointer("pointerdown", (pos) => { tilt = clamp((pos.x / W) * 2 - 1, -1, 1); });
  g.bag.listen(window, "keydown", (e: KeyboardEvent) => keys.add(e.key));
  g.bag.listen(window, "keyup", (e: KeyboardEvent) => keys.delete(e.key));
  ctx.setStatus("Giữ bóng ở giữa ván!");
  ctx.setProgress(0, duration);

  g.stage.onDraw((dt) => {
    if (dt > 0) {
      elapsed += dt;
      if (keys.has("ArrowLeft")) tilt = clamp(tilt - dt * 1.8, -1, 1);
      if (keys.has("ArrowRight")) tilt = clamp(tilt + dt * 1.8, -1, 1);
      gustTimer -= dt;
      if (gustTimer <= 0) { gust = ctx.rng.float(-wind, wind); gustTimer = ctx.rng.float(0.8, 1.8); }
      ballV += (tilt * 2.6 + gust / 220) * dt;
      ballV *= Math.pow(0.35, dt);
      ballX += ballV * dt;
      if (Math.abs(ballX) < 0.34) inZone += dt;
      if (Math.abs(ballX) > 1) {
        falls += 1;
        ballX = 0; ballV = 0;
        ctx.audio.feedback("bad");
        setFeedback(g.feedback, "Bóng rơi! Đặt lại ở giữa.", "bad");
      }
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      if (elapsed >= duration) {
        const pct = Math.round((inZone / duration) * 100);
        g.finish({ score: Math.max(0, pct - falls * 6), maxScore: 100, correct: pct, total: 100, message: `Giữ bóng trong vùng xanh ${pct}% thời gian, rơi ${falls} lần.`, details: { inZonePct: pct, falls } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    const cx = W / 2, cy = 330, half = 300;
    const angle = tilt * 0.22;
    // zone
    c.save(); c.translate(cx, cy); c.rotate(angle);
    c.fillStyle = "rgba(34,197,94,.35)";
    c.fillRect(-half * 0.34, -16, half * 0.68, 14);
    c.fillStyle = "#b45309";
    c.fillRect(-half, -8, half * 2, 16);
    circle(c, ballX * half, -34, 26, "#f97316", "#fff");
    c.restore();
    c.beginPath(); c.moveTo(cx - 45, 470); c.lineTo(cx + 45, 470); c.lineTo(cx, cy + 12); c.closePath();
    c.fillStyle = "#475569"; c.fill();
    text(c, `Còn ${Math.max(0, Math.ceil(duration - elapsed))}s · trong vùng ${Math.round((inZone / Math.max(1, elapsed)) * 100)}% · gió ${gust > 12 ? "→" : gust < -12 ? "←" : "·"}`, W / 2, 44, 21);
    text(c, "← nghiêng trái · nghiêng phải →", W / 2, 486, 17, "#94a3b8");
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 124 — Bilateral Coordination */
const bilateral: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Tay trái: phím A/D hoặc kéo nửa trái. Tay phải: phím ←/→ hoặc kéo nửa phải. Hứng các vật rơi đúng phía!");
  const duration = 30;
  const fallSpeed = [150, 210, 275][ctx.difficulty - 1];
  const spawnMs = [950, 760, 600][ctx.difficulty - 1];
  const paddles = [{ x: 200 }, { x: 600 }];
  const pointers = new Map<number, number>(); // pointerId -> side
  interface Drop { x: number; y: number; side: number; vy: number }
  const drops: Drop[] = [];
  let caught = 0, missed = 0, elapsed = 0, spawnAcc = 0;
  const keys = new Set<string>();

  g.bag.listen(window, "keydown", (e: KeyboardEvent) => keys.add(e.key.toLowerCase()));
  g.bag.listen(window, "keyup", (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()));
  g.stage.onPointer("pointerdown", (pos, e) => {
    const side = pos.x < W / 2 ? 0 : 1;
    pointers.set(e.pointerId, side);
    paddles[side].x = pos.x;
  });
  g.stage.onPointer("pointermove", (pos, e) => {
    const side = pointers.get(e.pointerId);
    if (side !== undefined) paddles[side].x = clamp(pos.x, side === 0 ? 55 : W / 2 + 55, side === 0 ? W / 2 - 55 : W - 55);
  });
  g.stage.onPointer("pointerup", (_pos, e) => pointers.delete(e.pointerId));
  ctx.setStatus("Hứng vật rơi bằng cả hai phía!");
  ctx.setProgress(0, duration);

  g.stage.onDraw((dt) => {
    if (dt > 0) {
      elapsed += dt;
      if (keys.has("a")) paddles[0].x -= 420 * dt;
      if (keys.has("d")) paddles[0].x += 420 * dt;
      if (keys.has("arrowleft")) paddles[1].x -= 420 * dt;
      if (keys.has("arrowright")) paddles[1].x += 420 * dt;
      paddles[0].x = clamp(paddles[0].x, 55, W / 2 - 55);
      paddles[1].x = clamp(paddles[1].x, W / 2 + 55, W - 55);
      spawnAcc += dt * 1000;
      if (spawnAcc >= spawnMs) {
        spawnAcc = 0;
        const side = ctx.rng.int(0, 1);
        drops.push({ side, x: ctx.rng.float(side === 0 ? 60 : W / 2 + 60, side === 0 ? W / 2 - 60 : W - 60), y: -20, vy: fallSpeed * ctx.rng.float(0.85, 1.2) });
      }
      for (let i = drops.length - 1; i >= 0; i -= 1) {
        const d = drops[i];
        d.y += d.vy * dt;
        if (d.y >= 452 && d.y <= 486 && Math.abs(d.x - paddles[d.side].x) < 58) {
          caught += 1; drops.splice(i, 1); ctx.audio.feedback("tick");
        } else if (d.y > H + 24) {
          missed += 1; drops.splice(i, 1);
        }
      }
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      ctx.setStatus(`Hứng ${caught} · lỡ ${missed} · còn ${Math.max(0, Math.ceil(duration - elapsed))}s`);
      if (elapsed >= duration) {
        const total = caught + missed;
        g.finish({ score: caught * 5, maxScore: Math.max(5, total * 5), correct: caught, total, message: `Hứng được ${caught}/${total} vật bằng hai tay.`, details: { caught, missed } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    c.strokeStyle = "rgba(148,163,184,.4)"; c.setLineDash([6, 8]);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.setLineDash([]);
    text(c, "TRÁI · A/D", W / 4, 34, 19, "#7dd3fc");
    text(c, "PHẢI · ←/→", (W * 3) / 4, 34, 19, "#fda4af");
    for (const d of drops) circle(c, d.x, d.y, 17, d.side === 0 ? "#38bdf8" : "#fb7185", "#fff");
    paddles.forEach((p, i) => {
      c.fillStyle = i === 0 ? "#0284c7" : "#e11d48";
      c.beginPath(); c.roundRect(p.x - 55, 458, 110, 18, 9); c.fill();
    });
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 125 — Moving Target Tracking */
const tracking: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Di chuột/ngón tay bám theo vòng tròn đang chuyển động. Giữ con trỏ trong vòng càng lâu càng tốt.");
  const duration = 20;
  const speed = [0.75, 1.1, 1.5][ctx.difficulty - 1];
  const radius = [58, 48, 38][ctx.difficulty - 1];
  const seedA = ctx.rng.float(0, 9), seedB = ctx.rng.float(0, 9);
  let pointer: { x: number; y: number } | null = null;
  let elapsed = 0, inside = 0, distSum = 0, samples = 0;
  const targetAt = (t: number) => ({
    x: W / 2 + Math.sin(t * speed + seedA) * 265 + Math.sin(t * speed * 2.7 + seedB) * 55,
    y: H / 2 + Math.sin(t * speed * 1.6 + seedB) * 145 + Math.cos(t * speed * 3.1 + seedA) * 34,
  });
  g.stage.onPointer("pointermove", (pos) => { pointer = pos; });
  g.stage.onPointer("pointerdown", (pos) => { pointer = pos; });
  ctx.setStatus("Bám theo vòng tròn!");
  ctx.setProgress(0, duration);
  g.stage.onDraw((dt, t) => {
    const target = targetAt(t);
    if (dt > 0 && pointer) {
      elapsed += dt;
      const d = dist(pointer.x, pointer.y, target.x, target.y);
      distSum += d; samples += 1;
      if (d <= radius) inside += dt;
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      if (elapsed >= duration) {
        const pct = Math.round((inside / duration) * 100);
        g.finish({ score: pct, maxScore: 100, correct: pct, total: 100, message: `Ở trong vòng ${pct}% thời gian, lệch trung bình ${samples ? (distSum / samples).toFixed(0) : 0}px.`, details: { insidePct: pct, avgDistancePx: samples ? Number((distSum / samples).toFixed(1)) : 0 } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    const on = pointer ? dist(pointer.x, pointer.y, target.x, target.y) <= radius : false;
    circle(c, target.x, target.y, radius, on ? "rgba(34,197,94,.4)" : "rgba(249,115,22,.35)", on ? "#22c55e" : "#f97316");
    circle(c, target.x, target.y, 7, "#fff");
    if (pointer) circle(c, pointer.x, pointer.y, 9, "#facc15", "#0f172a");
    text(c, pointer ? `Còn ${Math.max(0, Math.ceil(duration - elapsed))}s · trong vòng ${elapsed ? Math.round((inside / elapsed) * 100) : 0}%` : "Di chuột vào sân để bắt đầu tính giờ", W / 2, 36, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 126 — Mirror Drawing */
const mirrorDrawing: MiniGameFactory = (root, ctx) => {
  const invertY = ctx.difficulty >= 3;
  const g = stageGame(root, ctx, invertY
    ? "Điều khiển bị đảo gương cả hai trục! Kéo để vẽ qua các điểm số theo thứ tự."
    : "Điều khiển bị đảo gương trái–phải! Kéo để vẽ qua các điểm số theo thứ tự.");
  const shapes: Array<Array<[number, number]>> = [
    [[400, 90], [470, 230], [620, 230], [500, 320], [545, 460], [400, 375], [255, 460], [300, 320], [180, 230], [330, 230], [400, 90]],
    [[190, 430], [190, 250], [400, 110], [610, 250], [610, 430], [470, 430], [470, 320], [330, 320], [330, 430], [190, 430]],
    [[150, 400], [300, 150], [450, 400], [600, 150], [680, 400], [520, 400], [450, 280], [380, 400], [220, 400], [150, 400]],
  ];
  const points = ctx.rng.pick(shapes);
  const checkpoints = points.slice(0, -1);
  const tolerance = [52, 42, 34][ctx.difficulty - 1];
  let next = 0;
  let drawing = false;
  let cursor = { x: W / 2, y: H / 2 };
  const trail: Array<{ x: number; y: number }> = [];
  const startedAt = performance.now();

  const complete = () => {
    const seconds = (performance.now() - startedAt) / 1000;
    const score = Math.round((next / checkpoints.length) * 80 + (next === checkpoints.length ? Math.max(0, 20 - Math.max(0, seconds - 25)) : 0));
    g.finish({ score, maxScore: 100, correct: next, total: checkpoints.length, message: `Qua ${next}/${checkpoints.length} điểm trong ${seconds.toFixed(0)} giây với điều khiển đảo gương.`, details: { seconds: Number(seconds.toFixed(1)) } });
  };
  addFinishButton(g, "Kết thúc lượt", complete);
  const mapPos = (pos: { x: number; y: number }) => ({ x: W - pos.x, y: invertY ? H - pos.y : pos.y });
  g.stage.onPointer("pointerdown", (pos) => { drawing = true; cursor = mapPos(pos); trail.push({ ...cursor }); });
  g.stage.onPointer("pointermove", (pos) => {
    cursor = mapPos(pos);
    if (!drawing) return;
    trail.push({ ...cursor });
    if (next < checkpoints.length && dist(cursor.x, cursor.y, checkpoints[next][0], checkpoints[next][1]) <= tolerance) {
      next += 1;
      ctx.audio.feedback("tick");
      ctx.setProgress(next, checkpoints.length);
      ctx.setStatus(`Đã qua ${next}/${checkpoints.length} điểm.`);
      if (next >= checkpoints.length) complete();
    }
  });
  g.stage.onPointer("pointerup", () => { drawing = false; });
  ctx.setProgress(0, checkpoints.length);
  g.stage.onDraw(() => {
    const c = g.stage.ctx;
    g.stage.clear();
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.strokeStyle = "rgba(56,189,248,.55)"; c.lineWidth = 4; c.stroke();
    if (trail.length > 1) {
      c.beginPath();
      trail.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.strokeStyle = "#facc15"; c.lineWidth = 4; c.lineJoin = "round"; c.stroke();
    }
    checkpoints.forEach(([x, y], i) => {
      circle(c, x, y, i === next ? 20 : 15, i < next ? "#22c55e" : i === next ? "#f97316" : "#334155", "#fff");
      text(c, String(i + 1), x, y, 15, "#fff");
    });
    circle(c, cursor.x, cursor.y, 9, "#facc15", "#0f172a");
    text(c, `Điểm tiếp theo: ${Math.min(next + 1, checkpoints.length)}/${checkpoints.length}`, W / 2, 32, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 127 — Rhythm + Counting */
const rhythmCounting: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const beatMs = [800, 650, 520][ctx.difficulty - 1];
  const totalBeats = 28;
  wrap.appendChild(promptBox("Gõ nút GÕ NHỊP (hoặc phím Space) đúng mỗi nhịp đèn sáng, đồng thời trả lời phép tính xuất hiện."));
  const lamp = el("div", "big-symbol", "●");
  lamp.style.color = "#334155";
  const mathBox = el("div", "game-visual", "Sẵn sàng?");
  const feedback = feedbackBox();
  const tapBtn = button("GÕ NHỊP", "btn btn-primary");
  tapBtn.dataset.testid = "primary-action";
  tapBtn.style.minHeight = "4.5rem";
  tapBtn.style.fontSize = "1.4rem";
  const choices = el("div", "choice-grid");
  wrap.append(lamp, mathBox, tapBtn, choices, feedback);
  root.appendChild(wrap);

  let beat = 0;
  let beatAt = 0;
  let running = false;
  let tappedThisBeat = false;
  let beatScore = 0;
  let mathCorrect = 0;
  let mathTotal = 0;
  let mathAnswer: number | null = null;

  const newMath = () => {
    const a = ctx.rng.int(3, 9 + ctx.difficulty * 6);
    const b = ctx.rng.int(2, 9);
    const op = ctx.rng.pick(["+", "-", "×"] as const);
    mathAnswer = op === "+" ? a + b : op === "-" ? a - b : a * b;
    mathTotal += 1;
    mathBox.textContent = `${a} ${op} ${b} = ?`;
    choices.replaceChildren();
    const opts = ctx.rng.shuffle([mathAnswer, mathAnswer + ctx.rng.int(1, 4), mathAnswer - ctx.rng.int(1, 4), mathAnswer + 10]);
    for (const value of opts) {
      const btn = button(String(value), "btn choice-btn", () => {
        if (value === mathAnswer) { mathCorrect += 1; ctx.audio.feedback("good"); setFeedback(feedback, "Tính đúng! Vẫn giữ nhịp nhé.", "good"); }
        else { ctx.audio.feedback("bad"); setFeedback(feedback, `Sai rồi, đáp án ${mathAnswer}.`, "bad"); }
        mathAnswer = null;
        choices.replaceChildren();
        mathBox.textContent = "Giữ nhịp…";
      });
      choices.appendChild(btn);
    }
  };

  const endGame = () => {
    running = false;
    const maxScore = totalBeats * 3 + 6 * 5;
    finish({
      score: beatScore + mathCorrect * 5, maxScore, correct: mathCorrect, total: mathTotal,
      message: `Điểm nhịp ${beatScore}/${totalBeats * 3}, tính đúng ${mathCorrect}/${mathTotal} phép trong lúc gõ nhịp.`,
      details: { beatScore, mathCorrect, mathTotal },
    });
  };

  const doBeat = () => {
    if (!running || bag.isDisposed) return;
    beat += 1;
    beatAt = performance.now();
    tappedThisBeat = false;
    lamp.style.color = "#facc15";
    void ctx.audio.tone(beat % 4 === 1 ? 880 : 587, 0.12, { gain: 0.3 }).catch(() => undefined);
    bag.timeout(() => { lamp.style.color = "#334155"; }, 160);
    ctx.setProgress(beat, totalBeats);
    ctx.setStatus(`Nhịp ${beat}/${totalBeats} · điểm nhịp ${beatScore}`);
    if (beat % 5 === 3 && mathAnswer === null && mathTotal < 6) newMath();
    if (beat >= totalBeats) bag.timeout(endGame, beatMs);
    else bag.timeout(doBeat, beatMs);
  };

  const tap = () => {
    if (!running) {
      running = true;
      tapBtn.textContent = "GÕ NHỊP";
      void ctx.audio.ensure().catch(() => undefined);
      doBeat();
      return;
    }
    if (tappedThisBeat) return;
    tappedThisBeat = true;
    const err = Math.abs(performance.now() - beatAt);
    const earned = err <= 90 ? 3 : err <= 180 ? 2 : err <= 300 ? 1 : 0;
    beatScore += earned;
    setFeedback(feedback, earned === 3 ? "Đúng nhịp!" : earned > 0 ? `Lệch ${Math.round(err)}ms.` : "Lệch nhịp nhiều.", earned > 0 ? "good" : "bad");
  };
  tapBtn.textContent = "BẮT ĐẦU + GÕ NHỊP";
  tapBtn.addEventListener("click", tap);
  bag.listen(window, "keydown", (e: KeyboardEvent) => {
    if (e.code === "Space") { e.preventDefault(); tap(); }
  });
  ctx.setStatus("Nhấn BẮT ĐẦU, rồi gõ theo đèn/tiếng nhịp.");
  ctx.setProgress(0, totalBeats);
  return { dispose: () => bag.dispose() };
};

/* 128 — Keyboard + Mouse Task */
const keyboardMouse: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Di chuyển bằng WASD/phím mũi tên (hoặc kéo), chạm vào hình xanh lá để thu thập, bấm chuột vào hình đỏ để phá. Tránh chạm hình đỏ!");
  const duration = 35;
  const spawnMs = [1100, 900, 720][ctx.difficulty - 1];
  const player = { x: W / 2, y: H / 2 };
  const keys = new Set<string>();
  interface Orb { x: number; y: number; good: boolean; r: number }
  const orbs: Orb[] = [];
  let collected = 0, shot = 0, hurt = 0, elapsed = 0, spawnAcc = 0;
  let dragTarget: { x: number; y: number } | null = null;

  g.bag.listen(window, "keydown", (e: KeyboardEvent) => keys.add(e.key.toLowerCase()));
  g.bag.listen(window, "keyup", (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()));
  g.stage.onPointer("pointerdown", (pos) => {
    // click a red orb to shoot it; otherwise set drag destination
    const hit = orbs.findIndex((o) => !o.good && dist(pos.x, pos.y, o.x, o.y) <= o.r + 8);
    if (hit >= 0) {
      orbs.splice(hit, 1);
      shot += 1;
      ctx.audio.feedback("tick");
    } else dragTarget = pos;
  });
  g.stage.onPointer("pointermove", (pos, e) => { if (e.buttons > 0 && dragTarget) dragTarget = pos; });
  g.stage.onPointer("pointerup", () => { dragTarget = null; });
  ctx.setStatus("Thu hình xanh, bắn hình đỏ!");
  ctx.setProgress(0, duration);

  g.stage.onDraw((dt) => {
    if (dt > 0) {
      elapsed += dt;
      const speed = 330;
      if (keys.has("a") || keys.has("arrowleft")) player.x -= speed * dt;
      if (keys.has("d") || keys.has("arrowright")) player.x += speed * dt;
      if (keys.has("w") || keys.has("arrowup")) player.y -= speed * dt;
      if (keys.has("s") || keys.has("arrowdown")) player.y += speed * dt;
      if (dragTarget) {
        const d = dist(player.x, player.y, dragTarget.x, dragTarget.y);
        if (d > 6) {
          player.x += ((dragTarget.x - player.x) / d) * Math.min(d, speed * dt);
          player.y += ((dragTarget.y - player.y) / d) * Math.min(d, speed * dt);
        }
      }
      player.x = clamp(player.x, 26, W - 26);
      player.y = clamp(player.y, 60, H - 26);
      spawnAcc += dt * 1000;
      if (spawnAcc >= spawnMs && orbs.length < 9) {
        spawnAcc = 0;
        orbs.push({ x: ctx.rng.float(60, W - 60), y: ctx.rng.float(90, H - 60), good: ctx.rng.bool(0.55), r: 24 });
      }
      for (let i = orbs.length - 1; i >= 0; i -= 1) {
        const o = orbs[i];
        if (dist(player.x, player.y, o.x, o.y) <= o.r + 20) {
          if (o.good) { collected += 1; ctx.audio.feedback("good"); }
          else { hurt += 1; ctx.audio.feedback("bad"); setFeedback(g.feedback, "Chạm hình đỏ! Hãy bấm chuột phá nó từ xa.", "bad"); }
          orbs.splice(i, 1);
        }
      }
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      ctx.setStatus(`Thu ${collected} · bắn ${shot} · chạm đỏ ${hurt} · còn ${Math.max(0, Math.ceil(duration - elapsed))}s`);
      if (elapsed >= duration) {
        const score = Math.max(0, collected * 10 + shot * 6 - hurt * 8);
        g.finish({ score, maxScore: 200, correct: collected + shot, total: collected + shot + hurt, message: `Thu ${collected} hình xanh, bắn ${shot} hình đỏ, chạm đỏ ${hurt} lần.`, details: { collected, shot, hurt } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    for (const o of orbs) {
      if (o.good) circle(c, o.x, o.y, o.r, "#22c55e", "#fff");
      else {
        c.fillStyle = "#ef4444";
        c.beginPath();
        c.moveTo(o.x, o.y - o.r); c.lineTo(o.x + o.r, o.y + o.r); c.lineTo(o.x - o.r, o.y + o.r); c.closePath(); c.fill();
        c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke();
      }
    }
    circle(c, player.x, player.y, 20, "#38bdf8", "#fff");
    circle(c, player.x, player.y, 6, "#0f172a");
    text(c, `Thu ${collected} · Bắn ${shot} · Đỏ ${hurt}`, W / 2, 32, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 129 — Listen While Typing */
const listenTyping: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const words = ["mặt trời", "con sông", "bàn phím", "học tập", "trí nhớ", "không gian", "ảo ảnh", "âm nhạc", "hình học", "phản xạ", "tập trung", "sáng tạo", "bầu trời", "cây cầu", "ngôi sao", "dòng chảy"];
  const duration = 45;
  wrap.appendChild(promptBox("Gõ lại từ hiển thị. Nghe thấy tiếng CAO (bíp cao) thì nhấn nút TÍN HIỆU hoặc phím F; tiếng thấp thì bỏ qua."));
  const wordBox = el("div", "game-visual", "Nhấn Bắt đầu");
  const feedback = feedbackBox();
  const input = el("input", "text-input");
  input.type = "text";
  input.placeholder = "Gõ từ ở đây rồi Enter";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Gõ lại từ hiển thị");
  const signalBtn = button("TÍN HIỆU!", "btn btn-primary");
  signalBtn.dataset.testid = "primary-action";
  signalBtn.style.minHeight = "3.6rem";
  const startBtn = button("Bắt đầu nghe + gõ", "btn btn-primary");
  wrap.append(wordBox, input, signalBtn, startBtn, feedback);
  root.appendChild(wrap);

  let running = false;
  let currentWord = "";
  let wordsDone = 0;
  let charsCorrect = 0;
  let signalHits = 0, signalMissed = 0, falseAlarms = 0;
  let signalActiveUntil = 0;
  let elapsed = 0;

  const nextWord = () => {
    currentWord = ctx.rng.pick(words);
    wordBox.textContent = currentWord;
    input.value = "";
    input.focus();
  };
  const endGame = () => {
    if (!running) return;
    running = false;
    const score = wordsDone * 10 + signalHits * 8 - falseAlarms * 4 - signalMissed * 3;
    finish({
      score: Math.max(0, score), maxScore: 220, correct: wordsDone + signalHits, total: wordsDone + signalHits + signalMissed + falseAlarms,
      message: `Gõ xong ${wordsDone} từ (${charsCorrect} ký tự đúng), bắt tín hiệu cao ${signalHits} lần, lỡ ${signalMissed}, bấm nhầm ${falseAlarms}.`,
      details: { wordsDone, signalHits, signalMissed, falseAlarms },
    });
  };
  const pressSignal = () => {
    if (!running) return;
    if (performance.now() <= signalActiveUntil) {
      signalHits += 1;
      signalActiveUntil = 0;
      ctx.audio.feedback("good");
      setFeedback(feedback, "Bắt đúng tín hiệu cao!", "good");
    } else {
      falseAlarms += 1;
      ctx.audio.feedback("bad");
      setFeedback(feedback, "Chưa có tín hiệu cao — bấm nhầm.", "bad");
    }
  };
  signalBtn.addEventListener("click", () => { pressSignal(); input.focus(); });
  bag.listen(window, "keydown", (e: KeyboardEvent) => {
    if (running && e.key.toLowerCase() === "f" && document.activeElement !== input) pressSignal();
    else if (running && e.key.toLowerCase() === "f" && e.ctrlKey) { e.preventDefault(); pressSignal(); }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && running) {
      const typed = input.value.trim().toLowerCase();
      if (typed === currentWord) {
        wordsDone += 1;
        charsCorrect += currentWord.replace(/\s/g, "").length;
        ctx.audio.feedback("tick");
        setFeedback(feedback, `Đúng từ! Đã xong ${wordsDone} từ.`, "good");
        nextWord();
      } else {
        setFeedback(feedback, "Chưa khớp từ hiển thị, gõ lại nhé.", "bad");
        input.select();
      }
    }
  });

  startBtn.addEventListener("click", () => {
    if (running) return;
    running = true;
    startBtn.remove();
    void ctx.audio.ensure().catch(() => undefined);
    nextWord();
    const tickMs = [2600, 2100, 1700][ctx.difficulty - 1];
    bag.interval(() => {
      if (!running) return;
      const high = ctx.rng.bool(0.45);
      void ctx.audio.tone(high ? 1320 : 392, 0.28, { gain: 0.35 }).catch(() => undefined);
      if (high) {
        signalActiveUntil = performance.now() + 1400;
        bag.timeout(() => {
          if (running && signalActiveUntil !== 0 && performance.now() > signalActiveUntil) {
            signalMissed += 1;
            signalActiveUntil = 0;
            setFeedback(feedback, "Lỡ mất tín hiệu cao!", "bad");
          }
        }, 1450);
      }
    }, tickMs);
    bag.interval(() => {
      elapsed += 1;
      ctx.setProgress(Math.min(duration, elapsed), duration);
      ctx.setStatus(`Từ xong ${wordsDone} · tín hiệu ${signalHits} · còn ${Math.max(0, duration - elapsed)}s`);
      if (elapsed >= duration) endGame();
    }, 1000);
  });
  ctx.setStatus("Cần âm thanh: nhấn Bắt đầu để mở tiếng.");
  ctx.setProgress(0, duration);
  return { dispose: () => bag.dispose() };
};

/* 130 — Juggling Timing */
const juggling: MiniGameFactory = (root, ctx) => {
  const g = stageGame(root, ctx, "Di chuyển thanh hứng để đỡ bóng nảy lên. Đừng để bóng rơi xuống đất!");
  const duration = 30;
  const ballCount = [2, 3, 4][ctx.difficulty - 1];
  const gravity = [620, 760, 920][ctx.difficulty - 1];
  interface Ball { x: number; y: number; vx: number; vy: number; color: string }
  const colors = ["#f97316", "#38bdf8", "#a78bfa", "#22c55e"];
  const balls: Ball[] = Array.from({ length: ballCount }, (_, i) => ({
    x: 160 + i * 170, y: 140 + (i % 2) * 90, vx: ctx.rng.float(-130, 130), vy: ctx.rng.float(-60, 60), color: colors[i],
  }));
  let paddleX = W / 2;
  let bounces = 0, drops = 0, elapsed = 0;
  g.stage.onPointer("pointermove", (pos) => { paddleX = clamp(pos.x, 70, W - 70); });
  g.stage.onPointer("pointerdown", (pos) => { paddleX = clamp(pos.x, 70, W - 70); });
  ctx.setStatus("Đỡ bóng bằng thanh hứng!");
  ctx.setProgress(0, duration);
  g.stage.onDraw((dt) => {
    if (dt > 0) {
      elapsed += dt;
      for (const b of balls) {
        b.vy += gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < 24 || b.x > W - 24) { b.vx *= -1; b.x = clamp(b.x, 24, W - 24); }
        if (b.y < 70) { b.y = 70; b.vy = Math.abs(b.vy) * 0.9; }
        if (b.vy > 0 && b.y >= 452 && b.y <= 486 && Math.abs(b.x - paddleX) <= 78) {
          b.y = 452;
          b.vy = -Math.sqrt(2 * gravity * ctx.rng.float(250, 330));
          b.vx = clamp(b.vx + (b.x - paddleX) * 2.4, -300, 300);
          bounces += 1;
          ctx.audio.feedback("tick");
        }
        if (b.y > H + 30) {
          drops += 1;
          b.x = ctx.rng.float(120, W - 120); b.y = 90; b.vy = 0; b.vx = ctx.rng.float(-120, 120);
          ctx.audio.feedback("bad");
          setFeedback(g.feedback, "Một quả bóng rơi! Nó được thả lại từ trên.", "bad");
        }
      }
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      ctx.setStatus(`Đỡ ${bounces} lần · rơi ${drops} · còn ${Math.max(0, Math.ceil(duration - elapsed))}s`);
      if (elapsed >= duration) {
        g.finish({ score: Math.max(0, bounces * 4 - drops * 10), maxScore: 200, correct: bounces, total: bounces + drops, message: `Đỡ bóng ${bounces} lần, rơi ${drops} lần trong ${duration} giây.`, details: { bounces, drops } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    c.fillStyle = "#1e293b"; c.fillRect(0, 486, W, H - 486);
    for (const b of balls) circle(c, b.x, b.y, 22, b.color, "#fff");
    c.fillStyle = "#e2e8f0";
    c.beginPath(); c.roundRect(paddleX - 72, 458, 144, 18, 9); c.fill();
    text(c, `Đỡ ${bounces} · Rơi ${drops}`, W / 2, 34, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 131 — Obstacle Avoidance */
const obstacleAvoidance: MiniGameFactory = (root, ctx) => {
  const inverted = ctx.difficulty >= 3;
  const g = stageGame(root, ctx, inverted
    ? "Điều khiển bị ĐẢO trái–phải! Né chướng ngại đỏ, ăn sao vàng. Di chuột/kéo hoặc phím ← →."
    : "Né chướng ngại đỏ, ăn sao vàng. Di chuột/kéo hoặc phím ← → ↑ ↓.");
  const duration = 30;
  const speed = [230, 310, 400][ctx.difficulty - 1];
  const spawnMs = [780, 620, 500][ctx.difficulty - 1];
  const player = { x: W / 2, y: 430 };
  const keys = new Set<string>();
  interface Thing { x: number; y: number; star: boolean; vy: number }
  const things: Thing[] = [];
  let stars = 0, hits = 0, elapsed = 0, spawnAcc = 0, invuln = 0;
  let pointerX: number | null = null;

  g.bag.listen(window, "keydown", (e: KeyboardEvent) => keys.add(e.key.toLowerCase()));
  g.bag.listen(window, "keyup", (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()));
  g.stage.onPointer("pointermove", (pos) => { pointerX = pos.x; player.y = clamp(pos.y, 90, H - 30); });
  g.stage.onPointer("pointerdown", (pos) => { pointerX = pos.x; player.y = clamp(pos.y, 90, H - 30); });
  ctx.setStatus("Né đỏ, ăn sao!");
  ctx.setProgress(0, duration);

  g.stage.onDraw((dt) => {
    if (dt > 0) {
      elapsed += dt;
      invuln = Math.max(0, invuln - dt);
      const dir = inverted ? -1 : 1;
      if (keys.has("arrowleft") || keys.has("a")) player.x -= dir * 420 * dt;
      if (keys.has("arrowright") || keys.has("d")) player.x += dir * 420 * dt;
      if (keys.has("arrowup") || keys.has("w")) player.y -= 320 * dt;
      if (keys.has("arrowdown") || keys.has("s")) player.y += 320 * dt;
      if (pointerX !== null) {
        const targetX = inverted ? W - pointerX : pointerX;
        player.x += clamp(targetX - player.x, -560 * dt, 560 * dt);
      }
      player.x = clamp(player.x, 28, W - 28);
      player.y = clamp(player.y, 80, H - 28);
      spawnAcc += dt * 1000;
      if (spawnAcc >= spawnMs) {
        spawnAcc = 0;
        things.push({ x: ctx.rng.float(45, W - 45), y: -26, star: ctx.rng.bool(0.32), vy: speed * ctx.rng.float(0.85, 1.25) });
      }
      for (let i = things.length - 1; i >= 0; i -= 1) {
        const t = things[i];
        t.y += t.vy * dt;
        if (dist(player.x, player.y, t.x, t.y) < 42) {
          if (t.star) { stars += 1; ctx.audio.feedback("good"); }
          else if (invuln <= 0) { hits += 1; invuln = 0.9; ctx.audio.feedback("bad"); setFeedback(g.feedback, "Va chướng ngại!", "bad"); }
          things.splice(i, 1);
        } else if (t.y > H + 30) things.splice(i, 1);
      }
      ctx.setProgress(Math.min(duration, Math.floor(elapsed)), duration);
      ctx.setStatus(`Sao ${stars} · va ${hits} · còn ${Math.max(0, Math.ceil(duration - elapsed))}s`);
      if (elapsed >= duration) {
        g.finish({ score: Math.max(0, stars * 12 - hits * 10 + 40), maxScore: 220, correct: stars, total: stars + hits, message: `Ăn ${stars} sao, va chướng ngại ${hits} lần.`, details: { stars, hits } });
      }
    }
    const c = g.stage.ctx;
    g.stage.clear();
    for (const t of things) {
      if (t.star) text(c, "★", t.x, t.y, 40, "#facc15");
      else {
        c.fillStyle = "#ef4444";
        c.beginPath(); c.roundRect(t.x - 24, t.y - 24, 48, 48, 10); c.fill();
        text(c, "✕", t.x, t.y, 26, "#fff");
      }
    }
    circle(c, player.x, player.y, 22, invuln > 0 ? "#fda4af" : "#38bdf8", "#fff");
    text(c, `★ ${stars} · Va ${hits}`, W / 2, 34, 20);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

/* 132 — Fine Motor Sorting */
const fineMotorSorting: MiniGameFactory = (root, ctx) => {
  const rule = ctx.difficulty === 1 ? "hình" : ctx.difficulty === 2 ? "màu" : "hình + màu";
  const g = stageGame(root, ctx, `Kéo từng vật nhỏ vào đúng thùng theo ${rule}. Thả sai sẽ bị tính lỗi và vật quay lại.`);
  const total = [8, 12, 14][ctx.difficulty - 1];
  const shapes = ["circle", "square", "triangle"] as const;
  const colors = [
    { name: "đỏ", hex: "#ef4444" },
    { name: "xanh", hex: "#38bdf8" },
    { name: "vàng", hex: "#facc15" },
  ];
  const shapeName: Record<string, string> = { circle: "tròn", square: "vuông", triangle: "tam giác" };
  interface Item { shape: string; color: number; x: number; y: number; homeX: number; homeY: number }
  const items: Item[] = Array.from({ length: total }, (_, i) => {
    const col = i % 7, row = Math.floor(i / 7);
    const x = 90 + col * 104, y = 120 + row * 92;
    return { shape: ctx.rng.pick(shapes), color: ctx.rng.int(0, 2), x, y, homeX: x, homeY: y };
  });
  const bins = ctx.difficulty === 1
    ? shapes.map((s) => ({ label: shapeName[s], test: (it: Item) => it.shape === s }))
    : ctx.difficulty === 2
      ? colors.map((col, i) => ({ label: col.name, test: (it: Item) => it.color === i }))
      : [
          { label: "tròn đỏ", test: (it: Item) => it.shape === "circle" && it.color === 0 },
          { label: "vuông xanh", test: (it: Item) => it.shape === "square" && it.color === 1 },
          { label: "tam giác vàng", test: (it: Item) => it.shape === "triangle" && it.color === 2 },
          { label: "khác", test: (it: Item) => !((it.shape === "circle" && it.color === 0) || (it.shape === "square" && it.color === 1) || (it.shape === "triangle" && it.color === 2)) },
        ];
  const binRect = (i: number) => {
    const bw = (W - 80) / bins.length;
    return { x: 40 + i * bw + 6, y: 400, w: bw - 12, h: 92 };
  };
  let placed = 0, errors = 0;
  let dragging: Item | null = null;
  const startedAt = performance.now();
  const size = [26, 21, 17][ctx.difficulty - 1];

  const drawItem = (c: CanvasRenderingContext2D, it: Item) => {
    c.fillStyle = colors[it.color].hex;
    c.strokeStyle = "#fff"; c.lineWidth = 2;
    c.beginPath();
    if (it.shape === "circle") c.arc(it.x, it.y, size, 0, Math.PI * 2);
    else if (it.shape === "square") c.rect(it.x - size, it.y - size, size * 2, size * 2);
    else { c.moveTo(it.x, it.y - size - 4); c.lineTo(it.x + size + 3, it.y + size); c.lineTo(it.x - size - 3, it.y + size); c.closePath(); }
    c.fill(); c.stroke();
  };

  g.stage.onPointer("pointerdown", (pos) => {
    dragging = [...items].reverse().find((it) => dist(pos.x, pos.y, it.x, it.y) <= size + 14) ?? null;
  });
  g.stage.onPointer("pointermove", (pos) => {
    if (dragging) { dragging.x = pos.x; dragging.y = pos.y; }
  });
  g.stage.onPointer("pointerup", (pos) => {
    if (!dragging) return;
    const it = dragging;
    dragging = null;
    const binIndex = bins.findIndex((_b, i) => {
      const r = binRect(i);
      return pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h;
    });
    if (binIndex >= 0 && bins[binIndex].test(it)) {
      items.splice(items.indexOf(it), 1);
      placed += 1;
      ctx.audio.feedback("good");
      ctx.setProgress(placed, total);
      ctx.setStatus(`Đã xếp ${placed}/${total} · lỗi ${errors}`);
      if (placed >= total) {
        const seconds = (performance.now() - startedAt) / 1000;
        const score = Math.max(10, 100 - errors * 7 - Math.max(0, Math.round(seconds - 35)));
        g.finish({ score, maxScore: 100, correct: placed, total, message: `Xếp đủ ${total} vật trong ${seconds.toFixed(0)} giây, ${errors} lần thả sai.`, details: { errors, seconds: Number(seconds.toFixed(1)) } });
      }
    } else if (binIndex >= 0) {
      errors += 1;
      it.x = it.homeX; it.y = it.homeY;
      ctx.audio.feedback("bad");
      setFeedback(g.feedback, `Sai thùng! Vật này là ${shapeName[it.shape]} ${colors[it.color].name}.`, "bad");
    } else {
      it.x = it.homeX; it.y = it.homeY;
    }
  });
  ctx.setProgress(0, total);
  ctx.setStatus(`Kéo vật vào thùng theo ${rule}.`);
  g.stage.onDraw(() => {
    const c = g.stage.ctx;
    g.stage.clear();
    text(c, `Đã xếp ${placed}/${total} · lỗi ${errors}`, W / 2, 38, 20);
    bins.forEach((bin, i) => {
      const r = binRect(i);
      c.strokeStyle = "#38bdf8"; c.lineWidth = 3; c.setLineDash([9, 6]);
      c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 14); c.stroke(); c.setLineDash([]);
      text(c, bin.label, r.x + r.w / 2, r.y + r.h / 2, 21, "#bae6fd");
    });
    for (const it of items) drawItem(c, it);
  });
  g.stage.startLoop();
  return { dispose: () => g.bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "steady-hand-trace": steadyHandTrace,
  "precision-drag": precisionDrag,
  "balance-tilt": balanceTilt,
  "bilateral-coordination": bilateral,
  "moving-target-tracking": tracking,
  "mirror-drawing": mirrorDrawing,
  "rhythm-counting": rhythmCounting,
  "keyboard-mouse-task": keyboardMouse,
  "listen-while-typing": listenTyping,
  "juggling-timing": juggling,
  "obstacle-avoidance": obstacleAvoidance,
  "fine-motor-sorting": fineMotorSorting,
};

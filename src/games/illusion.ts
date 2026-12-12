import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import { choiceRoundsGame, type ChoiceRound } from "../shell/engines";
import { THREE, ThreeStage, box, sphere } from "../shell/threeStage";
import type { MiniGameContext, MiniGameFactory } from "../shell/types";

/* ---------- SVG helpers ---------- */

type SvgAttrs = Record<string, string | number>;

function svgRoot(width = 640, height = 400, label = "Hình ảo ảnh thị giác"): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  svg.style.maxWidth = "100%";
  svg.style.height = "auto";
  svg.style.borderRadius = "16px";
  return svg;
}

/** ChoiceRound visuals must be HTMLElement; wrap the SVG node. */
function wrapVisual(svg: SVGSVGElement): HTMLDivElement {
  const wrap = el("div");
  wrap.style.display = "flex";
  wrap.style.justifyContent = "center";
  wrap.appendChild(svg);
  return wrap;
}

function shape<K extends keyof SVGElementTagNameMap>(
  parent: SVGElement,
  tag: K,
  attrs: SvgAttrs,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
}

function line(parent: SVGElement, x1: number, y1: number, x2: number, y2: number, stroke = "#e2e8f0", width = 4): void {
  shape(parent, "line", { x1, y1, x2, y2, stroke, "stroke-width": width, "stroke-linecap": "round" });
}

function label(parent: SVGElement, x: number, y: number, text: string, fill = "#f8fafc", size = 28): void {
  const node = shape(parent, "text", {
    x, y, fill, "font-size": size, "font-weight": 800, "text-anchor": "middle",
    "font-family": "system-ui, sans-serif",
  });
  node.textContent = text;
}

function bg(svg: SVGSVGElement, color = "#111827"): void {
  shape(svg, "rect", { x: 0, y: 0, width: 640, height: 400, fill: color });
}

function opts(ctx: MiniGameContext, labels: string[], correctIndex: number) {
  return ctx.rng.shuffle(labels.map((text, i) => ({ label: text, correct: i === correctIndex })));
}

function roundsCount(ctx: MiniGameContext, base = 4): number {
  return base + ctx.difficulty; // 5..7 rounds, difficulty also changes stimuli below
}

/* ---------- Shared custom-game scaffolding ---------- */

interface Shell {
  bag: DisposeBag;
  wrap: HTMLDivElement;
  feedback: HTMLDivElement;
  finishOnce: (score: number, maxScore: number, correct: number, total: number, message: string) => void;
}

function shell(root: HTMLElement, ctx: MiniGameContext, prompt: string): Shell {
  const bag = new DisposeBag();
  let finished = false;
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(prompt));
  const feedback = feedbackBox();
  root.appendChild(wrap);
  return {
    bag,
    wrap,
    feedback,
    finishOnce(score, maxScore, correct, total, message) {
      if (finished || bag.isDisposed) return;
      finished = true;
      ctx.finish({ score: Math.round(score), maxScore, correct, total, message });
    },
  };
}

function stageHost(wrap: HTMLElement): HTMLDivElement {
  const host = el("div", "game-visual");
  host.style.width = "100%";
  host.style.display = "flex";
  host.style.justifyContent = "center";
  wrap.appendChild(host);
  return host;
}

function sliderRow(
  wrap: HTMLElement,
  ariaLabel: string,
  min: number,
  max: number,
  value: number,
  onInput: (value: number) => void,
): HTMLInputElement {
  const slider = el("input", "game-slider");
  slider.type = "range";
  slider.min = String(min);
  slider.max = String(max);
  slider.step = "0.5";
  slider.value = String(value);
  slider.setAttribute("aria-label", ariaLabel);
  slider.addEventListener("input", () => onInput(Number(slider.value)));
  wrap.appendChild(slider);
  return slider;
}

/** Remove and dispose all scene children before rebuilding a round. */
function clearScene(stage: ThreeStage): void {
  stage.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((m) => m.dispose());
    }
  });
  stage.scene.clear();
}

/* ---------- #97 Impossible Bridge (Three.js manipulation) ---------- */

const impossibleBridge: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Kéo thanh trượt để xoay đoạn cầu bên phải cho hai đầu cầu thẳng hàng, rồi bấm Nối cầu.");
  const host = stageHost(s.wrap);
  const stage = new ThreeStage(host, { background: 0x0b1020 });
  stage.camera.position.set(0, 4.6, 10.5);
  stage.camera.lookAt(0, 1.1, 0);

  const tolerance = [14, 9, 5][ctx.difficulty - 1];
  const totalRounds = 2 + ctx.difficulty;
  let round = 0;
  let score = 0;
  let correct = 0;
  let targetAngle = 0;
  let currentAngle = 0;
  let rightGroup = new THREE.Group();
  let locked = false;

  const buildRound = () => {
    clearScene(stage);
    stage.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(5, 9, 6);
    stage.scene.add(key);

    targetAngle = ctx.rng.int(-35, 35);
    currentAngle = targetAngle + ctx.rng.pick([-1, 1]) * ctx.rng.int(28, 48);
    slider.value = String(currentAngle);

    // Fixed left deck ending at the gap.
    const left = box(0x38bdf8, 3.6, 0.35, 1.5);
    left.position.set(-2.5, 1.2, 0);
    stage.scene.add(left);
    const leftPillar = box(0x475569, 0.5, 2.4, 0.5);
    leftPillar.position.set(-3.9, 0, 0);
    stage.scene.add(leftPillar);
    const leftEnd = sphere(0xfacc15, 0.22);
    leftEnd.position.set(-0.7, 1.55, 0);
    stage.scene.add(leftEnd);

    // Rotating right deck; aligned with the left deck only at targetAngle.
    rightGroup = new THREE.Group();
    rightGroup.position.set(0.7, 1.2, 0);
    const right = box(0xfb923c, 3.6, 0.35, 1.5);
    right.position.set(1.8, 0, 0);
    rightGroup.add(right);
    const rightEnd = sphere(0xfacc15, 0.22);
    rightEnd.position.set(0, 0.35, 0);
    rightGroup.add(rightEnd);
    const pillar = box(0x475569, 0.5, 2.4, 0.5);
    pillar.position.set(3.2, -1.2, 0);
    rightGroup.add(pillar);
    // Extra decoy segments at higher difficulty.
    for (let i = 0; i < ctx.difficulty - 1; i += 1) {
      const decoy = box(0xa78bfa, 2.2, 0.25, 0.9);
      decoy.position.set(ctx.rng.float(-3, 3), 2.6 + i * 0.7, -2.4 - i);
      decoy.rotation.y = ctx.rng.float(-0.8, 0.8);
      stage.scene.add(decoy);
    }
    stage.scene.add(rightGroup);
    applyAngle();
    locked = false;
    check.disabled = false;
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Cầu ${round + 1}/${totalRounds} · Sai số cho phép ±${tolerance}°`);
    setFeedback(s.feedback, "Hai chấm vàng phải gặp nhau trên cùng một đường thẳng.", "info");
  };

  const applyAngle = () => {
    rightGroup.rotation.y = THREE.MathUtils.degToRad(currentAngle - targetAngle);
    stage.render();
  };

  const slider = sliderRow(s.wrap, "Góc xoay đoạn cầu", -70, 70, 0, (value) => {
    currentAngle = value;
    applyAngle();
  });
  const check = button("Nối cầu", "btn btn-primary", () => {
    if (locked) return;
    locked = true;
    check.disabled = true;
    const error = Math.abs(currentAngle - targetAngle);
    const earned = error <= tolerance ? 10 : error <= tolerance * 2 ? 5 : 0;
    if (earned === 10) correct += 1;
    score += earned;
    ctx.audio.feedback(earned > 0 ? "good" : "bad");
    setFeedback(
      s.feedback,
      error <= tolerance
        ? `Thẳng hàng! Sai số ${error.toFixed(1)}°.`
        : `Chưa thẳng: sai số ${error.toFixed(1)}° (cần ≤ ${tolerance}°).`,
      earned > 0 ? "good" : "bad",
    );
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Nối thẳng ${correct}/${totalRounds} cây cầu.`);
      } else buildRound();
    }, 1300);
  });
  check.dataset.testid = "primary-action";
  s.wrap.append(check, s.feedback);
  buildRound();
  stage.startLoop();
  return { dispose: () => { s.bag.dispose(); stage.dispose(); } };
};

/* ---------- #98 Forced Perspective (Three.js manipulation) ---------- */

const forcedPerspective: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Quả cầu xa trông nhỏ hơn vì phối cảnh. Kéo thanh trượt đổi kích thước thật của nó cho hai quả cầu trông bằng nhau trên màn hình.");
  const host = stageHost(s.wrap);
  const stage = new ThreeStage(host, { background: 0x0b1020 });
  stage.camera.position.set(0, 2.2, 10);
  stage.camera.lookAt(0, 1.6, 0);

  const totalRounds = 2 + ctx.difficulty;
  const tolerance = [0.22, 0.15, 0.09][ctx.difficulty - 1]; // relative apparent-size error
  let round = 0;
  let score = 0;
  let correct = 0;
  let nearDist = 6;
  let farDist = 12;
  let farBall = sphere(0xfb923c, 0.6);
  let locked = false;

  const apparent = (radius: number, dist: number) => radius / dist;

  const buildRound = () => {
    clearScene(stage);
    stage.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(5, 9, 6);
    stage.scene.add(key);
    // Corridor guides strengthen the perspective cue.
    for (const x of [-3.4, 3.4]) {
      const rail = box(0x334155, 0.12, 0.12, 16);
      rail.position.set(x, 0.2, -4);
      stage.scene.add(rail);
      const railTop = box(0x334155, 0.12, 0.12, 16);
      railTop.position.set(x, 3.6, -4);
      stage.scene.add(railTop);
    }
    nearDist = ctx.rng.float(5.5, 7);
    farDist = nearDist * ctx.rng.float(1.7, 2.4);
    const near = sphere(0x38bdf8, 0.6);
    near.position.set(-1.7, 1.8, 10 - nearDist);
    stage.scene.add(near);
    farBall = sphere(0xfb923c, 0.6);
    farBall.position.set(1.7, 1.8, 10 - farDist);
    stage.scene.add(farBall);
    slider.value = "0.6";
    locked = false;
    check.disabled = false;
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Lượt ${round + 1}/${totalRounds} · Quả cam ở xa hơn quả xanh`);
    setFeedback(s.feedback, "Chỉnh cho quả cam trông to bằng quả xanh.", "info");
    stage.render();
  };

  const slider = sliderRow(s.wrap, "Kích thước thật của quả cầu xa", 0.3, 2.2, 0.6, (value) => {
    farBall.scale.setScalar(value / 0.6);
    stage.render();
  });
  slider.step = "0.01";
  const check = button("Chốt kích thước", "btn btn-primary", () => {
    if (locked) return;
    locked = true;
    check.disabled = true;
    const chosen = Number(slider.value);
    const ratio = apparent(chosen, farDist) / apparent(0.6, nearDist);
    const error = Math.abs(ratio - 1);
    const earned = error <= tolerance ? 10 : error <= tolerance * 2 ? 5 : 0;
    if (earned === 10) correct += 1;
    score += earned;
    ctx.audio.feedback(earned > 0 ? "good" : "bad");
    setFeedback(
      s.feedback,
      `Kích thước biểu kiến của quả cam bằng ${(ratio * 100).toFixed(0)}% quả xanh. Đúng khi ở 100% ± ${(tolerance * 100).toFixed(0)}%.`,
      earned > 0 ? "good" : "bad",
    );
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Cân bằng phối cảnh đúng ${correct}/${totalRounds} lượt.`);
      } else buildRound();
    }, 1500);
  });
  check.dataset.testid = "primary-action";
  s.wrap.append(check, s.feedback);
  buildRound();
  stage.startLoop();
  return { dispose: () => { s.bag.dispose(); stage.dispose(); } };
};

/* ---------- #99 Ames Room (Three.js judgment) ---------- */

const amesRoom: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Phòng Ames bị méo nên vật ở hai góc trông chênh lệch. Vật nào thật sự lớn hơn?");
  const host = stageHost(s.wrap);
  const stage = new ThreeStage(host, { background: 0x0b1020 });
  stage.camera.position.set(0, 2.4, 11);
  stage.camera.lookAt(0, 1.8, 0);

  const totalRounds = roundsCount(ctx);
  const skew = [0.55, 0.75, 0.95][ctx.difficulty - 1];
  let round = 0;
  let score = 0;
  let correct = 0;
  let answer: "left" | "right" | "equal" = "equal";
  let locked = false;
  const answerRow = el("div", "choice-grid");

  const buildRound = () => {
    clearScene(stage);
    stage.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(0, 8, 8);
    stage.scene.add(key);

    // Trapezoidal room: left wall much farther than the right wall,
    // but the back wall is painted to look rectangular from the camera.
    const floorGeo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      -4.6, 0, -6.5, 4.2, 0, -2.2, 4.2, 0, 2.5,
      -4.6, 0, -6.5, 4.2, 0, 2.5, -4.6, 0, 2.5,
    ]);
    floorGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    floorGeo.computeVertexNormals();
    const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ color: 0x334155, side: THREE.DoubleSide }));
    stage.scene.add(floor);
    const back = box(0x1e293b, 9.4, 4.6, 0.15);
    back.position.set(-0.2, 2.3, -4.4);
    back.rotation.y = skew * 0.42;
    stage.scene.add(back);
    // Fake window rectangles that reinforce the "normal room" reading.
    for (const x of [-2.6, 0, 2.6]) {
      const win = box(0x0ea5e9, 1.1, 1.5, 0.06);
      win.position.set(x - 0.2, 2.7, -4.25 + x * skew * 0.42);
      win.rotation.y = skew * 0.42;
      stage.scene.add(win);
    }

    answer = ctx.rng.pick(["left", "right", "equal"] as const);
    const base = 0.62;
    const diff = [0.34, 0.24, 0.15][ctx.difficulty - 1];
    const leftR = answer === "left" ? base + diff : base;
    const rightR = answer === "right" ? base + diff : base;
    const leftBall = sphere(0x38bdf8, leftR);
    leftBall.position.set(-3.4, leftR, -5.4); // far corner: looks small
    stage.scene.add(leftBall);
    const rightBall = sphere(0xfb923c, rightR);
    rightBall.position.set(3.2, rightR, -1.6); // near corner: looks big
    stage.scene.add(rightBall);

    locked = false;
    answerRow.replaceChildren();
    const choices: Array<{ id: typeof answer; text: string }> = [
      { id: "left", text: "Quả xanh (trái) lớn hơn" },
      { id: "equal", text: "Hai quả bằng nhau" },
      { id: "right", text: "Quả cam (phải) lớn hơn" },
    ];
    choices.forEach((choice, i) => {
      const btn = button(choice.text, "btn choice-btn", () => pick(choice.id, btn));
      if (i === 0) btn.dataset.testid = "primary-action";
      answerRow.appendChild(btn);
    });
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Phòng ${round + 1}/${totalRounds} · Đúng ${correct}`);
    setFeedback(s.feedback, "Đừng tin kích thước trên màn hình — hãy xét khoảng cách tới camera.", "info");
    stage.render();
  };

  const pick = (choice: typeof answer, btn: HTMLButtonElement) => {
    if (locked) return;
    locked = true;
    const ok = choice === answer;
    if (ok) { correct += 1; score += 10; }
    btn.classList.add(ok ? "is-correct" : "is-wrong");
    answerRow.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    ctx.audio.feedback(ok ? "good" : "bad");
    setFeedback(
      s.feedback,
      ok
        ? "Đúng! Góc trái xa camera hơn nhiều nên vật ở đó trông nhỏ đi."
        : `Chưa đúng. Đáp án: ${answer === "equal" ? "hai quả bằng nhau" : answer === "left" ? "quả xanh lớn hơn" : "quả cam lớn hơn"}.`,
      ok ? "good" : "bad",
    );
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Đoán đúng kích thước thật ${correct}/${totalRounds} phòng Ames.`);
      } else buildRound();
    }, 1400);
  };

  s.wrap.append(answerRow, s.feedback);
  buildRound();
  stage.startLoop();
  return { dispose: () => { s.bag.dispose(); stage.dispose(); } };
};

/* ---------- #100 Size Constancy (SVG Ponzo) ---------- */

function ponzoSvg(leftR: number, rightR: number, rails: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Hai vòng tròn trong đường ray hội tụ");
  bg(svg, "#0f172a");
  for (let i = 0; i < rails; i += 1) {
    const t = i / Math.max(1, rails - 1);
    const inset = 40 + t * 210;
    line(svg, inset, 380, 320, 30, "#475569", 3);
    line(svg, 640 - inset, 380, 320, 30, "#475569", 3);
  }
  for (let i = 0; i < 6; i += 1) {
    const y = 60 + i * 58;
    const half = 40 + (y / 400) * 240;
    line(svg, 320 - half, y, 320 + half, y, "#334155", 5);
  }
  shape(svg, "circle", { cx: 205, cy: 255, r: leftR, fill: "#38bdf8" });
  shape(svg, "circle", { cx: 435, cy: 150, r: rightR, fill: "#fb923c" });
  label(svg, 205, 355, "A", "#7dd3fc");
  label(svg, 435, 245, "B", "#fdba74");
  return svg;
}

const sizeConstancy: MiniGameFactory = (root, ctx) => {
  const diff = [14, 9, 5][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = Array.from({ length: roundsCount(ctx) }, () => {
    const answer = ctx.rng.pick(["A", "B", "equal"] as const);
    const base = 46;
    const leftR = answer === "A" ? base + diff : base;
    const rightR = answer === "B" ? base + diff : base;
    return {
      prompt: "Đường ray hội tụ làm vòng tròn ở xa trông lớn hơn. Vòng nào thật sự lớn hơn trên hình?",
      visual: wrapVisual(ponzoSvg(leftR, rightR, 2 + ctx.difficulty)),
      options: opts(ctx, ["Vòng A lớn hơn", "Hai vòng bằng nhau", "Vòng B lớn hơn"],
        answer === "A" ? 0 : answer === "equal" ? 1 : 2),
      explanation: answer === "equal"
        ? "Hai vòng bằng nhau — phối cảnh đánh lừa bạn."
        : `Vòng ${answer} lớn hơn thật, dù phối cảnh gợi ý ngược lại.`,
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- #101 Color Constancy (SVG) ---------- */

function colorSvg(leftPatch: string, rightPatch: string, warm: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Hai ô màu dưới ánh sáng khác nhau");
  bg(svg, "#111827");
  shape(svg, "rect", { x: 30, y: 40, width: 270, height: 320, rx: 18, fill: `rgb(${90 + warm},${70 + warm / 2},40)` });
  shape(svg, "rect", { x: 340, y: 40, width: 270, height: 320, rx: 18, fill: `rgb(35,55,${95 + warm})` });
  label(svg, 165, 95, "Ánh sáng ấm", "#fde68a", 24);
  label(svg, 475, 95, "Ánh sáng lạnh", "#bae6fd", 24);
  shape(svg, "rect", { x: 105, y: 150, width: 120, height: 120, rx: 14, fill: leftPatch });
  shape(svg, "rect", { x: 415, y: 150, width: 120, height: 120, rx: 14, fill: rightPatch });
  label(svg, 165, 330, "A");
  label(svg, 475, 330, "B");
  return svg;
}

const colorConstancy: MiniGameFactory = (root, ctx) => {
  const warm = [40, 70, 100][ctx.difficulty - 1];
  const delta = [46, 30, 18][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = Array.from({ length: roundsCount(ctx) }, () => {
    const same = ctx.rng.bool();
    const base = ctx.rng.int(105, 150);
    const left = `rgb(${base},${base},${base})`;
    const rightValue = same ? base : base + ctx.rng.pick([-1, 1]) * delta;
    const right = `rgb(${rightValue},${rightValue},${rightValue})`;
    return {
      prompt: "Hai ô A và B nằm dưới ánh sáng ấm/lạnh khác nhau. Màu xám thật của chúng có giống nhau không?",
      visual: wrapVisual(colorSvg(left, right, warm)),
      options: opts(ctx, ["Giống hệt nhau", "Khác nhau"], same ? 0 : 1),
      explanation: same
        ? "Giống hệt nhau — nền ánh sáng xung quanh làm chúng trông khác."
        : `Khác nhau thật: độ xám lệch ${delta} mức.`,
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- #102 Checker Shadow (SVG) ---------- */

function checkerSvg(aGray: number, bGray: number, shadowAlpha: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Bàn cờ với bóng đổ, hai ô A và B");
  bg(svg, "#0f172a");
  const cols = 8;
  const rows = 5;
  const cell = 72;
  const ox = 32;
  const oy = 20;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const light = (r + c) % 2 === 0;
      shape(svg, "rect", {
        x: ox + c * cell, y: oy + r * cell, width: cell, height: cell,
        fill: light ? "#cbd5e1" : "#475569",
      });
    }
  }
  // Cylinder casting the shadow.
  shape(svg, "ellipse", { cx: 500, cy: 62, rx: 46, ry: 16, fill: "#22c55e" });
  shape(svg, "rect", { x: 454, y: 62, width: 92, height: 92, fill: "#16a34a" });
  shape(svg, "polygon", {
    points: "454,154 546,154 330,380 90,380",
    fill: `rgba(2,6,23,${shadowAlpha})`,
  });
  // Marked squares drawn last with their true gray values.
  shape(svg, "rect", { x: ox + 5 * cell, y: oy + 1 * cell, width: cell, height: cell, fill: `rgb(${aGray},${aGray},${aGray})` });
  shape(svg, "rect", { x: ox + 2 * cell, y: oy + 3 * cell, width: cell, height: cell, fill: `rgb(${bGray},${bGray},${bGray})` });
  label(svg, ox + 5 * cell + cell / 2, oy + 1 * cell + cell / 2 + 10, "A", "#0f172a");
  label(svg, ox + 2 * cell + cell / 2, oy + 3 * cell + cell / 2 + 10, "B", "#f8fafc");
  return svg;
}

const checkerShadow: MiniGameFactory = (root, ctx) => {
  const delta = [42, 26, 14][ctx.difficulty - 1];
  const shadowAlpha = [0.32, 0.42, 0.52][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = Array.from({ length: roundsCount(ctx) }, () => {
    const answer = ctx.rng.pick(["A", "B", "equal"] as const);
    const base = 118;
    const aGray = answer === "A" ? base + delta : base;
    const bGray = answer === "B" ? base + delta : base;
    return {
      prompt: "Ô B nằm trong bóng của hình trụ. Ô nào sáng hơn thật sự, A hay B?",
      visual: wrapVisual(checkerSvg(aGray, bGray, shadowAlpha)),
      options: opts(ctx, ["Ô A sáng hơn", "Hai ô sáng bằng nhau", "Ô B sáng hơn"],
        answer === "A" ? 0 : answer === "equal" ? 1 : 2),
      explanation: answer === "equal"
        ? "Bằng nhau! Não tự bù trừ bóng đổ nên ô trong bóng trông sáng hơn thực tế."
        : `Ô ${answer} sáng hơn thật (lệch ${delta} mức xám).`,
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- #103 Motion Illusion (Canvas) ---------- */

const motionIllusion: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Các vòng màu tĩnh trông như đang quay. Chỉ một chấm trắng thật sự chuyển động — nó ở góc nào?");
  const host = stageHost(s.wrap);
  const canvas = el("canvas", "game-canvas");
  canvas.width = 640;
  canvas.height = 400;
  canvas.style.maxWidth = "100%";
  canvas.style.height = "auto";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Ảo ảnh chuyển động với một chấm thật sự di chuyển");
  host.appendChild(canvas);
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Canvas 2D không khả dụng");

  const totalRounds = roundsCount(ctx, 3);
  const speed = [26, 17, 10][ctx.difficulty - 1]; // px per second, slower = harder
  let round = 0;
  let score = 0;
  let correct = 0;
  let quadrant = 0;
  let locked = false;
  let startTime = performance.now();
  const answerRow = el("div", "choice-grid");

  const draw = (now: number) => {
    if (s.bag.isDisposed) return;
    const t = (now - startTime) / 1000;
    g.fillStyle = "#0f172a";
    g.fillRect(0, 0, 640, 400);
    // Peripheral-drift style segmented rings (static).
    const centers = [[160, 110], [480, 110], [160, 300], [480, 300]];
    const palette = ["#facc15", "#111827", "#38bdf8", "#f8fafc"];
    centers.forEach(([cx, cy], ci) => {
      for (let ring = 3; ring >= 1; ring -= 1) {
        const radius = ring * 26;
        const segments = 16;
        for (let i = 0; i < segments; i += 1) {
          const a0 = (i / segments) * Math.PI * 2 + ci * 0.4;
          const a1 = ((i + 1) / segments) * Math.PI * 2 + ci * 0.4;
          g.beginPath();
          g.arc(cx, cy, radius, a0, a1);
          g.strokeStyle = palette[(i + ring) % palette.length];
          g.lineWidth = 17;
          g.stroke();
        }
      }
    });
    // The one truly moving dot, orbiting inside its quadrant.
    const [cx, cy] = centers[quadrant];
    const angle = (t * speed / 34) % (Math.PI * 2);
    const dx = cx + Math.cos(angle) * 34;
    const dy = cy + Math.sin(angle) * 34;
    g.beginPath();
    g.arc(dx, dy, 9, 0, Math.PI * 2);
    g.fillStyle = "#ffffff";
    g.fill();
    g.strokeStyle = "#0f172a";
    g.lineWidth = 3;
    g.stroke();
    rafId = requestAnimationFrame(draw);
  };
  let rafId = requestAnimationFrame(draw);
  s.bag.add(() => cancelAnimationFrame(rafId));

  const buildRound = () => {
    quadrant = ctx.rng.int(0, 3);
    startTime = performance.now();
    locked = false;
    answerRow.replaceChildren();
    ["Trên trái", "Trên phải", "Dưới trái", "Dưới phải"].forEach((text, i) => {
      const btn = button(text, "btn choice-btn", () => pick(i, btn));
      if (i === 0) btn.dataset.testid = "primary-action";
      answerRow.appendChild(btn);
    });
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Lượt ${round + 1}/${totalRounds} · Đúng ${correct}`);
    setFeedback(s.feedback, "Nhìn lệch khỏi tâm một chút — chấm trắng thật sẽ tự lộ ra.", "info");
  };

  const pick = (choice: number, btn: HTMLButtonElement) => {
    if (locked) return;
    locked = true;
    const ok = choice === quadrant;
    if (ok) { correct += 1; score += 10; }
    btn.classList.add(ok ? "is-correct" : "is-wrong");
    answerRow.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    ctx.audio.feedback(ok ? "good" : "bad");
    setFeedback(s.feedback, ok ? "Đúng! Chỉ chấm đó chuyển động thật." : "Chưa đúng — các vòng màu chỉ trông như quay.", ok ? "good" : "bad");
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Tìm đúng chấm chuyển động thật ${correct}/${totalRounds} lượt.`);
      } else buildRound();
    }, 1200);
  };

  s.wrap.append(answerRow, s.feedback);
  buildRound();
  return { dispose: () => s.bag.dispose() };
};

/* ---------- #104 Ambiguous Figure (SVG) ---------- */

function neckerSvg(): SVGSVGElement {
  const svg = svgRoot(640, 400, "Khối lập phương Necker");
  bg(svg);
  const a = [[220, 110], [420, 110], [420, 290], [220, 290]];
  const b = a.map(([x, y]) => [x + 90, y - 60]);
  const poly = (pts: number[][]) => pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    line(svg, x, y, nx, ny, "#e2e8f0", 6);
  });
  poly(a); poly(b);
  a.forEach(([x, y], i) => line(svg, x, y, b[i][0], b[i][1], "#38bdf8", 6));
  return svg;
}

function vaseSvg(): SVGSVGElement {
  const svg = svgRoot(640, 400, "Bình hoa hoặc hai khuôn mặt");
  bg(svg, "#1e293b");
  // White vase silhouette; the dark sides read as two facing profiles.
  shape(svg, "path", {
    d: "M285,50 L355,50 C340,110 395,130 395,185 C395,235 350,250 355,320 L285,320 C290,250 245,235 245,185 C245,130 300,110 285,50 Z",
    fill: "#f8fafc",
  });
  shape(svg, "circle", { cx: 205, cy: 150, r: 12, fill: "#f8fafc" });
  shape(svg, "circle", { cx: 435, cy: 150, r: 12, fill: "#f8fafc" });
  return svg;
}

function duckRabbitSvg(): SVGSVGElement {
  const svg = svgRoot(640, 400, "Vịt hoặc thỏ");
  bg(svg);
  shape(svg, "ellipse", { cx: 360, cy: 210, rx: 130, ry: 95, fill: "#fde68a" });
  // Two long shapes to the left: duck beak or rabbit ears.
  shape(svg, "polygon", { points: "255,175 90,140 250,215", fill: "#fb923c" });
  shape(svg, "polygon", { points: "255,225 95,265 255,260", fill: "#f97316" });
  shape(svg, "circle", { cx: 385, cy: 180, r: 13, fill: "#111827" });
  shape(svg, "path", { d: "M430,255 Q465,270 495,250", fill: "none", stroke: "#92400e", "stroke-width": 6 });
  return svg;
}

function schroderSvg(): SVGSVGElement {
  const svg = svgRoot(640, 400, "Cầu thang Schröder");
  bg(svg);
  let x = 120;
  let y = 320;
  for (let i = 0; i < 6; i += 1) {
    line(svg, x, y, x + 62, y, "#e2e8f0", 7);
    line(svg, x + 62, y, x + 62, y - 42, "#e2e8f0", 7);
    line(svg, x + 62, y - 42, x + 124, y - 42, "#38bdf8", 4);
    x += 62; y -= 42;
  }
  line(svg, 120, 320, 492, 68, "#475569", 3);
  return svg;
}

const ambiguousFigure: MiniGameFactory = (root, ctx) => {
  const figures = [
    { visual: neckerSvg, correct: "Khối lập phương nhìn từ trên hoặc từ dưới", wrong: ["Kim tự tháp và mặt đáy", "Hai hình vuông rời nhau", "Đường hầm tròn"] },
    { visual: vaseSvg, correct: "Một bình hoa hoặc hai khuôn mặt đối diện", wrong: ["Một chiếc cốc và hai cái thìa", "Hai ngọn núi và mặt trời", "Một cây đèn và hai bóng đèn"] },
    { visual: duckRabbitSvg, correct: "Đầu con vịt hoặc đầu con thỏ", wrong: ["Đầu con cá hoặc đầu con chim", "Một chiếc lá hoặc một quả chuối", "Mặt trăng hoặc mặt trời"] },
    { visual: schroderSvg, correct: "Cầu thang đi lên hoặc trần nhà treo ngược", wrong: ["Đường ray tàu hỏa", "Mái nhà dốc", "Sóng biển"] },
  ];
  const picked = ctx.rng.shuffle(figures).slice(0, Math.min(figures.length, 2 + ctx.difficulty));
  const rounds: ChoiceRound[] = picked.map((figure) => ({
    prompt: "Hình này có hai cách hiểu. Cặp cách hiểu đúng là gì?",
    visual: wrapVisual(figure.visual()),
    options: opts(ctx, [figure.correct, ...figure.wrong.slice(0, ctx.difficulty + 1)], 0),
    explanation: `Đúng: ${figure.correct.toLowerCase()}. Não có thể lật qua lại giữa hai cách hiểu.`,
  }));
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- #105 Penrose Stairs (Three.js) ---------- */

const penroseStairs: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Cầu thang vòng này không thể tồn tại thật: một góc nối bị đứt độ cao. Góc nào là điểm bất khả thi?");
  const host = stageHost(s.wrap);
  const stage = new ThreeStage(host, { background: 0x0b1020 });
  stage.camera.position.set(7.5, 7.5, 7.5);
  stage.camera.lookAt(0, 0.8, 0);

  const totalRounds = roundsCount(ctx, 3);
  const stepsPerSide = [4, 5, 6][ctx.difficulty - 1];
  let round = 0;
  let score = 0;
  let correct = 0;
  let badCorner = 0;
  let locked = false;
  const answerRow = el("div", "choice-grid");
  const cornerNames = ["A (trước trái)", "B (trước phải)", "C (sau phải)", "D (sau trái)"];

  const buildRound = () => {
    clearScene(stage);
    stage.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(6, 10, 4);
    stage.scene.add(key);
    badCorner = ctx.rng.int(0, 3);
    const size = 3.1;
    const corners: Array<[number, number]> = [[-size, size], [size, size], [size, -size], [-size, -size]];
    let height = 0;
    for (let side = 0; side < 4; side += 1) {
      const [x0, z0] = corners[side];
      const [x1, z1] = corners[(side + 1) % 4];
      for (let i = 0; i < stepsPerSide; i += 1) {
        const t = i / stepsPerSide;
        const step = box(side === badCorner ? 0x38bdf8 : 0x94a3b8, 1.15, 0.28, 1.15);
        step.position.set(x0 + (x1 - x0) * t, height, z0 + (z1 - z0) * t);
        stage.scene.add(step);
        height += 0.22;
      }
      if (side === badCorner) height = 0; // the impossible drop
    }
    corners.forEach(([x, z], i) => {
      const marker = sphere(0xfacc15, 0.3);
      marker.position.set(x, 2.35, z);
      stage.scene.add(marker);
      void i;
    });
    locked = false;
    answerRow.replaceChildren();
    cornerNames.forEach((text, i) => {
      const btn = button(`Góc ${text}`, "btn choice-btn", () => pick(i, btn));
      if (i === 0) btn.dataset.testid = "primary-action";
      answerRow.appendChild(btn);
    });
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Vòng cầu thang ${round + 1}/${totalRounds} · Đúng ${correct}`);
    setFeedback(s.feedback, "Đi theo các bậc lên dần — góc nào độ cao bỗng rơi xuống?", "info");
    stage.render();
  };

  const pick = (choice: number, btn: HTMLButtonElement) => {
    if (locked) return;
    locked = true;
    const ok = choice === badCorner;
    if (ok) { correct += 1; score += 10; }
    btn.classList.add(ok ? "is-correct" : "is-wrong");
    answerRow.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    ctx.audio.feedback(ok ? "good" : "bad");
    setFeedback(
      s.feedback,
      ok ? "Đúng! Ở góc đó cầu thang phải rơi xuống để khép vòng — điều không thể ngoài đời." : `Chưa đúng. Điểm đứt là góc ${cornerNames[badCorner]}.`,
      ok ? "good" : "bad",
    );
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Tìm đúng điểm bất khả thi ${correct}/${totalRounds} vòng.`);
      } else buildRound();
    }, 1400);
  };

  s.wrap.append(answerRow, s.feedback);
  buildRound();
  stage.startLoop();
  return { dispose: () => { s.bag.dispose(); stage.dispose(); } };
};

/* ---------- #106 Length Illusions (SVG) ---------- */

function mullerSvg(lenA: number, lenB: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Ảo ảnh Müller-Lyer");
  bg(svg);
  const yA = 140;
  const yB = 275;
  const xA = 320 - lenA / 2;
  const xB = 320 - lenB / 2;
  line(svg, xA, yA, xA + lenA, yA, "#38bdf8", 7);
  // Outward fins make A look longer.
  line(svg, xA, yA, xA - 42, yA - 34, "#38bdf8", 6);
  line(svg, xA, yA, xA - 42, yA + 34, "#38bdf8", 6);
  line(svg, xA + lenA, yA, xA + lenA + 42, yA - 34, "#38bdf8", 6);
  line(svg, xA + lenA, yA, xA + lenA + 42, yA + 34, "#38bdf8", 6);
  line(svg, xB, yB, xB + lenB, yB, "#fb923c", 7);
  // Inward fins make B look shorter.
  line(svg, xB, yB, xB + 42, yB - 34, "#fb923c", 6);
  line(svg, xB, yB, xB + 42, yB + 34, "#fb923c", 6);
  line(svg, xB + lenB, yB, xB + lenB - 42, yB - 34, "#fb923c", 6);
  line(svg, xB + lenB, yB, xB + lenB - 42, yB + 34, "#fb923c", 6);
  label(svg, 70, yA + 10, "A", "#7dd3fc");
  label(svg, 70, yB + 10, "B", "#fdba74");
  return svg;
}

function ponzoLengthSvg(lenA: number, lenB: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Ảo ảnh Ponzo");
  bg(svg);
  line(svg, 90, 380, 300, 25, "#475569", 5);
  line(svg, 550, 380, 340, 25, "#475569", 5);
  line(svg, 320 - lenA / 2, 130, 320 + lenA / 2, 130, "#fb923c", 9);
  line(svg, 320 - lenB / 2, 300, 320 + lenB / 2, 300, "#38bdf8", 9);
  label(svg, 320, 105, "A", "#fdba74");
  label(svg, 320, 350, "B", "#7dd3fc");
  return svg;
}

function poggendorffSvg(offset: number): SVGSVGElement {
  const svg = svgRoot(640, 400, "Ảo ảnh Poggendorff");
  bg(svg);
  // Diagonal line passes behind a rectangle; the right segment is
  // shifted by `offset` from the true continuation.
  line(svg, 60, 330, 250, 215, "#38bdf8", 7);
  shape(svg, "rect", { x: 250, y: 60, width: 140, height: 300, fill: "#334155" });
  line(svg, 390, 130 + offset, 580, 15 + offset, "#fb923c", 7);
  label(svg, 110, 300, "A", "#7dd3fc");
  label(svg, 540, 80 + offset, "B", "#fdba74");
  return svg;
}

const lengthIllusions: MiniGameFactory = (root, ctx) => {
  const diff = [34, 22, 12][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = [];
  const total = roundsCount(ctx);
  for (let i = 0; i < total; i += 1) {
    const kind = i % 3;
    if (kind === 2) {
      const aligned = ctx.rng.bool();
      const offset = aligned ? 0 : ctx.rng.pick([-1, 1]) * diff;
      rounds.push({
        prompt: "Đoạn thẳng A chui sau hình chữ nhật. Đoạn B có phải phần nối thẳng hàng thật của A không?",
        visual: wrapVisual(poggendorffSvg(offset)),
        options: opts(ctx, ["Thẳng hàng thật", "Bị lệch"], aligned ? 0 : 1),
        explanation: aligned
          ? "Thẳng hàng thật — hình chữ nhật làm nó trông như bị lệch."
          : `Bị lệch ${Math.abs(offset)}px khỏi đường nối thật.`,
      });
    } else {
      const answer = ctx.rng.pick(["A", "B", "equal"] as const);
      const base = 300;
      const lenA = answer === "A" ? base + diff : base;
      const lenB = answer === "B" ? base + diff : base;
      rounds.push({
        prompt: kind === 0
          ? "Mũi tên hai đầu đánh lừa độ dài. Đoạn nào dài hơn thật?"
          : "Đường hội tụ đánh lừa độ dài. Đoạn nào dài hơn thật?",
        visual: wrapVisual(kind === 0 ? mullerSvg(lenA, lenB) : ponzoLengthSvg(lenA, lenB)),
        options: opts(ctx, ["Đoạn A dài hơn", "Hai đoạn bằng nhau", "Đoạn B dài hơn"],
          answer === "A" ? 0 : answer === "equal" ? 1 : 2),
        explanation: answer === "equal"
          ? "Hai đoạn bằng nhau chính xác."
          : `Đoạn ${answer} dài hơn ${diff}px.`,
      });
    }
  }
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- #107 Afterimage (Canvas/SVG + timer) ---------- */

const afterimage: MiniGameFactory = (root, ctx) => {
  const s = shell(
    root, ctx,
    "Nhìn chằm chằm vào chấm giữa hình màu, rồi nhìn nền trắng: bạn sẽ thấy hình dư màu bổ sung. (Nghỉ mắt nếu mỏi; có thể bỏ qua.)",
  );
  const host = stageHost(s.wrap);
  const totalRounds = 2 + ctx.difficulty;
  const fixateMs = [4200, 3400, 2600][ctx.difficulty - 1];
  const stimuli = [
    { shapeName: "ngôi sao", color: "#22d3ee", after: "cam", wrong: ["xanh dương", "tím", "xanh lá"] },
    { shapeName: "trái tim", color: "#22c55e", after: "hồng/đỏ", wrong: ["xanh lá", "vàng", "xanh dương"] },
    { shapeName: "hình tròn", color: "#eab308", after: "tím/xanh", wrong: ["vàng", "cam", "đỏ"] },
    { shapeName: "hình thoi", color: "#ef4444", after: "xanh ngọc", wrong: ["đỏ", "hồng", "nâu"] },
    { shapeName: "hình vuông", color: "#3b82f6", after: "vàng/cam", wrong: ["xanh dương", "tím", "đen"] },
  ];
  let round = 0;
  let score = 0;
  let correct = 0;
  let locked = false;
  const answerRow = el("div", "choice-grid");
  const startBtn = button("Bắt đầu nhìn hình", "btn btn-primary");
  startBtn.dataset.testid = "primary-action";
  const skipBtn = button("Bỏ qua lượt này", "btn");

  const drawStimulus = (item: (typeof stimuli)[number], white: boolean) => {
    const svg = svgRoot(480, 340, white ? "Nền trắng để xem hình dư" : `Hình ${item.shapeName} màu bão hòa`);
    shape(svg, "rect", { x: 0, y: 0, width: 480, height: 340, fill: white ? "#ffffff" : "#111827" });
    if (!white) {
      if (item.shapeName === "ngôi sao") {
        shape(svg, "polygon", { points: "240,45 282,150 395,150 305,218 338,325 240,258 142,325 175,218 85,150 198,150", fill: item.color });
      } else if (item.shapeName === "trái tim") {
        shape(svg, "path", { d: "M240,300 C120,205 105,120 165,82 C205,58 240,82 240,112 C240,82 275,58 315,82 C375,120 360,205 240,300 Z", fill: item.color });
      } else if (item.shapeName === "hình tròn") {
        shape(svg, "circle", { cx: 240, cy: 170, r: 115, fill: item.color });
      } else if (item.shapeName === "hình thoi") {
        shape(svg, "polygon", { points: "240,40 370,170 240,300 110,170", fill: item.color });
      } else {
        shape(svg, "rect", { x: 125, y: 55, width: 230, height: 230, fill: item.color });
      }
      shape(svg, "circle", { cx: 240, cy: 170, r: 7, fill: "#111827" });
    } else {
      shape(svg, "circle", { cx: 240, cy: 170, r: 5, fill: "#94a3b8" });
    }
    host.replaceChildren(svg);
  };

  const next = () => {
    round += 1;
    if (round >= totalRounds) {
      s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Nhận diện đúng hình dư ${correct}/${totalRounds} lượt.`);
    } else buildRound();
  };

  const buildRound = () => {
    locked = false;
    const item = stimuli[ctx.rng.int(0, stimuli.length - 1)];
    host.replaceChildren();
    answerRow.replaceChildren();
    startBtn.disabled = false;
    skipBtn.disabled = false;
    startBtn.textContent = `Bắt đầu lượt ${round + 1}: nhìn ${item.shapeName}`;
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Lượt ${round + 1}/${totalRounds} · Đúng ${correct}`);
    setFeedback(s.feedback, `Sẵn sàng thì bấm bắt đầu và nhìn chấm giữa trong ${(fixateMs / 1000).toFixed(1)} giây.`, "info");

    startBtn.onclick = () => {
      if (locked) return;
      locked = true;
      startBtn.disabled = true;
      skipBtn.disabled = true;
      drawStimulus(item, false);
      setFeedback(s.feedback, "Nhìn cố định vào chấm đen ở giữa… đừng đảo mắt.", "info");
      s.bag.timeout(() => {
        drawStimulus(item, true);
        setFeedback(s.feedback, "Giờ nhìn chấm xám trên nền trắng. Hình dư bạn thấy có màu gì?", "info");
        const labels = ctx.rng.shuffle([item.after, ...item.wrong]);
        answerRow.replaceChildren();
        labels.forEach((text) => {
          const btn = button(`Màu ${text}`, "btn choice-btn", () => {
            const ok = text === item.after;
            if (ok) { correct += 1; score += 10; }
            btn.classList.add(ok ? "is-correct" : "is-wrong");
            answerRow.querySelectorAll("button").forEach((b) => { b.disabled = true; });
            ctx.audio.feedback(ok ? "good" : "bad");
            setFeedback(
              s.feedback,
              ok ? "Đúng! Đó là màu bổ sung do tế bào cảm quang bị mỏi." : `Chưa đúng — hình dư thường có màu ${item.after}.`,
              ok ? "good" : "bad",
            );
            s.bag.timeout(next, 1400);
          });
          answerRow.appendChild(btn);
        });
      }, fixateMs);
    };
    skipBtn.onclick = () => {
      if (locked) return;
      locked = true;
      setFeedback(s.feedback, "Đã bỏ qua lượt này (0 điểm).", "info");
      s.bag.timeout(next, 500);
    };
  };

  const controls = el("div", "bin-row");
  controls.append(startBtn, skipBtn);
  s.wrap.append(controls, answerRow, s.feedback);
  buildRound();
  return { dispose: () => s.bag.dispose() };
};

/* ---------- #108 Tilted Gravity Room (Three.js) ---------- */

const tiltedGravityRoom: MiniGameFactory = (root, ctx) => {
  const s = shell(root, ctx, "Căn phòng và camera bị nghiêng, nhưng trọng lực thật vẫn hướng thẳng xuống. Quả bóng sẽ rơi vào xô nào?");
  const host = stageHost(s.wrap);
  const stage = new ThreeStage(host, { background: 0x0b1020 });
  stage.camera.position.set(0, 2.6, 11);
  stage.camera.lookAt(0, 1.7, 0);

  const totalRounds = roundsCount(ctx, 3);
  const tiltDeg = [10, 16, 23][ctx.difficulty - 1];
  let round = 0;
  let score = 0;
  let correct = 0;
  let answer = 1;
  let ball = sphere(0xfb923c, 0.42);
  let ballX = 0;
  let falling = false;
  let locked = false;
  const answerRow = el("div", "choice-grid");
  const bucketX = [-2.6, 0, 2.6];
  const bucketNames = ["Xô A (trái)", "Xô B (giữa)", "Xô C (phải)"];

  const buildRound = () => {
    clearScene(stage);
    stage.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(5, 9, 6);
    stage.scene.add(key);

    const tilt = THREE.MathUtils.degToRad(ctx.rng.pick([-1, 1]) * tiltDeg);
    const room = new THREE.Group();
    room.rotation.z = tilt;
    const floor = box(0x334155, 9, 0.25, 4);
    floor.position.y = -0.1;
    room.add(floor);
    const backWall = box(0x1e293b, 9, 5.4, 0.2);
    backWall.position.set(0, 2.6, -2);
    room.add(backWall);
    for (const x of [-3, 0, 3]) {
      const stripe = box(0x0ea5e9, 0.18, 5.4, 0.06);
      stripe.position.set(x, 2.6, -1.88);
      room.add(stripe);
    }
    const ceiling = box(0x475569, 9, 0.25, 4);
    ceiling.position.y = 5.3;
    room.add(ceiling);
    stage.scene.add(room);

    // Buckets stay in world space (true gravity frame).
    bucketX.forEach((x, i) => {
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.45, 0.8, 24, 1, true),
        new THREE.MeshStandardMaterial({ color: [0x38bdf8, 0xfacc15, 0x4ade80][i], side: THREE.DoubleSide }),
      );
      bucket.position.set(x, 0.45, 0.6);
      stage.scene.add(bucket);
    });

    answer = ctx.rng.int(0, 2);
    ballX = bucketX[answer] + ctx.rng.float(-0.25, 0.25);
    ball = sphere(0xfb923c, 0.42);
    ball.position.set(ballX, 4.5, 0.6);
    stage.scene.add(ball);
    falling = false;
    locked = false;

    answerRow.replaceChildren();
    bucketNames.forEach((text, i) => {
      const btn = button(text, "btn choice-btn", () => pick(i, btn));
      if (i === 0) btn.dataset.testid = "primary-action";
      answerRow.appendChild(btn);
    });
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Lượt ${round + 1}/${totalRounds} · Phòng nghiêng ${tiltDeg}° · Đúng ${correct}`);
    setFeedback(s.feedback, "Bỏ qua độ nghiêng của phòng — bóng rơi thẳng xuống theo trọng lực thật.", "info");
    stage.render();
  };

  stage.onUpdate((dt) => {
    if (falling && ball.position.y > 0.95) {
      ball.position.y = Math.max(0.95, ball.position.y - dt * 4.2);
      ball.position.x = ballX;
    }
  });

  const pick = (choice: number, btn: HTMLButtonElement) => {
    if (locked) return;
    locked = true;
    falling = true;
    const ok = choice === answer;
    if (ok) { correct += 1; score += 10; }
    btn.classList.add(ok ? "is-correct" : "is-wrong");
    answerRow.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    ctx.audio.feedback(ok ? "good" : "bad");
    setFeedback(
      s.feedback,
      ok ? "Đúng! Bóng rơi thẳng xuống bất chấp phòng nghiêng." : `Bóng rơi vào ${bucketNames[answer]} — trọng lực không nghiêng theo phòng.`,
      ok ? "good" : "bad",
    );
    s.bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        s.finishOnce(score, totalRounds * 10, correct, totalRounds, `Dự đoán đúng hướng rơi ${correct}/${totalRounds} lượt.`);
      } else buildRound();
    }, 1600);
  };

  s.wrap.append(answerRow, s.feedback);
  buildRound();
  stage.startLoop();
  return { dispose: () => { s.bag.dispose(); stage.dispose(); } };
};

export const games: Record<string, MiniGameFactory> = {
  "impossible-bridge": impossibleBridge,
  "forced-perspective": forcedPerspective,
  "ames-room": amesRoom,
  "size-constancy": sizeConstancy,
  "color-constancy": colorConstancy,
  "checker-shadow": checkerShadow,
  "motion-illusion": motionIllusion,
  "ambiguous-figure": ambiguousFigure,
  "penrose-stairs": penroseStairs,
  "length-illusions": lengthIllusions,
  afterimage,
  "tilted-gravity-room": tiltedGravityRoom,
};

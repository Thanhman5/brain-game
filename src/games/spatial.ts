import { CanvasStage } from "../shell/canvas";
import {
  DisposeBag,
  button,
  choiceGrid,
  el,
  feedbackBox,
  promptBox,
  setFeedback,
} from "../shell/dom";
import { THREE, ThreeStage, box } from "../shell/threeStage";
import type { MiniGameContext, MiniGameFactory, MiniGameInstance } from "../shell/types";

const roundCount = (ctx: MiniGameContext): number => [5, 6, 7][ctx.difficulty - 1];

interface SpatialRound {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  render: (wrap: HTMLElement) => () => void;
}

/** Shared flow for spatial rounds whose visual owns a canvas/Three stage. */
function spatialChoiceGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  rounds: SpatialRound[],
): MiniGameInstance {
  const bag = new DisposeBag();
  let index = 0;
  let correct = 0;
  let disposeVisual: (() => void) | null = null;
  let finished = false;

  const render = () => {
    if (bag.isDisposed || finished) return;
    disposeVisual?.();
    disposeVisual = null;
    if (index >= rounds.length) {
      finished = true;
      ctx.finish({
        score: correct * 10,
        maxScore: rounds.length * 10,
        correct,
        total: rounds.length,
        message: `Đúng ${correct}/${rounds.length} câu hình học không gian.`,
      });
      return;
    }
    const round = rounds[index];
    ctx.setProgress(index + 1, rounds.length);
    ctx.setStatus(`Câu ${index + 1}/${rounds.length} · Đúng ${correct}`);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(round.prompt));
    const visualWrap = el("div");
    visualWrap.style.width = "100%";
    visualWrap.style.display = "flex";
    visualWrap.style.justifyContent = "center";
    visualWrap.style.alignItems = "flex-start";
    visualWrap.style.flexWrap = "wrap";
    visualWrap.style.gap = "1rem";
    wrap.appendChild(visualWrap);
    const feedback = feedbackBox();
    const grid = choiceGrid(
      round.options.map((label, i) => ({ label, correct: i === round.correctIndex })),
      (option) => {
        if (option.correct) {
          correct += 1;
          ctx.audio.feedback("good");
          setFeedback(feedback, round.explanation, "good");
        } else {
          ctx.audio.feedback("bad");
          setFeedback(
            feedback,
            `${round.explanation} Đáp án đúng: ${round.options[round.correctIndex]}.`,
            "bad",
          );
        }
        bag.timeout(() => {
          index += 1;
          render();
        }, 1400);
      },
    );
    wrap.append(grid, feedback);
    root.appendChild(wrap);
    disposeVisual = round.render(visualWrap);
  };

  render();
  return {
    dispose: () => {
      bag.dispose();
      disposeVisual?.();
    },
  };
}

function shuffledOptions(
  ctx: MiniGameContext,
  correctLabel: string,
  wrongLabels: string[],
): { options: string[]; correctIndex: number } {
  const options = ctx.rng.shuffle([correctLabel, ...wrongLabels]);
  return { options, correctIndex: options.indexOf(correctLabel) };
}

/* --------------------------- Canvas drawing utils --------------------------- */

type Pt = { x: number; y: number };

function drawPolygon(
  ctx2d: CanvasRenderingContext2D,
  points: Pt[],
  fill: string,
  stroke = "#e2e8f0",
  lineWidth = 2,
): void {
  if (points.length === 0) return;
  ctx2d.beginPath();
  ctx2d.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx2d.lineTo(point.x, point.y);
  ctx2d.closePath();
  ctx2d.fillStyle = fill;
  ctx2d.fill();
  ctx2d.strokeStyle = stroke;
  ctx2d.lineWidth = lineWidth;
  ctx2d.stroke();
}

function drawLabel(ctx2d: CanvasRenderingContext2D, text: string, x: number, y: number, size = 22): void {
  ctx2d.fillStyle = "#e2e8f0";
  ctx2d.font = `700 ${size}px system-ui, sans-serif`;
  ctx2d.textAlign = "center";
  ctx2d.textBaseline = "middle";
  ctx2d.fillText(text, x, y);
}

function rotatePoint(point: Pt, degrees: number): Pt {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
}

function canvasVisual(
  width: number,
  height: number,
  draw: (ctx2d: CanvasRenderingContext2D, stage: CanvasStage) => void,
): (wrap: HTMLElement) => () => void {
  return (wrap) => {
    const stage = new CanvasStage(wrap, width, height);
    stage.onDraw(() => {
      stage.clear("#0f172a");
      draw(stage.ctx, stage);
    });
    return () => stage.dispose();
  };
}

/* ------------------------------ Three utils ------------------------------ */

function polycube(
  cells: Array<[number, number, number]>,
  color: number,
  cubeSize = 0.92,
): THREE.Group {
  const group = new THREE.Group();
  const center = cells.reduce(
    (acc, cell) => [acc[0] + cell[0] / cells.length, acc[1] + cell[1] / cells.length, acc[2] + cell[2] / cells.length],
    [0, 0, 0],
  );
  cells.forEach((cell, index) => {
    const cube = box(index === 0 ? 0xf97316 : color, cubeSize, cubeSize, cubeSize);
    cube.position.set(cell[0] - center[0], cell[1] - center[1], cell[2] - center[2]);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cube.geometry),
      new THREE.LineBasicMaterial({ color: 0xe2e8f0 }),
    );
    cube.add(edges);
    group.add(cube);
  });
  return group;
}

function faceTexture(color: string, letter: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx2d = canvas.getContext("2d");
  if (ctx2d) {
    ctx2d.fillStyle = color;
    ctx2d.fillRect(0, 0, 128, 128);
    ctx2d.strokeStyle = "#0f172a";
    ctx2d.lineWidth = 8;
    ctx2d.strokeRect(4, 4, 120, 120);
    ctx2d.fillStyle = "#ffffff";
    ctx2d.font = "900 64px system-ui, sans-serif";
    ctx2d.textAlign = "center";
    ctx2d.textBaseline = "middle";
    ctx2d.fillText(letter, 64, 68);
  }
  return new THREE.CanvasTexture(canvas);
}

/* ------------------------- 85 Mental Rotation 2D ------------------------- */

const POLYOMINOES: Array<Array<[number, number]>> = [
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1]],
  [[0, 1], [1, 1], [2, 1], [2, 0], [2, -1], [3, -1]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2], [1, 3]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [3, 3]],
  [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [3, 2], [3, 1]],
];

function drawCells(
  ctx2d: CanvasRenderingContext2D,
  cells: Array<[number, number]>,
  center: Pt,
  cellSize: number,
  rotationDeg: number,
  mirrored: boolean,
  color: string,
): void {
  const centroid = cells.reduce(
    (acc, cell) => ({ x: acc.x + cell[0] / cells.length, y: acc.y + cell[1] / cells.length }),
    { x: 0, y: 0 },
  );
  cells.forEach((cell, index) => {
    const local = { x: cell[0] - centroid.x, y: cell[1] - centroid.y };
    if (mirrored) local.x = -local.x;
    const corners: Pt[] = [
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: 0.5, y: 0.5 },
      { x: -0.5, y: 0.5 },
    ].map((corner) => {
      const rotated = rotatePoint(
        { x: (local.x + corner.x) * cellSize, y: (local.y + corner.y) * cellSize },
        rotationDeg,
      );
      return { x: center.x + rotated.x, y: center.y + rotated.y };
    });
    drawPolygon(ctx2d, corners, index === 0 ? "#f97316" : color, "#e2e8f0", 2);
  });
}

const mentalRotation2d: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  const shapes = ctx.rng.sample(POLYOMINOES, POLYOMINOES.length);
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const cells = shapes[i % shapes.length];
    const same = ctx.rng.bool();
    const angleStep = ctx.difficulty === 1 ? 90 : ctx.difficulty === 2 ? 45 : 30;
    const angle = ctx.rng.int(1, Math.floor(360 / angleStep) - 1) * angleStep;
    const cellSize = ctx.difficulty === 3 ? 34 : 40;
    const { options, correctIndex } = shuffledOptions(
      ctx,
      same ? "Giống nhau (chỉ xoay)" : "Khác nhau (ảnh gương)",
      [same ? "Khác nhau (ảnh gương)" : "Giống nhau (chỉ xoay)"],
    );
    rounds.push({
      prompt: "Hai hình bên dưới giống nhau do xoay, hay khác nhau vì một hình là ảnh gương? Ô cam là một phần của hình, dùng làm mốc so sánh.",
      options,
      correctIndex,
      explanation: same
        ? "Hình phải là hình trái xoay đi, không bị lật gương."
        : "Hình phải là ảnh gương; xoay trong mặt phẳng không biến hình trái thành nó được.",
      render: canvasVisual(800, 420, (ctx2d) => {
        drawLabel(ctx2d, "Hình gốc", 200, 42);
        drawLabel(ctx2d, "Hình so sánh", 600, 42);
        drawCells(ctx2d, cells, { x: 200, y: 220 }, cellSize, 0, false, "#38bdf8");
        drawCells(ctx2d, cells, { x: 600, y: 220 }, cellSize, angle, !same, "#a78bfa");
        ctx2d.strokeStyle = "#334155";
        ctx2d.beginPath();
        ctx2d.moveTo(400, 70);
        ctx2d.lineTo(400, 380);
        ctx2d.stroke();
      }),
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* ------------------------- 86 Mental Rotation 3D ------------------------- */

const POLYCUBES: Array<Array<[number, number, number]>> = [
  [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 1, 1]],
  [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1], [1, 2, 1]],
  [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 1], [2, 2, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 1, 2], [2, 1, 2]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 2, 1], [2, 2, 1], [2, 2, 2]],
  [[0, 0, 0], [0, 1, 0], [0, 2, 0], [1, 2, 0], [1, 2, 1], [1, 2, 2], [2, 2, 2]],
];

const mentalRotation3d: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  const shapes = ctx.rng.sample(POLYCUBES, POLYCUBES.length);
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const cells = shapes[(i + ctx.difficulty - 1) % shapes.length].slice(0, 3 + ctx.difficulty + (i % 2));
    const same = ctx.rng.bool();
    const comparedCells = same
      ? cells
      : cells.map((cell) => [-cell[0], cell[1], cell[2]] as [number, number, number]);
    const rotY = ctx.rng.float(0.6, 2.4) * (ctx.difficulty === 3 ? 1.4 : 1);
    const rotX = ctx.rng.float(-0.5, 0.7);
    const { options, correctIndex } = shuffledOptions(
      ctx,
      same ? "Cùng một khối (chỉ xoay)" : "Khối gương (khác nhau)",
      [same ? "Khối gương (khác nhau)" : "Cùng một khối (chỉ xoay)"],
    );
    rounds.push({
      prompt: "Khối bên phải có phải cùng một khối với bên trái sau khi xoay trong không gian không?",
      options,
      correctIndex,
      explanation: same
        ? "Hai khối khớp nhau khi xoay; khối cam là mốc đầu của cả hai."
        : "Khối phải là ảnh gương của khối trái, không xoay nào trong không gian biến đổi được.",
      render: (wrap) => {
        const stage = new ThreeStage(wrap, { orbit: true });
        stage.camera.position.set(0, 3.2, 11);
        const left = polycube(cells, 0x38bdf8);
        left.position.set(-2.6, 1.2, 0);
        left.rotation.set(0.35, -0.55, 0);
        const right = polycube(comparedCells, 0xa78bfa);
        right.position.set(2.6, 1.2, 0);
        right.rotation.set(rotX, rotY, 0.2);
        stage.scene.add(left, right);
        stage.onUpdate((dt) => {
          left.rotation.y += dt * 0.25;
          right.rotation.y += dt * 0.25;
        });
        stage.startLoop();
        return () => stage.dispose();
      },
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* --------------------------- 87 Cube Net Folding -------------------------- */

interface NetCell {
  col: number;
  row: number;
  face: string;
}
const FACE_STYLE: Record<string, { color: string; label: string }> = {
  F: { color: "#ef4444", label: "F" },
  B: { color: "#3b82f6", label: "B" },
  R: { color: "#22c55e", label: "R" },
  L: { color: "#eab308", label: "L" },
  T: { color: "#f8fafc", label: "T" },
  D: { color: "#a855f7", label: "D" },
};

function netFromRows(rows: string[]): NetCell[] {
  const cells: NetCell[] = [];
  rows.forEach((row, r) => {
    [...row].forEach((face, c) => {
      if (face !== ".") cells.push({ col: c, row: r, face });
    });
  });
  return cells;
}

const VALID_NETS = [
  netFromRows([".T..", "LFRB", ".D.."]),
  netFromRows(["..T.", "LFRB", "..D."]),
  netFromRows([".T..", ".F..", "LRB.", ".D.."]),
];
const INVALID_NETS = [
  netFromRows([".T..", "LFBR", ".D.."]), // F/B opposite but adjacent in row order
  netFromRows([".T..", "LFRF", ".D.."]), // duplicate F, missing B
  netFromRows([".T..", "LFRB", ".T.."]), // duplicate T, missing D
  netFromRows([".D..", "LFRB", ".D.."]), // duplicate D
  netFromRows([".T..", "RFLB", ".D.."]), // L/R swapped: opposite faces wrong side
];

function rotateNet(cells: NetCell[], turns: number): NetCell[] {
  let result = cells;
  for (let i = 0; i < turns; i += 1) {
    result = result.map((cell) => ({ col: -cell.row, row: cell.col, face: cell.face }));
    const minCol = Math.min(...result.map((cell) => cell.col));
    const minRow = Math.min(...result.map((cell) => cell.row));
    result = result.map((cell) => ({ ...cell, col: cell.col - minCol, row: cell.row - minRow }));
  }
  return result;
}

function drawNet(ctx2d: CanvasRenderingContext2D, cells: NetCell[], origin: Pt, cellSize: number): void {
  cells.forEach((cell) => {
    const x = origin.x + cell.col * cellSize;
    const y = origin.y + cell.row * cellSize;
    ctx2d.fillStyle = FACE_STYLE[cell.face].color;
    ctx2d.fillRect(x, y, cellSize - 3, cellSize - 3);
    ctx2d.strokeStyle = "#0f172a";
    ctx2d.lineWidth = 2;
    ctx2d.strokeRect(x, y, cellSize - 3, cellSize - 3);
    ctx2d.fillStyle = cell.face === "T" ? "#0f172a" : "#ffffff";
    ctx2d.font = `900 ${Math.round(cellSize * 0.48)}px system-ui, sans-serif`;
    ctx2d.textAlign = "center";
    ctx2d.textBaseline = "middle";
    ctx2d.fillText(FACE_STYLE[cell.face].label, x + cellSize / 2 - 1, y + cellSize / 2);
  });
}

const cubeNetFolding: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const valid = rotateNet(ctx.rng.pick(VALID_NETS), ctx.difficulty === 1 ? 0 : ctx.rng.int(0, 3));
    const invalid = ctx.rng
      .sample(INVALID_NETS, 3)
      .map((net) => rotateNet(net, ctx.difficulty === 3 ? ctx.rng.int(0, 3) : 0));
    const nets = ctx.rng.shuffle([valid, ...invalid]);
    const correctIndex = nets.indexOf(valid);
    rounds.push({
      prompt: "Kéo để xoay khối lập phương 3D. Hình trải phẳng nào gấp thành đúng khối đó (màu + chữ trên từng mặt)?",
      options: ["Hình A", "Hình B", "Hình C", "Hình D"],
      correctIndex,
      explanation: "Mặt đối diện nhau: F↔B, R↔L, T↔D; hình đúng giữ đúng quan hệ kề/đối này.",
      render: (wrap) => {
        const threeWrap = el("div");
        threeWrap.style.width = "min(430px, 100%)";
        const canvasWrap = el("div");
        wrap.append(threeWrap, canvasWrap);
        const stage = new ThreeStage(threeWrap, { orbit: true });
        stage.camera.position.set(3.6, 3.2, 6.5);
        const materials = ["R", "L", "T", "D", "F", "B"].map(
          (face) =>
            new THREE.MeshStandardMaterial({
              map: faceTexture(FACE_STYLE[face].color, FACE_STYLE[face].label),
              roughness: 0.5,
            }),
        );
        const cube = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), materials);
        cube.position.y = 1.35;
        stage.scene.add(cube);
        stage.onUpdate((dt) => {
          cube.rotation.y += dt * (ctx.difficulty === 3 ? 0.45 : 0.25);
        });
        stage.startLoop();
        const canvasStage = new CanvasStage(canvasWrap, 420, 420);
        canvasStage.onDraw(() => {
          canvasStage.clear("#0f172a");
          nets.forEach((net, index) => {
            const origin = { x: 25 + (index % 2) * 205, y: 35 + Math.floor(index / 2) * 205 };
            drawLabel(canvasStage.ctx, `Hình ${"ABCD"[index]}`, origin.x + 70, origin.y - 14, 20);
            drawNet(canvasStage.ctx, net, origin, 42);
          });
        });
        return () => {
          canvasStage.dispose();
          stage.dispose();
        };
      },
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* ---------------------------- 88 Cross-section ---------------------------- */

interface CrossCase {
  shape: "cube" | "sphere" | "cylinder" | "cone" | "pyramid";
  shapeName: string;
  plane: "horizontal" | "vertical" | "diagonal" | "oblique";
  answer: string;
  wrong: string[];
  explanation: string;
}
const CROSS_CASES: CrossCase[] = [
  { shape: "cube", shapeName: "khối lập phương", plane: "horizontal", answer: "Hình vuông", wrong: ["Hình tròn", "Hình tam giác", "Hình elip"], explanation: "Cắt khối lập phương bằng mặt phẳng song song với mặt đáy cho hình vuông." },
  { shape: "cube", shapeName: "khối lập phương", plane: "diagonal", answer: "Hình chữ nhật", wrong: ["Hình vuông", "Hình tròn", "Hình ngũ giác"], explanation: "Mặt phẳng đứng qua đường chéo đáy cắt khối lập phương thành hình chữ nhật." },
  { shape: "sphere", shapeName: "khối cầu", plane: "oblique", answer: "Hình tròn", wrong: ["Hình elip", "Hình vuông", "Hình tam giác"], explanation: "Mọi mặt phẳng cắt khối cầu đều cho hình tròn." },
  { shape: "cylinder", shapeName: "hình trụ", plane: "horizontal", answer: "Hình tròn", wrong: ["Hình chữ nhật", "Hình elip", "Hình tam giác"], explanation: "Cắt hình trụ song song với đáy cho hình tròn bằng đáy." },
  { shape: "cylinder", shapeName: "hình trụ", plane: "vertical", answer: "Hình chữ nhật", wrong: ["Hình tròn", "Hình elip", "Hình thang"], explanation: "Mặt phẳng chứa trục hình trụ cắt thành hình chữ nhật." },
  { shape: "cylinder", shapeName: "hình trụ", plane: "oblique", answer: "Hình elip", wrong: ["Hình tròn", "Hình chữ nhật", "Hình tam giác"], explanation: "Cắt xiên hình trụ cho hình elip." },
  { shape: "cone", shapeName: "hình nón", plane: "horizontal", answer: "Hình tròn", wrong: ["Hình tam giác", "Hình elip", "Hình vuông"], explanation: "Cắt hình nón song song với đáy cho hình tròn nhỏ hơn đáy." },
  { shape: "cone", shapeName: "hình nón", plane: "vertical", answer: "Hình tam giác", wrong: ["Hình tròn", "Hình chữ nhật", "Hình thang"], explanation: "Mặt phẳng qua đỉnh và trục hình nón cắt thành hình tam giác cân." },
  { shape: "pyramid", shapeName: "hình chóp tứ giác", plane: "horizontal", answer: "Hình vuông", wrong: ["Hình tam giác", "Hình tròn", "Hình chữ nhật"], explanation: "Cắt hình chóp tứ giác đều song song với đáy cho hình vuông nhỏ hơn." },
  { shape: "pyramid", shapeName: "hình chóp tứ giác", plane: "vertical", answer: "Hình tam giác", wrong: ["Hình vuông", "Hình thang", "Hình tròn"], explanation: "Mặt phẳng qua đỉnh và đường chéo đáy cắt chóp thành hình tam giác." },
];

const crossSection: MiniGameFactory = (root, ctx) => {
  const cases = ctx.rng.sample(CROSS_CASES, Math.min(roundCount(ctx), CROSS_CASES.length));
  const rounds: SpatialRound[] = cases.map((item) => {
    const { options, correctIndex } = shuffledOptions(ctx, item.answer, item.wrong);
    return {
      prompt: `Mặt phẳng màu cam cắt ${item.shapeName}. Mặt cắt có hình gì?`,
      options,
      correctIndex,
      explanation: item.explanation,
      render: (wrap) => {
        const stage = new ThreeStage(wrap, { orbit: true });
        stage.camera.position.set(4.2, 3.4, 7.5);
        let geometry: THREE.BufferGeometry;
        if (item.shape === "cube") geometry = new THREE.BoxGeometry(2.4, 2.4, 2.4);
        else if (item.shape === "sphere") geometry = new THREE.SphereGeometry(1.45, 40, 28);
        else if (item.shape === "cylinder") geometry = new THREE.CylinderGeometry(1.25, 1.25, 2.8, 40);
        else if (item.shape === "cone") geometry = new THREE.ConeGeometry(1.45, 2.9, 40);
        else geometry = new THREE.ConeGeometry(1.8, 2.8, 4);
        const mesh = new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, transparent: true, opacity: 0.88 }),
        );
        mesh.position.y = 1.55;
        if (item.shape === "pyramid") mesh.rotation.y = Math.PI / 4;
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(4.4, 4.4),
          new THREE.MeshStandardMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        plane.position.y = 1.55;
        if (item.plane === "horizontal") plane.rotation.x = -Math.PI / 2;
        else if (item.plane === "vertical") plane.rotation.y = Math.PI / 5;
        else if (item.plane === "diagonal") plane.rotation.y = Math.PI / 4;
        else plane.rotation.set(-Math.PI / 3.2, 0.25, 0);
        const planeEdges = new THREE.LineSegments(
          new THREE.EdgesGeometry(plane.geometry),
          new THREE.LineBasicMaterial({ color: 0xffedd5 }),
        );
        plane.add(planeEdges);
        stage.scene.add(mesh, plane);
        stage.startLoop();
        return () => stage.dispose();
      },
    };
  });
  return spatialChoiceGame(root, ctx, rounds);
};

/* ------------------------ 89 Orthographic Projection ----------------------- */

function projectionCells(
  cells: Array<[number, number, number]>,
  view: "front" | "top" | "side",
): Set<string> {
  const result = new Set<string>();
  cells.forEach(([x, y, z]) => {
    if (view === "front") result.add(`${x},${y}`);
    else if (view === "top") result.add(`${x},${z}`);
    else result.add(`${z},${y}`);
  });
  return result;
}

function drawProjection(
  ctx2d: CanvasRenderingContext2D,
  cells: Set<string>,
  origin: Pt,
  cellSize: number,
  color: string,
): void {
  const coords = [...cells].map((key) => key.split(",").map(Number));
  const minX = Math.min(...coords.map((c) => c[0]));
  const maxY = Math.max(...coords.map((c) => c[1]));
  coords.forEach(([x, y]) => {
    ctx2d.fillStyle = color;
    ctx2d.fillRect(origin.x + (x - minX) * cellSize, origin.y + (maxY - y) * cellSize, cellSize - 3, cellSize - 3);
    ctx2d.strokeStyle = "#e2e8f0";
    ctx2d.strokeRect(origin.x + (x - minX) * cellSize, origin.y + (maxY - y) * cellSize, cellSize - 3, cellSize - 3);
  });
}

const orthographicProjection: MiniGameFactory = (root, ctx) => {
  const views = [
    { id: "front" as const, name: "hình chiếu đứng (nhìn từ trước)" },
    { id: "top" as const, name: "hình chiếu bằng (nhìn từ trên xuống)" },
    { id: "side" as const, name: "hình chiếu cạnh (nhìn từ bên phải)" },
  ];
  const rounds: SpatialRound[] = [];
  const shapes = ctx.rng.sample(POLYCUBES, POLYCUBES.length);
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const cells = shapes[i % shapes.length].slice(0, 4 + ctx.difficulty);
    const view = views[i % views.length];
    const correctCells = projectionCells(cells, view.id);
    const keyOf = (set: Set<string>) => [...set].sort().join("|");
    const candidatePool: Array<Set<string>> = [correctCells];
    const seen = new Set([keyOf(correctCells)]);
    const addCandidate = (set: Set<string>) => {
      const key = keyOf(set);
      if (!seen.has(key)) {
        seen.add(key);
        candidatePool.push(set);
      }
    };
    views
      .filter((item) => item.id !== view.id)
      .forEach((item) => addCandidate(projectionCells(cells, item.id)));
    // Mutations: move one silhouette cell to a neighbouring empty cell.
    for (const key of [...correctCells]) {
      if (candidatePool.length >= 4) break;
      const [cx, cy] = key.split(",").map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>) {
        const moved = new Set(correctCells);
        moved.delete(key);
        moved.add(`${cx + dx},${cy + dy}`);
        addCandidate(moved);
        if (candidatePool.length >= 4) break;
      }
    }
    const candidates = ctx.rng.shuffle(candidatePool.slice(0, 4));
    const correctIndex = candidates.indexOf(correctCells);
    rounds.push({
      prompt: `Khối 3D bên trái có ${view.name} là hình nào?`,
      options: ["Hình A", "Hình B", "Hình C", "Hình D"],
      correctIndex,
      explanation: `Chiếu mọi khối lập phương lên mặt phẳng ${view.name}; các khối chồng nhau chỉ tính một ô.`,
      render: (wrap) => {
        const threeWrap = el("div");
        threeWrap.style.width = "min(430px, 100%)";
        const canvasWrap = el("div");
        wrap.append(threeWrap, canvasWrap);
        const stage = new ThreeStage(threeWrap);
        stage.camera.position.set(4.5, 3.6, 7.5);
        const group = polycube(cells, 0x38bdf8);
        group.position.y = 1.35;
        group.rotation.y = -0.5;
        stage.scene.add(group);
        stage.render();
        const canvasStage = new CanvasStage(canvasWrap, 420, 420);
        canvasStage.onDraw(() => {
          canvasStage.clear("#0f172a");
          candidates.forEach((candidate, index) => {
            const origin = { x: 35 + (index % 2) * 205, y: 45 + Math.floor(index / 2) * 205 };
            drawLabel(canvasStage.ctx, `Hình ${"ABCD"[index]}`, origin.x + 55, origin.y - 18, 20);
            drawProjection(canvasStage.ctx, candidate, origin, 38, index === correctIndex ? "#38bdf8" : "#a78bfa");
          });
        });
        return () => {
          canvasStage.dispose();
          stage.dispose();
        };
      },
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* ------------------------- 90 Mirror and Symmetry ------------------------- */

const mirrorAndSymmetry: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  const shapes = ctx.rng.sample(POLYOMINOES, POLYOMINOES.length);
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const cells = shapes[i % shapes.length];
    const axis = ctx.difficulty === 1 ? "vertical" : ctx.difficulty === 2 ? ctx.rng.pick(["vertical", "horizontal"] as const) : "diagonal";
    const transform = (mode: "mirror" | "rotate" | "original" | "wrongMirror"): Array<[number, number]> =>
      cells.map(([x, y]) => {
        if (mode === "original") return [x, y];
        if (mode === "rotate") return [-y, x];
        if (mode === "wrongMirror") return axis === "vertical" ? [x, -y] : [-x, y];
        if (axis === "vertical") return [-x, y];
        if (axis === "horizontal") return [x, -y];
        return [y, x];
      });
    const candidates = ctx.rng.shuffle([
      { mode: "mirror" as const, cells: transform("mirror") },
      { mode: "rotate" as const, cells: transform("rotate") },
      { mode: "original" as const, cells: transform("original") },
      { mode: "wrongMirror" as const, cells: transform("wrongMirror") },
    ]);
    const correctIndex = candidates.findIndex((candidate) => candidate.mode === "mirror");
    const axisName = axis === "vertical" ? "đứng" : axis === "horizontal" ? "ngang" : "chéo 45°";
    rounds.push({
      prompt: `Hình nào là ảnh gương của hình gốc qua gương ${axisName} (đường nét đứt)? Ô cam là một phần của hình, dùng làm mốc.`,
      options: ["Hình A", "Hình B", "Hình C", "Hình D"],
      correctIndex,
      explanation: "Ảnh gương đảo trái–phải (hoặc trên–dưới theo trục gương), khác với xoay hình.",
      render: canvasVisual(820, 520, (ctx2d) => {
        drawLabel(ctx2d, "Hình gốc + gương", 190, 38);
        drawCells(ctx2d, cells, { x: 190, y: 250 }, 42, 0, false, "#38bdf8");
        ctx2d.save();
        ctx2d.strokeStyle = "#facc15";
        ctx2d.lineWidth = 4;
        ctx2d.setLineDash([12, 9]);
        ctx2d.beginPath();
        if (axis === "vertical") {
          ctx2d.moveTo(330, 80);
          ctx2d.lineTo(330, 430);
        } else if (axis === "horizontal") {
          ctx2d.moveTo(60, 390);
          ctx2d.lineTo(330, 390);
        } else {
          ctx2d.moveTo(70, 400);
          ctx2d.lineTo(330, 100);
        }
        ctx2d.stroke();
        ctx2d.restore();
        candidates.forEach((candidate, index) => {
          const center = { x: 500 + (index % 2) * 190, y: 150 + Math.floor(index / 2) * 230 };
          drawLabel(ctx2d, `Hình ${"ABCD"[index]}`, center.x, center.y - 92, 20);
          drawCells(ctx2d, candidate.cells, center, 34, 0, false, "#a78bfa");
        });
      }),
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* ---------------------------- 91 Block Counting --------------------------- */

const blockCounting: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const size = ctx.difficulty + 2;
    const maxHeight = ctx.difficulty + 2;
    const heights: number[][] = [];
    let total = 0;
    for (let x = 0; x < size; x += 1) {
      heights.push([]);
      for (let z = 0; z < size; z += 1) {
        const height = ctx.rng.int(0, maxHeight);
        heights[x].push(height);
        total += height;
      }
    }
    if (total === 0) {
      heights[0][0] = 1;
      total = 1;
    }
    const wrong = [...new Set([total + 1, Math.max(1, total - 1), total + size, Math.max(1, total - size)])]
      .filter((value) => value !== total)
      .slice(0, 3);
    const { options, correctIndex } = shuffledOptions(ctx, String(total), wrong.map(String));
    rounds.push({
      prompt: "Kéo để xoay cảnh. Có tổng cộng bao nhiêu khối lập phương, kể cả khối bị che khuất?",
      options,
      correctIndex,
      explanation: `Cộng chiều cao của từng cột, tổng là ${total} khối.`,
      render: (wrap) => {
        const stage = new ThreeStage(wrap, { orbit: true });
        stage.camera.position.set(5.5, 5.2, 8);
        const group = new THREE.Group();
        const colors = [0x38bdf8, 0x22c55e, 0xfacc15, 0xa78bfa, 0xfb7185];
        heights.forEach((column, x) => {
          column.forEach((height, z) => {
            for (let y = 0; y < height; y += 1) {
              const cube = box(colors[(x + z + y) % colors.length], 0.92, 0.92, 0.92);
              cube.position.set(x - (size - 1) / 2, y + 0.46, z - (size - 1) / 2);
              const edges = new THREE.LineSegments(
                new THREE.EdgesGeometry(cube.geometry),
                new THREE.LineBasicMaterial({ color: 0x0f172a }),
              );
              cube.add(edges);
              group.add(cube);
            }
          });
        });
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(size + 1.5, size + 1.5),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.01;
        stage.scene.add(group, floor);
        stage.startLoop();
        return () => stage.dispose();
      },
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* -------------------------------- 92 Tangram ------------------------------ */

interface TangramPiece {
  id: string;
  name: string;
  solved: Pt[]; // in 4x4 tangram-square units
  color: string;
  center: Pt;
  rotation: number; // degrees, multiple of 45
  flipped: boolean;
  placed: boolean;
}

const TANGRAM_DEFS: Array<{ id: string; name: string; solved: Pt[]; color: string }> = [
  { id: "large-1", name: "Tam giác lớn 1", solved: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }], color: "#38bdf8" },
  { id: "large-2", name: "Tam giác lớn 2", solved: [{ x: 0, y: 0 }, { x: 0, y: 4 }, { x: 2, y: 2 }], color: "#22c55e" },
  { id: "medium", name: "Tam giác vừa", solved: [{ x: 4, y: 4 }, { x: 2, y: 4 }, { x: 4, y: 2 }], color: "#facc15" },
  { id: "square", name: "Hình vuông", solved: [{ x: 2, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 4 }, { x: 1, y: 3 }], color: "#fb7185" },
  { id: "parallelogram", name: "Hình bình hành", solved: [{ x: 2, y: 2 }, { x: 3, y: 1 }, { x: 4, y: 2 }, { x: 3, y: 3 }], color: "#a78bfa" },
  { id: "small-1", name: "Tam giác nhỏ 1", solved: [{ x: 4, y: 0 }, { x: 4, y: 2 }, { x: 3, y: 1 }], color: "#f97316" },
  { id: "small-2", name: "Tam giác nhỏ 2", solved: [{ x: 0, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 3 }], color: "#2dd4bf" },
];

function centroid(points: Pt[]): Pt {
  return points.reduce(
    (acc, point) => ({ x: acc.x + point.x / points.length, y: acc.y + point.y / points.length }),
    { x: 0, y: 0 },
  );
}

function pointInPolygon(point: Pt, polygon: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

const tangram: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const unit = 88;
  const targetOrigin = { x: 55, y: 95 };
  const solvedCenter = (piece: TangramPiece): Pt => {
    const c = centroid(piece.solved);
    return { x: targetOrigin.x + c.x * unit, y: targetOrigin.y + c.y * unit };
  };
  const trayCenters: Pt[] = [
    { x: 600, y: 140 }, { x: 890, y: 140 }, { x: 590, y: 350 }, { x: 790, y: 330 },
    { x: 960, y: 340 }, { x: 650, y: 540 }, { x: 860, y: 540 },
  ];
  const pieces: TangramPiece[] = TANGRAM_DEFS.map((def, index) => ({
    ...def,
    center: { ...trayCenters[index] },
    rotation: ctx.rng.int(1, ctx.difficulty === 1 ? 3 : 7) * 45,
    flipped: false,
    placed: false,
  }));
  let selected = 0;
  let dragging: { piece: number; offset: Pt } | null = null;
  let finished = false;
  let moves = 0;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox(
      "Kéo 7 mảnh tangram vào khung vuông bên trái. Chọn mảnh rồi bấm Xoay/Lật khi cần; mảnh đúng vị trí và hướng sẽ tự khớp vào khung.",
    ),
  );
  const stageWrap = el("div");
  const feedback = feedbackBox();
  const controls = el("div", "bin-row");
  const rotateButton = button("↻ Xoay 45°", "btn", () => {
    const piece = pieces[selected];
    if (!piece.placed) {
      piece.rotation = (piece.rotation + 45) % 360;
      moves += 1;
      draw();
    }
  });
  const flipButton = button("⇋ Lật mảnh", "btn", () => {
    const piece = pieces[selected];
    if (!piece.placed) {
      piece.flipped = !piece.flipped;
      moves += 1;
      draw();
    }
  });
  const finish = () => {
    if (finished || bag.isDisposed) return;
    finished = true;
    const placed = pieces.filter((piece) => piece.placed).length;
    const score = Math.round((placed / pieces.length) * 100);
    ctx.setProgress(placed, pieces.length);
    ctx.finish({
      score,
      maxScore: 100,
      correct: placed,
      total: pieces.length,
      message: placed === pieces.length
        ? `Ghép kín hình vuông tangram sau ${moves} thao tác!`
        : `Đã khớp ${placed}/7 mảnh vào khung.`,
      details: { moves },
    });
  };
  const checkButton = button("Kiểm tra / nộp bài", "btn btn-primary", finish);
  checkButton.dataset.testid = "primary-action";
  controls.append(rotateButton, flipButton, checkButton);
  wrap.append(stageWrap, controls, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, pieces.length);
  ctx.setStatus("Kéo mảnh vào khung; mảnh đang chọn có viền trắng dày");

  const stage = new CanvasStage(stageWrap, 1100, 640);
  const piecePolygon = (piece: TangramPiece): Pt[] => {
    const c = centroid(piece.solved);
    return piece.solved.map((point) => {
      const local = { x: (point.x - c.x) * unit, y: (point.y - c.y) * unit };
      if (piece.flipped) local.x = -local.x;
      const rotated = rotatePoint(local, piece.rotation);
      return { x: piece.center.x + rotated.x, y: piece.center.y + rotated.y };
    });
  };

  function draw(): void {
    const ctx2d = stage.ctx;
    stage.clear("#0f172a");
    drawLabel(ctx2d, "Khung đích", targetOrigin.x + 2 * unit, 55);
    drawLabel(ctx2d, "Mảnh tangram", 800, 55);
    ctx2d.strokeStyle = "#e2e8f0";
    ctx2d.lineWidth = 3;
    ctx2d.strokeRect(targetOrigin.x, targetOrigin.y, 4 * unit, 4 * unit);
    if (ctx.difficulty <= 2) {
      pieces.forEach((piece) => {
        const ghost = piece.solved.map((point) => ({
          x: targetOrigin.x + point.x * unit,
          y: targetOrigin.y + point.y * unit,
        }));
        ctx2d.save();
        ctx2d.globalAlpha = ctx.difficulty === 1 ? 0.32 : 0.16;
        drawPolygon(ctx2d, ghost, piece.color, "#e2e8f0", 1.5);
        ctx2d.restore();
      });
    }
    pieces.forEach((piece, index) => {
      drawPolygon(ctx2d, piecePolygon(piece), piece.color, index === selected ? "#ffffff" : "#0f172a", index === selected ? 5 : 2);
      drawLabel(ctx2d, piece.placed ? "✓" : String(index + 1), piece.center.x, piece.center.y, 20);
    });
    const placed = pieces.filter((piece) => piece.placed).length;
    ctx.setProgress(placed, pieces.length);
    ctx.setStatus(`Đã khớp ${placed}/7 mảnh · Đang chọn: ${pieces[selected].name}`);
  }

  stage.onDraw(draw);
  stage.onPointer("pointerdown", (pos) => {
    for (let i = pieces.length - 1; i >= 0; i -= 1) {
      const piece = pieces[i];
      if (!piece.placed && pointInPolygon(pos, piecePolygon(piece))) {
        selected = i;
        dragging = { piece: i, offset: { x: piece.center.x - pos.x, y: piece.center.y - pos.y } };
        draw();
        return;
      }
    }
  });
  stage.onPointer("pointermove", (pos) => {
    if (!dragging) return;
    const piece = pieces[dragging.piece];
    piece.center = { x: pos.x + dragging.offset.x, y: pos.y + dragging.offset.y };
    draw();
  });
  stage.onPointer("pointerup", () => {
    if (!dragging) return;
    const piece = pieces[dragging.piece];
    dragging = null;
    moves += 1;
    const target = solvedCenter(piece);
    const distance = Math.hypot(piece.center.x - target.x, piece.center.y - target.y);
    const rotationOk = ((piece.rotation % 360) + 360) % 360 === 0;
    if (distance <= 42 && rotationOk && !piece.flipped) {
      piece.center = target;
      piece.placed = true;
      ctx.audio.feedback("good");
      setFeedback(feedback, `${piece.name} đã khớp vào khung!`, "good");
      const next = pieces.findIndex((item) => !item.placed);
      if (next >= 0) selected = next;
      draw();
      if (pieces.every((item) => item.placed)) bag.timeout(finish, 650);
    } else if (distance <= 70) {
      ctx.audio.feedback("bad");
      setFeedback(feedback, "Gần đúng vị trí rồi — kiểm tra hướng xoay/lật của mảnh.", "bad");
      draw();
    } else {
      draw();
    }
  });

  return {
    dispose: () => {
      bag.dispose();
      stage.dispose();
    },
  };
};

/* ---------------------------- 93 Pentomino Packing ------------------------ */

const PENTOMINOES: Record<string, Array<[number, number]>> = {
  P: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]],
  U: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]],
  V: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  Z: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]],
  F: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]],
  L: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]],
  N: [[0, 1], [1, 1], [2, 0], [2, 1], [3, 0]],
  T: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]],
  Y: [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3]],
  W: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]],
  I: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  X: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]],
};
const PENTOMINO_COLORS = ["#38bdf8", "#22c55e", "#facc15", "#fb7185", "#a78bfa", "#f97316", "#2dd4bf", "#f472b6", "#93c5fd", "#86efac", "#fde68a", "#c4b5fd"];

function normalizeCells(cells: Array<[number, number]>): Array<[number, number]> {
  const minRow = Math.min(...cells.map((cell) => cell[0]));
  const minCol = Math.min(...cells.map((cell) => cell[1]));
  return cells
    .map(([r, c]) => [r - minRow, c - minCol] as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

const pentominoPacking: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const configs = [
    { rows: 4, cols: 5, pieces: ["P", "U", "V", "Z"] },
    { rows: 5, cols: 6, pieces: ["F", "L", "N", "P", "T", "Y"] },
    { rows: 6, cols: 10, pieces: Object.keys(PENTOMINOES) },
  ];
  const config = configs[ctx.difficulty - 1];
  const board: Array<string | null> = Array(config.rows * config.cols).fill(null);
  const orientations = new Map<string, Array<[number, number]>>(
    config.pieces.map((name) => [name, normalizeCells(PENTOMINOES[name])]),
  );
  const used = new Set<string>();
  let selected = config.pieces[0];
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox(
      `Xếp các mảnh pentomino (mỗi mảnh 5 ô) lấp kín khung ${config.rows}×${config.cols}. Chọn mảnh, xoay/lật nếu cần, rồi bấm ô trên khung để đặt. Bấm vào mảnh đã đặt để gỡ ra.`,
    ),
  );
  const pieceRow = el("div", "bin-row");
  const preview = el("div", "game-visual");
  preview.style.whiteSpace = "pre";
  preview.style.fontFamily = "monospace";
  preview.style.lineHeight = "1.05";
  const boardGrid = el("div", "tile-grid");
  boardGrid.style.gridTemplateColumns = `repeat(${config.cols}, minmax(2rem, 3.2rem))`;
  boardGrid.style.width = `min(${config.cols * 3.4}rem, 100%)`;
  const feedback = feedbackBox();
  const controls = el("div", "bin-row");

  const filledCount = () => board.filter(Boolean).length;
  const finish = () => {
    if (finished || bag.isDisposed) return;
    finished = true;
    const filled = filledCount();
    const score = Math.round((filled / board.length) * 100);
    ctx.setProgress(filled, board.length);
    ctx.finish({
      score,
      maxScore: 100,
      correct: used.size,
      total: config.pieces.length,
      message: filled === board.length
        ? "Lấp kín khung pentomino, không thừa ô nào!"
        : `Đã lấp ${filled}/${board.length} ô bằng ${used.size}/${config.pieces.length} mảnh.`,
    });
  };

  const renderPreview = () => {
    const cells = orientations.get(selected) ?? [];
    const rows = Math.max(...cells.map((cell) => cell[0])) + 1;
    const cols = Math.max(...cells.map((cell) => cell[1])) + 1;
    const lines: string[] = [];
    for (let r = 0; r < rows; r += 1) {
      let line = "";
      for (let c = 0; c < cols; c += 1) {
        line += cells.some(([cr, cc]) => cr === r && cc === c) ? "██" : "··";
      }
      lines.push(line);
    }
    preview.textContent = `Mảnh ${selected}${used.has(selected) ? " (đã đặt)" : ""}\n${lines.join("\n")}`;
  };

  const pieceButtons = new Map<string, HTMLButtonElement>();
  config.pieces.forEach((name, index) => {
    const node = button(`Mảnh ${name}`, "btn bin-btn", () => {
      selected = name;
      render();
    });
    if (index === 0) node.dataset.testid = "primary-action";
    pieceButtons.set(name, node);
    pieceRow.appendChild(node);
  });

  const cellButtons: HTMLButtonElement[] = [];
  for (let index = 0; index < board.length; index += 1) {
    const node = button("", "btn tile-btn", () => {
      if (finished) return;
      const existing = board[index];
      if (existing) {
        for (let i = 0; i < board.length; i += 1) {
          if (board[i] === existing) board[i] = null;
        }
        used.delete(existing);
        selected = existing;
        setFeedback(feedback, `Đã gỡ mảnh ${existing}.`, "info");
        render();
        return;
      }
      if (used.has(selected)) {
        setFeedback(feedback, `Mảnh ${selected} đã được đặt. Chọn mảnh khác hoặc gỡ mảnh cũ.`, "info");
        return;
      }
      const cells = orientations.get(selected) ?? [];
      const anchor = cells[0];
      const clickedRow = Math.floor(index / config.cols);
      const clickedCol = index % config.cols;
      const targets = cells.map(([r, c]) => [clickedRow + r - anchor[0], clickedCol + c - anchor[1]] as [number, number]);
      const valid = targets.every(
        ([r, c]) => r >= 0 && r < config.rows && c >= 0 && c < config.cols && !board[r * config.cols + c],
      );
      if (!valid) {
        ctx.audio.feedback("bad");
        setFeedback(feedback, "Mảnh không vừa ở vị trí này (ra ngoài khung hoặc chồng ô). Xoay/lật hoặc chọn ô khác.", "bad");
        return;
      }
      targets.forEach(([r, c]) => {
        board[r * config.cols + c] = selected;
      });
      used.add(selected);
      ctx.audio.feedback("good");
      setFeedback(feedback, `Đã đặt mảnh ${selected}.`, "good");
      const next = config.pieces.find((name) => !used.has(name));
      if (next) selected = next;
      render();
      if (filledCount() === board.length) bag.timeout(finish, 650);
    });
    node.style.minHeight = "3rem";
    node.setAttribute("aria-label", `Ô ${index + 1}`);
    cellButtons.push(node);
    boardGrid.appendChild(node);
  }

  const rotateButton = button("↻ Xoay mảnh", "btn", () => {
    const cells = orientations.get(selected) ?? [];
    orientations.set(selected, normalizeCells(cells.map(([r, c]) => [c, -r])));
    renderPreview();
  });
  const flipButton = button("⇋ Lật mảnh", "btn", () => {
    const cells = orientations.get(selected) ?? [];
    orientations.set(selected, normalizeCells(cells.map(([r, c]) => [r, -c])));
    renderPreview();
  });
  const submitButton = button("Nộp bài", "btn btn-primary", finish);
  controls.append(rotateButton, flipButton, submitButton);

  function render(): void {
    pieceButtons.forEach((node, name) => {
      node.classList.toggle("is-selected", name === selected);
      node.disabled = used.has(name) && name !== selected;
      node.textContent = used.has(name) ? `Mảnh ${name} ✓` : `Mảnh ${name}`;
    });
    cellButtons.forEach((node, index) => {
      const piece = board[index];
      node.textContent = piece ?? "";
      node.style.background = piece
        ? PENTOMINO_COLORS[config.pieces.indexOf(piece) % PENTOMINO_COLORS.length]
        : "";
      node.style.color = piece ? "#0f172a" : "";
    });
    renderPreview();
    ctx.setProgress(filledCount(), board.length);
    ctx.setStatus(`Đã lấp ${filledCount()}/${board.length} ô · ${used.size}/${config.pieces.length} mảnh`);
  }

  wrap.append(pieceRow, preview, boardGrid, controls, feedback);
  root.appendChild(wrap);
  render();
  return { dispose: () => bag.dispose() };
};

/* -------------------------- 94 Paper Folding Punch ------------------------ */

const paperFoldingPunch: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const folds = ctx.difficulty; // 1: vertical, 2: +horizontal, 3: +diagonal
    // Punch position inside the folded region (right-bottom quadrant coords 2..3).
    const punchRow = ctx.rng.int(2, 3);
    const punchCol = ctx.rng.int(2, 3);
    const holes = new Set<string>();
    const addHole = (r: number, c: number) => holes.add(`${r},${c}`);
    addHole(punchRow, punchCol);
    addHole(punchRow, 3 - punchCol); // unfold vertical fold
    if (folds >= 2) {
      [...holes].forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        addHole(3 - r, c);
      });
    }
    if (folds >= 3) {
      // Diagonal fold of each quadrant mirrors across its diagonal.
      [...holes].forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        const qr = r >= 2 ? 2 : 0;
        const qc = c >= 2 ? 2 : 0;
        addHole(qr + (c - qc), qc + (r - qr));
      });
    }
    const variants: Array<Set<string>> = [holes];
    const variantKeys = new Set([[...holes].sort().join("|")]);
    const addVariant = (set: Set<string>) => {
      const key = [...set].sort().join("|");
      if (!variantKeys.has(key) && variants.length < 4) {
        variantKeys.add(key);
        variants.push(set);
      }
    };
    const missing = new Set(holes);
    missing.delete([...missing][0]);
    addVariant(missing);
    addVariant(new Set([...holes].map((key) => {
      const [r, c] = key.split(",").map(Number);
      return `${(r + 1) % 4},${c}`;
    })));
    for (let r = 0; r < 4 && variants.length < 4; r += 1) {
      for (let c = 0; c < 4 && variants.length < 4; c += 1) {
        const extra = new Set(holes);
        extra.add(`${r},${c}`);
        addVariant(extra);
        const missingTwo = new Set(holes);
        missingTwo.delete(`${r},${c}`);
        addVariant(missingTwo);
      }
    }
    const candidates = ctx.rng.shuffle(variants);
    const correctIndex = candidates.indexOf(holes);
    const foldText =
      folds === 1
        ? "Tờ giấy vuông được gấp đôi theo chiều dọc (nửa trái gập sang phải), rồi đục một lỗ ở chấm cam."
        : folds === 2
          ? "Tờ giấy được gấp đôi theo chiều dọc, rồi gấp đôi theo chiều ngang, sau đó đục một lỗ ở chấm cam."
          : "Tờ giấy được gấp dọc, gấp ngang, rồi gấp chéo phần đã gấp, sau đó đục một lỗ ở chấm cam.";
    rounds.push({
      prompt: `${foldText} Khi mở giấy ra, các lỗ nằm ở đâu?`,
      options: ["Hình A", "Hình B", "Hình C", "Hình D"],
      correctIndex,
      explanation: `Mỗi lần mở một nếp gấp, lỗ được nhân bản đối xứng qua nếp gấp đó; tổng cộng có ${holes.size} lỗ.`,
      render: canvasVisual(820, 500, (ctx2d) => {
        // Folded paper diagram (left)
        drawLabel(ctx2d, "Giấy đã gấp + lỗ đục", 170, 42);
        const fx = 70;
        const fy = 90;
        const fw = folds === 1 ? 100 : 100;
        const fh = folds === 1 ? 200 : 100;
        ctx2d.fillStyle = "#f8fafc";
        ctx2d.fillRect(fx + 100, folds === 1 ? fy : fy + 100, fw, fh);
        ctx2d.strokeStyle = "#0f172a";
        ctx2d.lineWidth = 3;
        ctx2d.strokeRect(fx + 100, folds === 1 ? fy : fy + 100, fw, fh);
        ctx2d.save();
        ctx2d.strokeStyle = "#64748b";
        ctx2d.setLineDash([8, 7]);
        ctx2d.strokeRect(fx, fy, 200, 200);
        ctx2d.beginPath();
        ctx2d.moveTo(fx + 100, fy);
        ctx2d.lineTo(fx + 100, fy + 200);
        if (folds >= 2) {
          ctx2d.moveTo(fx, fy + 100);
          ctx2d.lineTo(fx + 200, fy + 100);
        }
        if (folds >= 3) {
          ctx2d.moveTo(fx + 100, fy + 100);
          ctx2d.lineTo(fx + 200, fy + 200);
        }
        ctx2d.stroke();
        ctx2d.restore();
        const dotX = fx + 100 + (punchCol - 1.5) * 50;
        const dotY = fy + (folds === 1 ? (punchRow + 0.5) * 50 : 100 + (punchRow - 1.5) * 50);
        ctx2d.beginPath();
        ctx2d.arc(dotX, dotY, 13, 0, Math.PI * 2);
        ctx2d.fillStyle = "#f97316";
        ctx2d.fill();
        ctx2d.strokeStyle = "#7c2d12";
        ctx2d.stroke();
        drawLabel(ctx2d, folds === 1 ? "Gấp dọc" : folds === 2 ? "Gấp dọc + ngang" : "Gấp dọc + ngang + chéo", 170, 335, 19);
        // Options (right)
        candidates.forEach((candidate, index) => {
          const origin = { x: 400 + (index % 2) * 215, y: 75 + Math.floor(index / 2) * 215 };
          drawLabel(ctx2d, `Hình ${"ABCD"[index]}`, origin.x + 70, origin.y - 24, 20);
          for (let r = 0; r < 4; r += 1) {
            for (let c = 0; c < 4; c += 1) {
              const x = origin.x + c * 38;
              const y = origin.y + r * 38;
              ctx2d.fillStyle = "#f8fafc";
              ctx2d.fillRect(x, y, 35, 35);
              ctx2d.strokeStyle = "#94a3b8";
              ctx2d.lineWidth = 1.5;
              ctx2d.strokeRect(x, y, 35, 35);
              if (candidate.has(`${r},${c}`)) {
                ctx2d.beginPath();
                ctx2d.arc(x + 17.5, y + 17.5, 9, 0, Math.PI * 2);
                ctx2d.fillStyle = "#0f172a";
                ctx2d.fill();
              }
            }
          }
        });
      }),
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

/* ---------------------------- 95 Maze Navigation -------------------------- */

function generateMaze(ctx: MiniGameContext, size: number): boolean[][] {
  // walls[r][c] = true if wall. Carve on odd coordinates.
  const walls = Array.from({ length: size }, () => Array(size).fill(true));
  const stack: Array<[number, number]> = [[1, 1]];
  walls[1][1] = false;
  const dirs: Array<[number, number]> = [[-2, 0], [2, 0], [0, -2], [0, 2]];
  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const options = dirs
      .map(([dr, dc]) => [r + dr, c + dc] as [number, number])
      .filter(([nr, nc]) => nr > 0 && nr < size - 1 && nc > 0 && nc < size - 1 && walls[nr][nc]);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nr, nc] = ctx.rng.pick(options);
    walls[(r + nr) / 2][(c + nc) / 2] = false;
    walls[nr][nc] = false;
    stack.push([nr, nc]);
  }
  return walls;
}

function mazeShortestPath(walls: boolean[][], size: number): number {
  const dist = Array.from({ length: size }, () => Array(size).fill(-1));
  const queue: Array<[number, number]> = [[1, 1]];
  dist[1][1] = 0;
  while (queue.length > 0) {
    const [r, c] = queue.shift() as [number, number];
    if (r === size - 2 && c === size - 2) return dist[r][c];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as Array<[number, number]>) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && !walls[nr][nc] && dist[nr][nc] < 0) {
        dist[nr][nc] = dist[r][c] + 1;
        queue.push([nr, nc]);
      }
    }
  }
  return dist[size - 2][size - 2];
}

const mazeNavigation: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const size = [9, 13, 17][ctx.difficulty - 1];
  const walls = generateMaze(ctx, size);
  const optimal = mazeShortestPath(walls, size);
  let player = { r: 1, c: 1 };
  let steps = 0;
  let finished = false;
  const visited = new Set<string>(["1,1"]);

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox("Đưa nhân vật cam tới ô đích xanh lá. Dùng nút hướng, phím mũi tên/WASD, hoặc bấm ô kề bên nhân vật."),
  );
  const stageWrap = el("div");
  const feedback = feedbackBox();
  const controls = el("div", "bin-row");
  wrap.append(stageWrap, controls, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, optimal);
  ctx.setStatus(`Mê cung ${size}×${size} · Đường ngắn nhất ${optimal} bước`);

  const stage = new CanvasStage(stageWrap, 640, 640);
  const cell = 640 / size;
  function draw(): void {
    const ctx2d = stage.ctx;
    stage.clear("#0f172a");
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (walls[r][c]) {
          ctx2d.fillStyle = "#334155";
          ctx2d.fillRect(c * cell, r * cell, cell, cell);
        } else if (visited.has(`${r},${c}`)) {
          ctx2d.fillStyle = "rgb(56 189 248 / 22%)";
          ctx2d.fillRect(c * cell, r * cell, cell, cell);
        }
      }
    }
    ctx2d.fillStyle = "#22c55e";
    ctx2d.fillRect((size - 2) * cell + 3, (size - 2) * cell + 3, cell - 6, cell - 6);
    drawLabel(ctx2d, "★", (size - 1.5) * cell, (size - 1.5) * cell, Math.round(cell * 0.7));
    ctx2d.beginPath();
    ctx2d.arc((player.c + 0.5) * cell, (player.r + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
    ctx2d.fillStyle = "#f97316";
    ctx2d.fill();
    ctx2d.strokeStyle = "#ffffff";
    ctx2d.lineWidth = 3;
    ctx2d.stroke();
  }
  stage.onDraw(draw);

  const finish = () => {
    if (finished || bag.isDisposed) return;
    finished = true;
    const efficiency = optimal > 0 ? Math.min(1, optimal / Math.max(steps, 1)) : 1;
    ctx.finish({
      score: Math.round(efficiency * 100),
      maxScore: 100,
      correct: 1,
      total: 1,
      message: `Tới đích sau ${steps} bước (đường ngắn nhất ${optimal} bước).`,
      details: { steps, optimal },
    });
  };

  const move = (dr: number, dc: number) => {
    if (finished) return;
    const nr = player.r + dr;
    const nc = player.c + dc;
    if (nr < 0 || nr >= size || nc < 0 || nc >= size || walls[nr][nc]) {
      ctx.audio.feedback("bad");
      setFeedback(feedback, "Có tường ở hướng đó.", "bad");
      return;
    }
    player = { r: nr, c: nc };
    steps += 1;
    visited.add(`${nr},${nc}`);
    ctx.setProgress(Math.min(steps, optimal), optimal);
    ctx.setStatus(`Đã đi ${steps} bước · Đường ngắn nhất ${optimal} bước`);
    setFeedback(feedback, "", "info");
    draw();
    if (nr === size - 2 && nc === size - 2) {
      ctx.audio.feedback("good");
      bag.timeout(finish, 500);
    }
  };

  const directions: Array<{ label: string; dr: number; dc: number }> = [
    { label: "⬆ Lên", dr: -1, dc: 0 },
    { label: "⬅ Trái", dr: 0, dc: -1 },
    { label: "⬇ Xuống", dr: 1, dc: 0 },
    { label: "➡ Phải", dr: 0, dc: 1 },
  ];
  directions.forEach((direction, index) => {
    const node = button(direction.label, "btn bin-btn", () => move(direction.dr, direction.dc));
    if (index === 0) node.dataset.testid = "primary-action";
    controls.appendChild(node);
  });

  stage.onPointer("pointerdown", (pos) => {
    const c = Math.floor(pos.x / cell);
    const r = Math.floor(pos.y / cell);
    const dr = r - player.r;
    const dc = c - player.c;
    if (Math.abs(dr) + Math.abs(dc) === 1) move(dr, dc);
  });
  bag.listen(window, "keydown", (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    const map: Record<string, [number, number]> = {
      arrowup: [-1, 0], w: [-1, 0],
      arrowdown: [1, 0], s: [1, 0],
      arrowleft: [0, -1], a: [0, -1],
      arrowright: [0, 1], d: [0, 1],
    };
    const direction = map[key];
    if (direction) {
      event.preventDefault();
      move(direction[0], direction[1]);
    }
  });

  return {
    dispose: () => {
      bag.dispose();
      stage.dispose();
    },
  };
};

/* ---------------------------- 96 Map Orientation -------------------------- */

const DIRECTIONS = [
  { name: "Bắc", dx: 0, dy: -1 },
  { name: "Đông Bắc", dx: 1, dy: -1 },
  { name: "Đông", dx: 1, dy: 0 },
  { name: "Đông Nam", dx: 1, dy: 1 },
  { name: "Nam", dx: 0, dy: 1 },
  { name: "Tây Nam", dx: -1, dy: 1 },
  { name: "Tây", dx: -1, dy: 0 },
  { name: "Tây Bắc", dx: -1, dy: -1 },
];
const LANDMARKS = [
  { name: "Trường học", symbol: "🏫" },
  { name: "Bệnh viện", symbol: "🏥" },
  { name: "Công viên", symbol: "🌳" },
  { name: "Chợ", symbol: "🧺" },
  { name: "Thư viện", symbol: "📚" },
  { name: "Bến xe", symbol: "🚌" },
  { name: "Hồ nước", symbol: "💧" },
  { name: "Sân vận động", symbol: "⚽" },
];

const mapOrientation: MiniGameFactory = (root, ctx) => {
  const rounds: SpatialRound[] = [];
  for (let i = 0; i < roundCount(ctx); i += 1) {
    const rotation = ctx.difficulty === 1 ? ctx.rng.pick([0, 90, 180, 270]) : ctx.rng.pick([0, 45, 90, 135, 180, 225, 270, 315]);
    const directionIndex = ctx.difficulty === 1
      ? ctx.rng.pick([0, 2, 4, 6])
      : ctx.rng.int(0, 7);
    const direction = DIRECTIONS[directionIndex];
    const [from, to] = ctx.rng.sample(LANDMARKS, 2);
    const fromPos = { x: 400 - direction.dx * 150, y: 260 - direction.dy * 120 };
    const toPos = { x: 400 + direction.dx * 150, y: 260 + direction.dy * 120 };
    const wrong = [1, 2, 4].map((offset) => DIRECTIONS[(directionIndex + offset) % 8].name);
    const { options, correctIndex } = shuffledOptions(ctx, direction.name, wrong);
    rounds.push({
      prompt: `Bản đồ đã bị xoay; mũi tên Bắc ở góc trên cho biết hướng thật. Từ ${from.name} tới ${to.name} là đi về hướng nào?`,
      options,
      correctIndex,
      explanation: `Theo mũi tên Bắc, ${to.name} nằm về phía ${direction.name} so với ${from.name}.`,
      render: canvasVisual(800, 520, (ctx2d) => {
        ctx2d.save();
        ctx2d.translate(400, 260);
        ctx2d.rotate((rotation * Math.PI) / 180);
        ctx2d.translate(-400, -260);
        // Streets
        ctx2d.strokeStyle = "#334155";
        ctx2d.lineWidth = 16;
        for (let x = 100; x <= 700; x += 150) {
          ctx2d.beginPath();
          ctx2d.moveTo(x, 40);
          ctx2d.lineTo(x, 480);
          ctx2d.stroke();
        }
        for (let y = 70; y <= 470; y += 100) {
          ctx2d.beginPath();
          ctx2d.moveTo(60, y);
          ctx2d.lineTo(740, y);
          ctx2d.stroke();
        }
        ctx2d.strokeStyle = "#facc15";
        ctx2d.lineWidth = 4;
        ctx2d.setLineDash([14, 10]);
        ctx2d.beginPath();
        ctx2d.moveTo(fromPos.x, fromPos.y);
        ctx2d.lineTo(toPos.x, toPos.y);
        ctx2d.stroke();
        ctx2d.setLineDash([]);
        [
          { landmark: from, pos: fromPos, color: "#38bdf8" },
          { landmark: to, pos: toPos, color: "#f97316" },
        ].forEach(({ landmark, pos, color }) => {
          ctx2d.beginPath();
          ctx2d.arc(pos.x, pos.y, 42, 0, Math.PI * 2);
          ctx2d.fillStyle = color;
          ctx2d.fill();
          ctx2d.strokeStyle = "#ffffff";
          ctx2d.lineWidth = 3;
          ctx2d.stroke();
          ctx2d.save();
          ctx2d.translate(pos.x, pos.y);
          ctx2d.rotate((-rotation * Math.PI) / 180);
          drawLabel(ctx2d, landmark.symbol, 0, -8, 34);
          drawLabel(ctx2d, landmark.name, 0, 24, 17);
          ctx2d.restore();
        });
        ctx2d.restore();
        // Compass (north points in rotated direction)
        const compass = { x: 715, y: 80 };
        ctx2d.beginPath();
        ctx2d.arc(compass.x, compass.y, 52, 0, Math.PI * 2);
        ctx2d.fillStyle = "rgb(15 23 42 / 88%)";
        ctx2d.fill();
        ctx2d.strokeStyle = "#e2e8f0";
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
        const north = rotatePoint({ x: 0, y: -38 }, rotation);
        ctx2d.beginPath();
        ctx2d.moveTo(compass.x, compass.y);
        ctx2d.lineTo(compass.x + north.x, compass.y + north.y);
        ctx2d.strokeStyle = "#ef4444";
        ctx2d.lineWidth = 5;
        ctx2d.stroke();
        drawLabel(ctx2d, "B", compass.x + north.x * 1.18, compass.y + north.y * 1.18, 22);
        drawLabel(ctx2d, "Bắc", compass.x, compass.y + 68, 17);
      }),
    });
  }
  return spatialChoiceGame(root, ctx, rounds);
};

export const games: Record<string, MiniGameFactory> = {
  "mental-rotation-2d": mentalRotation2d,
  "mental-rotation-3d": mentalRotation3d,
  "cube-net-folding": cubeNetFolding,
  "cross-section": crossSection,
  "orthographic-projection": orthographicProjection,
  "mirror-and-symmetry": mirrorAndSymmetry,
  "block-counting": blockCounting,
  tangram,
  "pentomino-packing": pentominoPacking,
  "paper-folding-punch": paperFoldingPunch,
  "maze-navigation": mazeNavigation,
  "map-orientation": mapOrientation,
};

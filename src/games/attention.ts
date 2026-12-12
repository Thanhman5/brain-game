import { CanvasStage } from "../shell/canvas";
import { DisposeBag, button, choiceGrid, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import { choiceRoundsGame, type ChoiceRound } from "../shell/engines";
import type { MiniGameContext, MiniGameFactory, MiniGameInstance, MiniGameResult } from "../shell/types";

/* ---------- shared helpers ---------- */

function scaffold(root: HTMLElement, prompt: string) {
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const promptEl = promptBox(prompt);
  const body = el("div", "game-stack");
  const feedback = feedbackBox();
  wrap.append(promptEl, body, feedback);
  root.appendChild(wrap);
  return { wrap, promptEl, body, feedback };
}

function finisher(ctx: MiniGameContext) {
  let done = false;
  return (result: MiniGameResult) => {
    if (done) return;
    done = true;
    ctx.finish(result);
  };
}

function gridStyle(node: HTMLElement, cols: number, maxWidth = 560) {
  node.style.display = "grid";
  node.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  node.style.gap = "8px";
  node.style.width = "100%";
  node.style.maxWidth = `${maxWidth}px`;
  node.style.margin = "0 auto";
}

function tile(label: string, onClick?: () => void): HTMLButtonElement {
  const b = button(label, "btn tile-btn", onClick);
  b.style.minHeight = "54px";
  b.style.fontSize = "1.4rem";
  return b;
}

function startGate(
  root: HTMLElement,
  ctx: MiniGameContext,
  prompt: string,
  startLabel: string,
  begin: () => MiniGameInstance,
): MiniGameInstance {
  const bag = new DisposeBag();
  const { body } = scaffold(root, prompt);
  let inner: MiniGameInstance | null = null;
  const btn = button(startLabel, "btn btn-primary btn-large", async () => {
    btn.disabled = true;
    try {
      await ctx.audio.ensure();
    } catch {
      /* audio optional */
    }
    if (bag.isDisposed) return;
    inner = begin();
  });
  btn.dataset.testid = "primary-action";
  body.appendChild(btn);
  ctx.setStatus("Bấm nút để bắt đầu (cần cho âm thanh).");
  ctx.setProgress(0, 1);
  return {
    dispose: () => {
      inner?.dispose();
      bag.dispose();
    },
  };
}

const COLORS = ["#38bdf8", "#f97316", "#a78bfa", "#34d399", "#f472b6", "#facc15", "#f87171", "#2dd4bf"];

/**
 * Generic "find the one cell" rounds on a button grid.
 * Each round supplies cell labels/colors and the correct index.
 */
function findCellGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  config: {
    rounds: number;
    cols: number;
    makeRound: (round: number) => {
      prompt: string;
      cells: Array<{ label: string; color?: string; rotate?: number; fontSize?: string }>;
      correct: number;
    };
    doneMessage: (correct: number, rounds: number) => string;
  },
): MiniGameInstance {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  let round = 0;
  let correct = 0;
  let score = 0;
  const { promptEl, body, feedback } = scaffold(root, "");

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= config.rounds) {
      finish({
        score,
        maxScore: config.rounds * 10,
        correct,
        total: config.rounds,
        message: config.doneMessage(correct, config.rounds),
      });
      return;
    }
    const data = config.makeRound(round);
    const startedAt = performance.now();
    let locked = false;
    ctx.setProgress(round + 1, config.rounds);
    ctx.setStatus(`Vòng ${round + 1}/${config.rounds} · Đúng ${correct}`);
    promptEl.textContent = data.prompt;
    body.replaceChildren();
    const grid = el("div");
    gridStyle(grid, config.cols);
    data.cells.forEach((cellData, i) => {
      const cell = tile(cellData.label);
      if (cellData.color) cell.style.color = cellData.color;
      if (cellData.fontSize) cell.style.fontSize = cellData.fontSize;
      if (cellData.rotate) cell.style.transform = `rotate(${cellData.rotate}deg)`;
      if (i === 0) cell.dataset.testid = "primary-action";
      cell.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        const ok = i === data.correct;
        const elapsed = (performance.now() - startedAt) / 1000;
        if (ok) {
          correct += 1;
          score += elapsed < 4 ? 10 : elapsed < 8 ? 8 : 6;
        }
        grid.querySelectorAll("button").forEach((b, idx) => {
          b.disabled = true;
          if (idx === data.correct) b.classList.add("is-correct");
          else if (idx === i) b.classList.add("is-wrong");
        });
        ctx.audio.feedback(ok ? "good" : "bad");
        setFeedback(
          feedback,
          ok ? `Tìm thấy sau ${elapsed.toFixed(1)} giây!` : "Chưa đúng, ô đúng đã tô xanh.",
          ok ? "good" : "bad",
        );
        round += 1;
        bag.timeout(playRound, 1300);
      });
      grid.appendChild(cell);
    });
    body.appendChild(grid);
  };
  playRound();
  return { dispose: () => bag.dispose() };
}

/* ---------- 13. Visual Search ---------- */

const visualSearch: MiniGameFactory = (root, ctx) => {
  const cols = [5, 6, 7][ctx.difficulty - 1];
  const rows = [4, 5, 6][ctx.difficulty - 1];
  const pairs: Array<[string, string, string]> = [
    ["★", "☆", "ngôi sao đặc ★"],
    ["♥", "♡", "trái tim đặc ♥"],
    ["●", "○", "hình tròn đặc ●"],
    ["▲", "△", "tam giác đặc ▲"],
    ["◆", "◇", "hình thoi đặc ◆"],
    ["✚", "✛", "dấu cộng đặc ✚"],
  ];
  return findCellGame(root, ctx, {
    rounds: 5,
    cols,
    makeRound: () => {
      const [target, decoy, name] = ctx.rng.pick(pairs);
      const total = cols * rows;
      const correct = ctx.rng.int(0, total - 1);
      return {
        prompt: `Tìm ${name} giữa các hình rỗng.`,
        correct,
        cells: Array.from({ length: total }, (_, i) => ({
          label: i === correct ? target : decoy,
          color: COLORS[ctx.rng.int(0, COLORS.length - 1)],
        })),
      };
    },
    doneMessage: (c, r) => `Tìm vật đích đúng ${c}/${r} vòng.`,
  });
};

/* ---------- 14. Odd One Out ---------- */

const oddOneOut: MiniGameFactory = (root, ctx) => {
  const cols = [4, 5, 6][ctx.difficulty - 1];
  const rows = [4, 4, 5][ctx.difficulty - 1];
  const glyphs = ["▲", "➤", "⬟", "♥", "⬢", "✿"];
  return findCellGame(root, ctx, {
    rounds: 5,
    cols,
    makeRound: (round) => {
      const glyph = ctx.rng.pick(glyphs);
      const total = cols * rows;
      const correct = ctx.rng.int(0, total - 1);
      const mode = round % 3; // 0 rotation, 1 shade, 2 size
      const baseColor = ctx.rng.pick(COLORS);
      const oddRotate = ctx.difficulty === 1 ? 180 : ctx.difficulty === 2 ? 90 : 45;
      return {
        prompt:
          mode === 0
            ? "Một hình bị xoay khác hướng. Tìm nó!"
            : mode === 1
              ? "Một hình có màu đậm/nhạt khác hẳn. Tìm nó!"
              : "Một hình có kích thước khác hẳn. Tìm nó!",
        correct,
        cells: Array.from({ length: total }, (_, i) => ({
          label: glyph,
          color: mode === 1 && i === correct ? "#f8fafc" : baseColor,
          rotate: mode === 0 && i === correct ? oddRotate : 0,
          fontSize: mode === 2 ? (i === correct ? "0.95rem" : "1.5rem") : undefined,
        })),
      };
    },
    doneMessage: (c, r) => `Tìm điểm khác biệt đúng ${c}/${r} vòng.`,
  });
};

/* ---------- 15. Schulte Grid ---------- */

const schulteGrid: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const size = [4, 5, 6][ctx.difficulty - 1];
  const total = size * size;
  const values = ctx.rng.shuffle([...Array(total).keys()].map((x) => x + 1));
  let next = 1;
  let errors = 0;
  const startedAt = performance.now();
  const { promptEl, body, feedback } = scaffold(root, `Chạm các số theo thứ tự 1 → ${total}, càng nhanh càng tốt.`);
  ctx.setProgress(0, total);
  ctx.setStatus(`Số tiếp theo: 1`);
  const grid = el("div");
  gridStyle(grid, size, 520);
  values.forEach((value, i) => {
    const cell = tile(String(value));
    if (i === 0) cell.dataset.testid = "primary-action";
    cell.addEventListener("click", () => {
      if (cell.disabled) return;
      if (value === next) {
        cell.disabled = true;
        cell.classList.add("is-correct");
        next += 1;
        ctx.setProgress(next - 1, total);
        ctx.setStatus(next > total ? "Hoàn thành!" : `Số tiếp theo: ${next} · Lỗi ${errors}`);
        promptEl.textContent = next > total ? "Xong!" : `Tiếp theo: ${next}`;
        if (next > total) {
          const seconds = (performance.now() - startedAt) / 1000;
          const par = [25, 45, 75][ctx.difficulty - 1];
          const score = Math.max(10, Math.round(100 * Math.min(1, par / Math.max(seconds, 1))) - errors * 3);
          ctx.audio.feedback("good");
          bag.timeout(() => {
            finish({
              score: Math.max(0, score),
              maxScore: 100,
              correct: total,
              total,
              message: `Hoàn thành bảng ${size}×${size} trong ${seconds.toFixed(1)} giây, lỗi ${errors} lần.`,
              details: { seconds: Math.round(seconds * 10) / 10, errors },
            });
          }, 500);
        }
      } else {
        errors += 1;
        cell.classList.add("is-wrong");
        bag.timeout(() => cell.classList.remove("is-wrong"), 350);
        ctx.audio.feedback("bad");
        setFeedback(feedback, `Đó là ${value}, cần tìm ${next}.`, "bad");
        ctx.setStatus(`Số tiếp theo: ${next} · Lỗi ${errors}`);
      }
    });
    grid.appendChild(cell);
  });
  body.appendChild(grid);
  return { dispose: () => bag.dispose() };
};

/* ---------- 16. Flanker ---------- */

const flanker: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const trials = [12, 16, 20][ctx.difficulty - 1];
  const congruentRatio = [0.6, 0.5, 0.35][ctx.difficulty - 1];
  let index = 0;
  let correct = 0;
  let totalRt = 0;
  let trialStart = 0;
  let centerLeft = true;
  const { promptEl, body, feedback } = scaffold(
    root,
    "Chỉ nhìn mũi tên Ở GIỮA: nó chỉ sang trái hay phải? Bỏ qua các mũi tên hai bên.",
  );
  const display = el("div", "big-symbol", "…");
  display.style.letterSpacing = "0.15em";
  const row = el("div", "bin-row");
  const leftBtn = button("⬅ Trái", "btn btn-primary btn-large", () => answer(true));
  leftBtn.dataset.testid = "primary-action";
  const rightBtn = button("Phải ➡", "btn btn-primary btn-large", () => answer(false));
  row.append(leftBtn, rightBtn);
  body.append(display, row);

  function answer(left: boolean) {
    if (index >= trials) return;
    const rt = performance.now() - trialStart;
    totalRt += rt;
    const ok = left === centerLeft;
    if (ok) correct += 1;
    ctx.audio.feedback(ok ? "tick" : "bad");
    setFeedback(feedback, ok ? `Đúng (${Math.round(rt)} ms)` : "Sai — hãy nhìn mũi tên giữa.", ok ? "good" : "bad");
    index += 1;
    bag.timeout(nextTrial, 320);
  }

  const nextTrial = () => {
    if (bag.isDisposed) return;
    if (index >= trials) {
      finish({
        score: correct * 10,
        maxScore: trials * 10,
        correct,
        total: trials,
        message: `Flanker đúng ${correct}/${trials}, phản ứng trung bình ${Math.round(totalRt / trials)} ms.`,
      });
      return;
    }
    centerLeft = ctx.rng.bool();
    const congruent = ctx.rng.bool(congruentRatio);
    const flankLeft = congruent ? centerLeft : !centerLeft;
    const arrow = (left: boolean) => (left ? "⬅" : "➡");
    display.textContent = `${arrow(flankLeft)}${arrow(flankLeft)}${arrow(centerLeft)}${arrow(flankLeft)}${arrow(flankLeft)}`;
    trialStart = performance.now();
    ctx.setProgress(index + 1, trials);
    ctx.setStatus(`Lượt ${index + 1}/${trials} · Đúng ${correct}`);
    promptEl.textContent = "Mũi tên ở giữa chỉ hướng nào?";
  };
  bag.timeout(nextTrial, 500);
  return { dispose: () => bag.dispose() };
};

/* ---------- 17. Change Blindness ---------- */

const changeBlindness: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const cols = 4;
  const rows = [3, 4, 4][ctx.difficulty - 1];
  const rounds = 4;
  const blinkMs = [900, 750, 600][ctx.difficulty - 1];
  const glyphs = ["🍎", "🚗", "🌳", "🏠", "⭐", "🐶", "🎈", "📚", "☕", "🎸", "🚲", "🌻", "🍌", "⚽", "🕐", "✈️", "🍇", "🐱", "🚀", "🎩", "🍕", "🐠", "🔑", "🧸"];
  let round = 0;
  let correct = 0;
  let score = 0;
  const { promptEl, body, feedback } = scaffold(root, "");

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score,
        maxScore: rounds * 10,
        correct,
        total: rounds,
        message: `Phát hiện thay đổi đúng ${correct}/${rounds} vòng.`,
      });
      return;
    }
    const total = cols * rows;
    const sceneA = ctx.rng.sample(glyphs, total);
    const changed = ctx.rng.int(0, total - 1);
    const replacement = ctx.rng.pick(glyphs.filter((g) => !sceneA.includes(g)));
    const sceneB = [...sceneA];
    sceneB[changed] = replacement;
    let showingB = false;
    let locked = false;
    let blink = 0;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Đúng ${correct}`);
    promptEl.textContent = "Cảnh đang nhấp nháy giữa hai phiên bản. Một ô bị thay đổi — chạm vào ô đó!";
    body.replaceChildren();
    const grid = el("div");
    gridStyle(grid, cols, 520);
    const cells: HTMLButtonElement[] = [];
    for (let i = 0; i < total; i += 1) {
      const cell = tile(sceneA[i]);
      if (i === 0) cell.dataset.testid = "primary-action";
      cell.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        window.clearInterval(blink);
        const ok = i === changed;
        if (ok) {
          correct += 1;
          score += 10;
        }
        cells.forEach((c, idx) => {
          c.disabled = true;
          c.textContent = sceneB[idx];
          if (idx === changed) c.classList.add("is-correct");
          else if (idx === i) c.classList.add("is-wrong");
        });
        ctx.audio.feedback(ok ? "good" : "bad");
        setFeedback(
          feedback,
          ok ? "Mắt tinh thật!" : `Ô thay đổi là ${sceneA[changed]} → ${replacement}.`,
          ok ? "good" : "bad",
        );
        round += 1;
        bag.timeout(playRound, 1800);
      });
      cells.push(cell);
      grid.appendChild(cell);
    }
    body.appendChild(grid);
    blink = bag.interval(() => {
      if (locked) return;
      showingB = !showingB;
      cells.forEach((c, i) => {
        c.textContent = showingB ? sceneB[i] : sceneA[i];
      });
    }, blinkMs);
    bag.add(() => window.clearInterval(blink));
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 18. Multiple Object Tracking ---------- */

const multipleObjectTracking: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const ballCount = [6, 8, 10][ctx.difficulty - 1];
  const targetCount = [2, 3, 4][ctx.difficulty - 1];
  const speed = [55, 80, 110][ctx.difficulty - 1];
  const moveMs = [4500, 5500, 6500][ctx.difficulty - 1];
  const rounds = 2;
  let round = 0;
  let score = 0;
  const { promptEl, body, feedback } = scaffold(root, "");
  const startBtn = button("▶ Bắt đầu theo dõi", "btn btn-primary", () => playRound());
  startBtn.dataset.testid = "primary-action";
  promptEl.textContent = `${targetCount} quả bóng sẽ sáng lên. Ghi nhớ chúng, theo dõi khi tất cả chuyển động, rồi chạm đúng các quả đó.`;
  body.appendChild(startBtn);
  ctx.setProgress(0, rounds);
  ctx.setStatus("Sẵn sàng theo dõi vật chuyển động.");

  interface Ball {
    x: number;
    y: number;
    vx: number;
    vy: number;
    target: boolean;
    picked: boolean;
  }

  function playRound() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score,
        maxScore: rounds * targetCount * 10,
        message: `Theo dõi vật chuyển động: ${score}/${rounds * targetCount * 10} điểm.`,
      });
      return;
    }
    body.replaceChildren();
    const stage = new CanvasStage(body, 800, 520);
    bag.add(() => stage.dispose());
    const balls: Ball[] = [];
    const targetIdx = new Set(ctx.rng.sample([...Array(ballCount).keys()], targetCount));
    for (let i = 0; i < ballCount; i += 1) {
      const angle = ctx.rng.float(0, Math.PI * 2);
      balls.push({
        x: ctx.rng.float(90, 710),
        y: ctx.rng.float(80, 440),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        target: targetIdx.has(i),
        picked: false,
      });
    }
    let phase: "show" | "move" | "pick" = "show";
    let picksLeft = targetCount;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · ${targetCount} bóng đích`);
    promptEl.textContent = "Ghi nhớ các bóng màu cam có viền sáng…";

    const draw = (dt: number) => {
      const g = stage.ctx;
      stage.clear("#0f172a");
      for (const ball of balls) {
        if (phase === "move") {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.x < 34 || ball.x > 766) ball.vx *= -1;
          if (ball.y < 34 || ball.y > 486) ball.vy *= -1;
          ball.x = Math.max(34, Math.min(766, ball.x));
          ball.y = Math.max(34, Math.min(486, ball.y));
        }
        const highlighted = phase === "show" && ball.target;
        g.beginPath();
        g.arc(ball.x, ball.y, 30, 0, Math.PI * 2);
        g.fillStyle = highlighted ? "#f97316" : ball.picked ? "#22c55e" : "#38bdf8";
        g.fill();
        if (highlighted) {
          g.lineWidth = 5;
          g.strokeStyle = "#fff7ed";
          g.stroke();
        }
        g.fillStyle = "#0f172a";
        g.font = "bold 20px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(highlighted ? "★" : "●", ball.x, ball.y);
      }
    };
    stage.onDraw(draw);
    stage.startLoop();

    bag.timeout(() => {
      phase = "move";
      promptEl.textContent = "Theo dõi các bóng đích… đừng để mất dấu!";
    }, 2200);
    bag.timeout(
      () => {
        phase = "pick";
        promptEl.textContent = `Chạm đúng ${targetCount} bóng đích ban đầu.`;
      },
      2200 + moveMs,
    );

    stage.onPointer("pointerdown", (pos) => {
      if (phase !== "pick" || picksLeft <= 0) return;
      const hit = balls.find((b) => !b.picked && Math.hypot(b.x - pos.x, b.y - pos.y) <= 38);
      if (!hit) return;
      hit.picked = true;
      picksLeft -= 1;
      if (hit.target) {
        score += 10;
        ctx.audio.feedback("good");
        setFeedback(feedback, `Đúng một bóng đích! Còn ${picksLeft} lượt chọn.`, "good");
      } else {
        ctx.audio.feedback("bad");
        setFeedback(feedback, `Đó không phải bóng đích. Còn ${picksLeft} lượt chọn.`, "bad");
      }
      draw(0);
      if (picksLeft <= 0) {
        // Reveal remaining targets.
        balls.forEach((b) => {
          if (b.target && !b.picked) b.picked = true;
        });
        round += 1;
        bag.timeout(() => {
          stage.dispose();
          playRound();
        }, 1600);
      }
    });
  }
  return { dispose: () => bag.dispose() };
};

/* ---------- 19. Divided Attention ---------- */

const dividedAttention: MiniGameFactory = (root, ctx) =>
  startGate(
    root,
    ctx,
    "Hai việc cùng lúc: nhìn hình (tròn/vuông) và nghe âm (cao/thấp). Mỗi lượt bấm cả hai nút trả lời.",
    "▶ Bắt đầu chia chú ý",
    () => {
      const bag = new DisposeBag();
      const finish = finisher(ctx);
      const trials = [8, 10, 12][ctx.difficulty - 1];
      const windowMs = [4200, 3600, 3000][ctx.difficulty - 1];
      let index = -1;
      let shapeCorrect = 0;
      let toneCorrect = 0;
      let shapeAnswer: boolean | null = null; // true = circle
      let toneAnswer: boolean | null = null; // true = high
      let isCircle = true;
      let isHigh = true;
      const { promptEl, body, feedback } = scaffold(root, "");
      const display = el("div", "big-symbol", "…");
      const shapeRow = el("div", "bin-row");
      const circleBtn = button("● Tròn", "btn btn-primary", () => {
        shapeAnswer = true;
        mark(shapeRow, circleBtn);
      });
      circleBtn.dataset.testid = "primary-action";
      const squareBtn = button("■ Vuông", "btn btn-primary", () => {
        shapeAnswer = false;
        mark(shapeRow, squareBtn);
      });
      shapeRow.append(circleBtn, squareBtn);
      const toneRow = el("div", "bin-row");
      const highBtn = button("🔊 Âm cao", "btn", () => {
        toneAnswer = true;
        mark(toneRow, highBtn);
      });
      const lowBtn = button("🔉 Âm thấp", "btn", () => {
        toneAnswer = false;
        mark(toneRow, lowBtn);
      });
      toneRow.append(highBtn, lowBtn);
      body.append(display, el("div", "", "Hình gì?"), shapeRow, el("div", "", "Âm thế nào?"), toneRow);

      function mark(row: HTMLElement, chosen: HTMLButtonElement) {
        row.querySelectorAll("button").forEach((b) => b.classList.toggle("is-selected", b === chosen));
      }

      const advance = () => {
        if (bag.isDisposed) return;
        if (index >= 0) {
          if (shapeAnswer === isCircle) shapeCorrect += 1;
          if (toneAnswer === isHigh) toneCorrect += 1;
          const both = shapeAnswer === isCircle && toneAnswer === isHigh;
          setFeedback(
            feedback,
            both ? "Đúng cả hai kênh!" : `Đáp án: ${isCircle ? "tròn" : "vuông"} + âm ${isHigh ? "cao" : "thấp"}.`,
            both ? "good" : "info",
          );
        }
        index += 1;
        if (index >= trials) {
          finish({
            score: (shapeCorrect + toneCorrect) * 5,
            maxScore: trials * 10,
            correct: shapeCorrect + toneCorrect,
            total: trials * 2,
            message: `Chia chú ý: hình đúng ${shapeCorrect}/${trials}, âm đúng ${toneCorrect}/${trials}.`,
          });
          return;
        }
        shapeAnswer = null;
        toneAnswer = null;
        [circleBtn, squareBtn, highBtn, lowBtn].forEach((b) => b.classList.remove("is-selected"));
        isCircle = ctx.rng.bool();
        isHigh = ctx.rng.bool();
        display.textContent = isCircle ? "●" : "■";
        display.style.color = ctx.rng.pick(COLORS);
        void ctx.audio.tone(isHigh ? 880 : 330, 0.5, { gain: 0.4 });
        ctx.setProgress(index + 1, trials);
        ctx.setStatus(`Lượt ${index + 1}/${trials} · Hình ${shapeCorrect} · Âm ${toneCorrect}`);
        promptEl.textContent = "Trả lời cả hình và âm trước lượt tiếp theo!";
        bag.timeout(advance, windowMs);
      };
      bag.timeout(advance, 700);
      return { dispose: () => bag.dispose() };
    },
  );

/* ---------- 20. Sustained Signal ---------- */

const sustainedSignal: MiniGameFactory = (root, ctx) =>
  startGate(
    root,
    ctx,
    "Canh gác: tín hiệu thường là vòng tròn xanh/âm trầm. Khi thấy ngôi sao cam và nghe tiếng bíp cao, bấm nút ngay!",
    "▶ Bắt đầu canh tín hiệu",
    () => {
      const bag = new DisposeBag();
      const finish = finisher(ctx);
      const trials = [24, 30, 36][ctx.difficulty - 1];
      const signalCount = [4, 5, 6][ctx.difficulty - 1];
      const intervalMs = [1500, 1300, 1100][ctx.difficulty - 1];
      const signalAt = new Set(ctx.rng.sample([...Array(trials - 3).keys()].map((x) => x + 2), signalCount));
      let index = -1;
      let hits = 0;
      let misses = 0;
      let falseAlarms = 0;
      let responded = false;
      const { promptEl, body, feedback } = scaffold(root, "Đang canh… chỉ bấm khi có tín hiệu hiếm ⭐.");
      const display = el("div", "big-symbol", "…");
      const btn = button("⭐ Tín hiệu!", "btn btn-primary btn-large", () => {
        if (index < 0 || responded) return;
        responded = true;
        if (signalAt.has(index)) {
          hits += 1;
          setFeedback(feedback, "Bắt được tín hiệu!", "good");
          ctx.audio.feedback("good");
        } else {
          falseAlarms += 1;
          setFeedback(feedback, "Báo động giả — đó là tín hiệu thường.", "bad");
          ctx.audio.feedback("bad");
        }
      });
      btn.dataset.testid = "primary-action";
      body.append(display, btn);

      const advance = () => {
        if (bag.isDisposed) return;
        if (index >= 0 && signalAt.has(index) && !responded) {
          misses += 1;
          setFeedback(feedback, "Bỏ lỡ một tín hiệu hiếm.", "bad");
        }
        index += 1;
        if (index >= trials) {
          const score = Math.max(0, hits * 10 - falseAlarms * 5);
          finish({
            score,
            maxScore: signalCount * 10,
            correct: hits,
            total: signalCount,
            message: `Canh tín hiệu: bắt ${hits}/${signalCount}, bỏ lỡ ${misses}, báo động giả ${falseAlarms}.`,
          });
          return;
        }
        responded = false;
        const isSignal = signalAt.has(index);
        display.textContent = isSignal ? "⭐" : ctx.rng.pick(["●", "○", "◐", "◑"]);
        display.style.color = isSignal ? "#f59e0b" : "#38bdf8";
        void ctx.audio.tone(isSignal ? 1046 : 392, 0.28, { gain: 0.3 });
        ctx.setProgress(index + 1, trials);
        ctx.setStatus(`Lượt ${index + 1}/${trials} · Bắt ${hits} · Giả ${falseAlarms}`);
        promptEl.textContent = "Đang canh… chỉ bấm khi có ⭐.";
        bag.timeout(advance, intervalMs);
      };
      bag.timeout(advance, 700);
      return { dispose: () => bag.dispose() };
    },
  );

/* ---------- 21. Peripheral Vision ---------- */

const peripheralVision: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = 8;
  const flashMs = [1100, 850, 650][ctx.difficulty - 1];
  const offsetPct = [30, 38, 44][ctx.difficulty - 1];
  const glyphs = ["★", "♥", "▲", "◆", "●", "✚", "⬟", "☂"];
  let round = 0;
  let correct = 0;
  const { promptEl, body, feedback } = scaffold(root, "");
  const stage = el("div", "game-visual");
  stage.style.position = "relative";
  stage.style.height = "300px";
  stage.style.width = "100%";
  const fixation = button("✛", "btn", () => undefined);
  fixation.dataset.testid = "primary-action";
  fixation.setAttribute("aria-label", "Điểm nhìn cố định ở giữa");
  fixation.style.position = "absolute";
  fixation.style.left = "50%";
  fixation.style.top = "50%";
  fixation.style.transform = "translate(-50%,-50%)";
  fixation.style.fontSize = "2rem";
  const flashEl = el("div", "", "");
  flashEl.style.position = "absolute";
  flashEl.style.transform = "translate(-50%,-50%)";
  flashEl.style.fontSize = "2.6rem";
  stage.append(fixation, flashEl);
  const choicesBox = el("div", "game-stack");
  body.append(stage, choicesBox);

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score: correct * 10,
        maxScore: rounds * 10,
        correct,
        total: rounds,
        message: `Thị giác ngoại vi đúng ${correct}/${rounds}.`,
      });
      return;
    }
    const answer = ctx.rng.pick(glyphs);
    const angle = ctx.rng.float(0, Math.PI * 2);
    flashEl.textContent = "";
    choicesBox.replaceChildren();
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Đúng ${correct}`);
    promptEl.textContent = "Nhìn chằm chằm vào dấu ✛ ở giữa, đừng liếc đi nơi khác…";
    bag.timeout(() => {
      flashEl.textContent = answer;
      flashEl.style.color = ctx.rng.pick(COLORS);
      flashEl.style.left = `${50 + Math.cos(angle) * offsetPct}%`;
      flashEl.style.top = `${50 + Math.sin(angle) * offsetPct * 0.72}%`;
      bag.timeout(() => {
        flashEl.textContent = "";
        promptEl.textContent = "Hình vừa chớp ở rìa là hình nào?";
        const options = ctx.rng.shuffle([
          { label: answer, correct: true },
          ...ctx.rng.sample(glyphs.filter((g) => g !== answer), 3).map((g) => ({ label: g, correct: false })),
        ]);
        choicesBox.appendChild(
          choiceGrid(options, (option) => {
            if (option.correct) correct += 1;
            ctx.audio.feedback(option.correct ? "good" : "bad");
            setFeedback(feedback, option.correct ? "Nhận diện đúng ở ngoại vi!" : `Đó là ${answer}.`, option.correct ? "good" : "bad");
            round += 1;
            bag.timeout(playRound, 1100);
          }),
        );
      }, flashMs);
    }, 900);
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 22. Fragmented Figure ---------- */

function drawFigure(g: CanvasRenderingContext2D, kind: string) {
  g.lineWidth = 9;
  g.strokeStyle = "#f8fafc";
  g.fillStyle = "#38bdf8";
  g.lineJoin = "round";
  if (kind === "house") {
    g.strokeRect(95, 130, 130, 105);
    g.beginPath();
    g.moveTo(80, 132);
    g.lineTo(160, 62);
    g.lineTo(240, 132);
    g.closePath();
    g.stroke();
    g.strokeRect(142, 178, 36, 57);
    g.beginPath();
    g.arc(196, 162, 13, 0, Math.PI * 2);
    g.stroke();
  } else if (kind === "star") {
    g.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 82 : 36;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = 160 + Math.cos(a) * r;
      const y = 150 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (kind === "apple") {
    g.beginPath();
    g.arc(132, 168, 52, 0, Math.PI * 2);
    g.arc(188, 168, 52, 0, Math.PI * 2);
    g.fillStyle = "#ef4444";
    g.fill();
    g.beginPath();
    g.moveTo(160, 118);
    g.quadraticCurveTo(166, 84, 190, 72);
    g.strokeStyle = "#a16207";
    g.stroke();
    g.beginPath();
    g.ellipse(196, 84, 24, 12, -0.6, 0, Math.PI * 2);
    g.fillStyle = "#22c55e";
    g.fill();
  } else if (kind === "boat") {
    g.beginPath();
    g.moveTo(66, 205);
    g.lineTo(254, 205);
    g.lineTo(224, 248);
    g.lineTo(96, 248);
    g.closePath();
    g.fillStyle = "#b45309";
    g.fill();
    g.beginPath();
    g.moveTo(160, 62);
    g.lineTo(160, 205);
    g.stroke();
    g.beginPath();
    g.moveTo(168, 76);
    g.lineTo(226, 196);
    g.lineTo(168, 196);
    g.closePath();
    g.fillStyle = "#f8fafc";
    g.fill();
    g.beginPath();
    g.moveTo(152, 96);
    g.lineTo(104, 196);
    g.lineTo(152, 196);
    g.closePath();
    g.fillStyle = "#facc15";
    g.fill();
  } else if (kind === "fish") {
    g.beginPath();
    g.ellipse(150, 155, 88, 48, 0, 0, Math.PI * 2);
    g.fillStyle = "#fb923c";
    g.fill();
    g.beginPath();
    g.moveTo(228, 155);
    g.lineTo(282, 108);
    g.lineTo(282, 202);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(104, 142, 8, 0, Math.PI * 2);
    g.fillStyle = "#111827";
    g.fill();
    g.beginPath();
    g.arc(150, 155, 34, -0.9, 0.9);
    g.stroke();
  } else {
    // tree
    g.fillStyle = "#92400e";
    g.fillRect(148, 178, 24, 66);
    g.fillStyle = "#22c55e";
    g.beginPath();
    g.arc(160, 104, 58, 0, Math.PI * 2);
    g.arc(112, 140, 40, 0, Math.PI * 2);
    g.arc(208, 140, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ef4444";
    [[138, 96], [182, 122], [156, 150]].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    });
  }
}

const fragmentedFigure: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const figures = [
    { kind: "house", label: "Ngôi nhà" },
    { kind: "star", label: "Ngôi sao" },
    { kind: "apple", label: "Quả táo" },
    { kind: "boat", label: "Con thuyền" },
    { kind: "fish", label: "Con cá" },
    { kind: "tree", label: "Cái cây" },
  ];
  const rounds = 4;
  const coverTiles = [10, 16, 22][ctx.difficulty - 1];
  const order = ctx.rng.sample(figures, rounds);
  let round = 0;
  let score = 0;
  let correct = 0;
  const { promptEl, body, feedback } = scaffold(root, "");

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score,
        maxScore: rounds * 10,
        correct,
        total: rounds,
        message: `Nhận diện hình bị che đúng ${correct}/${rounds}.`,
      });
      return;
    }
    const figure = order[round];
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Điểm ${score}`);
    promptEl.textContent = "Hình bị che bởi các ô xám. Đoán sớm được nhiều điểm hơn; bấm “Mở thêm” nếu chưa rõ.";
    body.replaceChildren();
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 300;
    canvas.style.width = "min(320px, 90vw)";
    canvas.style.margin = "0 auto";
    canvas.style.display = "block";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Hình bị che một phần");
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Canvas 2D không khả dụng");
    // Cover grid 6x6, reveal progressively.
    const coverOrder = ctx.rng.shuffle([...Array(36).keys()]);
    let covered = new Set(coverOrder.slice(0, coverTiles));
    const render = () => {
      g.fillStyle = "#0f172a";
      g.fillRect(0, 0, 320, 300);
      drawFigure(g, figure.kind);
      g.fillStyle = "#475569";
      covered.forEach((idx) => {
        const cx = idx % 6;
        const cy = Math.floor(idx / 6);
        g.fillRect(cx * (320 / 6) + 1, cy * 50 + 1, 320 / 6 - 2, 48);
      });
    };
    render();
    let reveals = 0;
    const revealBtn = button("Mở thêm một phần (−2 điểm tối đa)", "btn", () => {
      if (covered.size === 0) return;
      const removeCount = Math.max(2, Math.floor(covered.size / 3));
      const arr = [...covered];
      arr.slice(0, removeCount).forEach((idx) => covered.delete(idx));
      reveals += 1;
      render();
      if (covered.size === 0) revealBtn.disabled = true;
    });
    const options = ctx.rng.shuffle([
      { label: figure.label, correct: true },
      ...ctx.rng.sample(figures.filter((f) => f.kind !== figure.kind), 3).map((f) => ({ label: f.label, correct: false })),
    ]);
    const grid = choiceGrid(options, (option) => {
      covered = new Set();
      render();
      revealBtn.disabled = true;
      if (option.correct) {
        correct += 1;
        const gained = Math.max(2, 10 - reveals * 2);
        score += gained;
        setFeedback(feedback, `Đúng, đó là ${figure.label.toLowerCase()} (+${gained} điểm).`, "good");
        ctx.audio.feedback("good");
      } else {
        setFeedback(feedback, `Chưa đúng, đó là ${figure.label.toLowerCase()}.`, "bad");
        ctx.audio.feedback("bad");
      }
      round += 1;
      bag.timeout(playRound, 1600);
    });
    body.append(canvas, revealBtn, grid);
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 23. Figure–Ground ---------- */

const figureGround: MiniGameFactory = (root, ctx) => {
  const shapes = [
    { kind: "star", label: "Ngôi sao" },
    { kind: "house", label: "Ngôi nhà" },
    { kind: "fish", label: "Con cá" },
    { kind: "boat", label: "Con thuyền" },
    { kind: "tree", label: "Cái cây" },
    { kind: "apple", label: "Quả táo" },
  ];
  const noiseCount = [26, 44, 68][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = ctx.rng.sample(shapes, 4).map((shape) => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 300;
    canvas.style.width = "min(320px, 90vw)";
    canvas.style.display = "block";
    canvas.style.margin = "0 auto";
    const g = canvas.getContext("2d");
    if (g) {
      g.fillStyle = "#111827";
      g.fillRect(0, 0, 320, 300);
      // Busy background first.
      for (let i = 0; i < noiseCount; i += 1) {
        g.strokeStyle = COLORS[ctx.rng.int(0, COLORS.length - 1)];
        g.globalAlpha = 0.5;
        g.lineWidth = ctx.rng.float(1.5, 4);
        g.beginPath();
        const x = ctx.rng.float(0, 320);
        const y = ctx.rng.float(0, 300);
        if (ctx.rng.bool()) {
          g.arc(x, y, ctx.rng.float(8, 42), 0, Math.PI * 2);
        } else {
          g.moveTo(x, y);
          g.lineTo(x + ctx.rng.float(-90, 90), y + ctx.rng.float(-90, 90));
        }
        g.stroke();
      }
      g.globalAlpha = 0.92;
      drawFigure(g, shape.kind);
      // A second, lighter noise layer makes figure/ground separation harder.
      for (let i = 0; i < noiseCount / 2; i += 1) {
        g.strokeStyle = COLORS[ctx.rng.int(0, COLORS.length - 1)];
        g.globalAlpha = 0.35;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ctx.rng.float(0, 320), ctx.rng.float(0, 300));
        g.lineTo(ctx.rng.float(0, 320), ctx.rng.float(0, 300));
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    return {
      prompt: "Hình chính ẩn trong nền rối là hình gì?",
      visual: canvas,
      options: ctx.rng.shuffle([
        { label: shape.label, correct: true },
        ...ctx.rng.sample(shapes.filter((s) => s.kind !== shape.kind), 3).map((s) => ({ label: s.label, correct: false })),
      ]),
      explanation: `Hình chính là ${shape.label.toLowerCase()}.`,
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
};

/* ---------- 24. Conjunction Search ---------- */

const conjunctionSearch: MiniGameFactory = (root, ctx) => {
  const cols = [5, 6, 7][ctx.difficulty - 1];
  const rows = [4, 5, 5][ctx.difficulty - 1];
  const colorNames: Array<[string, string]> = [
    ["#ef4444", "đỏ"],
    ["#3b82f6", "xanh dương"],
    ["#22c55e", "xanh lá"],
    ["#eab308", "vàng"],
    ["#a855f7", "tím"],
  ];
  const shapeNames: Array<[string, string]> = [
    ["▲", "tam giác"],
    ["●", "tròn"],
    ["■", "vuông"],
    ["◆", "thoi"],
  ];
  const directions: Array<[number, string]> = [
    [0, "hướng lên"],
    [90, "hướng phải"],
    [180, "hướng xuống"],
    [270, "hướng trái"],
  ];
  return findCellGame(root, ctx, {
    rounds: 5,
    cols,
    makeRound: () => {
      const [targetColor, targetColorName] = ctx.rng.pick(colorNames);
      const [targetShape, targetShapeName] = ctx.rng.pick(shapeNames);
      const useDirection = ctx.difficulty >= 2 && targetShape === "▲";
      const [targetDir, targetDirName] = ctx.rng.pick(directions);
      const total = cols * rows;
      const correct = ctx.rng.int(0, total - 1);
      const cells = Array.from({ length: total }, (_, i) => {
        if (i === correct) {
          return { label: targetShape, color: targetColor, rotate: useDirection ? targetDir : 0 };
        }
        // Distractors share at most (difficulty) attributes with the target.
        let color = ctx.rng.pick(colorNames)[0];
        let shape = ctx.rng.pick(shapeNames)[0];
        let dir = ctx.rng.pick(directions)[0];
        if (ctx.difficulty >= 2 && ctx.rng.bool(0.55)) color = targetColor;
        if (ctx.difficulty >= 2 && ctx.rng.bool(0.55)) shape = targetShape;
        if (color === targetColor && shape === targetShape) {
          if (useDirection && dir === targetDir) dir = (dir + 90) % 360;
          if (!useDirection) shape = shapeNames.find(([s]) => s !== targetShape)?.[0] ?? "●";
        }
        return { label: shape, color, rotate: shape === "▲" ? dir : 0 };
      });
      return {
        prompt: `Tìm hình ${targetShapeName} màu ${targetColorName}${useDirection ? ` ${targetDirName}` : ""}. Chỉ một hình đúng mọi đặc điểm!`,
        correct,
        cells,
      };
    },
    doneMessage: (c, r) => `Tìm theo tổ hợp đặc điểm đúng ${c}/${r} vòng.`,
  });
};

export const games: Record<string, MiniGameFactory> = {
  "visual-search": visualSearch,
  "odd-one-out": oddOneOut,
  "schulte-grid": schulteGrid,
  flanker,
  "change-blindness": changeBlindness,
  "multiple-object-tracking": multipleObjectTracking,
  "divided-attention": dividedAttention,
  "sustained-signal": sustainedSignal,
  "peripheral-vision": peripheralVision,
  "fragmented-figure": fragmentedFigure,
  figureground: figureGround,
  "conjunction-search": conjunctionSearch,
};

import { DisposeBag, button, choiceGrid, el, feedbackBox, promptBox, setFeedback, textInputRow } from "../shell/dom";
import { choiceRoundsGame } from "../shell/engines";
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

function gridStyle(node: HTMLElement, cols: number, maxWidth = 520) {
  node.style.display = "grid";
  node.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  node.style.gap = "8px";
  node.style.width = "100%";
  node.style.maxWidth = `${maxWidth}px`;
  node.style.margin = "0 auto";
}

function tile(label: string, onClick?: () => void): HTMLButtonElement {
  const b = button(label, "btn tile-btn", onClick);
  b.style.minHeight = "56px";
  b.style.fontSize = "1.35rem";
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
      /* audio optional; game still runs visually */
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

const SHAPES = ["●", "■", "▲", "◆", "★", "♥", "✚", "⬟", "⬢"];
const COLORS = ["#38bdf8", "#f97316", "#a78bfa", "#34d399", "#f472b6", "#facc15"];

/* ---------- 1. Memory Matrix ---------- */

const memoryMatrix: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const size = [3, 4, 5][ctx.difficulty - 1];
  const targetCount = [3, 5, 8][ctx.difficulty - 1];
  const showMs = [2600, 2100, 1600][ctx.difficulty - 1];
  const rounds = 3;
  let round = 0;
  let score = 0;
  const maxScore = rounds * targetCount * 10;
  const { promptEl, body, feedback } = scaffold(root, "");

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore, message: `Nhớ đúng vị trí được ${score}/${maxScore} điểm.` });
      return;
    }
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Điểm ${score}`);
    const targets = new Set(ctx.rng.sample([...Array(size * size).keys()], targetCount));
    const picked = new Set<number>();
    promptEl.textContent = `Ghi nhớ ${targetCount} ô sáng…`;
    body.replaceChildren();
    const grid = el("div");
    gridStyle(grid, size, 460);
    const cells: HTMLButtonElement[] = [];
    for (let i = 0; i < size * size; i += 1) {
      const cell = tile(targets.has(i) ? "★" : "·");
      cell.disabled = true;
      if (i === 0) cell.dataset.testid = "primary-action";
      if (targets.has(i)) cell.classList.add("is-lit");
      cell.setAttribute("aria-label", `Ô hàng ${Math.floor(i / size) + 1} cột ${(i % size) + 1}`);
      cell.addEventListener("click", () => {
        if (picked.has(i) || picked.size >= targetCount) return;
        picked.add(i);
        cell.textContent = "★";
        cell.classList.add("is-selected");
        cell.disabled = true;
        if (picked.size === targetCount) {
          let hits = 0;
          picked.forEach((p) => {
            if (targets.has(p)) hits += 1;
          });
          const wrong = targetCount - hits;
          const gained = Math.max(0, hits * 10 - wrong * 4);
          score += gained;
          cells.forEach((c, idx) => {
            c.disabled = true;
            if (targets.has(idx)) c.classList.add(picked.has(idx) ? "is-correct" : "is-lit");
            else if (picked.has(idx)) c.classList.add("is-wrong");
          });
          ctx.audio.feedback(hits === targetCount ? "good" : "bad");
          setFeedback(feedback, `Đúng ${hits}/${targetCount} ô (+${gained} điểm).`, hits === targetCount ? "good" : "info");
          round += 1;
          bag.timeout(playRound, 1600);
        }
      });
      cells.push(cell);
      grid.appendChild(cell);
    }
    body.appendChild(grid);
    bag.timeout(() => {
      promptEl.textContent = `Chọn lại đúng ${targetCount} ô đã sáng.`;
      cells.forEach((c, i) => {
        c.textContent = "·";
        c.classList.remove("is-lit");
        c.disabled = false;
        if (i === 0) c.dataset.testid = "primary-action";
      });
    }, showMs);
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 2. Corsi Blocks ---------- */

const corsiBlocks: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = 3;
  const baseLen = [3, 4, 5][ctx.difficulty - 1];
  const flashMs = [650, 520, 420][ctx.difficulty - 1];
  const reverse = ctx.difficulty === 3;
  let round = 0;
  let score = 0;
  let maxScore = 0;
  const { promptEl, body, feedback } = scaffold(root, "");

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore, message: `Lặp lại chuỗi khối: ${score}/${maxScore} điểm.` });
      return;
    }
    const len = baseLen + round;
    maxScore += len * 10;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Chuỗi ${len} khối${reverse ? " · lặp NGƯỢC" : ""}`);
    const sequence: number[] = [];
    while (sequence.length < len) {
      const next = ctx.rng.int(0, 8);
      if (sequence[sequence.length - 1] !== next) sequence.push(next);
    }
    const expected = reverse ? [...sequence].reverse() : sequence;
    let step = 0;
    let accepting = false;
    promptEl.textContent = "Quan sát thứ tự các khối sáng…";
    body.replaceChildren();
    const grid = el("div");
    gridStyle(grid, 3, 420);
    const blocks: HTMLButtonElement[] = [];
    for (let i = 0; i < 9; i += 1) {
      const b = tile("■");
      b.style.color = COLORS[i % COLORS.length];
      b.disabled = true;
      if (i === 0) b.dataset.testid = "primary-action";
      b.setAttribute("aria-label", `Khối ${i + 1}`);
      b.addEventListener("click", () => {
        if (!accepting) return;
        b.classList.add("is-lit");
        bag.timeout(() => b.classList.remove("is-lit"), 220);
        if (i === expected[step]) {
          step += 1;
          score += 10;
          ctx.audio.feedback("tick");
          if (step >= expected.length) {
            accepting = false;
            ctx.audio.feedback("good");
            setFeedback(feedback, "Đúng toàn bộ chuỗi!", "good");
            round += 1;
            bag.timeout(playRound, 1200);
          }
        } else {
          accepting = false;
          ctx.audio.feedback("bad");
          setFeedback(feedback, `Sai ở bước ${step + 1}. Chuỗi đúng đã được tô sáng.`, "bad");
          expected.forEach((idx, k) => bag.timeout(() => blocks[idx].classList.add("is-correct"), k * 260));
          round += 1;
          bag.timeout(playRound, 260 * expected.length + 900);
        }
      });
      blocks.push(b);
      grid.appendChild(b);
    }
    body.appendChild(grid);
    sequence.forEach((idx, k) => {
      bag.timeout(() => blocks[idx].classList.add("is-lit"), 500 + k * flashMs);
      bag.timeout(() => blocks[idx].classList.remove("is-lit"), 500 + k * flashMs + flashMs * 0.65);
    });
    bag.timeout(() => {
      accepting = true;
      blocks.forEach((b) => (b.disabled = false));
      promptEl.textContent = reverse
        ? "Giờ chạm các khối theo thứ tự NGƯỢC lại."
        : "Giờ chạm các khối theo đúng thứ tự vừa sáng.";
    }, 500 + sequence.length * flashMs + 250);
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 3. Simon Sequence ---------- */

const simonSequence: MiniGameFactory = (root, ctx) =>
  startGate(root, ctx, "Nghe và nhìn chuỗi màu/âm thanh, rồi lặp lại đúng thứ tự.", "▶ Bắt đầu Simon", () => {
    const bag = new DisposeBag();
    const finish = finisher(ctx);
    const pads = [
      { label: "Đỏ", color: "#ef4444", freq: 329.63 },
      { label: "Xanh dương", color: "#3b82f6", freq: 261.63 },
      { label: "Vàng", color: "#eab308", freq: 392 },
      { label: "Xanh lá", color: "#22c55e", freq: 523.25 },
    ];
    const startLen = [3, 4, 5][ctx.difficulty - 1];
    const rounds = 5;
    const flashMs = [620, 500, 400][ctx.difficulty - 1];
    const sequence: number[] = Array.from({ length: startLen }, () => ctx.rng.int(0, 3));
    let round = 0;
    let score = 0;
    let maxScore = 0;
    const { promptEl, body, feedback } = scaffold(root, "");
    const grid = el("div");
    gridStyle(grid, 2, 420);
    const padBtns: HTMLButtonElement[] = [];
    let accepting = false;
    let step = 0;

    const flash = (i: number, ms = flashMs) => {
      padBtns[i].classList.add("is-lit");
      padBtns[i].style.filter = "brightness(1.7)";
      void ctx.audio.tone(pads[i].freq, ms / 1000, { gain: 0.4 });
      bag.timeout(() => {
        padBtns[i].classList.remove("is-lit");
        padBtns[i].style.filter = "";
      }, ms * 0.75);
    };

    const playRound = () => {
      if (bag.isDisposed) return;
      if (round >= rounds) {
        finish({ score, maxScore, message: `Simon: nhớ chuỗi dài nhất ${sequence.length - 1}, ${score}/${maxScore} điểm.` });
        return;
      }
      maxScore += sequence.length * 10;
      step = 0;
      accepting = false;
      ctx.setProgress(round + 1, rounds);
      ctx.setStatus(`Vòng ${round + 1}/${rounds} · Chuỗi ${sequence.length} nốt`);
      promptEl.textContent = "Nghe chuỗi…";
      sequence.forEach((p, k) => bag.timeout(() => flash(p), 450 + k * flashMs));
      bag.timeout(() => {
        accepting = true;
        promptEl.textContent = "Lặp lại chuỗi bằng cách chạm các ô màu.";
      }, 450 + sequence.length * flashMs + 200);
    };

    pads.forEach((pad, i) => {
      const b = tile(pad.label);
      b.style.background = pad.color;
      b.style.color = "#111827";
      b.style.minHeight = "96px";
      b.style.fontWeight = "800";
      if (i === 0) b.dataset.testid = "primary-action";
      b.addEventListener("click", () => {
        if (!accepting) return;
        flash(i, 300);
        if (i === sequence[step]) {
          step += 1;
          score += 10;
          if (step >= sequence.length) {
            accepting = false;
            ctx.audio.feedback("good");
            setFeedback(feedback, "Đúng! Chuỗi dài thêm một nốt.", "good");
            sequence.push(ctx.rng.int(0, 3));
            round += 1;
            bag.timeout(playRound, 1100);
          }
        } else {
          accepting = false;
          ctx.audio.feedback("bad");
          setFeedback(feedback, `Sai ở nốt ${step + 1}. Dừng ở chuỗi ${sequence.length} nốt.`, "bad");
          bag.timeout(() => {
            finish({ score, maxScore, message: `Simon dừng ở chuỗi ${sequence.length} nốt, ${score}/${maxScore} điểm.` });
          }, 1200);
        }
      });
      padBtns.push(b);
      grid.appendChild(b);
    });
    body.appendChild(grid);
    playRound();
    return { dispose: () => bag.dispose() };
  });

/* ---------- 4. Visual N-back ---------- */

const visualNBack: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const n = ctx.difficulty;
  const trials = 14 + ctx.difficulty * 4;
  const intervalMs = [2200, 1900, 1600][ctx.difficulty - 1];
  // Pre-generate stimuli with ~1/3 matches.
  const stimuli: number[] = [];
  for (let i = 0; i < trials; i += 1) {
    if (i >= n && ctx.rng.bool(0.34)) stimuli.push(stimuli[i - n]);
    else {
      let v = ctx.rng.int(0, 8);
      if (i >= n && v === stimuli[i - n]) v = (v + 1 + ctx.rng.int(0, 7)) % 9;
      stimuli.push(v);
    }
  }
  const matchCount = stimuli.filter((v, i) => i >= n && v === stimuli[i - n]).length;
  let index = -1;
  let responded = false;
  let hits = 0;
  let falseAlarms = 0;
  let misses = 0;
  const { promptEl, body, feedback } = scaffold(
    root,
    `Hình xuất hiện lần lượt. Bấm “Trùng!” khi vị trí hiện tại trùng với vị trí cách đó ${n} lượt.`,
  );
  const grid = el("div");
  gridStyle(grid, 3, 360);
  const cells: HTMLDivElement[] = [];
  for (let i = 0; i < 9; i += 1) {
    const c = el("div", "game-visual", "·");
    c.style.minHeight = "72px";
    c.style.display = "grid";
    c.style.placeItems = "center";
    c.style.fontSize = "2rem";
    cells.push(c);
    grid.appendChild(c);
  }
  const matchBtn = button("Trùng!", "btn btn-primary btn-large", () => {
    if (index < 0 || responded) return;
    responded = true;
    const isMatch = index >= n && stimuli[index] === stimuli[index - n];
    if (isMatch) {
      hits += 1;
      setFeedback(feedback, "Đúng, có trùng!", "good");
      ctx.audio.feedback("good");
    } else {
      falseAlarms += 1;
      setFeedback(feedback, "Chưa trùng mà đã bấm.", "bad");
      ctx.audio.feedback("bad");
    }
  });
  matchBtn.dataset.testid = "primary-action";
  body.append(grid, matchBtn);

  const advance = () => {
    if (bag.isDisposed) return;
    if (index >= 0 && !responded && index >= n && stimuli[index] === stimuli[index - n]) misses += 1;
    index += 1;
    if (index >= trials) {
      const maxScore = matchCount * 10;
      const score = Math.max(0, hits * 10 - falseAlarms * 5);
      finish({
        score,
        maxScore,
        correct: hits,
        total: matchCount,
        message: `${n}-back: bắt đúng ${hits}/${matchCount}, bỏ lỡ ${misses}, bấm nhầm ${falseAlarms}.`,
      });
      return;
    }
    responded = false;
    ctx.setProgress(index + 1, trials);
    ctx.setStatus(`Lượt ${index + 1}/${trials} · Bắt đúng ${hits} · Nhầm ${falseAlarms}`);
    cells.forEach((c, i) => {
      c.textContent = i === stimuli[index] ? SHAPES[index % SHAPES.length] : "·";
      c.style.color = i === stimuli[index] ? COLORS[index % COLORS.length] : "";
      c.classList.toggle("is-lit", i === stimuli[index]);
    });
    promptEl.textContent =
      index < n ? `Ghi nhớ… (chưa cần bấm trong ${n} lượt đầu)` : `Có trùng với ${n} lượt trước không?`;
    bag.timeout(advance, intervalMs);
  };
  bag.timeout(advance, 600);
  return { dispose: () => bag.dispose() };
};

/* ---------- 5. Dual N-back ---------- */

const dualNBack: MiniGameFactory = (root, ctx) =>
  startGate(
    root,
    ctx,
    "Theo dõi đồng thời vị trí hình và cao độ âm thanh. Bấm nút tương ứng khi trùng với N lượt trước.",
    "▶ Bắt đầu Dual N-back",
    () => {
      const bag = new DisposeBag();
      const finish = finisher(ctx);
      const n = ctx.difficulty;
      const trials = 12 + ctx.difficulty * 4;
      const intervalMs = [2600, 2300, 2000][ctx.difficulty - 1];
      const freqs = [261.63, 329.63, 392, 523.25];
      const pos: number[] = [];
      const tone: number[] = [];
      for (let i = 0; i < trials; i += 1) {
        if (i >= n && ctx.rng.bool(0.3)) pos.push(pos[i - n]);
        else pos.push(ctx.rng.int(0, 8));
        if (i >= n && ctx.rng.bool(0.3)) tone.push(tone[i - n]);
        else tone.push(ctx.rng.int(0, 3));
      }
      const posMatches = pos.filter((v, i) => i >= n && v === pos[i - n]).length;
      const toneMatches = tone.filter((v, i) => i >= n && v === tone[i - n]).length;
      let index = -1;
      let posHit = 0;
      let toneHit = 0;
      let falseAlarms = 0;
      let posResponded = false;
      let toneResponded = false;
      const { promptEl, body, feedback } = scaffold(root, "");
      const grid = el("div");
      gridStyle(grid, 3, 340);
      const cells: HTMLDivElement[] = [];
      for (let i = 0; i < 9; i += 1) {
        const c = el("div", "game-visual", "·");
        c.style.minHeight = "64px";
        c.style.display = "grid";
        c.style.placeItems = "center";
        c.style.fontSize = "1.9rem";
        cells.push(c);
        grid.appendChild(c);
      }
      const row = el("div", "bin-row");
      const posBtn = button("📍 Vị trí trùng", "btn btn-primary", () => {
        if (index < n || posResponded) return;
        posResponded = true;
        if (pos[index] === pos[index - n]) {
          posHit += 1;
          setFeedback(feedback, "Đúng kênh vị trí!", "good");
        } else {
          falseAlarms += 1;
          setFeedback(feedback, "Vị trí chưa trùng.", "bad");
        }
      });
      posBtn.dataset.testid = "primary-action";
      const toneBtn = button("🔊 Âm trùng", "btn btn-primary", () => {
        if (index < n || toneResponded) return;
        toneResponded = true;
        if (tone[index] === tone[index - n]) {
          toneHit += 1;
          setFeedback(feedback, "Đúng kênh âm thanh!", "good");
        } else {
          falseAlarms += 1;
          setFeedback(feedback, "Âm chưa trùng.", "bad");
        }
      });
      row.append(posBtn, toneBtn);
      body.append(grid, row);

      const advance = () => {
        if (bag.isDisposed) return;
        index += 1;
        if (index >= trials) {
          const maxScore = (posMatches + toneMatches) * 10;
          const score = Math.max(0, (posHit + toneHit) * 10 - falseAlarms * 5);
          finish({
            score,
            maxScore,
            correct: posHit + toneHit,
            total: posMatches + toneMatches,
            message: `Dual ${n}-back: vị trí ${posHit}/${posMatches}, âm ${toneHit}/${toneMatches}, bấm nhầm ${falseAlarms}.`,
          });
          return;
        }
        posResponded = false;
        toneResponded = false;
        ctx.setProgress(index + 1, trials);
        ctx.setStatus(`Lượt ${index + 1}/${trials} · Vị trí ${posHit} · Âm ${toneHit} · Nhầm ${falseAlarms}`);
        promptEl.textContent =
          index < n ? `Ghi nhớ cả hình và âm… (${n} lượt đầu chưa bấm)` : `Kênh nào trùng với ${n} lượt trước?`;
        cells.forEach((c, i) => {
          c.textContent = i === pos[index] ? "⬢" : "·";
          c.classList.toggle("is-lit", i === pos[index]);
        });
        void ctx.audio.tone(freqs[tone[index]], 0.45, { gain: 0.4 });
        bag.timeout(advance, intervalMs);
      };
      bag.timeout(advance, 600);
      return { dispose: () => bag.dispose() };
    },
  );

/* ---------- 6. Digit Span ---------- */

const digitSpan: MiniGameFactory = (root, ctx) =>
  startGate(root, ctx, "Xem dãy số xuất hiện từng số một, rồi nhập lại. Độ khó cao yêu cầu nhập ngược.", "▶ Bắt đầu Digit Span", () => {
    const bag = new DisposeBag();
    const finish = finisher(ctx);
    const rounds = 4;
    const baseLen = [4, 5, 6][ctx.difficulty - 1];
    const digitMs = [900, 750, 600][ctx.difficulty - 1];
    let round = 0;
    let score = 0;
    let maxScore = 0;
    const { promptEl, body, feedback } = scaffold(root, "");

    const playRound = () => {
      if (bag.isDisposed) return;
      if (round >= rounds) {
        finish({ score, maxScore, message: `Digit Span: ${score}/${maxScore} điểm.` });
        return;
      }
      const len = baseLen + Math.floor(round / 2);
      const reverse = ctx.difficulty >= 2 && round % 2 === 1;
      maxScore += len * 10;
      const digits = Array.from({ length: len }, () => ctx.rng.int(0, 9));
      const expected = (reverse ? [...digits].reverse() : digits).join("");
      ctx.setProgress(round + 1, rounds);
      ctx.setStatus(`Vòng ${round + 1}/${rounds} · ${len} số${reverse ? " · nhập NGƯỢC" : ""}`);
      promptEl.textContent = "Ghi nhớ dãy số…";
      body.replaceChildren();
      const display = el("div", "big-symbol", "…");
      body.appendChild(display);
      digits.forEach((d, k) => {
        bag.timeout(() => {
          display.textContent = String(d);
          void ctx.audio.tone(440 + d * 40, 0.22, { gain: 0.25 });
        }, 500 + k * digitMs);
      });
      bag.timeout(
        () => {
          display.textContent = "?";
          promptEl.textContent = reverse ? "Nhập lại dãy số theo thứ tự NGƯỢC." : "Nhập lại dãy số theo đúng thứ tự.";
          const form = textInputRow("Ví dụ: 4839", "Trả lời", (value) => {
            const cleaned = value.replace(/\D/g, "");
            let hits = 0;
            for (let i = 0; i < len; i += 1) if (cleaned[i] === expected[i]) hits += 1;
            score += hits * 10;
            const perfect = cleaned === expected;
            ctx.audio.feedback(perfect ? "good" : "bad");
            setFeedback(
              feedback,
              perfect ? "Đúng toàn bộ dãy!" : `Đúng ${hits}/${len} vị trí. Đáp án: ${expected}`,
              perfect ? "good" : "info",
            );
            form.remove();
            round += 1;
            bag.timeout(playRound, 1500);
          });
          const input = form.querySelector("input");
          if (input) input.inputMode = "numeric";
          body.appendChild(form);
        },
        500 + len * digitMs + 300,
      );
    };
    playRound();
    return { dispose: () => bag.dispose() };
  });

/* ---------- 7. Face–Name ---------- */

interface FaceSpec {
  skin: string;
  hair: string;
  hairStyle: number;
  glasses: boolean;
  hat: boolean;
  smile: number;
}

function faceSvg(face: FaceSpec, size = 110): HTMLElement {
  const wrap = el("div");
  const hair =
    face.hairStyle === 0
      ? `<path d="M25 48 Q50 8 75 48 L75 34 Q50 16 25 34 Z" fill="${face.hair}"/>`
      : face.hairStyle === 1
        ? `<circle cx="50" cy="26" r="16" fill="${face.hair}"/><path d="M24 52 Q26 18 50 18 Q74 18 76 52 L66 52 Q64 30 50 30 Q36 30 34 52 Z" fill="${face.hair}"/>`
        : `<rect x="24" y="20" width="52" height="18" rx="9" fill="${face.hair}"/>`;
  const glasses = face.glasses
    ? `<circle cx="38" cy="56" r="9" fill="none" stroke="#111827" stroke-width="3"/><circle cx="62" cy="56" r="9" fill="none" stroke="#111827" stroke-width="3"/><line x1="47" y1="56" x2="53" y2="56" stroke="#111827" stroke-width="3"/>`
    : "";
  const hat = face.hat
    ? `<rect x="22" y="14" width="56" height="10" rx="5" fill="#0ea5e9"/><rect x="34" y="2" width="32" height="16" rx="6" fill="#0284c7"/>`
    : "";
  const mouth =
    face.smile === 0
      ? `<path d="M38 74 Q50 84 62 74" fill="none" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>`
      : face.smile === 1
        ? `<line x1="40" y1="76" x2="60" y2="76" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>`
        : `<circle cx="50" cy="76" r="5" fill="#7c2d12"/>`;
  wrap.innerHTML =
    `<svg width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Khuôn mặt minh họa">` +
    `<circle cx="50" cy="54" r="34" fill="${face.skin}"/>${hair}${hat}` +
    `<circle cx="38" cy="56" r="3.4" fill="#111827"/><circle cx="62" cy="56" r="3.4" fill="#111827"/>` +
    `<path d="M50 58 L47 68 Q50 70 53 68" fill="none" stroke="#b45309" stroke-width="2.4"/>${mouth}${glasses}</svg>`;
  wrap.style.display = "grid";
  wrap.style.placeItems = "center";
  return wrap;
}

const faceName: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const pairCount = [3, 4, 6][ctx.difficulty - 1];
  const studyMs = [9000, 8000, 9000][ctx.difficulty - 1];
  const names = ctx.rng.sample(
    ["An", "Bình", "Chi", "Dũng", "Hà", "Huy", "Lan", "Minh", "Ngọc", "Phúc", "Thảo", "Tuấn"],
    pairCount,
  );
  const skins = ["#fde68a", "#fcd34d", "#fbbf24", "#d97706", "#fca5a5", "#fdba74"];
  const hairs = ["#111827", "#78350f", "#b45309", "#6d28d9", "#0f766e", "#be185d"];
  const people = names.map((name, i) => ({
    name,
    face: {
      skin: skins[(i + ctx.rng.int(0, 2)) % skins.length],
      hair: hairs[ctx.rng.int(0, hairs.length - 1)],
      hairStyle: ctx.rng.int(0, 2),
      glasses: ctx.rng.bool(0.4),
      hat: ctx.rng.bool(0.3),
      smile: ctx.rng.int(0, 2),
    } satisfies FaceSpec,
  }));
  const { promptEl, body, feedback } = scaffold(
    root,
    `Ghi nhớ ${pairCount} khuôn mặt và tên của họ. Bạn có ${Math.round(studyMs / 1000)} giây.`,
  );
  ctx.setProgress(0, pairCount);
  ctx.setStatus("Giai đoạn ghi nhớ");
  const grid = el("div");
  gridStyle(grid, Math.min(pairCount, 3), 560);
  people.forEach((person) => {
    const card = el("div", "game-visual");
    card.append(faceSvg(person.face, 96), el("div", "", person.name));
    card.style.textAlign = "center";
    card.style.fontWeight = "800";
    grid.appendChild(card);
  });
  const ready = button("Đã nhớ, bắt đầu hỏi", "btn btn-primary", () => startQuiz());
  ready.dataset.testid = "primary-action";
  body.append(grid, ready);

  let started = false;
  const startQuiz = () => {
    if (started || bag.isDisposed) return;
    started = true;
    const order = ctx.rng.shuffle(people);
    let index = 0;
    let correct = 0;
    const ask = () => {
      if (bag.isDisposed) return;
      if (index >= order.length) {
        finish({
          score: correct * 10,
          maxScore: pairCount * 10,
          correct,
          total: pairCount,
          message: `Nhớ đúng tên ${correct}/${pairCount} người.`,
        });
        return;
      }
      const person = order[index];
      ctx.setProgress(index + 1, pairCount);
      ctx.setStatus(`Câu ${index + 1}/${pairCount} · Đúng ${correct}`);
      promptEl.textContent = "Người này tên là gì?";
      body.replaceChildren();
      body.appendChild(faceSvg(person.face, 140));
      const distractors = ctx.rng.sample(
        people.filter((p) => p.name !== person.name).map((p) => p.name),
        Math.min(3, pairCount - 1),
      );
      const options = ctx.rng.shuffle([
        { label: person.name, correct: true },
        ...distractors.map((name) => ({ label: name, correct: false })),
      ]);
      body.appendChild(
        choiceGrid(options, (option) => {
          if (option.correct) correct += 1;
          ctx.audio.feedback(option.correct ? "good" : "bad");
          setFeedback(feedback, option.correct ? "Đúng tên!" : `Đó là ${person.name}.`, option.correct ? "good" : "bad");
          index += 1;
          bag.timeout(ask, 1100);
        }),
      );
    };
    ask();
  };
  bag.timeout(startQuiz, studyMs);
  return { dispose: () => bag.dispose() };
};

/* ---------- 8. Object Location ---------- */

const objectLocation: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const cols = 4;
  const rows = [3, 3, 4][ctx.difficulty - 1];
  const itemCount = [4, 6, 8][ctx.difficulty - 1];
  const studyMs = [8000, 7500, 8000][ctx.difficulty - 1];
  const allItems = [
    ["🔑", "Chìa khóa"], ["📚", "Sách"], ["☕", "Cốc"], ["🎧", "Tai nghe"],
    ["🧸", "Gấu bông"], ["🪴", "Chậu cây"], ["⏰", "Đồng hồ"], ["🎒", "Ba lô"],
    ["🍎", "Táo"], ["✂️", "Kéo"], ["🔦", "Đèn pin"], ["🧢", "Mũ"],
  ] as const;
  const items = ctx.rng.sample(allItems, itemCount);
  const spots = ctx.rng.sample([...Array(cols * rows).keys()], itemCount);
  const placement = new Map<number, number>(); // cell -> item index
  spots.forEach((cell, i) => placement.set(cell, i));
  const { promptEl, body, feedback } = scaffold(
    root,
    `Ghi nhớ vị trí ${itemCount} đồ vật trên kệ. Bạn có ${Math.round(studyMs / 1000)} giây.`,
  );
  ctx.setProgress(0, itemCount);
  const grid = el("div");
  gridStyle(grid, cols, 560);
  const cells: HTMLButtonElement[] = [];
  for (let i = 0; i < cols * rows; i += 1) {
    const itemIdx = placement.get(i);
    const cell = tile(itemIdx === undefined ? "·" : items[itemIdx][0]);
    cell.disabled = true;
    cell.setAttribute(
      "aria-label",
      itemIdx === undefined ? `Ô trống hàng ${Math.floor(i / cols) + 1}` : `${items[itemIdx][1]} ở hàng ${Math.floor(i / cols) + 1} cột ${(i % cols) + 1}`,
    );
    cells.push(cell);
    grid.appendChild(cell);
  }
  const ready = button("Đã nhớ, bắt đầu hỏi", "btn btn-primary", () => startQuiz());
  ready.dataset.testid = "primary-action";
  body.append(grid, ready);

  let started = false;
  const startQuiz = () => {
    if (started || bag.isDisposed) return;
    started = true;
    const order = ctx.rng.shuffle(items.map((_, i) => i));
    let index = 0;
    let correct = 0;
    const ask = () => {
      if (bag.isDisposed) return;
      if (index >= order.length) {
        finish({
          score: correct * 10,
          maxScore: itemCount * 10,
          correct,
          total: itemCount,
          message: `Tìm đúng vị trí ${correct}/${itemCount} đồ vật.`,
        });
        return;
      }
      const itemIdx = order[index];
      const correctCell = spots[itemIdx];
      ctx.setProgress(index + 1, itemCount);
      ctx.setStatus(`Câu ${index + 1}/${itemCount} · Đúng ${correct}`);
      promptEl.textContent = `${items[itemIdx][0]} ${items[itemIdx][1]} nằm ở ô nào?`;
      cells.forEach((cell, i) => {
        cell.textContent = "?";
        cell.disabled = false;
        cell.className = "btn tile-btn";
        cell.style.minHeight = "56px";
        cell.style.fontSize = "1.35rem";
        if (i === 0) cell.dataset.testid = "primary-action";
        cell.onclick = () => {
          cells.forEach((c) => (c.disabled = true));
          const ok = i === correctCell;
          if (ok) correct += 1;
          cell.classList.add(ok ? "is-correct" : "is-wrong");
          cells[correctCell].textContent = items[itemIdx][0];
          cells[correctCell].classList.add("is-correct");
          ctx.audio.feedback(ok ? "good" : "bad");
          setFeedback(feedback, ok ? "Đúng vị trí!" : "Chưa đúng, vị trí thật đã hiện.", ok ? "good" : "bad");
          index += 1;
          bag.timeout(ask, 1300);
        };
      });
    };
    ask();
  };
  bag.timeout(startQuiz, studyMs);
  return { dispose: () => bag.dispose() };
};

/* ---------- 9. Path Memory ---------- */

const pathMemory: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const size = [4, 5, 5][ctx.difficulty - 1];
  const rounds = 3;
  let round = 0;
  let score = 0;
  let maxScore = 0;
  const { promptEl, body, feedback } = scaffold(root, "");

  const makePath = (length: number): number[] => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const path = [ctx.rng.int(0, size * size - 1)];
      const used = new Set(path);
      while (path.length < length) {
        const cur = path[path.length - 1];
        const r = Math.floor(cur / size);
        const c = cur % size;
        const neighbors = [
          r > 0 ? cur - size : -1,
          r < size - 1 ? cur + size : -1,
          c > 0 ? cur - 1 : -1,
          c < size - 1 ? cur + 1 : -1,
        ].filter((x) => x >= 0 && !used.has(x));
        if (neighbors.length === 0) break;
        const next = ctx.rng.pick(neighbors);
        path.push(next);
        used.add(next);
      }
      if (path.length === length) return path;
    }
    return [...Array(length).keys()];
  };

  const playRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore, message: `Nhớ đường đi: ${score}/${maxScore} điểm.` });
      return;
    }
    const length = [5, 7, 9][ctx.difficulty - 1] + round;
    maxScore += length * 10;
    const path = makePath(length);
    let step = 0;
    let accepting = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Vòng ${round + 1}/${rounds} · Đường dài ${length} ô`);
    promptEl.textContent = "Quan sát đường đi sáng lên từng ô…";
    body.replaceChildren();
    const grid = el("div");
    gridStyle(grid, size, 460);
    const cells: HTMLButtonElement[] = [];
    for (let i = 0; i < size * size; i += 1) {
      const cell = tile("·");
      cell.disabled = true;
      if (i === 0) cell.dataset.testid = "primary-action";
      cell.setAttribute("aria-label", `Ô hàng ${Math.floor(i / size) + 1} cột ${(i % size) + 1}`);
      cell.addEventListener("click", () => {
        if (!accepting || cell.disabled) return;
        if (i === path[step]) {
          step += 1;
          score += 10;
          cell.textContent = String(step);
          cell.classList.add("is-correct");
          cell.disabled = true;
          ctx.audio.feedback("tick");
          if (step >= path.length) {
            accepting = false;
            ctx.audio.feedback("good");
            setFeedback(feedback, "Đi lại đúng toàn bộ đường!", "good");
            round += 1;
            bag.timeout(playRound, 1300);
          }
        } else {
          accepting = false;
          cell.classList.add("is-wrong");
          ctx.audio.feedback("bad");
          setFeedback(feedback, `Sai ở bước ${step + 1}. Đường đúng hiện số thứ tự.`, "bad");
          path.forEach((idx, k) => {
            cells[idx].textContent = String(k + 1);
            cells[idx].classList.add("is-lit");
          });
          round += 1;
          bag.timeout(playRound, 2200);
        }
      });
      cells.push(cell);
      grid.appendChild(cell);
    }
    body.appendChild(grid);
    const stepMs = [620, 520, 430][ctx.difficulty - 1];
    path.forEach((idx, k) => {
      bag.timeout(() => {
        cells[idx].textContent = String(k + 1);
        cells[idx].classList.add("is-lit");
      }, 500 + k * stepMs);
    });
    bag.timeout(
      () => {
        cells.forEach((c) => {
          c.textContent = "·";
          c.classList.remove("is-lit");
          c.disabled = false;
        });
        accepting = true;
        promptEl.textContent = "Chạm lại các ô theo đúng thứ tự đường đi.";
      },
      500 + path.length * stepMs + 900,
    );
  };
  playRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- 10. Delayed List ---------- */

const delayedList: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const count = [5, 7, 9][ctx.difficulty - 1];
  const pool = [
    "sữa", "trứng", "bánh mì", "cà phê", "gạo", "táo", "chuối", "phô mai",
    "bơ", "mật ong", "trà", "mì", "cà chua", "hành", "tỏi", "chanh",
    "sữa chua", "hạt điều", "nước cam", "xà phòng",
  ];
  const list = ctx.rng.sample(pool, count);
  const distractors = ctx.rng.sample(pool.filter((x) => !list.includes(x)), count);
  const { promptEl, body, feedback } = scaffold(root, `Ghi nhớ danh sách đi chợ (${count} món):`);
  ctx.setProgress(0, 3);
  ctx.setStatus("Giai đoạn ghi nhớ");
  const listBox = el("div", "game-visual", list.join(" · "));
  listBox.style.fontSize = "1.3rem";
  listBox.style.fontWeight = "700";
  const ready = button("Đã nhớ, làm nhiệm vụ chen giữa", "btn btn-primary", () => distractorPhase());
  ready.dataset.testid = "primary-action";
  body.append(listBox, ready);

  let phase = 0;
  const distractorPhase = () => {
    if (phase !== 0 || bag.isDisposed) return;
    phase = 1;
    ctx.setProgress(1, 3);
    ctx.setStatus("Nhiệm vụ chen giữa: tính nhanh để quên tạm danh sách");
    promptEl.textContent = "Tính nhanh (đừng ôn danh sách!):";
    body.replaceChildren();
    let q = 0;
    const totalQ = 3;
    const askMath = () => {
      if (bag.isDisposed) return;
      if (q >= totalQ) {
        recallPhase();
        return;
      }
      const a = ctx.rng.int(6, 29);
      const b = ctx.rng.int(4, 19);
      const answer = a + b;
      body.replaceChildren();
      body.appendChild(el("div", "big-symbol", `${a} + ${b} = ?`));
      const options = ctx.rng.shuffle([
        { label: String(answer), correct: true },
        { label: String(answer + ctx.rng.int(1, 5)), correct: false },
        { label: String(answer - ctx.rng.int(1, 5)), correct: false },
        { label: String(answer + 10), correct: false },
      ]);
      body.appendChild(
        choiceGrid(options, () => {
          q += 1;
          bag.timeout(askMath, 350);
        }),
      );
    };
    askMath();
  };

  const recallPhase = () => {
    phase = 2;
    ctx.setProgress(2, 3);
    ctx.setStatus("Nhớ lại danh sách");
    promptEl.textContent = `Chọn đúng ${count} món trong danh sách ban đầu.`;
    body.replaceChildren();
    const options = ctx.rng.shuffle([...list, ...distractors]);
    const picked = new Set<string>();
    const grid = el("div");
    gridStyle(grid, 4, 560);
    const buttons = new Map<string, HTMLButtonElement>();
    options.forEach((item, i) => {
      const b = tile(item);
      b.style.fontSize = "1rem";
      if (i === 0) b.dataset.testid = "primary-action";
      b.addEventListener("click", () => {
        if (picked.has(item)) {
          picked.delete(item);
          b.classList.remove("is-selected");
        } else if (picked.size < count) {
          picked.add(item);
          b.classList.add("is-selected");
        }
        submit.textContent = `Chốt đáp án (${picked.size}/${count})`;
        submit.disabled = picked.size !== count;
      });
      buttons.set(item, b);
      grid.appendChild(b);
    });
    const submit = button(`Chốt đáp án (0/${count})`, "btn btn-primary", () => {
      let hits = 0;
      picked.forEach((item) => {
        const ok = list.includes(item);
        if (ok) hits += 1;
        buttons.get(item)?.classList.add(ok ? "is-correct" : "is-wrong");
      });
      list.forEach((item) => {
        if (!picked.has(item)) buttons.get(item)?.classList.add("is-lit");
      });
      buttons.forEach((b) => (b.disabled = true));
      submit.disabled = true;
      ctx.setProgress(3, 3);
      ctx.audio.feedback(hits === count ? "good" : "bad");
      setFeedback(feedback, `Nhớ đúng ${hits}/${count} món.`, hits === count ? "good" : "info");
      bag.timeout(() => {
        finish({
          score: hits * 10,
          maxScore: count * 10,
          correct: hits,
          total: count,
          message: `Sau nhiệm vụ chen giữa, nhớ đúng ${hits}/${count} món.`,
        });
      }, 1600);
    });
    submit.disabled = true;
    body.append(grid, submit);
  };
  bag.timeout(distractorPhase, [9000, 8000, 9000][ctx.difficulty - 1]);
  return { dispose: () => bag.dispose() };
};

/* ---------- 11. Prospective Memory ---------- */

const prospectiveMemory: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const trials = [16, 20, 24][ctx.difficulty - 1];
  const cueCount = [3, 4, 5][ctx.difficulty - 1];
  const intervalMs = [2400, 2100, 1800][ctx.difficulty - 1];
  const cueAt = new Set(ctx.rng.sample([...Array(trials - 4).keys()].map((x) => x + 3), cueCount));
  let index = -1;
  let mainCorrect = 0;
  let mainTotal = 0;
  let cueHits = 0;
  let cueFalse = 0;
  let responded = false;
  let current = 0;
  const { promptEl, body, feedback } = scaffold(
    root,
    "Việc chính: số CHẴN bấm “Chẵn”, số LẺ bấm “Lẻ”. NHƯNG khi thấy ⭐, hãy bấm nút “⭐ Việc hẹn!” thay vì trả lời chẵn/lẻ.",
  );
  const display = el("div", "big-symbol", "…");
  const row = el("div", "bin-row");
  const evenBtn = button("Chẵn", "btn btn-primary", () => answer("even"));
  evenBtn.dataset.testid = "primary-action";
  const oddBtn = button("Lẻ", "btn btn-primary", () => answer("odd"));
  const cueBtn = button("⭐ Việc hẹn!", "btn", () => answer("cue"));
  cueBtn.style.background = "#f59e0b";
  cueBtn.style.color = "#111827";
  cueBtn.style.fontWeight = "800";
  row.append(evenBtn, oddBtn, cueBtn);
  body.append(display, row);
  ctx.setStatus("Ghi nhớ việc hẹn: thấy ⭐ thì bấm nút vàng.");

  function answer(kind: "even" | "odd" | "cue") {
    if (index < 0 || responded) return;
    responded = true;
    const isCue = cueAt.has(index);
    if (isCue) {
      if (kind === "cue") {
        cueHits += 1;
        setFeedback(feedback, "Nhớ việc hẹn đúng lúc!", "good");
        ctx.audio.feedback("good");
      } else {
        setFeedback(feedback, "Quên việc hẹn rồi — thấy ⭐ phải bấm nút vàng.", "bad");
        ctx.audio.feedback("bad");
      }
      return;
    }
    if (kind === "cue") {
      cueFalse += 1;
      setFeedback(feedback, "Chưa có ⭐ mà đã bấm việc hẹn.", "bad");
      ctx.audio.feedback("bad");
      return;
    }
    mainTotal += 1;
    const ok = (current % 2 === 0) === (kind === "even");
    if (ok) mainCorrect += 1;
    setFeedback(feedback, ok ? "Đúng." : `${current} là số ${current % 2 === 0 ? "chẵn" : "lẻ"}.`, ok ? "good" : "bad");
    ctx.audio.feedback(ok ? "tick" : "bad");
  }

  const advance = () => {
    if (bag.isDisposed) return;
    index += 1;
    if (index >= trials) {
      const maxScore = cueCount * 20 + (trials - cueCount) * 5;
      const score = Math.max(0, cueHits * 20 + mainCorrect * 5 - cueFalse * 10);
      finish({
        score,
        maxScore,
        correct: cueHits,
        total: cueCount,
        message: `Việc hẹn: nhớ ${cueHits}/${cueCount} lần; việc chính đúng ${mainCorrect}/${mainTotal}.`,
      });
      return;
    }
    responded = false;
    current = ctx.rng.int(2, 99);
    const isCue = cueAt.has(index);
    display.textContent = isCue ? `⭐ ${current}` : String(current);
    ctx.setProgress(index + 1, trials);
    ctx.setStatus(`Lượt ${index + 1}/${trials} · Việc hẹn ${cueHits}/${cueCount}`);
    promptEl.textContent = "Chẵn hay lẻ? (Nhớ việc hẹn ⭐)";
    bag.timeout(advance, intervalMs);
  };
  bag.timeout(advance, 900);
  return { dispose: () => bag.dispose() };
};

/* ---------- 12. Associative Pairs ---------- */

const associativePairs: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const pairCount = [4, 5, 7][ctx.difficulty - 1];
  const pool: Array<[string, string]> = [
    ["★", "ngôi sao"], ["♥", "trái tim"], ["⚓", "mỏ neo"], ["✈", "máy bay"],
    ["♞", "quân mã"], ["☂", "ô dù"], ["⚑", "lá cờ"], ["✿", "bông hoa"],
    ["☾", "mặt trăng"], ["♫", "nốt nhạc"], ["⚙", "bánh răng"], ["✚", "dấu cộng"],
  ];
  const pairs = ctx.rng.sample(pool, pairCount);
  const { promptEl, body } = scaffold(root, `Học ${pairCount} cặp ký hiệu – từ:`);
  ctx.setProgress(0, pairCount);
  ctx.setStatus("Giai đoạn học cặp");
  const grid = el("div");
  gridStyle(grid, Math.min(pairCount, 4), 560);
  pairs.forEach(([symbol, word]) => {
    const card = el("div", "game-visual");
    const sym = el("div", "", symbol);
    sym.style.fontSize = "2.2rem";
    const label = el("div", "", word);
    label.style.fontWeight = "800";
    card.append(sym, label);
    card.style.textAlign = "center";
    grid.appendChild(card);
  });
  const ready = button("Đã học, bắt đầu kiểm tra", "btn btn-primary", () => startQuiz());
  ready.dataset.testid = "primary-action";
  body.append(grid, ready);

  let started = false;
  const startQuiz = () => {
    if (started || bag.isDisposed) return;
    started = true;
    // Half symbol->word, half word->symbol (reverse test at higher difficulty).
    const rounds = ctx.rng.shuffle(pairs).map(([symbol, word], i) => {
      const reverse = ctx.difficulty >= 2 && i % 2 === 1;
      const others = ctx.rng.sample(pairs.filter((p) => p[0] !== symbol), 3);
      return {
        prompt: reverse ? `Ký hiệu nào nghĩa là “${word}”?` : `Ký hiệu ${symbol} nghĩa là gì?`,
        visual: reverse ? word : symbol,
        options: ctx.rng.shuffle([
          { label: reverse ? symbol : word, correct: true },
          ...others.map((p) => ({ label: reverse ? p[0] : p[1], correct: false })),
        ]),
        explanation: `${symbol} = ${word}`,
      };
    });
    const inner = choiceRoundsGame(root, ctx, rounds);
    bag.add(() => inner.dispose());
    void finish;
    void promptEl;
  };
  bag.timeout(startQuiz, [10000, 9000, 10000][ctx.difficulty - 1]);
  return { dispose: () => bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "memory-matrix": memoryMatrix,
  "corsi-blocks": corsiBlocks,
  "simon-sequence": simonSequence,
  "visual-n-back": visualNBack,
  "dual-n-back": dualNBack,
  "digit-span": digitSpan,
  facename: faceName,
  "object-location": objectLocation,
  "path-memory": pathMemory,
  "delayed-list": delayedList,
  "prospective-memory": prospectiveMemory,
  "associative-pairs": associativePairs,
};

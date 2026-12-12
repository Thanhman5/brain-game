import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import type { MiniGameContext, MiniGameFactory, MiniGameResult } from "../shell/types";

/** #37–48 · Điều hành, ức chế và linh hoạt. */

function finisher(ctx: MiniGameContext) {
  let done = false;
  return (result: MiniGameResult) => {
    if (done) return;
    done = true;
    ctx.finish(result);
  };
}

function shell(root: HTMLElement, prompt: string) {
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const promptEl = promptBox(prompt);
  const stage = el("div", "game-visual");
  const controls = el("div", "choice-grid");
  const feedback = feedbackBox();
  wrap.append(promptEl, stage, controls, feedback);
  root.appendChild(wrap);
  return { wrap, promptEl, stage, controls, feedback };
}

function style(node: HTMLElement, css: Partial<CSSStyleDeclaration>) {
  Object.assign(node.style, css);
}

const COLORS = [
  { name: "ĐỎ", hex: "#ef4444" },
  { name: "XANH DƯƠNG", hex: "#3b82f6" },
  { name: "XANH LÁ", hex: "#22c55e" },
  { name: "VÀNG", hex: "#eab308" },
  { name: "TÍM", hex: "#a855f7" },
  { name: "CAM", hex: "#f97316" },
] as const;

const stroop: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [12, 16, 20][ctx.difficulty - 1];
  const conflictRatio = [0.4, 0.7, 0.95][ctx.difficulty - 1];
  const deadline = [3500, 2800, 2200][ctx.difficulty - 1];
  const palette = COLORS.slice(0, ctx.difficulty === 1 ? 4 : 6);
  const { stage, controls, feedback } = shell(
    root,
    "Chữ viết tên một màu, nhưng hãy chọn MÀU MỰC của chữ — đừng đọc chữ!",
  );
  const big = el("div", "big-symbol", "?");
  style(big, { fontWeight: "900", letterSpacing: "0.04em" });
  stage.appendChild(big);

  let round = 0;
  let correct = 0;
  let inkName = "";
  let locked = true;
  let timer = 0;

  palette.forEach((color, i) => {
    const b = button(color.name, "btn choice-btn", () => answer(color.name));
    b.style.borderTop = `8px solid ${color.hex}`;
    if (i === 0) b.dataset.testid = "primary-action";
    controls.appendChild(b);
  });

  function answer(name: string | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (name === inkName) {
      correct += 1;
      setFeedback(feedback, "Đúng màu mực!", "good");
    } else {
      setFeedback(feedback, name === null ? "Hết giờ!" : `Sai — mực màu ${inkName}.`, "bad");
    }
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score: correct * 10,
        maxScore: rounds * 10,
        correct,
        total: rounds,
        message: `Chọn đúng màu mực ${correct}/${rounds} lượt.`,
      });
      return;
    }
    const word = ctx.rng.pick(palette);
    const ink = ctx.rng.bool(conflictRatio)
      ? ctx.rng.pick(palette.filter((c) => c.name !== word.name))
      : word;
    big.textContent = word.name;
    big.style.color = ink.hex;
    inkName = ink.name;
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), deadline);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const goNoGo: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const trials = [16, 22, 28][ctx.difficulty - 1];
  const windowMs = [1200, 1000, 850][ctx.difficulty - 1];
  const noGoRatio = [0.25, 0.3, 0.35][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    ctx.difficulty === 3
      ? "Bấm khi thấy ● xanh. Thấy ● xanh có dấu ✚ nhỏ ở giữa thì TUYỆT ĐỐI không bấm!"
      : "Bấm thật nhanh khi thấy ● xanh. Thấy ✚ đỏ thì không được bấm!",
  );
  const big = el("div", "big-symbol", "…");
  style(big, { minHeight: "120px" });
  stage.appendChild(big);
  const press = button("BẤM!", "btn btn-primary btn-large");
  press.dataset.testid = "primary-action";
  style(press, { width: "100%", minHeight: "96px", fontSize: "1.4rem" });
  controls.replaceChildren(press);

  let trial = 0;
  let hits = 0;
  let goCount = 0;
  let falseAlarms = 0;
  let awaiting: "go" | "nogo" | null = null;

  const schedule = () => {
    if (bag.isDisposed) return;
    if (trial >= trials) {
      big.textContent = "✓";
      press.disabled = true;
      const maxScore = Math.max(10, goCount * 10);
      finish({
        score: Math.max(0, Math.min(maxScore, hits * 10 - falseAlarms * 8)),
        maxScore,
        correct: hits,
        total: goCount,
        message: `Bắt đúng ${hits}/${goCount} tín hiệu xanh, bấm nhầm ${falseAlarms} lần.`,
        details: { falseAlarms },
      });
      return;
    }
    trial += 1;
    big.textContent = "…";
    big.style.color = "";
    ctx.setProgress(trial, trials);
    ctx.setStatus(`Tín hiệu ${trial}/${trials} · Đúng ${hits} · Nhầm ${falseAlarms}`);
    bag.timeout(() => {
      if (bag.isDisposed) return;
      const isGo = !ctx.rng.bool(noGoRatio);
      awaiting = isGo ? "go" : "nogo";
      if (isGo) {
        goCount += 1;
        big.textContent = "●";
        big.style.color = "#22c55e";
      } else if (ctx.difficulty === 3) {
        big.textContent = "✚●";
        big.style.color = "#22c55e";
      } else {
        big.textContent = "✚";
        big.style.color = "#ef4444";
      }
      bag.timeout(() => {
        if (awaiting === "go") setFeedback(feedback, "Bỏ lỡ tín hiệu xanh.", "bad");
        else if (awaiting === "nogo") setFeedback(feedback, "Kìm chế tốt!", "good");
        awaiting = null;
        bag.timeout(schedule, ctx.rng.float(200, 550));
      }, windowMs);
    }, ctx.rng.float(500, 1300));
  };

  bag.listen(press, "click", () => {
    if (awaiting === "go") {
      hits += 1;
      awaiting = null;
      big.textContent = "✓";
      setFeedback(feedback, "Đúng lúc!", "good");
    } else if (awaiting === "nogo") {
      falseAlarms += 1;
      awaiting = null;
      big.textContent = "✗";
      setFeedback(feedback, "Không được bấm tín hiệu cấm!", "bad");
    }
  });
  schedule();
  return { dispose: () => bag.dispose() };
};

const ruleSwitching: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [14, 18, 24][ctx.difficulty - 1];
  const switchEvery = [5, 4, 3][ctx.difficulty - 1];
  type Rule = "color" | "shape" | "parity";
  const rules: Rule[] = ctx.difficulty === 1 ? ["color", "shape"] : ["color", "shape", "parity"];
  const ruleText: Record<Rule, string> = {
    color: "Luật hiện tại: phân loại theo MÀU",
    shape: "Luật hiện tại: phân loại theo HÌNH",
    parity: "Luật hiện tại: phân loại theo SỐ (chẵn/lẻ)",
  };
  const { promptEl, stage, controls, feedback } = shell(root, "");
  const card = el("div", "big-symbol", "?");
  stage.appendChild(card);

  let round = 0;
  let correct = 0;
  let rule: Rule = rules[0];
  let item = { color: "ĐỎ", hex: "#ef4444", shape: "●", shapeName: "Tròn", num: 2 };
  let locked = true;
  let timer = 0;

  const binsFor = (r: Rule): [string, string] =>
    r === "color" ? ["ĐỎ", "XANH DƯƠNG"] : r === "shape" ? ["Tròn ●", "Vuông ■"] : ["Số chẵn", "Số lẻ"];
  const correctBin = (): number =>
    rule === "color" ? (item.color === "ĐỎ" ? 0 : 1)
    : rule === "shape" ? (item.shapeName === "Tròn" ? 0 : 1)
    : item.num % 2 === 0 ? 0 : 1;

  function renderBins() {
    controls.replaceChildren();
    binsFor(rule).forEach((label, i) => {
      const b = button(label, "btn choice-btn", () => answer(i));
      if (i === 0) b.dataset.testid = "primary-action";
      style(b, { fontSize: "1.15rem", padding: "1rem" });
      controls.appendChild(b);
    });
  }

  function answer(bin: number | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (bin === correctBin()) {
      correct += 1;
      setFeedback(feedback, "Đúng luật!", "good");
    } else {
      setFeedback(feedback, bin === null ? "Hết giờ!" : `Sai — theo luật hiện tại phải vào “${binsFor(rule)[correctBin()]}”.`, "bad");
    }
    round += 1;
    bag.timeout(next, 600);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score: correct * 10, maxScore: rounds * 10, correct, total: rounds, message: `Phân loại đúng ${correct}/${rounds} thẻ khi luật liên tục đổi.` });
      return;
    }
    if (round > 0 && round % switchEvery === 0) {
      const others = rules.filter((r) => r !== rule);
      rule = ctx.rng.pick(others);
      setFeedback(feedback, "⚠ Luật vừa thay đổi!", "info");
    }
    const isRed = ctx.rng.bool();
    const isCircle = ctx.rng.bool();
    item = {
      color: isRed ? "ĐỎ" : "XANH DƯƠNG",
      hex: isRed ? "#ef4444" : "#3b82f6",
      shape: isCircle ? "●" : "■",
      shapeName: isCircle ? "Tròn" : "Vuông",
      num: ctx.rng.int(1, 9),
    };
    promptEl.textContent = `${ruleText[rule]}. Thẻ hiện: hình ${item.shapeName.toLowerCase()} màu ${item.color.toLowerCase()}, số ${item.num}.`;
    card.textContent = `${item.shape} ${item.num}`;
    card.style.color = item.hex;
    renderBins();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Thẻ ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [4000, 3400, 2800][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const cardSorting: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const trials = [18, 24, 30][ctx.difficulty - 1];
  const shiftAfter = [6, 5, 4][ctx.difficulty - 1];
  type Attr = "color" | "shape" | "count";
  const attrs: Attr[] = ["color", "shape", "count"];
  const attrName: Record<Attr, string> = { color: "màu sắc", shape: "hình dạng", count: "số lượng" };
  // Ba chồng mẫu cố định, mỗi chồng khác nhau ở cả ba thuộc tính.
  const piles = [
    { color: "ĐỎ", hex: "#ef4444", shape: "●", count: 1 },
    { color: "XANH DƯƠNG", hex: "#3b82f6", shape: "■", count: 2 },
    { color: "XANH LÁ", hex: "#22c55e", shape: "▲", count: 3 },
  ];
  const { stage, controls, feedback } = shell(
    root,
    "Một quy luật bí mật quyết định thẻ thuộc chồng nào (theo màu, hình hoặc số lượng). Hãy thử, nghe phản hồi và tự suy ra — quy luật có thể đổi giữa chừng mà không báo trước!",
  );
  const card = el("div", "big-symbol", "?");
  stage.appendChild(card);

  let rule: Attr = ctx.rng.pick(attrs);
  let trial = 0;
  let correct = 0;
  let streak = 0;
  let shifts = 0;
  let current = piles[0];
  let locked = true;

  const describe = (c: typeof piles[number]) =>
    `${c.shape.repeat(c.count)} (${c.count} hình ${c.shape}, màu ${c.color.toLowerCase()})`;

  piles.forEach((pile, i) => {
    const b = button(`Chồng ${i + 1}: ${describe(pile)}`, "btn choice-btn", () => answer(i));
    b.style.borderTop = `8px solid ${pile.hex}`;
    if (i === 0) b.dataset.testid = "primary-action";
    controls.appendChild(b);
  });

  function answer(pileIndex: number) {
    if (locked) return;
    locked = true;
    const ok = piles[pileIndex][rule] === current[rule];
    if (ok) {
      correct += 1;
      streak += 1;
      setFeedback(feedback, streak >= 3 ? `Đúng! Bạn đang nắm quy luật (chuỗi ${streak}).` : "Đúng chồng!", "good");
      if (streak >= shiftAfter && trial < trials - 3) {
        rule = ctx.rng.pick(attrs.filter((a) => a !== rule));
        streak = 0;
        shifts += 1;
      }
    } else {
      streak = 0;
      setFeedback(feedback, "Sai chồng. Hãy thử thuộc tính khác: màu, hình hay số lượng?", "bad");
    }
    trial += 1;
    bag.timeout(next, 700);
  }

  function next() {
    if (bag.isDisposed) return;
    if (trial >= trials) {
      finish({
        score: correct * 10,
        maxScore: trials * 10,
        correct,
        total: trials,
        message: `Xếp đúng ${correct}/${trials} thẻ; quy luật đã đổi ${shifts} lần. Quy luật cuối: ${attrName[rule]}.`,
        details: { ruleShifts: shifts },
      });
      return;
    }
    // Thẻ mới: lấy thuộc tính từ các chồng khác nhau để ba thuộc tính chỉ ba chồng khác nhau.
    const byColor = ctx.rng.pick(piles);
    const byShape = ctx.rng.pick(piles);
    const byCount = ctx.rng.pick(piles);
    current = { color: byColor.color, hex: byColor.hex, shape: byShape.shape, count: byCount.count };
    card.textContent = current.shape.repeat(current.count);
    card.style.color = current.hex;
    card.setAttribute("aria-label", `Thẻ: ${describe(current)}`);
    locked = false;
    ctx.setProgress(trial + 1, trials);
    ctx.setStatus(`Thẻ ${trial + 1}/${trials} · Đúng ${correct}`);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const towerOfHanoi: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const disks = [3, 4, 5][ctx.difficulty - 1];
  const optimal = 2 ** disks - 1;
  const moveLimit = optimal * 3;
  const { stage, controls, feedback } = shell(
    root,
    `Chuyển toàn bộ tháp ${disks} đĩa từ cọc 1 sang cọc 3. Mỗi lần chỉ chuyển một đĩa trên cùng, không đặt đĩa lớn lên đĩa nhỏ. Tối ưu: ${optimal} bước.`,
  );
  controls.remove();
  const board = el("div");
  style(board, { display: "flex", gap: "1rem", justifyContent: "center", alignItems: "flex-end" });
  stage.appendChild(board);
  const undoBtn = button("↩ Hoàn tác", "btn");
  const resetBtn = button("Chơi lại", "btn");
  const toolRow = el("div", "bin-row");
  toolRow.append(undoBtn, resetBtn);
  stage.appendChild(toolRow);

  // pegs[i]: đĩa từ dưới lên, số càng lớn đĩa càng to.
  let pegs: number[][] = [[], [], []];
  let history: number[][][] = [];
  let selected: number | null = null;
  let moves = 0;
  let ended = false;
  const diskColors = ["#f97316", "#eab308", "#22c55e", "#3b82f6", "#a855f7"];

  const reset = () => {
    pegs = [Array.from({ length: disks }, (_, i) => disks - i), [], []];
    history = [];
    selected = null;
    moves = 0;
    ended = false;
    render();
  };

  function render() {
    board.replaceChildren();
    pegs.forEach((peg, pegIndex) => {
      const col = button("", "btn");
      col.setAttribute("aria-label", `Cọc ${pegIndex + 1}, có ${peg.length} đĩa`);
      if (pegIndex === 0) col.dataset.testid = "primary-action";
      style(col, {
        display: "flex",
        flexDirection: "column-reverse",
        alignItems: "center",
        gap: "3px",
        minWidth: "104px",
        minHeight: "190px",
        justifyContent: "flex-start",
        outline: selected === pegIndex ? "3px solid #f97316" : "",
      });
      const base = el("span", "", `Cọc ${pegIndex + 1}`);
      style(base, { fontWeight: "700" });
      col.appendChild(base);
      peg.forEach((disk) => {
        const d = el("span", "", String(disk));
        style(d, {
          display: "block",
          width: `${34 + disk * 15}px`,
          height: "24px",
          borderRadius: "12px",
          background: diskColors[disk - 1],
          color: "#111827",
          fontWeight: "800",
          textAlign: "center",
          lineHeight: "24px",
        });
        col.appendChild(d);
      });
      col.addEventListener("click", () => onPeg(pegIndex));
      board.appendChild(col);
    });
    ctx.setProgress(Math.min(moves, moveLimit), moveLimit);
    ctx.setStatus(`Đã đi ${moves} bước · Tối ưu ${optimal} · Giới hạn ${moveLimit}`);
  }

  function onPeg(pegIndex: number) {
    if (ended) return;
    if (selected === null) {
      if (pegs[pegIndex].length === 0) {
        setFeedback(feedback, "Cọc này trống.", "info");
        return;
      }
      selected = pegIndex;
      setFeedback(feedback, `Đã nhấc đĩa ${pegs[pegIndex][pegs[pegIndex].length - 1]} ở cọc ${pegIndex + 1}. Chọn cọc đích.`, "info");
      render();
      return;
    }
    if (selected === pegIndex) {
      selected = null;
      render();
      return;
    }
    const disk = pegs[selected][pegs[selected].length - 1];
    const destTop = pegs[pegIndex][pegs[pegIndex].length - 1];
    if (destTop !== undefined && destTop < disk) {
      setFeedback(feedback, "Không được đặt đĩa lớn lên đĩa nhỏ!", "bad");
      selected = null;
      render();
      return;
    }
    history.push(pegs.map((p) => [...p]));
    pegs[selected].pop();
    pegs[pegIndex].push(disk);
    selected = null;
    moves += 1;
    if (pegs[2].length === disks) {
      ended = true;
      const score = Math.max(30, Math.round((optimal / moves) * 100));
      render();
      finish({
        score,
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Hoàn thành tháp ${disks} đĩa trong ${moves} bước (tối ưu ${optimal}).`,
        details: { moves, optimal },
      });
      return;
    }
    if (moves >= moveLimit) {
      ended = true;
      render();
      finish({
        score: Math.round((pegs[2].length / disks) * 40),
        maxScore: 100,
        correct: 0,
        total: 1,
        message: `Hết giới hạn ${moveLimit} bước. Tháp chưa hoàn thành.`,
        details: { moves, optimal },
      });
      return;
    }
    setFeedback(feedback, `Bước ${moves}.`, "info");
    render();
  }

  bag.listen(undoBtn, "click", () => {
    const prev = history.pop();
    if (!prev || ended) return;
    pegs = prev;
    moves = Math.max(0, moves - 1);
    selected = null;
    render();
  });
  bag.listen(resetBtn, "click", () => {
    if (!ended) reset();
  });
  reset();
  return { dispose: () => bag.dispose() };
};

const towerOfLondon: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const scrambleMoves = [3, 5, 7][ctx.difficulty - 1];
  const capacities = [3, 2, 1];
  const beadInfo = [
    { name: "Đỏ", hex: "#ef4444" },
    { name: "Xanh dương", hex: "#3b82f6" },
    { name: "Xanh lá", hex: "#22c55e" },
  ];
  const { stage, controls, feedback } = shell(
    root,
    "Đưa 3 quả cầu về đúng cấu hình đích. Chỉ lấy quả trên cùng; cọc 1 chứa tối đa 3, cọc 2 tối đa 2, cọc 3 tối đa 1 quả.",
  );
  controls.remove();
  const targetBox = el("div", "", "");
  style(targetBox, { fontWeight: "700", textAlign: "center", marginBottom: "0.6rem" });
  const board = el("div");
  style(board, { display: "flex", gap: "1rem", justifyContent: "center", alignItems: "flex-end" });
  const undoBtn = button("↩ Hoàn tác", "btn");
  const toolRow = el("div", "bin-row");
  toolRow.appendChild(undoBtn);
  stage.replaceChildren(targetBox, board, toolRow);

  type State = number[][];
  const key = (s: State) => s.map((p) => p.join(",")).join("|");
  const neighbors = (s: State): State[] => {
    const out: State[] = [];
    for (let i = 0; i < 3; i += 1) {
      if (!s[i].length) continue;
      for (let j = 0; j < 3; j += 1) {
        if (i === j || s[j].length >= capacities[j]) continue;
        const next = s.map((p) => [...p]);
        next[j].push(next[i].pop()!);
        out.push(next);
      }
    }
    return out;
  };
  const bfsDistance = (from: State, to: State): number => {
    if (key(from) === key(to)) return 0;
    const seen = new Set([key(from)]);
    let frontier = [from];
    for (let dist = 1; dist < 30; dist += 1) {
      const nextFrontier: State[] = [];
      for (const state of frontier) {
        for (const n of neighbors(state)) {
          if (key(n) === key(to)) return dist;
          if (!seen.has(key(n))) {
            seen.add(key(n));
            nextFrontier.push(n);
          }
        }
      }
      frontier = nextFrontier;
    }
    return 99;
  };

  const start: State = [[0, 1, 2], [], []];
  // Tạo đích bằng cách đi ngẫu nhiên từ trạng thái đầu -> chắc chắn tới được.
  let target: State = start.map((p) => [...p]);
  for (let i = 0; i < scrambleMoves; i += 1) {
    const options = neighbors(target).filter((n) => key(n) !== key(start));
    target = ctx.rng.pick(options.length ? options : neighbors(target));
  }
  if (key(target) === key(start)) target = [[], [0, 1], [2]];
  const optimal = bfsDistance(start, target);
  const moveLimit = optimal * 3 + 6;

  let pegs: State = start.map((p) => [...p]);
  let history: State[] = [];
  let selected: number | null = null;
  let moves = 0;
  let ended = false;

  const describe = (s: State) =>
    s.map((peg, i) => `Cọc ${i + 1}: ${peg.length ? peg.map((b) => beadInfo[b].name).join(" → ") : "(trống)"}`).join(" · ");
  targetBox.textContent = `🎯 Đích — ${describe(target)} (từ dưới lên)`;

  function render() {
    board.replaceChildren();
    pegs.forEach((peg, pegIndex) => {
      const col = button("", "btn");
      col.setAttribute("aria-label", `Cọc ${pegIndex + 1}, tối đa ${capacities[pegIndex]} quả`);
      if (pegIndex === 0) col.dataset.testid = "primary-action";
      style(col, {
        display: "flex",
        flexDirection: "column-reverse",
        alignItems: "center",
        gap: "4px",
        minWidth: "104px",
        minHeight: "170px",
        justifyContent: "flex-start",
        outline: selected === pegIndex ? "3px solid #f97316" : "",
      });
      col.appendChild(el("span", "", `Cọc ${pegIndex + 1} (≤${capacities[pegIndex]})`));
      peg.forEach((bead) => {
        const b = el("span", "", "●");
        style(b, { fontSize: "44px", lineHeight: "0.9", color: beadInfo[bead].hex });
        col.appendChild(b);
      });
      col.addEventListener("click", () => onPeg(pegIndex));
      board.appendChild(col);
    });
    ctx.setProgress(Math.min(moves, moveLimit), moveLimit);
    ctx.setStatus(`Đã đi ${moves} bước · Tối ưu ${optimal} · Giới hạn ${moveLimit}`);
  }

  function onPeg(pegIndex: number) {
    if (ended) return;
    if (selected === null) {
      if (!pegs[pegIndex].length) {
        setFeedback(feedback, "Cọc này trống.", "info");
        return;
      }
      selected = pegIndex;
      render();
      return;
    }
    if (selected === pegIndex) {
      selected = null;
      render();
      return;
    }
    if (pegs[pegIndex].length >= capacities[pegIndex]) {
      setFeedback(feedback, `Cọc ${pegIndex + 1} đã đầy (tối đa ${capacities[pegIndex]} quả).`, "bad");
      selected = null;
      render();
      return;
    }
    history.push(pegs.map((p) => [...p]));
    pegs[pegIndex].push(pegs[selected].pop()!);
    selected = null;
    moves += 1;
    if (key(pegs) === key(target)) {
      ended = true;
      render();
      finish({
        score: Math.max(30, Math.round((optimal / moves) * 100)),
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Đạt cấu hình đích trong ${moves} bước (tối ưu ${optimal}).`,
        details: { moves, optimal },
      });
      return;
    }
    if (moves >= moveLimit) {
      ended = true;
      render();
      finish({
        score: 10,
        maxScore: 100,
        correct: 0,
        total: 1,
        message: `Hết giới hạn ${moveLimit} bước, chưa đạt cấu hình đích.`,
        details: { moves, optimal },
      });
      return;
    }
    const remain = bfsDistance(pegs, target);
    setFeedback(feedback, `Bước ${moves}. Còn ít nhất ${remain} bước nữa.`, "info");
    render();
  }

  bag.listen(undoBtn, "click", () => {
    const prev = history.pop();
    if (!prev || ended) return;
    pegs = prev;
    moves = Math.max(0, moves - 1);
    selected = null;
    render();
  });
  render();
  return { dispose: () => bag.dispose() };
};

const waterSort: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const capacity = 4;
  // Bố cục đã kiểm chứng có lời giải (BFS): tối ưu 10 / 13 / 16 lần rót.
  const layouts: string[][][] = [
    [["R", "B", "G", "R"], ["B", "G", "R", "B"], ["G", "R", "B", "G"], []],
    [["R", "B", "G", "Y"], ["B", "G", "Y", "R"], ["G", "Y", "R", "B"], ["Y", "R", "B", "G"], []],
    [["R", "B", "G", "Y"], ["B", "G", "P", "R"], ["G", "P", "Y", "B"], ["P", "Y", "R", "G"], ["Y", "R", "B", "P"], []],
  ];
  const optimal = [10, 13, 16][ctx.difficulty - 1];
  const moveLimit = optimal * 4;
  const palette: Record<string, { name: string; hex: string }> = {
    R: { name: "Đỏ", hex: "#ef4444" },
    B: { name: "Xanh dương", hex: "#3b82f6" },
    G: { name: "Xanh lá", hex: "#22c55e" },
    Y: { name: "Vàng", hex: "#eab308" },
    P: { name: "Tím", hex: "#a855f7" },
  };
  // Hoán vị màu theo seed: giữ nguyên tính có lời giải.
  const letters = Object.keys(palette);
  const perm = ctx.rng.shuffle(letters);
  const remap = new Map(letters.map((l, i) => [l, perm[i]]));
  let tubes: string[][] = layouts[ctx.difficulty - 1].map((t) => t.map((c) => remap.get(c)!));
  const initial = tubes.map((t) => [...t]);

  const { stage, controls, feedback } = shell(
    root,
    "Rót nước để mỗi ống chỉ còn một màu. Chỉ rót được lên ống trống hoặc lên cùng màu. Bấm ống nguồn rồi bấm ống đích.",
  );
  controls.remove();
  const board = el("div");
  style(board, { display: "flex", gap: "0.8rem", justifyContent: "center", flexWrap: "wrap" });
  const undoBtn = button("↩ Hoàn tác", "btn");
  const resetBtn = button("Chơi lại", "btn");
  const toolRow = el("div", "bin-row");
  toolRow.append(undoBtn, resetBtn);
  stage.replaceChildren(board, toolRow);

  let history: string[][][] = [];
  let selected: number | null = null;
  let moves = 0;
  let ended = false;

  const isDone = () => tubes.every((t) => t.length === 0 || (t.length === capacity && t.every((c) => c === t[0])));

  function render() {
    board.replaceChildren();
    tubes.forEach((tube, tubeIndex) => {
      const col = button("", "btn");
      col.setAttribute(
        "aria-label",
        `Ống ${tubeIndex + 1}: ${tube.length ? tube.map((c) => palette[c].name).join(", ") : "trống"}`,
      );
      if (tubeIndex === 0) col.dataset.testid = "primary-action";
      style(col, {
        display: "flex",
        flexDirection: "column-reverse",
        alignItems: "stretch",
        gap: "2px",
        width: "64px",
        minHeight: "176px",
        justifyContent: "flex-start",
        padding: "6px",
        outline: selected === tubeIndex ? "3px solid #f97316" : "",
      });
      col.appendChild(el("span", "", `Ống ${tubeIndex + 1}`));
      for (let level = 0; level < capacity; level += 1) {
        const cell = el("span", "", tube[level] ? "█" : "·");
        style(cell, {
          display: "block",
          height: "30px",
          borderRadius: "6px",
          background: tube[level] ? palette[tube[level]].hex : "#1e293b",
          color: "transparent",
        });
        col.appendChild(cell);
      }
      col.addEventListener("click", () => onTube(tubeIndex));
      board.appendChild(col);
    });
    ctx.setProgress(Math.min(moves, moveLimit), moveLimit);
    ctx.setStatus(`Đã rót ${moves} lần · Tối ưu ${optimal} · Giới hạn ${moveLimit}`);
  }

  function onTube(index: number) {
    if (ended) return;
    if (selected === null) {
      if (!tubes[index].length) {
        setFeedback(feedback, "Ống này trống.", "info");
        return;
      }
      selected = index;
      render();
      return;
    }
    if (selected === index) {
      selected = null;
      render();
      return;
    }
    const src = tubes[selected];
    const dst = tubes[index];
    const color = src[src.length - 1];
    if (dst.length >= capacity) {
      setFeedback(feedback, "Ống đích đã đầy.", "bad");
      selected = null;
      render();
      return;
    }
    if (dst.length && dst[dst.length - 1] !== color) {
      setFeedback(feedback, `Chỉ rót được lên cùng màu (${palette[color].name}).`, "bad");
      selected = null;
      render();
      return;
    }
    history.push(tubes.map((t) => [...t]));
    let run = 0;
    for (let i = src.length - 1; i >= 0 && src[i] === color; i -= 1) run += 1;
    const amount = Math.min(run, capacity - dst.length);
    for (let i = 0; i < amount; i += 1) dst.push(src.pop()!);
    selected = null;
    moves += 1;
    if (isDone()) {
      ended = true;
      render();
      finish({
        score: Math.max(30, Math.round((optimal / moves) * 100)),
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Tách xong các màu trong ${moves} lần rót (tối ưu ${optimal}).`,
        details: { moves, optimal },
      });
      return;
    }
    if (moves >= moveLimit) {
      ended = true;
      render();
      finish({
        score: 10,
        maxScore: 100,
        correct: 0,
        total: 1,
        message: `Hết giới hạn ${moveLimit} lần rót.`,
        details: { moves, optimal },
      });
      return;
    }
    render();
  }

  bag.listen(undoBtn, "click", () => {
    const prev = history.pop();
    if (!prev || ended) return;
    tubes = prev;
    moves = Math.max(0, moves - 1);
    selected = null;
    render();
  });
  bag.listen(resetBtn, "click", () => {
    if (ended) return;
    tubes = initial.map((t) => [...t]);
    history = [];
    moves = 0;
    selected = null;
    render();
  });
  render();
  return { dispose: () => bag.dispose() };
};

const routePlanning: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const size = [5, 6, 7][ctx.difficulty - 1];
  const checkpointCount = [1, 2, 3][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(root, "");
  controls.remove();
  const board = el("div");
  style(board, {
    display: "grid",
    gridTemplateColumns: `repeat(${size}, minmax(38px, 56px))`,
    gap: "4px",
    justifyContent: "center",
  });
  const undoBtn = button("↩ Đi lại một bước", "btn");
  const toolRow = el("div", "bin-row");
  toolRow.appendChild(undoBtn);
  stage.replaceChildren(board, toolRow);

  interface Cell { blocked: boolean; cost: number }
  const startPos = { x: 0, y: size - 1 };
  const goalPos = { x: size - 1, y: 0 };
  let cells: Cell[] = [];
  let checkpoints: Array<{ x: number; y: number }> = [];

  const idx = (x: number, y: number) => y * size + x;
  const dijkstra = (from: { x: number; y: number }, to: { x: number; y: number }): number => {
    const dist = new Array<number>(size * size).fill(Infinity);
    dist[idx(from.x, from.y)] = 0;
    const queue = [{ ...from, d: 0 }];
    while (queue.length) {
      queue.sort((a, b) => a.d - b.d);
      const cur = queue.shift()!;
      if (cur.x === to.x && cur.y === to.y) return cur.d;
      if (cur.d > dist[idx(cur.x, cur.y)]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const cell = cells[idx(nx, ny)];
        if (cell.blocked) continue;
        const nd = cur.d + cell.cost;
        if (nd < dist[idx(nx, ny)]) {
          dist[idx(nx, ny)] = nd;
          queue.push({ x: nx, y: ny, d: nd });
        }
      }
    }
    return Infinity;
  };

  // Sinh bản đồ tới khi mọi chặng đều đi được.
  let optimal = Infinity;
  for (let attempt = 0; attempt < 200 && !Number.isFinite(optimal); attempt += 1) {
    cells = Array.from({ length: size * size }, () => ({
      blocked: ctx.rng.bool(0.14 + ctx.difficulty * 0.03),
      cost: ctx.rng.bool(0.22) ? 3 : 1,
    }));
    cells[idx(startPos.x, startPos.y)] = { blocked: false, cost: 1 };
    cells[idx(goalPos.x, goalPos.y)] = { blocked: false, cost: 1 };
    checkpoints = [];
    let guard = 0;
    while (checkpoints.length < checkpointCount && guard < 100) {
      guard += 1;
      const p = { x: ctx.rng.int(0, size - 1), y: ctx.rng.int(0, size - 1) };
      if ((p.x === startPos.x && p.y === startPos.y) || (p.x === goalPos.x && p.y === goalPos.y)) continue;
      if (checkpoints.some((c) => c.x === p.x && c.y === p.y)) continue;
      cells[idx(p.x, p.y)] = { blocked: false, cost: 1 };
      checkpoints.push(p);
    }
    const stops = [startPos, ...checkpoints, goalPos];
    optimal = 0;
    for (let i = 0; i + 1 < stops.length; i += 1) optimal += dijkstra(stops[i], stops[i + 1]);
  }
  if (!Number.isFinite(optimal)) {
    cells = Array.from({ length: size * size }, () => ({ blocked: false, cost: 1 }));
    const stops = [startPos, ...checkpoints, goalPos];
    optimal = 0;
    for (let i = 0; i + 1 < stops.length; i += 1) optimal += dijkstra(stops[i], stops[i + 1]);
  }
  const budget = Math.ceil(optimal * 1.6) + 4;

  let pos = { ...startPos };
  let nextCheckpoint = 0;
  let spent = 0;
  let history: Array<{ pos: { x: number; y: number }; nextCheckpoint: number; spent: number }> = [];
  let ended = false;

  function render() {
    board.replaceChildren();
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const cell = cells[idx(x, y)];
        const isPlayer = pos.x === x && pos.y === y;
        const cpIndex = checkpoints.findIndex((c) => c.x === x && c.y === y);
        const isGoal = goalPos.x === x && goalPos.y === y;
        const label = isPlayer ? "🧑" : cell.blocked ? "🧱" : cpIndex >= 0 ? `⭐${cpIndex + 1}` : isGoal ? "🏁" : cell.cost === 3 ? "🟫3" : "·";
        const b = button(label, "btn");
        b.setAttribute("aria-label", `Ô ${x + 1},${y + 1}${cell.blocked ? " bị chặn" : ` chi phí ${cell.cost}`}`);
        if (x === startPos.x && y === startPos.y) b.dataset.testid = "primary-action";
        style(b, {
          minHeight: "48px",
          padding: "0.2rem",
          background: isPlayer ? "#f97316" : cpIndex === nextCheckpoint ? "#14532d" : "",
          opacity: cpIndex >= 0 && cpIndex < nextCheckpoint ? "0.45" : "1",
        });
        b.addEventListener("click", () => move(x, y));
        board.appendChild(b);
      }
    }
    const targetText =
      nextCheckpoint < checkpoints.length
        ? `đi tới điểm ⭐${nextCheckpoint + 1}`
        : "đi tới đích 🏁";
    ctx.setProgress(Math.min(spent, budget), budget);
    ctx.setStatus(`Chi phí đã dùng ${spent}/${budget} · Tối ưu ${optimal} · Tiếp theo: ${targetText}`);
  }

  function move(x: number, y: number) {
    if (ended) return;
    if (Math.abs(x - pos.x) + Math.abs(y - pos.y) !== 1) {
      setFeedback(feedback, "Chỉ đi được sang ô kề cạnh (lên/xuống/trái/phải).", "info");
      return;
    }
    const cell = cells[idx(x, y)];
    if (cell.blocked) {
      setFeedback(feedback, "Ô này bị tường chặn.", "bad");
      return;
    }
    history.push({ pos: { ...pos }, nextCheckpoint, spent });
    pos = { x, y };
    spent += cell.cost;
    if (nextCheckpoint < checkpoints.length && checkpoints[nextCheckpoint].x === x && checkpoints[nextCheckpoint].y === y) {
      nextCheckpoint += 1;
      setFeedback(feedback, nextCheckpoint < checkpoints.length ? `Đã qua điểm ${nextCheckpoint}. Tiếp tục tới ⭐${nextCheckpoint + 1}.` : "Đã qua hết điểm trung gian. Về đích 🏁!", "good");
    }
    if (x === goalPos.x && y === goalPos.y && nextCheckpoint >= checkpoints.length) {
      ended = true;
      render();
      finish({
        score: Math.max(30, Math.round((optimal / spent) * 100)),
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Về đích với chi phí ${spent} (tối ưu ${optimal}, ngân sách ${budget}).`,
        details: { spent, optimal, budget },
      });
      return;
    }
    if (spent > budget) {
      ended = true;
      render();
      finish({
        score: 10,
        maxScore: 100,
        correct: 0,
        total: 1,
        message: `Vượt ngân sách chi phí ${budget}. Hãy tránh ô bùn 🟫 (chi phí 3).`,
        details: { spent, optimal, budget },
      });
      return;
    }
    render();
  }

  bag.listen(undoBtn, "click", () => {
    const prev = history.pop();
    if (!prev || ended) return;
    pos = prev.pos;
    nextCheckpoint = prev.nextCheckpoint;
    spent = prev.spent;
    render();
  });
  setFeedback(feedback, "Bấm ô kề cạnh để di chuyển. Ô thường tốn 1, ô bùn 🟫 tốn 3, tường 🧱 không đi qua được.", "info");
  render();
  return { dispose: () => bag.dispose() };
};

const reverseInstruction: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [12, 16, 20][ctx.difficulty - 1];
  const dirs = [
    { name: "Lên", arrow: "⬆", opposite: "Xuống" },
    { name: "Xuống", arrow: "⬇", opposite: "Lên" },
    { name: "Trái", arrow: "⬅", opposite: "Phải" },
    { name: "Phải", arrow: "➡", opposite: "Trái" },
  ];
  const { promptEl, stage, controls, feedback } = shell(root, "");
  const big = el("div", "big-symbol", "?");
  stage.appendChild(big);
  let round = 0;
  let correct = 0;
  let mode: "normal" | "reverse" = "reverse";
  let current = dirs[0];
  let locked = true;
  let timer = 0;

  dirs.forEach((dir, i) => {
    const b = button(`${dir.arrow} ${dir.name}`, "btn choice-btn", () => answer(dir.name));
    if (i === 0) b.dataset.testid = "primary-action";
    controls.appendChild(b);
  });

  function answer(name: string | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    const wanted = mode === "reverse" ? current.opposite : current.name;
    if (name === wanted) {
      correct += 1;
      setFeedback(feedback, "Đúng!", "good");
    } else {
      setFeedback(feedback, name === null ? "Hết giờ!" : `Sai — chế độ ${mode === "reverse" ? "NGƯỢC" : "THUẬN"} nên phải bấm ${wanted}.`, "bad");
    }
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score: correct * 10, maxScore: rounds * 10, correct, total: rounds, message: `Làm đúng mệnh lệnh ${correct}/${rounds} lượt.` });
      return;
    }
    if (ctx.difficulty === 1) mode = "reverse";
    else if (ctx.difficulty === 2) mode = round % 6 < 3 ? "reverse" : "normal";
    else mode = ctx.rng.bool(0.55) ? "reverse" : "normal";
    current = ctx.rng.pick(dirs);
    promptEl.textContent =
      mode === "reverse"
        ? "🔀 Chế độ NGƯỢC: bấm hướng ngược lại với mệnh lệnh!"
        : "➡ Chế độ THUẬN: bấm đúng hướng của mệnh lệnh.";
    big.textContent = `${current.arrow} ${current.name.toUpperCase()}`;
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [3500, 3000, 2400][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const taskInterleaving: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [12, 18, 24][ctx.difficulty - 1];
  interface Task {
    name: string;
    make: () => { stimulus: string; options: [string, string]; correctIndex: number };
  }
  const tasks: Task[] = [
    {
      name: "Nhiệm vụ A · Số chẵn hay lẻ?",
      make: () => {
        const n = ctx.rng.int(2, 99);
        return { stimulus: String(n), options: ["Chẵn", "Lẻ"], correctIndex: n % 2 === 0 ? 0 : 1 };
      },
    },
    {
      name: "Nhiệm vụ B · Chữ cái là nguyên âm hay phụ âm?",
      make: () => {
        const vowels = ["A", "E", "I", "O", "U"];
        const consonants = ["B", "C", "D", "M", "N", "P", "T", "S"];
        const isVowel = ctx.rng.bool();
        return {
          stimulus: ctx.rng.pick(isVowel ? vowels : consonants),
          options: ["Nguyên âm", "Phụ âm"],
          correctIndex: isVowel ? 0 : 1,
        };
      },
    },
    {
      name: "Nhiệm vụ C · Màu nóng hay lạnh?",
      make: () => {
        const warm = ["Đỏ", "Cam", "Vàng"];
        const cool = ["Xanh dương", "Xanh lá", "Tím"];
        const isWarm = ctx.rng.bool();
        return {
          stimulus: ctx.rng.pick(isWarm ? warm : cool),
          options: ["Màu nóng", "Màu lạnh"],
          correctIndex: isWarm ? 0 : 1,
        };
      },
    },
  ];
  const activeTasks = tasks.slice(0, ctx.difficulty === 3 ? 3 : 2);
  const { promptEl, stage, controls, feedback } = shell(root, "");
  const big = el("div", "big-symbol", "?");
  stage.appendChild(big);

  let round = 0;
  let correct = 0;
  let correctIndex = 0;
  let locked = true;
  let timer = 0;
  const optionButtons = [0, 1].map((i) => {
    const b = button("?", "btn choice-btn", () => answer(i));
    if (i === 0) b.dataset.testid = "primary-action";
    style(b, { fontSize: "1.15rem", padding: "1rem" });
    controls.appendChild(b);
    return b;
  });

  function answer(index: number | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (index === correctIndex) {
      correct += 1;
      setFeedback(feedback, "Đúng nhiệm vụ!", "good");
    } else {
      setFeedback(feedback, index === null ? "Hết giờ!" : "Sai — chú ý mình đang ở nhiệm vụ nào.", "bad");
    }
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score: correct * 10, maxScore: rounds * 10, correct, total: rounds, message: `Xen kẽ nhiệm vụ đúng ${correct}/${rounds} lượt.` });
      return;
    }
    const task = activeTasks[round % activeTasks.length];
    const made = task.make();
    promptEl.textContent = `${task.name} (các nhiệm vụ xen kẽ theo vòng)`;
    big.textContent = made.stimulus;
    correctIndex = made.correctIndex;
    optionButtons.forEach((b, i) => (b.textContent = made.options[i]));
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [4000, 3400, 2800][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const errorMonitoring: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [8, 10, 12][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    "Mỗi chuỗi có đúng MỘT bước sai. Bấm vào bước sai đó!",
  );
  stage.remove();
  let round = 0;
  let correct = 0;
  let locked = true;
  let timer = 0;

  interface Chain { title: string; steps: string[]; errorIndex: number; explain: string }
  const makeChain = (): Chain => {
    const kind = ctx.rng.int(0, 3);
    if (kind === 0) {
      // Chuỗi tính toán: mỗi bước cộng cùng một số, một bước sai.
      const start = ctx.rng.int(3, 40);
      const step = ctx.rng.pick([3, 4, 6, 7, 9]);
      const values = Array.from({ length: 5 }, (_, i) => start + step * i);
      const errorIndex = ctx.rng.int(1, 4);
      values[errorIndex] += ctx.difficulty === 3 ? ctx.rng.pick([-1, 1]) : ctx.rng.pick([-2, 2, 3]);
      return {
        title: `Chuỗi số tăng đều ${step} đơn vị:`,
        steps: values.map((v, i) => `Bước ${i + 1}: ${v}`),
        errorIndex,
        explain: `Bước ${errorIndex + 1} phá vỡ quy luật tăng ${step}.`,
      };
    }
    if (kind === 1) {
      // Phép tính từng bước.
      const a = ctx.rng.int(6, 29);
      const b = ctx.rng.int(3, 12);
      const c = ctx.rng.int(2, 9);
      const steps = [
        `${a} + ${b} = ${a + b}`,
        `${a + b} − ${c} = ${a + b - c}`,
        `${a + b - c} × 2 = ${(a + b - c) * 2}`,
        `${(a + b - c) * 2} ÷ 2 = ${a + b - c}`,
      ];
      const errorIndex = ctx.rng.int(0, 3);
      const wrong = steps[errorIndex].replace(/= (-?\d+)$/, (_, n: string) =>
        `= ${Number(n) + (ctx.difficulty === 3 ? 1 : ctx.rng.pick([-2, 2, 10]))}`,
      );
      steps[errorIndex] = wrong;
      return { title: "Kiểm tra từng phép tính:", steps, errorIndex, explain: `Phép tính ở bước ${errorIndex + 1} sai kết quả.` };
    }
    if (kind === 2) {
      // Thứ tự thao tác hợp lý.
      const recipes: Array<{ title: string; steps: string[] }> = [
        { title: "Pha trà:", steps: ["Đun nước sôi", "Cho trà vào ấm", "Rót nước sôi vào ấm", "Chờ trà ngấm", "Rót trà ra chén"] },
        { title: "Trồng cây:", steps: ["Đào hố", "Đặt cây vào hố", "Lấp đất quanh gốc", "Tưới nước", "Cắm cọc đỡ cây"] },
        { title: "Gửi thư:", steps: ["Viết thư", "Cho thư vào phong bì", "Dán phong bì", "Dán tem", "Bỏ vào thùng thư"] },
        { title: "Đánh răng:", steps: ["Lấy bàn chải", "Cho kem lên bàn chải", "Chải răng", "Súc miệng", "Rửa bàn chải"] },
      ];
      const recipe = ctx.rng.pick(recipes);
      const steps = [...recipe.steps];
      const i = ctx.rng.int(0, steps.length - 2);
      [steps[i], steps[i + 1]] = [steps[i + 1], steps[i]];
      return {
        title: `${recipe.title} hai bước kề nhau đã bị đảo thứ tự — bấm bước đầu tiên bị sai vị trí:`,
        steps: steps.map((s, j) => `Bước ${j + 1}: ${s}`),
        errorIndex: i,
        explain: `“${steps[i]}” phải làm sau “${steps[i + 1]}”.`,
      };
    }
    // Dãy chữ cái theo thứ tự bảng chữ cái.
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const startAt = ctx.rng.int(0, alphabet.length - 6);
    const letters = alphabet.slice(startAt, startAt + 5).split("");
    const errorIndex = ctx.rng.int(1, 4);
    letters[errorIndex] = alphabet[startAt + errorIndex + (ctx.difficulty === 3 ? 1 : 2)];
    return {
      title: "Dãy chữ cái liên tiếp trong bảng chữ cái:",
      steps: letters.map((l, i) => `Bước ${i + 1}: ${l}`),
      errorIndex,
      explain: `Bước ${errorIndex + 1} không phải chữ cái tiếp theo.`,
    };
  };

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score: correct * 10, maxScore: rounds * 10, correct, total: rounds, message: `Tìm đúng bước sai ${correct}/${rounds} chuỗi.` });
      return;
    }
    const chain = makeChain();
    const title = el("div", "", chain.title);
    style(title, { fontWeight: "700", textAlign: "center" });
    controls.replaceChildren(title);
    locked = false;
    chain.steps.forEach((stepText, i) => {
      const b = button(stepText, "btn choice-btn", () => {
        if (locked) return;
        locked = true;
        window.clearTimeout(timer);
        if (i === chain.errorIndex) {
          correct += 1;
          b.classList.add("is-correct");
          setFeedback(feedback, `Đúng! ${chain.explain}`, "good");
        } else {
          b.classList.add("is-wrong");
          setFeedback(feedback, `Chưa đúng. ${chain.explain}`, "bad");
        }
        round += 1;
        bag.timeout(next, 1100);
      });
      if (i === 0) b.dataset.testid = "primary-action";
      style(b, { textAlign: "left", fontSize: "1.1rem" });
      controls.appendChild(b);
    });
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Chuỗi ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => {
      if (locked) return;
      locked = true;
      setFeedback(feedback, `Hết giờ! ${chain.explain}`, "bad");
      round += 1;
      bag.timeout(next, 1100);
    }, [16000, 13000, 10000][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const runningMemoryUpdate: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const sequences = [3, 4, 5][ctx.difficulty - 1];
  const keep = [3, 4, 5][ctx.difficulty - 1];
  const streamLength = keep + [3, 4, 5][ctx.difficulty - 1];
  const showMs = [1100, 900, 720][ctx.difficulty - 1];
  const pool = ["🍎 Táo", "🐶 Chó", "🚗 Ô tô", "🌳 Cây", "🐟 Cá", "🏠 Nhà", "⭐ Sao", "🍌 Chuối", "✈️ Máy bay", "🎈 Bóng bay", "📚 Sách", "🎸 Đàn"];
  const { promptEl, stage, controls, feedback } = shell(root, "");
  const big = el("div", "big-symbol", "Chuẩn bị…");
  style(big, { fontSize: "2.4rem", minHeight: "90px" });
  stage.appendChild(big);

  let sequenceIndex = 0;
  let score = 0;
  let correctItems = 0;
  let stream: string[] = [];
  let answer: string[] = [];
  let picked: string[] = [];

  function runSequence() {
    if (bag.isDisposed) return;
    if (sequenceIndex >= sequences) {
      finish({
        score,
        maxScore: sequences * keep * 10,
        correct: correctItems,
        total: sequences * keep,
        message: `Nhớ đúng ${correctItems}/${sequences * keep} mục cuối của các luồng.`,
      });
      return;
    }
    stream = ctx.rng.sample(pool, streamLength);
    answer = stream.slice(-keep);
    picked = [];
    controls.replaceChildren();
    promptEl.textContent = `Luồng ${sequenceIndex + 1}/${sequences}: các mục sẽ chạy qua. Hãy luôn nhớ ${keep} mục MỚI NHẤT!`;
    ctx.setProgress(sequenceIndex + 1, sequences);
    ctx.setStatus(`Đang chạy luồng ${sequenceIndex + 1}/${sequences}`);
    let i = 0;
    const showNext = () => {
      if (bag.isDisposed) return;
      if (i >= stream.length) {
        askRecall();
        return;
      }
      big.textContent = stream[i];
      i += 1;
      bag.timeout(showNext, showMs);
    };
    bag.timeout(showNext, 700);
  }

  function askRecall() {
    big.textContent = "❓";
    promptEl.textContent = `Chọn lại đúng ${keep} mục cuối theo thứ tự xuất hiện.`;
    ctx.setStatus(`Đã chọn 0/${keep}`);
    const options = ctx.rng.shuffle([...new Set([...answer, ...ctx.rng.sample(pool, 5)])]);
    controls.replaceChildren();
    options.forEach((option, i) => {
      const b = button(option, "btn choice-btn", () => {
        if (picked.length >= keep) return;
        picked.push(option);
        b.disabled = true;
        b.classList.add("is-selected");
        ctx.setStatus(`Đã chọn ${picked.length}/${keep}: ${picked.join(" → ")}`);
        if (picked.length === keep) grade();
      });
      if (i === 0) b.dataset.testid = "primary-action";
      controls.appendChild(b);
    });
    // Bảo đảm luôn kết thúc kể cả khi người chơi không chọn.
    const recallFor = sequenceIndex;
    bag.timeout(() => {
      if (recallFor === sequenceIndex && picked.length < keep && sequenceIndex < sequences) {
        setFeedback(feedback, `Hết giờ chọn. Đáp án: ${answer.join(" → ")}`, "bad");
        sequenceIndex += 1;
        bag.timeout(runSequence, 1200);
      }
    }, 30000);
  }

  function grade() {
    let hits = 0;
    picked.forEach((item, i) => {
      if (item === answer[i]) hits += 1;
    });
    correctItems += hits;
    score += hits * 10;
    setFeedback(
      feedback,
      hits === keep ? "Nhớ đúng toàn bộ!" : `Đúng ${hits}/${keep} vị trí. Đáp án: ${answer.join(" → ")}`,
      hits === keep ? "good" : "bad",
    );
    sequenceIndex += 1;
    bag.timeout(runSequence, 1600);
  }

  promptEl.textContent = `Các mục sẽ chạy qua từng cái một. Hãy luôn nhớ ${keep} mục mới nhất.`;
  const startButton = button("▶ Bắt đầu luồng", "btn btn-primary", () => {
    startButton.remove();
    runSequence();
  });
  startButton.dataset.testid = "primary-action";
  controls.appendChild(startButton);
  ctx.setProgress(0, sequences);
  ctx.setStatus("Sẵn sàng cập nhật trí nhớ.");
  return { dispose: () => bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "stroop": stroop,
  "go-no-go": goNoGo,
  "rule-switching": ruleSwitching,
  "card-sorting": cardSorting,
  "tower-of-hanoi": towerOfHanoi,
  "tower-of-london": towerOfLondon,
  "water-sort": waterSort,
  "route-planning": routePlanning,
  "reverse-instruction": reverseInstruction,
  "task-interleaving": taskInterleaving,
  "error-monitoring": errorMonitoring,
  "running-memory-update": runningMemoryUpdate,
};

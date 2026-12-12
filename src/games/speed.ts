import { CanvasStage } from "../shell/canvas";
import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import type { MiniGameContext, MiniGameFactory, MiniGameResult } from "../shell/types";

/** #25–36 · Tốc độ xử lý và phản xạ. Mọi game đo thời gian thật và tự kết thúc. */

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

/** 10 điểm ở <=180ms, giảm tuyến tính về 0 ở 900ms. */
function rtPoints(ms: number): number {
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.min(10, Math.round(((900 - ms) / 720) * 10)));
}

const simpleReaction: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [5, 7, 9][ctx.difficulty - 1];
  const signalSize = [150, 110, 76][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    "Chờ vòng tròn cam xuất hiện rồi chạm thật nhanh. Chạm sớm sẽ bị tính lỗi và phải chờ lại.",
  );
  const pad = button("Đang chờ tín hiệu…", "btn btn-large");
  pad.dataset.testid = "primary-action";
  style(pad, { width: "100%", minHeight: "240px", fontSize: "1.25rem", position: "relative" });
  const dot = el("span", "", "●");
  style(dot, {
    display: "none",
    fontSize: `${signalSize}px`,
    lineHeight: "1",
    color: ctx.difficulty === 3 ? "#fb923c" : "#f97316",
    opacity: ctx.difficulty === 3 ? "0.75" : "1",
  });
  pad.replaceChildren(dot, el("span", "", "Đang chờ tín hiệu…"));
  stage.appendChild(pad);
  controls.remove();

  let round = 0;
  let score = 0;
  let early = 0;
  const times: number[] = [];
  let state: "waiting" | "ready" | "between" = "between";
  let shownAt = 0;
  let timer = 0;

  const next = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
      finish({
        score,
        maxScore: rounds * 10,
        correct: times.length,
        total: rounds,
        message: `Phản xạ trung bình ${avg}ms, chạm sớm ${early} lần.`,
        details: { avgReactionMs: avg, earlyClicks: early },
      });
      return;
    }
    state = "waiting";
    dot.style.display = "none";
    pad.lastChild!.textContent = "Đang chờ tín hiệu… đừng chạm vội";
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Điểm ${score}`);
    const wait = ctx.rng.float(900, ctx.difficulty === 1 ? 2600 : 4200);
    timer = bag.timeout(() => {
      state = "ready";
      shownAt = performance.now();
      dot.style.display = "block";
      pad.lastChild!.textContent = "CHẠM!";
      timer = bag.timeout(() => {
        if (state !== "ready") return;
        state = "between";
        round += 1;
        setFeedback(feedback, "Quá chậm, tín hiệu đã tắt.", "bad");
        bag.timeout(next, 650);
      }, 3000);
    }, wait);
  };

  bag.listen(pad, "click", () => {
    if (state === "waiting") {
      early += 1;
      window.clearTimeout(timer);
      state = "between";
      setFeedback(feedback, "Chạm sớm! Chờ lại lượt này.", "bad");
      bag.timeout(next, 700);
    } else if (state === "ready") {
      const ms = performance.now() - shownAt;
      window.clearTimeout(timer);
      state = "between";
      times.push(ms);
      const pts = rtPoints(ms);
      score += pts;
      round += 1;
      setFeedback(feedback, `${Math.round(ms)}ms · +${pts} điểm`, pts >= 6 ? "good" : "info");
      bag.timeout(next, 650);
    }
  });
  next();
  return { dispose: () => bag.dispose() };
};

const choiceReaction: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [10, 12, 15][ctx.difficulty - 1];
  const deadline = [2600, 2000, 1600][ctx.difficulty - 1];
  const reversed = ctx.difficulty === 3;
  const all = [
    { label: "⬆ Lên", symbol: "⬆" },
    { label: "⬇ Xuống", symbol: "⬇" },
    { label: "⬅ Trái", symbol: "⬅" },
    { label: "➡ Phải", symbol: "➡" },
    { label: "↖ Chéo trái trên", symbol: "↖" },
    { label: "↘ Chéo phải dưới", symbol: "↘" },
  ];
  const choices = all.slice(0, [2, 4, 6][ctx.difficulty - 1]);
  const opposite: Record<string, string> = { "⬆": "⬇", "⬇": "⬆", "⬅": "➡", "➡": "⬅", "↖": "↘", "↘": "↖" };
  const { stage, controls, feedback } = shell(
    root,
    reversed
      ? "Mũi tên hiện ra — hãy chọn hướng NGƯỢC LẠI thật nhanh!"
      : "Mũi tên hiện ra — chọn đúng hướng của nó thật nhanh!",
  );
  const big = el("div", "big-symbol", "?");
  stage.appendChild(big);
  let round = 0;
  let correct = 0;
  let score = 0;
  let target = choices[0];
  let shownAt = 0;
  let locked = true;
  let timer = 0;

  const buttons = choices.map((choice, i) => {
    const b = button(choice.label, "btn choice-btn", () => answer(choice.symbol));
    if (i === 0) b.dataset.testid = "primary-action";
    controls.appendChild(b);
    return b;
  });

  function answer(symbol: string | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    const wanted = reversed ? opposite[target.symbol] : target.symbol;
    const ok = symbol === wanted;
    if (ok) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Đúng hướng!", "good");
    } else {
      setFeedback(feedback, symbol === null ? "Hết giờ!" : `Sai — đáp án là ${wanted}`, "bad");
    }
    buttons.forEach((b) => (b.disabled = true));
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score,
        maxScore: rounds * 10,
        correct,
        total: rounds,
        message: `Chọn đúng ${correct}/${rounds} hướng.`,
      });
      return;
    }
    target = ctx.rng.pick(choices);
    big.textContent = target.symbol;
    shownAt = performance.now();
    locked = false;
    buttons.forEach((b) => (b.disabled = false));
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), deadline);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const symbolDigit: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const symbols = ["★", "◆", "▲", "●", "■", "✚", "♥", "☀", "☾"];
  const codeSize = [4, 6, 8][ctx.difficulty - 1];
  const rounds = 12;
  const { stage, controls, feedback } = shell(root, "Nhìn bảng mã, ký hiệu hiện ra ứng với số nào? Chọn thật nhanh.");
  const codeBox = el("div", "game-visual");
  style(codeBox, { fontSize: "1.3rem", letterSpacing: "0.08em" });
  const big = el("div", "big-symbol", "?");
  stage.replaceChildren(codeBox, big);

  let code = new Map<string, number>();
  const makeCode = () => {
    const picked = ctx.rng.sample(symbols, codeSize);
    const digits = ctx.rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, codeSize);
    code = new Map(picked.map((s, i) => [s, digits[i]]));
    codeBox.textContent = picked.map((s) => `${s}=${code.get(s)}`).join("   ");
  };
  makeCode();

  let round = 0;
  let correct = 0;
  let score = 0;
  let current = "";
  let shownAt = 0;
  let locked = true;
  let timer = 0;
  const digitButtons: HTMLButtonElement[] = [];
  for (let d = 1; d <= 9; d += 1) {
    const b = button(String(d), "btn choice-btn", () => answer(d));
    if (d === 1) b.dataset.testid = "primary-action";
    digitButtons.push(b);
    controls.appendChild(b);
  }

  function answer(d: number | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    const wanted = code.get(current);
    if (d === wanted) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Đúng mã!", "good");
    } else {
      setFeedback(feedback, d === null ? "Hết giờ!" : `Sai — ${current} = ${wanted}`, "bad");
    }
    round += 1;
    bag.timeout(next, 600);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore: rounds * 10, correct, total: rounds, message: `Ghép đúng ${correct}/${rounds} ký hiệu.` });
      return;
    }
    if (ctx.difficulty === 3 && round === Math.floor(rounds / 2)) {
      makeCode();
      setFeedback(feedback, "⚠ Bảng mã vừa đổi! Nhìn lại bảng mã mới.", "info");
    }
    current = ctx.rng.pick([...code.keys()]);
    big.textContent = current;
    shownAt = performance.now();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [3500, 3000, 2600][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const sameOrDifferent: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [10, 12, 14][ctx.difficulty - 1];
  const length = [4, 6, 8][ctx.difficulty - 1];
  const glyphs = ["▲", "●", "■", "◆", "★", "✚"];
  const { stage, controls, feedback } = shell(root, "Hai dãy hình có GIỐNG hệt nhau không? Quyết định thật nhanh.");
  const pair = el("div");
  style(pair, { display: "flex", gap: "2rem", justifyContent: "center", flexWrap: "wrap", fontSize: "2rem" });
  const left = el("div", "", "");
  const right = el("div", "", "");
  pair.append(left, right);
  stage.appendChild(pair);

  let round = 0;
  let correct = 0;
  let score = 0;
  let isSame = true;
  let shownAt = 0;
  let locked = true;
  let timer = 0;

  const mkSeq = () => Array.from({ length }, () => ctx.rng.pick(glyphs));
  function answer(saidSame: boolean | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (saidSame === isSame) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Chính xác!", "good");
    } else {
      setFeedback(feedback, saidSame === null ? "Hết giờ!" : isSame ? "Hai dãy giống hệt nhau." : "Hai dãy khác nhau ở một vị trí.", "bad");
    }
    round += 1;
    bag.timeout(next, 600);
  }
  const sameBtn = button("Giống nhau", "btn choice-btn", () => answer(true));
  sameBtn.dataset.testid = "primary-action";
  const diffBtn = button("Khác nhau", "btn choice-btn", () => answer(false));
  controls.append(sameBtn, diffBtn);

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore: rounds * 10, correct, total: rounds, message: `Phân biệt đúng ${correct}/${rounds} cặp.` });
      return;
    }
    const a = mkSeq();
    isSame = ctx.rng.bool(0.5);
    const b = [...a];
    if (!isSame) {
      if (ctx.difficulty === 3 && ctx.rng.bool(0.4)) {
        b.reverse();
        if (b.join() === a.join()) b[0] = glyphs.find((g) => g !== b[0])!;
      } else {
        const i = ctx.rng.int(0, length - 1);
        b[i] = ctx.rng.pick(glyphs.filter((g) => g !== b[i]));
      }
    }
    left.textContent = a.join(" ");
    right.textContent = b.join(" ");
    shownAt = performance.now();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Cặp ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [4000, 3200, 2600][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const rapidNaming: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [10, 12, 15][ctx.difficulty - 1];
  const objects = [
    ["🍎", "Táo"], ["🍌", "Chuối"], ["🐶", "Chó"], ["🐱", "Mèo"], ["🚗", "Ô tô"],
    ["✈️", "Máy bay"], ["🌳", "Cây"], ["🐟", "Cá"], ["🏠", "Nhà"], ["⭐", "Ngôi sao"],
  ] as const;
  const colors = [
    ["ĐỎ", "#ef4444"], ["XANH DƯƠNG", "#3b82f6"], ["XANH LÁ", "#22c55e"],
    ["VÀNG", "#eab308"], ["TÍM", "#a855f7"], ["CAM", "#f97316"],
  ] as const;
  const prompt =
    ctx.difficulty === 1
      ? "Hình hiện ra là gì? Chọn đúng tên thật nhanh."
      : ctx.difficulty === 2
        ? "Ô màu hiện ra là màu gì? Chọn đúng tên màu."
        : "Chữ viết tên một màu nhưng mực lại màu khác — chọn màu của MỰC.";
  const { stage, controls, feedback } = shell(root, prompt);
  const big = el("div", "big-symbol", "?");
  stage.appendChild(big);

  let round = 0;
  let correct = 0;
  let score = 0;
  let answerLabel = "";
  let shownAt = 0;
  let locked = true;
  let timer = 0;

  function renderOptions(labels: string[]) {
    controls.replaceChildren();
    ctx.rng.shuffle(labels).forEach((label, i) => {
      const b = button(label, "btn choice-btn", () => answer(label));
      if (i === 0) b.dataset.testid = "primary-action";
      controls.appendChild(b);
    });
  }

  function answer(label: string | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (label === answerLabel) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Đúng tên!", "good");
    } else {
      setFeedback(feedback, label === null ? "Hết giờ!" : `Sai — đáp án là ${answerLabel}`, "bad");
    }
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore: rounds * 10, correct, total: rounds, message: `Gọi đúng tên ${correct}/${rounds} lượt.` });
      return;
    }
    if (ctx.difficulty === 1) {
      const [icon, name] = ctx.rng.pick(objects);
      big.textContent = icon;
      big.style.color = "";
      answerLabel = name;
      renderOptions([name, ...ctx.rng.sample(objects.filter((o) => o[1] !== name), 3).map((o) => o[1])]);
    } else if (ctx.difficulty === 2) {
      const [name, hex] = ctx.rng.pick(colors);
      big.textContent = "████";
      big.style.color = hex;
      answerLabel = name;
      renderOptions([name, ...ctx.rng.sample(colors.filter((c) => c[0] !== name), 3).map((c) => c[0])]);
    } else {
      const word = ctx.rng.pick(colors);
      const ink = ctx.rng.pick(colors.filter((c) => c[0] !== word[0]));
      big.textContent = word[0];
      big.style.color = ink[1];
      answerLabel = ink[0];
      renderOptions(colors.map((c) => c[0]));
    }
    shownAt = performance.now();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [3200, 2800, 2400][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const targetTapping: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const total = [12, 15, 18][ctx.difficulty - 1];
  const radius = [46, 36, 27][ctx.difficulty - 1];
  const lifetime = [2200, 1700, 1300][ctx.difficulty - 1];
  const decoyCount = [0, 2, 4][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    "Chạm vòng tròn cam có dấu ★ trước khi nó biến mất. Tránh các hình xanh đánh lạc hướng!",
  );
  controls.remove();
  const canvasStage = new CanvasStage(stage);
  canvasStage.canvas.dataset.testid = "primary-action";
  bag.add(() => canvasStage.dispose());

  interface Spot { x: number; y: number; vx: number; vy: number }
  let target: Spot | null = null;
  let decoys: Spot[] = [];
  let spawned = 0;
  let hits = 0;
  let score = 0;
  let bornAt = 0;
  let flash = "";

  const randomSpot = (): Spot => ({
    x: ctx.rng.float(70, canvasStage.width - 70),
    y: ctx.rng.float(70, canvasStage.height - 70),
    vx: ctx.difficulty === 3 ? ctx.rng.float(-90, 90) : 0,
    vy: ctx.difficulty === 3 ? ctx.rng.float(-70, 70) : 0,
  });

  const spawn = () => {
    if (bag.isDisposed) return;
    if (spawned >= total) {
      target = null;
      finish({
        score,
        maxScore: total * 10,
        correct: hits,
        total,
        message: `Chạm trúng ${hits}/${total} đích.`,
      });
      return;
    }
    spawned += 1;
    target = randomSpot();
    decoys = Array.from({ length: decoyCount }, randomSpot);
    bornAt = performance.now();
    ctx.setProgress(spawned, total);
    ctx.setStatus(`Đích ${spawned}/${total} · Trúng ${hits}`);
  };

  canvasStage.onDraw((dt) => {
    const c = canvasStage.ctx;
    canvasStage.clear();
    c.fillStyle = "#1e293b";
    c.font = "600 22px system-ui";
    c.textAlign = "center";
    if (flash) {
      c.fillStyle = "#f8fafc";
      c.fillText(flash, canvasStage.width / 2, 40);
    }
    for (const d of decoys) {
      c.beginPath();
      c.fillStyle = "#2563eb";
      c.arc(d.x, d.y, radius * 0.9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#dbeafe";
      c.font = `${radius}px system-ui`;
      c.fillText("✚", d.x, d.y + radius * 0.35);
    }
    if (target) {
      if (dt > 0) {
        target.x += target.vx * dt;
        target.y += target.vy * dt;
        if (target.x < radius || target.x > canvasStage.width - radius) target.vx *= -1;
        if (target.y < radius || target.y > canvasStage.height - radius) target.vy *= -1;
        target.x = Math.max(radius, Math.min(canvasStage.width - radius, target.x));
        target.y = Math.max(radius, Math.min(canvasStage.height - radius, target.y));
      }
      const remain = 1 - (performance.now() - bornAt) / lifetime;
      c.beginPath();
      c.fillStyle = "#f97316";
      c.arc(target.x, target.y, radius, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.strokeStyle = "#fdba74";
      c.lineWidth = 5;
      c.arc(target.x, target.y, radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, remain));
      c.stroke();
      c.fillStyle = "#fff7ed";
      c.font = `${radius}px system-ui`;
      c.fillText("★", target.x, target.y + radius * 0.35);
      if (remain <= 0) {
        flash = "Đích đã biến mất!";
        setFeedback(feedback, "Chậm rồi, đích đã biến mất.", "bad");
        target = null;
        bag.timeout(spawn, 350);
      }
    }
  });
  canvasStage.startLoop();

  canvasStage.onPointer("pointerdown", (pos) => {
    if (!target || bag.isDisposed) return;
    const dist = Math.hypot(pos.x - target.x, pos.y - target.y);
    if (dist <= radius + 6) {
      const ms = performance.now() - bornAt;
      hits += 1;
      score += Math.max(4, rtPoints(ms));
      flash = `Trúng! ${Math.round(ms)}ms`;
      setFeedback(feedback, `Trúng đích sau ${Math.round(ms)}ms.`, "good");
      target = null;
      bag.timeout(spawn, 300);
    } else if (decoys.some((d) => Math.hypot(pos.x - d.x, pos.y - d.y) <= radius)) {
      score = Math.max(0, score - 3);
      flash = "Đó là hình đánh lạc hướng! −3";
      setFeedback(feedback, "Chạm nhầm hình xanh, trừ 3 điểm.", "bad");
    }
  });
  spawn();
  return { dispose: () => bag.dispose() };
};

const meteorSorting: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const total = [12, 15, 18][ctx.difficulty - 1];
  const fallSpeed = [150, 210, 285][ctx.difficulty - 1]; // px/giây logic
  const { promptEl, stage, controls, feedback } = shell(root, "");
  const canvasStage = new CanvasStage(stage, 800, 420);
  bag.add(() => canvasStage.dispose());

  let rule: "parity" | "size" = "parity";
  let bins: string[] = [];
  let value = 0;
  let y = -50;
  let x = 400;
  let round = 0;
  let correct = 0;
  let score = 0;
  let active = false;
  let bornAt = 0;

  const binFor = (v: number): number =>
    rule === "parity" ? (v % 2 === 0 ? 0 : 1) : v < 50 ? 0 : 1;

  const renderBins = () => {
    bins = rule === "parity" ? ["Số chẵn", "Số lẻ"] : ["Nhỏ hơn 50", "Từ 50 trở lên"];
    promptEl.textContent =
      rule === "parity"
        ? "Thiên thạch số đang rơi! Bấm đúng thùng Chẵn/Lẻ trước khi nó chạm đáy."
        : "Luật đã đổi! Bấm thùng theo độ lớn: nhỏ hơn 50 hay từ 50 trở lên.";
    controls.replaceChildren();
    bins.forEach((label, i) => {
      const b = button(label, "btn choice-btn", () => answer(i));
      if (i === 0) b.dataset.testid = "primary-action";
      style(b, { fontSize: "1.15rem", padding: "1rem" });
      controls.appendChild(b);
    });
  };

  function answer(bin: number | null) {
    if (!active) return;
    active = false;
    if (bin !== null && bin === binFor(value)) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - bornAt));
      setFeedback(feedback, `Đúng! ${value} vào thùng “${bins[bin]}”.`, "good");
    } else {
      setFeedback(
        feedback,
        bin === null ? `Thiên thạch ${value} đã chạm đáy!` : `Sai — ${value} thuộc thùng “${bins[binFor(value)]}”.`,
        "bad",
      );
    }
    round += 1;
    bag.timeout(spawn, 500);
  }

  function spawn() {
    if (bag.isDisposed) return;
    if (round >= total) {
      finish({ score, maxScore: total * 10, correct, total, message: `Phân loại đúng ${correct}/${total} thiên thạch.` });
      return;
    }
    if (ctx.difficulty === 3 && round === Math.floor(total / 2) && rule === "parity") {
      rule = "size";
      renderBins();
      setFeedback(feedback, "⚠ Luật phân loại vừa thay đổi!", "info");
    }
    value = ctx.rng.int(2, 99);
    x = ctx.rng.float(120, canvasStage.width - 120);
    y = -50;
    bornAt = performance.now();
    active = true;
    ctx.setProgress(round + 1, total);
    ctx.setStatus(`Thiên thạch ${round + 1}/${total} · Đúng ${correct}`);
  }

  canvasStage.onDraw((dt) => {
    const c = canvasStage.ctx;
    canvasStage.clear("#0b1020");
    // mặt đất
    c.fillStyle = "#334155";
    c.fillRect(0, canvasStage.height - 26, canvasStage.width, 26);
    c.fillStyle = "#fca5a5";
    c.font = "600 18px system-ui";
    c.textAlign = "center";
    c.fillText("— vạch chạm đáy —", canvasStage.width / 2, canvasStage.height - 34);
    if (active) {
      y += fallSpeed * dt;
      const grad = c.createRadialGradient(x - 12, y - 12, 6, x, y, 52);
      grad.addColorStop(0, "#fde68a");
      grad.addColorStop(1, "#b45309");
      c.beginPath();
      c.fillStyle = grad;
      c.arc(x, y, 48, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#451a03";
      c.font = "800 40px system-ui";
      c.fillText(String(value), x, y + 14);
      if (y + 48 >= canvasStage.height - 26) answer(null);
    }
  });
  canvasStage.startLoop();
  renderBins();
  spawn();
  return { dispose: () => bag.dispose() };
};

const typingSprint: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const durationSec = 30;
  const banks: string[][] = [
    ["mèo", "nhà", "sách", "bàn", "hoa", "trăng", "sông", "núi", "cây", "gió", "mưa", "nắng"],
    ["học tập", "máy tính", "trường học", "bạn bè", "thành phố", "quê hương", "bầu trời", "dòng sông", "ánh sáng", "kỷ niệm"],
    ["luyện tập trí óc", "hình học không gian", "ảo ảnh thị giác", "tốc độ phản xạ", "tập trung cao độ", "suy luận logic", "ghi nhớ chính xác", "phối cảnh ba chiều"],
  ];
  const bank = banks[ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    `Gõ đúng cụm từ hiện ra rồi nhấn Enter. Bạn có ${durationSec} giây kể từ ký tự đầu tiên.`,
  );
  const targetEl = el("div", "big-symbol", "");
  style(targetEl, { fontSize: "2.2rem" });
  const stats = el("div", "", "");
  stage.replaceChildren(targetEl, stats);
  const form = el("form", "input-row");
  const input = el("input", "text-input");
  input.type = "text";
  input.autocomplete = "off";
  input.placeholder = "Gõ tại đây…";
  input.setAttribute("aria-label", "Ô gõ chữ");
  input.dataset.testid = "primary-action";
  const submit = button("Gửi", "btn btn-primary");
  submit.type = "submit";
  form.append(input, submit);
  controls.replaceChildren(form);

  let current = ctx.rng.pick(bank);
  let startedAt = 0;
  let doneWords = 0;
  let correctWords = 0;
  let correctChars = 0;
  let typedChars = 0;
  let ended = false;
  targetEl.textContent = current;
  stats.textContent = "Bắt đầu gõ để tính giờ.";
  ctx.setProgress(0, durationSec);
  ctx.setStatus("Chưa bắt đầu tính giờ");
  bag.timeout(() => input.focus(), 50);

  const end = () => {
    if (ended) return;
    ended = true;
    const minutes = durationSec / 60;
    const wpm = Math.round(correctChars / 5 / minutes);
    const accuracy = typedChars ? Math.round((correctChars / typedChars) * 100) : 0;
    // Điểm: tốc độ (tối đa 70) + chính xác (tối đa 30), chuẩn hóa /100.
    const score = Math.min(70, Math.round((wpm / 45) * 70)) + Math.round((accuracy / 100) * 30);
    finish({
      score: Math.min(100, score),
      maxScore: 100,
      correct: correctWords,
      total: doneWords,
      message: `Gõ đúng ${correctWords}/${doneWords} cụm · khoảng ${wpm} từ/phút · chính xác ${accuracy}%.`,
      details: { wpm, accuracy },
    });
  };

  bag.timeout(end, 75000);
  bag.listen(input, "input", () => {
    if (startedAt || ended) return;
    startedAt = performance.now();
    const tick = bag.interval(() => {
      const elapsed = (performance.now() - startedAt) / 1000;
      const remain = Math.max(0, durationSec - elapsed);
      stats.textContent = `Còn ${remain.toFixed(1)} giây · Đúng ${correctWords}/${doneWords} cụm`;
      ctx.setProgress(Math.min(durationSec, Math.floor(elapsed)), durationSec);
      ctx.setStatus(`Còn ${Math.ceil(remain)} giây`);
      if (remain <= 0) {
        window.clearInterval(tick);
        end();
      }
    }, 100);
  });

  bag.listen(form, "submit", (event: Event) => {
    event.preventDefault();
    if (ended || !input.value.trim()) return;
    const typed = input.value.trim().replace(/\s+/g, " ");
    doneWords += 1;
    typedChars += typed.length;
    if (typed === current) {
      correctWords += 1;
      correctChars += current.length;
      setFeedback(feedback, "Đúng cụm từ!", "good");
    } else {
      // Tính ký tự đúng theo vị trí để chấm chính xác một phần.
      let match = 0;
      for (let i = 0; i < Math.min(typed.length, current.length); i += 1) {
        if (typed[i] === current[i]) match += 1;
      }
      correctChars += match;
      setFeedback(feedback, `Chưa đúng — cụm đúng là “${current}”.`, "bad");
    }
    input.value = "";
    current = ctx.rng.pick(bank.filter((w) => w !== current));
    targetEl.textContent = current;
    input.focus();
  });
  return { dispose: () => bag.dispose() };
};

const numberComparison: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [12, 15, 18][ctx.difficulty - 1];
  const { promptEl, stage, controls, feedback } = shell(root, "");
  stage.remove();
  let round = 0;
  let correct = 0;
  let score = 0;
  let wantLarger = true;
  let values: [number, number] = [0, 0];
  let shownAt = 0;
  let locked = true;
  let timer = 0;

  const btns = [0, 1].map((side) => {
    const b = button("?", "btn choice-btn", () => answer(side));
    if (side === 0) b.dataset.testid = "primary-action";
    style(b, { fontWeight: "800", padding: "1.4rem 1rem" });
    controls.appendChild(b);
    return b;
  });

  function answer(side: number | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    const rightSide = wantLarger
      ? values[0] > values[1] ? 0 : 1
      : values[0] < values[1] ? 0 : 1;
    if (side === rightSide) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Đúng số!", "good");
    } else {
      setFeedback(feedback, side === null ? "Hết giờ!" : `Sai — số cần chọn là ${values[rightSide]}.`, "bad");
    }
    round += 1;
    bag.timeout(next, 550);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore: rounds * 10, correct, total: rounds, message: `So sánh đúng ${correct}/${rounds} cặp số.` });
      return;
    }
    wantLarger = ctx.rng.bool(0.6);
    let a: number;
    let b: number;
    if (ctx.difficulty === 1) {
      a = ctx.rng.int(3, 99);
      do { b = ctx.rng.int(3, 99); } while (Math.abs(a - b) < 8);
    } else if (ctx.difficulty === 2) {
      a = ctx.rng.int(21, 499);
      do { b = a + ctx.rng.pick([-1, 1]) * ctx.rng.int(2, 25); } while (b <= 0);
    } else {
      a = Math.round(ctx.rng.float(1, 99) * 10) / 10;
      b = Math.round((a + ctx.rng.pick([-1, 1]) * ctx.rng.float(0.1, 1.2)) * 10) / 10;
      if (b <= 0 || b === a) b = Math.round((a + 0.3) * 10) / 10;
    }
    values = ctx.rng.bool() ? [a, b] : [b, a];
    promptEl.textContent = wantLarger
      ? "Chạm số LỚN HƠN thật nhanh! (Đừng để kích thước chữ đánh lừa)"
      : "Chạm số NHỎ HƠN thật nhanh! (Đừng để kích thước chữ đánh lừa)";
    btns.forEach((btn, i) => {
      btn.textContent = String(values[i]);
      // Ở độ khó 2–3, số nhỏ hơn đôi khi in to hơn để gây nhiễu thị giác.
      const misleading = ctx.difficulty >= 2 && values[i] === Math.min(...values) && ctx.rng.bool(0.7);
      btn.style.fontSize = misleading ? "3rem" : ctx.difficulty >= 2 ? "1.6rem" : "2.4rem";
    });
    shownAt = performance.now();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Cặp ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [3200, 2600, 2200][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const patternMatchSprint: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [8, 10, 12][ctx.difficulty - 1];
  const gridSize = [3, 4, 4][ctx.difficulty - 1];
  const optionCount = [4, 4, 6][ctx.difficulty - 1];
  const filled = [4, 6, 8][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(root, "Tìm mẫu giống hệt mẫu đích ở trên, càng nhanh càng tốt.");
  const targetBox = el("div");
  style(targetBox, { display: "flex", justifyContent: "center" });
  stage.appendChild(targetBox);

  const renderPattern = (cells: boolean[], cellPx: number): HTMLDivElement => {
    const grid = el("div");
    style(grid, {
      display: "grid",
      gridTemplateColumns: `repeat(${gridSize}, ${cellPx}px)`,
      gap: "3px",
    });
    cells.forEach((on) => {
      const cell = el("span");
      style(cell, {
        width: `${cellPx}px`,
        height: `${cellPx}px`,
        borderRadius: "4px",
        background: on ? "#f97316" : "#334155",
        display: "block",
      });
      grid.appendChild(cell);
    });
    return grid;
  };

  const randomPattern = (): boolean[] => {
    const cells = Array<boolean>(gridSize * gridSize).fill(false);
    ctx.rng.sample(cells.map((_, i) => i), filled).forEach((i) => (cells[i] = true));
    return cells;
  };
  const mutate = (cells: boolean[]): boolean[] => {
    const copy = [...cells];
    const flips = ctx.difficulty === 3 ? 1 : ctx.rng.int(1, 2);
    for (let k = 0; k < flips; k += 1) {
      const i = ctx.rng.int(0, copy.length - 1);
      copy[i] = !copy[i];
    }
    if (copy.join() === cells.join()) copy[0] = !copy[0];
    return copy;
  };

  let round = 0;
  let correct = 0;
  let score = 0;
  let shownAt = 0;
  let locked = true;
  let timer = 0;

  function answer(ok: boolean | null) {
    if (locked) return;
    locked = true;
    window.clearTimeout(timer);
    if (ok) {
      correct += 1;
      score += Math.max(4, rtPoints(performance.now() - shownAt));
      setFeedback(feedback, "Đúng mẫu!", "good");
    } else {
      setFeedback(feedback, ok === null ? "Hết giờ!" : "Mẫu đó khác mẫu đích.", "bad");
    }
    round += 1;
    bag.timeout(next, 650);
  }

  function next() {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({ score, maxScore: rounds * 10, correct, total: rounds, message: `Tìm đúng ${correct}/${rounds} mẫu.` });
      return;
    }
    const target = randomPattern();
    targetBox.replaceChildren(renderPattern(target, 30));
    const options = ctx.rng.shuffle([
      { cells: target, ok: true },
      ...Array.from({ length: optionCount - 1 }, () => ({ cells: mutate(target), ok: false })),
    ]);
    controls.replaceChildren();
    options.forEach((option, i) => {
      const b = button("", "btn choice-btn", () => answer(option.ok));
      b.setAttribute("aria-label", `Mẫu lựa chọn ${i + 1}`);
      if (i === 0) b.dataset.testid = "primary-action";
      style(b, { display: "flex", justifyContent: "center", padding: "0.7rem" });
      b.appendChild(renderPattern(option.cells, 18));
      controls.appendChild(b);
    });
    shownAt = performance.now();
    locked = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Mẫu ${round + 1}/${rounds} · Đúng ${correct}`);
    timer = bag.timeout(() => answer(null), [6000, 5000, 4200][ctx.difficulty - 1]);
  }
  next();
  return { dispose: () => bag.dispose() };
};

const auditoryReaction: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const trials = [12, 16, 20][ctx.difficulty - 1];
  const targetFreq = 880;
  const distractorFreq = [440, 660, 784][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    "Nghe các tiếng bíp: chỉ bấm nút khi nghe tiếng CAO (đích). Tiếng thấp hơn là tiếng nhiễu — đừng bấm!",
  );
  const startBtn = button("▶ Bắt đầu nghe", "btn btn-primary btn-large");
  startBtn.dataset.testid = "primary-action";
  const pressBtn = button("BẤM KHI NGHE TIẾNG CAO", "btn btn-large");
  style(pressBtn, { width: "100%", minHeight: "130px", fontSize: "1.2rem" });
  pressBtn.hidden = true;
  stage.replaceChildren(startBtn, pressBtn);
  controls.remove();

  let trial = 0;
  let hits = 0;
  let targets = 0;
  let falseAlarms = 0;
  let score = 0;
  let awaiting: "target" | "distractor" | null = null;
  let toneAt = 0;
  let started = false;

  const schedule = () => {
    if (bag.isDisposed) return;
    if (trial >= trials) {
      pressBtn.disabled = true;
      const maxScore = Math.max(10, targets * 10);
      finish({
        score: Math.max(0, Math.min(maxScore, score - falseAlarms * 5)),
        maxScore,
        correct: hits,
        total: targets,
        message: `Bắt đúng ${hits}/${targets} tiếng đích, bấm nhầm ${falseAlarms} lần.`,
        details: { falseAlarms },
      });
      return;
    }
    trial += 1;
    ctx.setProgress(trial, trials);
    ctx.setStatus(`Tiếng ${trial}/${trials} · Đúng ${hits} · Nhầm ${falseAlarms}`);
    const isTarget = ctx.rng.bool(0.45);
    bag.timeout(() => {
      if (bag.isDisposed) return;
      awaiting = isTarget ? "target" : "distractor";
      toneAt = performance.now();
      if (isTarget) targets += 1;
      void ctx.audio.tone(isTarget ? targetFreq : distractorFreq, 0.28, { gain: 0.45 });
      if (ctx.difficulty === 3 && ctx.rng.bool(0.35)) void ctx.audio.noise(0.18, 0.08);
      // Cửa sổ phản ứng 950ms rồi sang tiếng tiếp theo.
      bag.timeout(() => {
        if (awaiting === "target") setFeedback(feedback, "Bỏ lỡ một tiếng đích.", "bad");
        awaiting = null;
        bag.timeout(schedule, ctx.rng.float(250, 700));
      }, 950);
    }, ctx.rng.float(650, 1500));
  };

  bag.listen(startBtn, "click", () => {
    if (started) return;
    started = true;
    startBtn.hidden = true;
    pressBtn.hidden = false;
    pressBtn.dataset.testid = "primary-action";
    void ctx.audio.ensure().then(() => schedule());
  });

  bag.listen(pressBtn, "click", () => {
    if (!started) return;
    if (awaiting === "target") {
      const ms = performance.now() - toneAt;
      hits += 1;
      score += Math.max(4, rtPoints(ms));
      awaiting = null;
      setFeedback(feedback, `Đúng tiếng đích! ${Math.round(ms)}ms`, "good");
    } else {
      falseAlarms += 1;
      awaiting = null;
      setFeedback(feedback, "Bấm nhầm — đó không phải tiếng đích.", "bad");
    }
  });
  ctx.setProgress(0, trials);
  ctx.setStatus("Bấm nút bắt đầu để bật âm thanh");
  return { dispose: () => bag.dispose() };
};

const anticipationTiming: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const rounds = [6, 8, 10][ctx.difficulty - 1];
  const baseSpeed = [300, 430, 580][ctx.difficulty - 1];
  const accel = [0, 60, 170][ctx.difficulty - 1];
  const zoneHalf = [64, 48, 36][ctx.difficulty - 1];
  const { stage, controls, feedback } = shell(
    root,
    ctx.difficulty === 3
      ? "Vùng đích chỉ hiện thoáng qua lúc đầu rồi biến mất — hãy dừng viên bi đúng vị trí bạn nhớ!"
      : "Viên bi lăn về phía vùng xanh. Bấm DỪNG khi bi nằm trong vùng đích!",
  );
  const canvasStage = new CanvasStage(stage, 800, 300);
  bag.add(() => canvasStage.dispose());
  const stopBtn = button("⏹ DỪNG", "btn btn-primary btn-large");
  stopBtn.dataset.testid = "primary-action";
  style(stopBtn, { width: "100%", fontSize: "1.3rem" });
  controls.replaceChildren(stopBtn);

  let round = 0;
  let score = 0;
  let hits = 0;
  let x = 40;
  let speed = baseSpeed;
  let zoneCenter = 620;
  let running = false;
  let bornAt = 0;

  const startRound = () => {
    if (bag.isDisposed) return;
    if (round >= rounds) {
      finish({
        score,
        maxScore: rounds * 10,
        correct: hits,
        total: rounds,
        message: `Dừng trúng vùng đích ${hits}/${rounds} lần.`,
      });
      return;
    }
    x = 40;
    speed = baseSpeed * ctx.rng.float(0.9, 1.15);
    zoneCenter = ctx.rng.float(480, 720);
    bornAt = performance.now();
    running = true;
    stopBtn.disabled = false;
    ctx.setProgress(round + 1, rounds);
    ctx.setStatus(`Lượt ${round + 1}/${rounds} · Trúng ${hits}`);
  };

  const settle = (stoppedX: number | null) => {
    if (!running) return;
    running = false;
    stopBtn.disabled = true;
    if (stoppedX === null) {
      setFeedback(feedback, "Bi đã lăn qua mất rồi!", "bad");
    } else {
      const err = Math.abs(stoppedX - zoneCenter);
      const pts = err <= zoneHalf ? Math.max(6, 10 - Math.floor(err / (zoneHalf / 4))) : err <= zoneHalf * 2 ? 3 : 0;
      if (err <= zoneHalf) hits += 1;
      score += pts;
      setFeedback(
        feedback,
        err <= zoneHalf ? `Trúng vùng đích! Lệch ${Math.round(err)}px · +${pts} điểm` : `Lệch ${Math.round(err)}px · +${pts} điểm`,
        pts >= 6 ? "good" : "bad",
      );
    }
    round += 1;
    bag.timeout(startRound, 900);
  };

  bag.listen(stopBtn, "click", () => settle(x));

  canvasStage.onDraw((dt) => {
    const c = canvasStage.ctx;
    canvasStage.clear();
    const trackY = 170;
    // đường lăn
    c.fillStyle = "#1e293b";
    c.fillRect(30, trackY + 26, canvasStage.width - 60, 8);
    const showZone = ctx.difficulty < 3 || performance.now() - bornAt < 900 || !running;
    if (showZone) {
      c.fillStyle = "rgba(34,197,94,0.35)";
      c.fillRect(zoneCenter - zoneHalf, trackY - 70, zoneHalf * 2, 140);
      c.strokeStyle = "#22c55e";
      c.lineWidth = 3;
      c.strokeRect(zoneCenter - zoneHalf, trackY - 70, zoneHalf * 2, 140);
      c.fillStyle = "#bbf7d0";
      c.font = "700 20px system-ui";
      c.textAlign = "center";
      c.fillText("ĐÍCH", zoneCenter, trackY - 82);
    }
    if (running && dt > 0) {
      speed += accel * dt;
      x += speed * dt;
      if (x > canvasStage.width - 30) settle(null);
    }
    c.beginPath();
    c.fillStyle = "#f97316";
    c.arc(x, trackY, 26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff7ed";
    c.font = "700 24px system-ui";
    c.textAlign = "center";
    c.fillText("●", x, trackY + 8);
  });
  canvasStage.startLoop();
  startRound();
  return { dispose: () => bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "simple-reaction": simpleReaction,
  "choice-reaction": choiceReaction,
  "symboldigit": symbolDigit,
  "same-or-different": sameOrDifferent,
  "rapid-naming": rapidNaming,
  "target-tapping": targetTapping,
  "meteor-sorting": meteorSorting,
  "typing-sprint": typingSprint,
  "number-comparison": numberComparison,
  "pattern-match-sprint": patternMatchSprint,
  "auditory-reaction": auditoryReaction,
  "anticipation-timing": anticipationTiming,
};

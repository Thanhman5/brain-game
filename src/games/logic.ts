import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import { choiceRoundsGame, sortingGame, type ChoiceRound } from "../shell/engines";
import type { MiniGameContext, MiniGameFactory, MiniGameInstance } from "../shell/types";

type Rng = MiniGameContext["rng"];

function options(rng: Rng, correct: string, wrong: string[]): ChoiceRound["options"] {
  const unique = [...new Set(wrong)].filter((item) => item !== correct).slice(0, 3);
  return rng.shuffle([
    { label: correct, correct: true },
    ...unique.map((label) => ({ label, correct: false })),
  ]);
}

function visualText(text: string, size = "1.35rem"): HTMLDivElement {
  const node = el("div", "game-visual", text);
  node.style.whiteSpace = "pre-wrap";
  node.style.fontSize = size;
  node.style.lineHeight = "1.55";
  node.style.textAlign = "center";
  return node;
}

/* #49 Matrix Pattern ---------------------------------------------------- */
function matrixPattern(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const shapes = ["●", "▲", "■", "◆"];
  const rounds: ChoiceRound[] = [];
  for (let round = 0; round < 6; round += 1) {
    const shapeOffset = ctx.rng.int(0, 2);
    const countOffset = ctx.rng.int(0, 2);
    const cell = (row: number, col: number) => {
      const shapeIndex =
        ctx.difficulty === 1
          ? (row + col + shapeOffset) % 3
          : ctx.difficulty === 2
            ? (row + shapeOffset) % 3
            : (row * 2 + col + shapeOffset) % 4;
      const count =
        ctx.difficulty === 1 ? 1 : ((row + col + countOffset) % 3) + 1;
      return shapes[shapeIndex].repeat(count);
    };
    const grid: string[] = [];
    for (let row = 0; row < 3; row += 1) {
      const cells: string[] = [];
      for (let col = 0; col < 3; col += 1) {
        cells.push(row === 2 && col === 2 ? "?" : cell(row, col));
      }
      grid.push(cells.join("   "));
    }
    const correct = cell(2, 2);
    const wrong = [
      cell(2, 1),
      cell(1, 2),
      shapes[(shapes.indexOf(correct[0]) + 1) % shapes.length].repeat(correct.length),
      correct[0].repeat(correct.length === 3 ? 1 : correct.length + 1),
    ];
    rounds.push({
      prompt: "Chọn mảnh còn thiếu để hoàn thiện ma trận 3×3.",
      visual: visualText(grid.join("\n"), "1.7rem"),
      options: options(ctx.rng, correct, wrong),
      explanation:
        ctx.difficulty === 1
          ? "Hình thay đổi đều theo hàng và cột."
          : "Cả hình dạng lẫn số lượng đều đi theo quy luật hàng/cột.",
    });
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #50 Sequence Next ----------------------------------------------------- */
function sequenceNext(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: ChoiceRound[] = [];
  const arrows = ["↑", "→", "↓", "←"];
  for (let round = 0; round < 6; round += 1) {
    const kind = (round + ctx.rng.int(0, 2)) % 3;
    if (kind === 0) {
      const start = ctx.rng.int(0, 3);
      const step = ctx.difficulty === 3 ? ctx.rng.pick([1, 3]) : 1;
      const seq = Array.from({ length: 5 }, (_, i) => arrows[(start + i * step) % 4]);
      const correct = arrows[(start + 5 * step) % 4];
      rounds.push({
        prompt: "Mũi tên tiếp theo quay về hướng nào?",
        visual: visualText(`${seq.join("  ")}  ?`, "2rem"),
        options: options(ctx.rng, correct, arrows.filter((a) => a !== correct)),
        explanation: step === 1 ? "Mũi tên quay 90° theo chiều kim đồng hồ." : "Mũi tên quay 90° ngược chiều kim đồng hồ.",
      });
    } else if (kind === 1) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
      const start = ctx.rng.int(0, 8);
      const step = ctx.difficulty + 1;
      const seq = Array.from({ length: 5 }, (_, i) => alphabet[start + i * step]);
      const correct = alphabet[start + 5 * step];
      rounds.push({
        prompt: "Chữ cái tiếp theo là gì?",
        visual: visualText(`${seq.join(" · ")} · ?`, "1.8rem"),
        options: options(ctx.rng, correct, [
          alphabet[start + 5 * step - 1],
          alphabet[start + 5 * step + 1],
          alphabet[start + 5 * step + step],
        ]),
        explanation: `Mỗi bước tiến ${step} chữ cái trong bảng chữ cái.`,
      });
    } else {
      const symbols = ["○", "△", "□", "◇"];
      const a = ctx.rng.int(0, 3);
      const b = (a + ctx.rng.int(1, 3)) % 4;
      const length = ctx.difficulty === 1 ? 6 : 7;
      const seq = Array.from({ length }, (_, i) =>
        ctx.difficulty === 3
          ? symbols[(a + Math.floor(i / 2) + (i % 2) * (b - a + 4)) % 4]
          : symbols[i % 2 === 0 ? a : b],
      );
      const nextIndex = length;
      const correct =
        ctx.difficulty === 3
          ? symbols[(a + Math.floor(nextIndex / 2) + (nextIndex % 2) * (b - a + 4)) % 4]
          : symbols[nextIndex % 2 === 0 ? a : b];
      rounds.push({
        prompt: "Ký hiệu tiếp theo trong dãy xen kẽ là gì?",
        visual: visualText(`${seq.join("  ")}  ?`, "1.8rem"),
        options: options(ctx.rng, correct, symbols.filter((s) => s !== correct)),
        explanation:
          ctx.difficulty === 3
            ? "Hai dãy con xen kẽ, mỗi dãy con tự dịch chuyển một hình."
            : "Hai ký hiệu luân phiên nhau.",
      });
    }
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #51 Analogy ----------------------------------------------------------- */
function analogy(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  type Item = [string, string, string, string, string[], string];
  const easy: Item[] = [
    ["Chim", "cánh", "Cá", "vây", ["đuôi", "mỏ", "vảy"], "Bộ phận giúp di chuyển."],
    ["Sách", "trang", "Nhà", "phòng", ["mái", "cửa", "tường"], "Cái lớn gồm nhiều đơn vị bên trong."],
    ["Bác sĩ", "bệnh viện", "Giáo viên", "trường học", ["sách", "học sinh", "bảng"], "Người và nơi làm việc."],
    ["Nóng", "lạnh", "Ngày", "đêm", ["sáng", "chiều", "tuần"], "Cặp trái nghĩa."],
    ["Bánh xe", "xe đạp", "Cánh quạt", "quạt điện", ["điện", "gió", "nút bấm"], "Bộ phận của một vật."],
    ["Mắt", "nhìn", "Tai", "nghe", ["nói", "ngửi", "chạm"], "Giác quan và chức năng."],
  ];
  const medium: Item[] = [
    ["Hạt giống", "cây", "Trứng", "gà con", ["ổ", "lông", "cánh"], "Giai đoạn đầu phát triển thành sinh vật."],
    ["Bản đồ", "địa hình", "Thực đơn", "món ăn", ["nhà hàng", "bàn", "đầu bếp"], "Bản trình bày đại diện cho thứ thật."],
    ["Kéo", "cắt", "Bút", "viết", ["giấy", "mực", "vẽ tranh"], "Công cụ và hành động chính."],
    ["Thư viện", "sách", "Bảo tàng", "hiện vật", ["khách", "vé", "phòng"], "Nơi lưu giữ và trưng bày."],
    ["Mưa", "ướt", "Lửa", "nóng", ["khói", "tro", "sáng"], "Nguyên nhân và hệ quả trực tiếp."],
    ["Chìa khóa", "ổ khóa", "Mật khẩu", "tài khoản", ["máy tính", "người dùng", "mạng"], "Thứ dùng để mở quyền truy cập."],
  ];
  const hard: Item[] = [
    ["Bản nháp", "bản cuối", "Phác thảo", "tranh hoàn chỉnh", ["màu", "khung", "họa sĩ"], "Bản sơ bộ trước sản phẩm hoàn thiện."],
    ["Giả thuyết", "thí nghiệm", "Bản vẽ", "thi công", ["kỹ sư", "vật liệu", "nhà"], "Ý tưởng được kiểm chứng bằng hành động thực tế."],
    ["Từ điển", "nghĩa của từ", "Bản đồ sao", "vị trí các sao", ["kính thiên văn", "bầu trời", "đêm"], "Tài liệu tra cứu thông tin."],
    ["Nhiệt kế", "nhiệt độ", "Đồng hồ đo áp suất", "áp suất", ["khí", "ống", "kim"], "Dụng cụ đo một đại lượng."],
    ["Lời hứa", "niềm tin", "Hợp đồng", "cam kết pháp lý", ["chữ ký", "giấy", "tòa án"], "Cam kết tạo ra hệ quả ràng buộc."],
    ["Hạt nhân", "nguyên tử", "Trung tâm", "vòng tròn", ["bán kính", "chu vi", "đường kính"], "Phần nằm ở giữa cấu trúc."],
  ];
  const bank = ctx.difficulty === 1 ? easy : ctx.difficulty === 2 ? medium : hard;
  const rounds = ctx.rng.sample(bank, Math.min(6, bank.length)).map(([a, b, c, correct, wrong, why]) => ({
    prompt: `${a} liên hệ với ${b} như ${c} liên hệ với…`,
    options: options(ctx.rng, correct, wrong),
    explanation: why,
  }));
  return choiceRoundsGame(root, ctx, rounds);
}

/* #52 Syllogism --------------------------------------------------------- */
function syllogism(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const groups: Array<[string, string, string]> = [
    ["mèo", "động vật có vú", "động vật"],
    ["hình vuông", "hình chữ nhật", "hình tứ giác"],
    ["cây thông", "cây lá kim", "thực vật"],
    ["xe buýt", "phương tiện công cộng", "phương tiện giao thông"],
    ["số nguyên tố chẵn", "số chẵn", "số nguyên"],
  ];
  const rounds: ChoiceRound[] = [];
  for (let round = 0; round < 6; round += 1) {
    const [a, b, c] = groups[(round + ctx.rng.int(0, groups.length - 1)) % groups.length];
    const kind = (round + ctx.difficulty) % 3;
    if (kind === 0) {
      rounds.push({
        prompt: "Kết luận nào chắc chắn đúng?",
        visual: visualText(`Mọi ${a} đều là ${b}.\nMọi ${b} đều là ${c}.`),
        options: options(ctx.rng, `Mọi ${a} đều là ${c}.`, [
          `Mọi ${c} đều là ${a}.`,
          `Không ${a} nào là ${c}.`,
          `Một số ${b} không phải ${c}.`,
        ]),
        explanation: "Quan hệ bao hàm có tính bắc cầu.",
      });
    } else if (kind === 1) {
      rounds.push({
        prompt: "Kết luận nào chắc chắn đúng?",
        visual: visualText(
          `Mọi ${a} đều là ${b}.\nMột vật X không phải là ${b}.${ctx.difficulty === 3 ? `\nMọi ${b} đều là ${c}.` : ""}`,
        ),
        options: options(ctx.rng, `X không phải là ${a}.`, [
          `X là ${a}.`,
          `X chắc chắn là ${c}.`,
          `Mọi ${b} đều là ${a}.`,
        ]),
        explanation: "Nếu X là nhóm nhỏ thì X phải thuộc nhóm lớn; X không thuộc nhóm lớn nên không thuộc nhóm nhỏ.",
      });
    } else {
      rounds.push({
        prompt: "Kết luận nào chắc chắn đúng?",
        visual: visualText(`Một số ${b} là ${a}.\nMọi ${a} đều là ${c}.`),
        options: options(ctx.rng, `Một số ${b} là ${c}.`, [
          `Mọi ${b} đều là ${c}.`,
          `Mọi ${c} đều là ${b}.`,
          `Không ${b} nào là ${c}.`,
        ]),
        explanation: "Phần giao nhau với nhóm nhỏ cũng nằm trong nhóm lớn nhất.",
      });
    }
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #53 Logic Grid -------------------------------------------------------- */
function logicGrid(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const names = ["An", "Bình", "Chi", "Dũng"].slice(0, ctx.difficulty + 2);
  const colors = ["đỏ", "xanh", "vàng", "tím"].slice(0, names.length);
  const assignment = ctx.rng.shuffle(colors);
  const clues: string[] = [];
  // Direct + negative clues that jointly determine the assignment.
  clues.push(`${names[0]} chọn màu ${assignment[0]}.`);
  for (let i = 1; i < names.length - 1; i += 1) {
    const wrong = colors.find((color) => color !== assignment[i] && color !== assignment[0]);
    clues.push(`${names[i]} không chọn màu ${wrong}.`);
    clues.push(`${names[i]} chọn màu ${assignment[i]}.`);
  }
  if (ctx.difficulty === 3) {
    clues.push(`Màu của ${names[names.length - 1]} là màu còn lại sau khi loại trừ ba màu kia.`);
  } else {
    clues.push(`${names[names.length - 1]} không chọn màu ${assignment[0]}.`);
  }

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox("Dùng manh mối để ghép mỗi người với đúng một màu. Mỗi màu chỉ dùng một lần."));
  wrap.appendChild(visualText(clues.map((clue) => `• ${clue}`).join("\n"), "1.05rem"));
  const selects: HTMLSelectElement[] = [];
  names.forEach((name) => {
    const row = el("label", "input-row");
    row.appendChild(el("span", "", name));
    const select = el("select", "text-input");
    select.setAttribute("aria-label", `Màu của ${name}`);
    select.appendChild(new Option("— chọn màu —", ""));
    colors.forEach((color) => select.appendChild(new Option(color, color)));
    selects.push(select);
    row.appendChild(select);
    wrap.appendChild(row);
  });
  const feedback = feedbackBox();
  let finished = false;
  const submit = button("Kiểm tra bảng ghép", "btn btn-primary", () => {
    if (finished) return;
    const chosen = selects.map((select) => select.value);
    if (chosen.some((value) => !value) || new Set(chosen).size !== chosen.length) {
      setFeedback(feedback, "Hãy chọn đủ và không trùng màu cho mỗi người.", "info");
      return;
    }
    finished = true;
    const correct = chosen.filter((value, i) => value === assignment[i]).length;
    selects.forEach((select, i) => {
      select.disabled = true;
      select.classList.add(chosen[i] === assignment[i] ? "is-correct" : "is-wrong");
    });
    ctx.setProgress(correct, names.length);
    ctx.audio.feedback(correct === names.length ? "good" : "bad");
    setFeedback(
      feedback,
      `Đáp án: ${names.map((name, i) => `${name}–${assignment[i]}`).join(", ")}.`,
      correct === names.length ? "good" : "bad",
    );
    bag.timeout(() => {
      ctx.finish({
        score: correct * 10,
        maxScore: names.length * 10,
        correct,
        total: names.length,
        message: `Ghép đúng ${correct}/${names.length} người.`,
      });
    }, 1300);
  });
  submit.dataset.testid = "primary-action";
  wrap.append(submit, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, names.length);
  ctx.setStatus("Đọc manh mối rồi ghép màu cho từng người.");
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

/* #54 Code Breaker ------------------------------------------------------ */
function codeBreaker(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const length = ctx.difficulty + 2;
  const maxAttempts = ctx.difficulty === 1 ? 8 : ctx.difficulty === 2 ? 10 : 12;
  const digits = "0123456789".split("");
  const code =
    ctx.difficulty === 3
      ? Array.from({ length }, () => ctx.rng.pick(digits)).join("")
      : ctx.rng.sample(digits, length).join("");
  let attempts = 0;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox(
      `Đoán mã ${length} chữ số${ctx.difficulty === 3 ? " (có thể lặp)" : " (không lặp)"}. Sau mỗi lần đoán bạn biết số chữ số đúng vị trí và số chữ số đúng nhưng sai vị trí.`,
    ),
  );
  const history = el("div", "game-visual");
  history.style.whiteSpace = "pre-wrap";
  history.textContent = "Chưa có lần đoán nào.";
  const feedback = feedbackBox();
  const form = el("form", "input-row");
  const input = el("input", "text-input");
  input.inputMode = "numeric";
  input.maxLength = length;
  input.placeholder = `Nhập ${length} chữ số`;
  input.setAttribute("aria-label", "Mã dự đoán");
  const submit = button("Đoán mã", "btn btn-primary");
  submit.type = "submit";
  submit.dataset.testid = "primary-action";
  form.append(input, submit);
  const lines: string[] = [];

  const end = (won: boolean) => {
    if (finished) return;
    finished = true;
    input.disabled = true;
    submit.disabled = true;
    const score = won ? Math.max(20, 100 - (attempts - 1) * 10) : 0;
    bag.timeout(() => {
      ctx.finish({
        score,
        maxScore: 100,
        correct: won ? 1 : 0,
        total: 1,
        message: won ? `Phá mã sau ${attempts} lần đoán.` : `Hết lượt. Mã đúng là ${code}.`,
        details: { attempts },
      });
    }, 1000);
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (finished) return;
    const guess = input.value.trim();
    if (!new RegExp(`^\\d{${length}}$`).test(guess)) {
      setFeedback(feedback, `Hãy nhập đúng ${length} chữ số.`, "info");
      return;
    }
    attempts += 1;
    let exact = 0;
    const codeRest: Record<string, number> = {};
    const guessRest: Record<string, number> = {};
    for (let i = 0; i < length; i += 1) {
      if (guess[i] === code[i]) exact += 1;
      else {
        codeRest[code[i]] = (codeRest[code[i]] ?? 0) + 1;
        guessRest[guess[i]] = (guessRest[guess[i]] ?? 0) + 1;
      }
    }
    let misplaced = 0;
    Object.entries(guessRest).forEach(([digit, count]) => {
      misplaced += Math.min(count, codeRest[digit] ?? 0);
    });
    lines.push(`${guess} → đúng vị trí: ${exact}, đúng số sai vị trí: ${misplaced}`);
    history.textContent = lines.join("\n");
    input.value = "";
    ctx.setProgress(attempts, maxAttempts);
    ctx.setStatus(`Đã đoán ${attempts}/${maxAttempts} lần.`);
    if (guess === code) {
      ctx.audio.feedback("good");
      setFeedback(feedback, "Chính xác! Bạn đã phá được mã.", "good");
      end(true);
    } else if (attempts >= maxAttempts) {
      ctx.audio.feedback("bad");
      setFeedback(feedback, `Hết lượt đoán. Mã đúng là ${code}.`, "bad");
      end(false);
    } else {
      ctx.audio.feedback("bad");
      setFeedback(feedback, `Còn ${maxAttempts - attempts} lần đoán.`, "info");
      input.focus();
    }
  });

  wrap.append(history, form, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, maxAttempts);
  ctx.setStatus(`Bạn có ${maxAttempts} lần đoán.`);
  bag.timeout(() => input.focus(), 30);
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

/* #55 Venn Sorting ------------------------------------------------------ */
function vennSorting(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  if (ctx.difficulty === 1) {
    const items = ctx.rng.sample([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15], 8).map((n) => ({
      label: String(n),
      bin: n % 2 === 0 ? 0 : 1,
    }));
    return sortingGame(root, ctx, {
      prompt: "Chọn một số, rồi đặt vào nhóm chẵn hoặc lẻ.",
      bins: ["Số chẵn", "Số lẻ"],
      items,
    });
  }
  const bins = ["Chỉ chia hết cho 2", "Chỉ chia hết cho 3", "Chia hết cho cả 2 và 3", "Không chia hết cho 2 hoặc 3"];
  const pool = ctx.difficulty === 2
    ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 18, 25]
    : [22, 27, 34, 35, 36, 39, 40, 42, 45, 49, 50, 54, 55, 60];
  const items = ctx.rng.sample(pool, ctx.difficulty === 2 ? 10 : 12).map((n) => ({
    label: String(n),
    bin: n % 2 === 0 && n % 3 === 0 ? 2 : n % 2 === 0 ? 0 : n % 3 === 0 ? 1 : 3,
  }));
  return sortingGame(root, ctx, {
    prompt: "Đặt mỗi số vào đúng vùng Venn: chia hết cho 2, cho 3, cả hai, hoặc không số nào.",
    bins,
    items,
  });
}

/* #56 Cause and Effect -------------------------------------------------- */
function causeAndEffect(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: ChoiceRound[] = [];
  for (let round = 0; round < 6; round += 1) {
    const kind = round % 3;
    if (kind === 0) {
      const gears = ctx.difficulty === 1 ? ctx.rng.int(2, 3) : ctx.rng.int(3, 6);
      const firstClockwise = ctx.rng.bool();
      const lastClockwise = gears % 2 === 1 ? firstClockwise : !firstClockwise;
      rounds.push({
        prompt: "Bánh răng cuối quay theo chiều nào?",
        visual: visualText(
          `${Array.from({ length: gears }, () => "⚙").join("—")}\nBánh đầu quay ${firstClockwise ? "theo chiều kim đồng hồ ↻" : "ngược chiều kim đồng hồ ↺"}.`,
          "1.5rem",
        ),
        options: options(ctx.rng, lastClockwise ? "Theo chiều kim đồng hồ ↻" : "Ngược chiều kim đồng hồ ↺", [
          lastClockwise ? "Ngược chiều kim đồng hồ ↺" : "Theo chiều kim đồng hồ ↻",
          "Không quay",
        ]),
        explanation: "Hai bánh răng ăn khớp luôn quay ngược chiều nhau.",
      });
    } else if (kind === 1) {
      const leftMass = ctx.rng.int(2, 4 + ctx.difficulty * 2);
      const leftArm = ctx.rng.int(1, 3);
      const rightMass = ctx.rng.int(2, 4 + ctx.difficulty * 2);
      const rightArm = ctx.rng.int(1, 3);
      const leftTorque = leftMass * leftArm;
      const rightTorque = rightMass * rightArm;
      const correct = leftTorque === rightTorque ? "Cân bằng" : leftTorque > rightTorque ? "Bên trái hạ xuống" : "Bên phải hạ xuống";
      rounds.push({
        prompt: "Đòn bẩy sẽ nghiêng về phía nào?",
        visual: visualText(
          `Trái: ${leftMass} kg, cách điểm tựa ${leftArm} m\n▲ điểm tựa ở giữa\nPhải: ${rightMass} kg, cách điểm tựa ${rightArm} m`,
        ),
        options: options(ctx.rng, correct, ["Bên trái hạ xuống", "Bên phải hạ xuống", "Cân bằng"]),
        explanation: `So sánh mô-men: trái ${leftMass}×${leftArm}=${leftTorque}, phải ${rightMass}×${rightArm}=${rightTorque}.`,
      });
    } else {
      const switches = ctx.difficulty + 1;
      const states = Array.from({ length: switches }, () => ctx.rng.bool());
      const parallel = ctx.rng.bool();
      const on = parallel ? states.some(Boolean) : states.every(Boolean);
      rounds.push({
        prompt: "Đèn có sáng không?",
        visual: visualText(
          `Mạch ${parallel ? "song song" : "nối tiếp"} gồm ${switches} công tắc:\n${states.map((s, i) => `${String.fromCharCode(65 + i)}: ${s ? "ĐÓNG" : "MỞ"}`).join(" · ")}`,
        ),
        options: options(ctx.rng, on ? "Đèn sáng" : "Đèn tắt", [on ? "Đèn tắt" : "Đèn sáng"]),
        explanation: parallel
          ? "Mạch song song chỉ cần một nhánh đóng là có dòng điện."
          : "Mạch nối tiếp cần mọi công tắc cùng đóng.",
      });
    }
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #57 Binary Puzzle ----------------------------------------------------- */
function binaryPuzzle(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const size = ctx.difficulty === 1 ? 4 : 6;
  // Generate a genuinely valid solution by backtracking: balanced rows,
  // no three equal neighbours, unique rows/columns.
  const candidates: number[][] = [];
  for (let mask = 0; mask < 1 << size; mask += 1) {
    const row = Array.from({ length: size }, (_, i) => (mask >> i) & 1);
    if (
      row.filter(Boolean).length === size / 2 &&
      !row.some((value, i) => i >= 2 && value === row[i - 1] && value === row[i - 2])
    ) {
      candidates.push(row);
    }
  }
  const solution: number[][] = [];
  const buildSolution = (): boolean => {
    if (solution.length === size) {
      const cols = Array.from({ length: size }, (_, c) => solution.map((row) => row[c]).join(","));
      return new Set(cols).size === size;
    }
    for (const row of ctx.rng.shuffle(candidates)) {
      if (solution.some((existing) => existing.join(",") === row.join(","))) continue;
      let ok = true;
      for (let c = 0; c < size && ok; c += 1) {
        const column = [...solution.map((existing) => existing[c]), row[c]];
        if (column.filter((value) => value === 1).length > size / 2) ok = false;
        if (column.filter((value) => value === 0).length > size / 2) ok = false;
        const n = column.length;
        if (n >= 3 && column[n - 1] === column[n - 2] && column[n - 1] === column[n - 3]) ok = false;
      }
      if (!ok) continue;
      solution.push(row);
      if (buildSolution()) return true;
      solution.pop();
    }
    return false;
  };
  buildSolution();
  const givenRatio = ctx.difficulty === 1 ? 0.5 : ctx.difficulty === 2 ? 0.38 : 0.3;
  const cells: Array<number | null> = solution.flat().map((value) => (ctx.rng.next() < givenRatio ? value : null));
  const givens = cells.map((value) => value !== null);
  let checks = 0;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox(
      `Điền 0/1 vào lưới ${size}×${size}: mỗi hàng/cột có số 0 bằng số 1, không có ba số giống nhau liên tiếp, các hàng và cột không trùng nhau. Bấm ô để đổi trống → 0 → 1.`,
    ),
  );
  const grid = el("div", "tile-grid");
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = `repeat(${size}, minmax(2.6rem, 3.4rem))`;
  grid.style.gap = "0.35rem";
  grid.style.justifyContent = "center";
  const buttons: HTMLButtonElement[] = [];
  cells.forEach((value, index) => {
    const node = button(value === null ? "·" : String(value), "btn tile-btn", () => {
      if (finished || givens[index]) return;
      cells[index] = cells[index] === null ? 0 : cells[index] === 0 ? 1 : null;
      node.textContent = cells[index] === null ? "·" : String(cells[index]);
      node.classList.remove("is-correct", "is-wrong");
      const filled = cells.filter((cell) => cell !== null).length;
      ctx.setProgress(filled, cells.length);
    });
    node.disabled = givens[index];
    if (index === cells.findIndex((_, i) => !givens[i])) node.dataset.testid = "primary-action";
    buttons.push(node);
    grid.appendChild(node);
  });
  const feedback = feedbackBox();
  const validLine = (line: Array<number | null>) =>
    line.every((v) => v !== null) &&
    line.filter((v) => v === 0).length === size / 2 &&
    !line.some((v, i) => i >= 2 && v === line[i - 1] && v === line[i - 2]);
  const check = button("Kiểm tra lưới", "btn btn-primary", () => {
    if (finished) return;
    checks += 1;
    const rows = Array.from({ length: size }, (_, r) => cells.slice(r * size, (r + 1) * size));
    const cols = Array.from({ length: size }, (_, c) => rows.map((row) => row[c]));
    const unique = (lines: Array<Array<number | null>>) =>
      new Set(lines.map((line) => line.join(","))).size === lines.length;
    const ok = rows.every(validLine) && cols.every(validLine) && unique(rows) && unique(cols);
    if (!ok) {
      ctx.audio.feedback("bad");
      setFeedback(
        feedback,
        cells.some((cell) => cell === null)
          ? "Lưới chưa điền đầy hoặc còn vi phạm luật. Kiểm tra số 0/1 mỗi hàng-cột và ba số giống nhau liên tiếp."
          : "Chưa hợp lệ: kiểm tra cân bằng 0/1, ba số liên tiếp và hàng/cột trùng nhau.",
        "bad",
      );
      return;
    }
    finished = true;
    buttons.forEach((node) => {
      node.disabled = true;
      node.classList.add("is-correct");
    });
    const score = Math.max(30, 100 - (checks - 1) * 15);
    ctx.audio.feedback("good");
    setFeedback(feedback, "Lưới hợp lệ với mọi luật!", "good");
    bag.timeout(() => {
      ctx.finish({
        score,
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Hoàn thành Binary Puzzle sau ${checks} lần kiểm tra.`,
        details: { checks },
      });
    }, 900);
  });
  wrap.append(grid, check, feedback);
  root.appendChild(wrap);
  ctx.setProgress(cells.filter((cell) => cell !== null).length, cells.length);
  ctx.setStatus("Bấm các ô trống để điền 0 hoặc 1.");
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

/* #58 Nonogram ---------------------------------------------------------- */
function nonogram(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const pictures: Record<number, string[]> = {
    1: ["01110", "11111", "11111", "01110", "00100"],
    2: [
      "0011000",
      "0111110",
      "1111111",
      "1101011",
      "1111111",
      "0100010",
      "1000001",
    ],
    3: [
      "0001100000",
      "0011110000",
      "0111111000",
      "1111111110",
      "1110011111",
      "1111111111",
      "0111111110",
      "0011111100",
      "0001111000",
      "0000110000",
    ],
  };
  const picture = pictures[ctx.difficulty];
  const size = picture.length;
  const solution = picture.flatMap((row) => row.split("").map(Number));
  const cluesFor = (line: number[]) => {
    const clues: number[] = [];
    let run = 0;
    line.forEach((value) => {
      if (value) run += 1;
      else if (run) {
        clues.push(run);
        run = 0;
      }
    });
    if (run) clues.push(run);
    return clues.length ? clues : [0];
  };
  const rowClues = picture.map((row) => cluesFor(row.split("").map(Number)));
  const colClues = Array.from({ length: size }, (_, c) =>
    cluesFor(picture.map((row) => Number(row[c]))),
  );
  // state: 0 unknown, 1 filled, 2 marked empty
  const state = new Array<number>(size * size).fill(0);
  let checks = 0;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(
    promptBox(
      `Tô các ô để khớp gợi ý hàng/cột. Số gợi ý cho độ dài từng đoạn ô tô liên tiếp. Bấm ô để đổi: trống → tô → đánh dấu ×.`,
    ),
  );
  const board = el("div", "tile-grid");
  board.style.display = "grid";
  board.style.gridTemplateColumns = `3.2rem repeat(${size}, minmax(1.7rem, 2.5rem))`;
  board.style.gap = "0.22rem";
  board.style.justifyContent = "center";
  board.style.alignItems = "center";
  board.appendChild(el("span", "", ""));
  colClues.forEach((clues) => {
    const node = el("span", "", clues.join("\n"));
    node.style.whiteSpace = "pre-line";
    node.style.textAlign = "center";
    node.style.fontSize = "0.8rem";
    board.appendChild(node);
  });
  const buttons: HTMLButtonElement[] = [];
  for (let r = 0; r < size; r += 1) {
    const clue = el("span", "", rowClues[r].join(" "));
    clue.style.textAlign = "right";
    clue.style.fontSize = "0.85rem";
    board.appendChild(clue);
    for (let c = 0; c < size; c += 1) {
      const index = r * size + c;
      const node = button("·", "btn tile-btn", () => {
        if (finished) return;
        state[index] = (state[index] + 1) % 3;
        node.textContent = state[index] === 1 ? "■" : state[index] === 2 ? "×" : "·";
        node.classList.toggle("is-selected", state[index] === 1);
        ctx.setProgress(state.filter((v) => v === 1).length, solution.filter(Boolean).length);
      });
      node.setAttribute("aria-label", `Ô hàng ${r + 1} cột ${c + 1}`);
      if (index === 0) node.dataset.testid = "primary-action";
      buttons.push(node);
      board.appendChild(node);
    }
  }
  const feedback = feedbackBox();
  const check = button("Kiểm tra hình", "btn btn-primary", () => {
    if (finished) return;
    checks += 1;
    const filled = state.map((value) => (value === 1 ? 1 : 0));
    const rowsOk = rowClues.every((clues, r) =>
      JSON.stringify(cluesFor(filled.slice(r * size, (r + 1) * size))) === JSON.stringify(clues),
    );
    const colsOk = colClues.every((clues, c) =>
      JSON.stringify(cluesFor(Array.from({ length: size }, (_, r) => filled[r * size + c]))) ===
      JSON.stringify(clues),
    );
    if (!rowsOk || !colsOk) {
      ctx.audio.feedback("bad");
      setFeedback(feedback, "Chưa khớp gợi ý. Hãy rà từng hàng/cột có đoạn tô dài hoặc ngắn hơn số gợi ý.", "bad");
      return;
    }
    finished = true;
    buttons.forEach((node, i) => {
      node.disabled = true;
      if (filled[i]) node.classList.add("is-correct");
    });
    const score = Math.max(30, 100 - (checks - 1) * 15);
    ctx.audio.feedback("good");
    setFeedback(feedback, "Hình đã khớp mọi gợi ý!", "good");
    bag.timeout(() => {
      ctx.finish({
        score,
        maxScore: 100,
        correct: 1,
        total: 1,
        message: `Hoàn thành Nonogram ${size}×${size} sau ${checks} lần kiểm tra.`,
        details: { checks },
      });
    }, 900);
  });
  wrap.append(board, check, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, solution.filter(Boolean).length);
  ctx.setStatus("Tô ô theo gợi ý ở đầu hàng và cột.");
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

/* #59 Logic Circuit ----------------------------------------------------- */
function logicCircuit(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const totalRounds = 5;
  let round = 0;
  let score = 0;
  let attempts = 0;

  type Gate = "AND" | "OR" | "XOR" | "NAND" | "NOR";
  const apply = (gate: Gate, a: boolean, b: boolean) =>
    gate === "AND" ? a && b : gate === "OR" ? a || b : gate === "XOR" ? a !== b : gate === "NAND" ? !(a && b) : !(a || b);

  const render = () => {
    if (bag.isDisposed) return;
    if (round >= totalRounds) {
      ctx.finish({
        score,
        maxScore: totalRounds * 20,
        correct: totalRounds,
        total: totalRounds,
        message: `Hoàn thành ${totalRounds} mạch logic.`,
        details: { attempts },
      });
      return;
    }
    const inputCount = ctx.difficulty + 2;
    const gates: Gate[] = ctx.difficulty === 1 ? ["AND", "OR"] : ["AND", "OR", "XOR", "NAND", "NOR"];
    const gate1 = ctx.rng.pick(gates);
    const gate2 = ctx.rng.pick(gates);
    const solution = Array.from({ length: inputCount }, () => ctx.rng.bool());
    const evaluate = (values: boolean[]) => {
      const first = apply(gate1, values[0], values[1]);
      return inputCount === 3 ? apply(gate2, first, values[2]) : apply(gate2, first, apply(gate1, values[2], values[3]));
    };
    const target = evaluate(solution);
    const values = [...solution];
    values[0] = !values[0];
    if (evaluate(values) === target) values[1] = !values[1];

    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Mạch ${round + 1}/${totalRounds} · Điểm ${score}`);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    const formula =
      inputCount === 3
        ? `(A ${gate1} B) ${gate2} C`
        : `(A ${gate1} B) ${gate2} (C ${gate1} D)`;
    wrap.appendChild(promptBox(`Bật/tắt các công tắc để đầu ra bằng ${target ? "1 (BẬT)" : "0 (TẮT)"}, rồi chốt mạch.`));
    wrap.appendChild(visualText(`Đầu ra = ${formula}`, "1.35rem"));
    const row = el("div", "bin-row");
    const switchButtons: HTMLButtonElement[] = [];
    values.forEach((value, i) => {
      const label = () => `${String.fromCharCode(65 + i)}: ${values[i] ? "1 BẬT" : "0 TẮT"}`;
      const node = button(label(), "btn choice-btn", () => {
        values[i] = !values[i];
        node.textContent = label();
        node.classList.toggle("is-selected", values[i]);
      });
      node.classList.toggle("is-selected", value);
      if (i === 0) node.dataset.testid = "primary-action";
      switchButtons.push(node);
      row.appendChild(node);
    });
    const feedback = feedbackBox();
    let locked = false;
    const submit = button("Chốt mạch", "btn btn-primary", () => {
      if (locked) return;
      attempts += 1;
      const output = evaluate(values);
      if (output !== target) {
        ctx.audio.feedback("bad");
        setFeedback(feedback, `Đầu ra hiện là ${output ? "1" : "0"}, chưa đúng mục tiêu. Hãy đổi công tắc và thử lại.`, "bad");
        return;
      }
      locked = true;
      score += 20;
      switchButtons.forEach((node) => (node.disabled = true));
      submit.disabled = true;
      ctx.audio.feedback("good");
      setFeedback(feedback, `Đúng! Đầu ra = ${target ? "1" : "0"}.`, "good");
      bag.timeout(() => {
        round += 1;
        render();
      }, 900);
    });
    wrap.append(row, submit, feedback);
    root.appendChild(wrap);
  };

  render();
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

/* #60 Sokoban Planning -------------------------------------------------- */
function sokoban(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bag = new DisposeBag();
  const maps = [
    [
      "########",
      "#      #",
      "# P B .#",
      "#      #",
      "#   #  #",
      "########",
    ],
    [
      "#########",
      "#       #",
      "# P B  .#",
      "#   B  .#",
      "#  ##   #",
      "#       #",
      "#########",
    ],
    [
      "##########",
      "#        #",
      "# P B   .#",
      "#   B   .#",
      "#   B   .#",
      "#  ##    #",
      "##########",
    ],
    [
      "###########",
      "#         #",
      "# P B    .#",
      "#   B  # .#",
      "#   B    .#",
      "#  ###    #",
      "#         #",
      "###########",
    ],
  ];
  const pars = [8, 18, 28, 40];
  const levelIndexes =
    ctx.difficulty === 1 ? [0, 1] : ctx.difficulty === 2 ? [1, 2] : [2, 3];
  let levelPos = 0;
  let totalMoves = 0;
  let totalScore = 0;
  let finished = false;

  interface State {
    player: { x: number; y: number };
    boxes: Array<{ x: number; y: number }>;
    moves: number;
  }

  const renderLevel = () => {
    if (bag.isDisposed || finished) return;
    if (levelPos >= levelIndexes.length) {
      finished = true;
      ctx.finish({
        score: totalScore,
        maxScore: levelIndexes.length * 50,
        correct: levelIndexes.length,
        total: levelIndexes.length,
        message: `Đẩy đủ hộp vào đích trong ${totalMoves} bước.`,
        details: { moves: totalMoves },
      });
      return;
    }
    const map = maps[levelIndexes[levelPos]];
    const height = map.length;
    const width = map[0].length;
    const walls = new Set<string>();
    const targets = new Set<string>();
    const initial: State = { player: { x: 1, y: 1 }, boxes: [], moves: 0 };
    map.forEach((row, y) => {
      row.split("").forEach((char, x) => {
        if (char === "#") walls.add(`${x},${y}`);
        if (char === ".") targets.add(`${x},${y}`);
        if (char === "P") initial.player = { x, y };
        if (char === "B") initial.boxes.push({ x, y });
      });
    });
    let state: State = structuredClone(initial);
    const history: State[] = [];

    ctx.setProgress(levelPos + 1, levelIndexes.length);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(
      promptBox(
        `Màn ${levelPos + 1}/${levelIndexes.length}: đẩy mọi hộp 📦 vào ô đích ◎. Dùng nút hướng hoặc phím mũi tên/WASD. Không kéo hộp được, hãy tránh đẩy vào góc.`,
      ),
    );
    const board = el("div", "tile-grid");
    board.style.display = "grid";
    board.style.gridTemplateColumns = `repeat(${width}, minmax(1.8rem, 2.6rem))`;
    board.style.gap = "0.18rem";
    board.style.justifyContent = "center";
    const feedback = feedbackBox();
    const cells: HTMLButtonElement[] = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const node = button("", "btn tile-btn");
        node.disabled = true;
        node.setAttribute("aria-hidden", "true");
        cells.push(node);
        board.appendChild(node);
      }
    }

    const draw = () => {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const node = cells[y * width + x];
          const key = `${x},${y}`;
          const isBox = state.boxes.some((box) => box.x === x && box.y === y);
          const isPlayer = state.player.x === x && state.player.y === y;
          node.textContent = walls.has(key)
            ? "█"
            : isPlayer
              ? "🧑"
              : isBox
                ? targets.has(key)
                  ? "✅"
                  : "📦"
                : targets.has(key)
                  ? "◎"
                  : "·";
          node.classList.toggle("is-correct", isBox && targets.has(key));
        }
      }
      const doneBoxes = state.boxes.filter((box) => targets.has(`${box.x},${box.y}`)).length;
      ctx.setStatus(
        `Màn ${levelPos + 1}/${levelIndexes.length} · Hộp đúng đích ${doneBoxes}/${state.boxes.length} · ${state.moves} bước`,
      );
    };

    const move = (dx: number, dy: number) => {
      if (finished) return;
      const next = { x: state.player.x + dx, y: state.player.y + dy };
      if (walls.has(`${next.x},${next.y}`)) return;
      const boxIndex = state.boxes.findIndex((box) => box.x === next.x && box.y === next.y);
      const nextBoxes = state.boxes.map((box) => ({ ...box }));
      if (boxIndex >= 0) {
        const beyond = { x: next.x + dx, y: next.y + dy };
        if (
          walls.has(`${beyond.x},${beyond.y}`) ||
          state.boxes.some((box) => box.x === beyond.x && box.y === beyond.y)
        ) {
          setFeedback(feedback, "Hộp bị chặn, không đẩy tiếp được theo hướng này.", "info");
          return;
        }
        nextBoxes[boxIndex] = beyond;
      }
      history.push(structuredClone(state));
      state = { player: next, boxes: nextBoxes, moves: state.moves + 1 };
      draw();
      if (state.boxes.every((box) => targets.has(`${box.x},${box.y}`))) {
        const par = pars[levelIndexes[levelPos]];
        const earned = Math.max(20, 50 - Math.max(0, state.moves - par));
        totalScore += earned;
        totalMoves += state.moves;
        ctx.audio.feedback("good");
        setFeedback(feedback, `Qua màn trong ${state.moves} bước (chuẩn ${par}), được ${earned} điểm.`, "good");
        bag.timeout(() => {
          levelPos += 1;
          renderLevel();
        }, 1000);
      }
    };

    const controls = el("div", "bin-row");
    const directions: Array<[string, number, number]> = [
      ["← Trái", -1, 0],
      ["↑ Lên", 0, -1],
      ["↓ Xuống", 0, 1],
      ["→ Phải", 1, 0],
    ];
    directions.forEach(([label, dx, dy], i) => {
      const node = button(label, "btn choice-btn", () => move(dx, dy));
      if (i === 3) node.dataset.testid = "primary-action";
      controls.appendChild(node);
    });
    const undo = button("Hoàn tác", "btn", () => {
      const previous = history.pop();
      if (previous) {
        state = previous;
        draw();
      }
    });
    const reset = button("Chơi lại màn", "btn", () => {
      history.length = 0;
      state = structuredClone(initial);
      draw();
      setFeedback(feedback, "Đã đặt lại màn.", "info");
    });
    controls.append(undo, reset);

    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const dir =
        key === "arrowleft" || key === "a"
          ? [-1, 0]
          : key === "arrowright" || key === "d"
            ? [1, 0]
            : key === "arrowup" || key === "w"
              ? [0, -1]
              : key === "arrowdown" || key === "s"
                ? [0, 1]
                : null;
      if (dir) {
        event.preventDefault();
        move(dir[0], dir[1]);
      }
    };
    bag.listen<KeyboardEvent>(window, "keydown", onKey);

    wrap.append(board, controls, feedback);
    root.appendChild(wrap);
    draw();
  };

  renderLevel();
  return {
    dispose: () => {
      bag.dispose();
      root.replaceChildren();
    },
  };
}

export const games: Record<string, MiniGameFactory> = {
  "matrix-pattern": matrixPattern,
  "sequence-next": sequenceNext,
  analogy,
  syllogism,
  "logic-grid": logicGrid,
  "code-breaker": codeBreaker,
  "venn-sorting": vennSorting,
  "cause-and-effect": causeAndEffect,
  "binary-puzzle": binaryPuzzle,
  nonogram,
  "logic-circuit": logicCircuit,
  "sokoban-planning": sokoban,
};

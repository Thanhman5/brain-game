import { el } from "../shell/dom";
import {
  choiceRoundsGame,
  inputRoundsGame,
  sliderRoundsGame,
  sortingGame,
  type ChoiceRound,
  type InputRound,
  type SliderRound,
} from "../shell/engines";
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

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace(".", ",");
}

/* #61 Mental Arithmetic ------------------------------------------------- */
function mentalArithmetic(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: InputRound[] = [];
  for (let i = 0; i < 8; i += 1) {
    if (ctx.difficulty === 1) {
      const a = ctx.rng.int(7, 49);
      const b = ctx.rng.int(4, 39);
      const op = ctx.rng.pick(["+", "−", "×"] as const);
      const answer = op === "+" ? a + b : op === "−" ? a - b : ctx.rng.int(2, 9) * ctx.rng.int(2, 9);
      const prompt =
        op === "×"
          ? `${Math.sqrt(answer) % 1 === 0 ? Math.sqrt(answer) : a % 9 + 2} × ${answer / (Math.sqrt(answer) % 1 === 0 ? Math.sqrt(answer) : a % 9 + 2)} = ?`
          : `${a} ${op} ${b} = ?`;
      // Recompute multiplication prompt cleanly to avoid fractional factors.
      if (op === "×") {
        const x = ctx.rng.int(2, 9);
        const y = ctx.rng.int(2, 9);
        rounds.push({ prompt: `${x} × ${y} = ?`, answers: [String(x * y)], placeholder: "Nhập kết quả" });
      } else {
        rounds.push({ prompt, answers: [String(answer)], placeholder: "Nhập kết quả" });
      }
    } else if (ctx.difficulty === 2) {
      const kind = i % 3;
      if (kind === 0) {
        const a = ctx.rng.int(38, 189);
        const b = ctx.rng.int(17, 96);
        rounds.push({ prompt: `${a} + ${b} = ?`, answers: [String(a + b)], placeholder: "Nhập kết quả" });
      } else if (kind === 1) {
        const a = ctx.rng.int(12, 29);
        const b = ctx.rng.int(3, 9);
        rounds.push({ prompt: `${a} × ${b} = ?`, answers: [String(a * b)], placeholder: "Nhập kết quả" });
      } else {
        const b = ctx.rng.int(3, 12);
        const q = ctx.rng.int(6, 19);
        rounds.push({ prompt: `${b * q} ÷ ${b} = ?`, answers: [String(q)], placeholder: "Nhập kết quả" });
      }
    } else {
      const a = ctx.rng.int(6, 24);
      const b = ctx.rng.int(3, 12);
      const c = ctx.rng.int(5, 40);
      const kind = i % 3;
      if (kind === 0) {
        rounds.push({
          prompt: `${a} × ${b} − ${c} = ?`,
          answers: [String(a * b - c)],
          placeholder: "Nhập kết quả",
          explanation: `Nhân trước: ${a}×${b}=${a * b}, rồi trừ ${c}.`,
        });
      } else if (kind === 1) {
        rounds.push({
          prompt: `(${a} + ${c}) × ${b} = ?`,
          answers: [String((a + c) * b)],
          placeholder: "Nhập kết quả",
          explanation: `Trong ngoặc trước: ${a}+${c}=${a + c}.`,
        });
      } else {
        const d = ctx.rng.int(2, 9);
        rounds.push({
          prompt: `${a * d} ÷ ${d} + ${b} × ${c % 9 + 2} = ?`,
          answers: [String(a + b * (c % 9 + 2))],
          placeholder: "Nhập kết quả",
          explanation: "Chia và nhân trước, cộng sau.",
        });
      }
    }
  }
  return inputRoundsGame(root, ctx, rounds);
}

/* #62 Missing Operator -------------------------------------------------- */
function missingOperator(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: ChoiceRound[] = [];
  const symbols: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
  for (let i = 0; i < 7; i += 1) {
    if (ctx.difficulty === 3 && i % 2 === 1) {
      const a = ctx.rng.int(3, 12);
      const b = ctx.rng.int(2, 9);
      const c = ctx.rng.int(2, 15);
      const answer = a * b + c;
      rounds.push({
        prompt: "Điền số còn thiếu vào ô trống.",
        visual: visualText(`${a} × ? + ${c} = ${answer}`, "1.8rem"),
        options: options(ctx.rng, String(b), [String(b + 1), String(Math.max(1, b - 1)), String(b + 2)]),
        explanation: `${answer}−${c}=${a * b}; ${a * b}÷${a}=${b}.`,
      });
      continue;
    }
    const a = ctx.difficulty === 1 ? ctx.rng.int(3, 15) : ctx.rng.int(8, 40);
    const b = ctx.difficulty === 1 ? ctx.rng.int(2, 12) : ctx.rng.int(3, 25);
    const op = ctx.rng.pick(["+", "-", "*"] as const);
    const result = op === "+" ? a + b : op === "-" ? a - b : a * b;
    rounds.push({
      prompt: "Phép toán nào làm đẳng thức đúng?",
      visual: visualText(`${a} ? ${b} = ${result}`, "1.8rem"),
      options: options(
        ctx.rng,
        symbols[op],
        Object.values(symbols).filter((symbol) => symbol !== symbols[op]),
      ),
      explanation: `${a} ${symbols[op]} ${b} = ${result}.`,
    });
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #63 Number Line ------------------------------------------------------- */
function numberLine(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: SliderRound[] = [];
  for (let i = 0; i < 6; i += 1) {
    const min = ctx.difficulty === 3 ? -50 : 0;
    const max = ctx.difficulty === 1 ? 20 : ctx.difficulty === 2 ? 100 : 50;
    const step = ctx.difficulty === 1 ? 1 : ctx.difficulty === 2 ? 1 : 0.5;
    const answer =
      ctx.difficulty === 3
        ? Math.round(ctx.rng.float(min + 5, max - 5) * 2) / 2
        : ctx.rng.int(min + 2, max - 2);
    const axis = visualText(
      `${fmt(min)} ├──────────────┼──────────────┤ ${fmt(max)}\nKéo thanh trượt tới vị trí của ${fmt(answer)}`,
      "1.15rem",
    );
    rounds.push({
      prompt: `Đặt điểm ${fmt(answer)} lên trục số từ ${fmt(min)} đến ${fmt(max)}.`,
      visual: axis,
      min,
      max,
      step,
      answer,
      tolerance: ctx.difficulty === 1 ? 1 : ctx.difficulty === 2 ? 3 : 2,
      explanation: `Vị trí đúng là ${fmt(answer)}.`,
    });
  }
  return sliderRoundsGame(root, ctx, rounds);
}

/* #64 Numerosity Estimation --------------------------------------------- */
function numerosity(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: ChoiceRound[] = [];
  const dotPanel = (left: number, right: number): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 300;
    canvas.style.width = "100%";
    canvas.style.maxWidth = "720px";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Hai nhóm chấm, nhóm trái và nhóm phải");
    const g = canvas.getContext("2d");
    if (!g) return canvas;
    g.fillStyle = "#0f172a";
    g.fillRect(0, 0, 720, 300);
    g.strokeStyle = "#475569";
    g.strokeRect(20, 20, 320, 260);
    g.strokeRect(380, 20, 320, 260);
    g.fillStyle = "#e2e8f0";
    g.font = "bold 28px sans-serif";
    g.fillText("A", 42, 58);
    g.fillText("B", 402, 58);
    const drawDots = (count: number, x0: number, color: string) => {
      g.fillStyle = color;
      for (let i = 0; i < count; i += 1) {
        const x = x0 + 28 + ctx.rng.next() * 264;
        const y = 72 + ctx.rng.next() * 188;
        const radius = ctx.rng.float(4, 8);
        g.beginPath();
        g.arc(x, y, radius, 0, Math.PI * 2);
        g.fill();
      }
    };
    drawDots(left, 20, "#38bdf8");
    drawDots(right, 380, "#fb923c");
    return canvas;
  };

  for (let i = 0; i < 8; i += 1) {
    const base = ctx.difficulty === 1 ? ctx.rng.int(12, 24) : ctx.difficulty === 2 ? ctx.rng.int(25, 45) : ctx.rng.int(45, 80);
    const ratio = ctx.difficulty === 1 ? 1.45 : ctx.difficulty === 2 ? 1.25 : 1.12;
    const bigger = Math.round(base * ratio);
    const leftIsBigger = ctx.rng.bool();
    const left = leftIsBigger ? bigger : base;
    const right = leftIsBigger ? base : bigger;
    rounds.push({
      prompt: "Nhóm chấm nào nhiều hơn? Đừng đếm từng chấm, hãy ước lượng nhanh.",
      visual: dotPanel(left, right),
      options: options(ctx.rng, leftIsBigger ? "Nhóm A nhiều hơn" : "Nhóm B nhiều hơn", [
        leftIsBigger ? "Nhóm B nhiều hơn" : "Nhóm A nhiều hơn",
        "Hai nhóm bằng nhau",
      ]),
      explanation: `Nhóm A có ${left} chấm, nhóm B có ${right} chấm.`,
    });
  }
  return choiceRoundsGame(root, ctx, rounds, { advanceMs: 1400 });
}

/* #65 Fraction Visual --------------------------------------------------- */
function fractionVisual(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const bar = (numerator: number, denominator: number, color: string): HTMLDivElement => {
    const wrap = el("div");
    wrap.style.display = "flex";
    wrap.style.gap = "3px";
    wrap.style.margin = "0.35rem auto";
    wrap.style.maxWidth = "520px";
    for (let i = 0; i < denominator; i += 1) {
      const part = el("span");
      part.style.flex = "1";
      part.style.height = "2rem";
      part.style.border = "2px solid #e2e8f0";
      part.style.background = i < numerator ? color : "transparent";
      wrap.appendChild(part);
    }
    return wrap;
  };
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const rounds: ChoiceRound[] = [];
  for (let i = 0; i < 7; i += 1) {
    if (ctx.difficulty === 3 && i % 2 === 1) {
      const den = ctx.rng.pick([4, 6, 8, 10, 12]);
      const a = ctx.rng.int(1, den - 2);
      const b = ctx.rng.int(1, den - a - 1);
      const sum = a + b;
      const divisor = gcd(sum, den);
      const correct = divisor > 1 ? `${sum / divisor}/${den / divisor}` : `${sum}/${den}`;
      const visual = el("div");
      visual.append(bar(a, den, "#38bdf8"), bar(b, den, "#fb923c"));
      rounds.push({
        prompt: `Cộng hai phần đã tô: ${a}/${den} + ${b}/${den} = ?`,
        visual,
        options: options(ctx.rng, correct, [
          `${sum}/${den * 2}`,
          `${Math.abs(a - b)}/${den}`,
          `${sum + 1}/${den}`,
        ]),
        explanation: `Cùng mẫu số nên cộng tử số: ${a}+${b}=${sum}, được ${sum}/${den}${divisor > 1 ? ` = ${correct}` : ""}.`,
      });
      continue;
    }
    const denA = ctx.rng.pick(ctx.difficulty === 1 ? [2, 3, 4, 5] : [3, 4, 5, 6, 8, 10]);
    const denB = ctx.rng.pick(ctx.difficulty === 1 ? [2, 3, 4, 5] : [3, 4, 5, 6, 8, 10]);
    const numA = ctx.rng.int(1, denA - 1);
    let numB = ctx.rng.int(1, denB - 1);
    if (numA * denB === numB * denA) numB = numB === denB - 1 ? numB - 1 : numB + 1;
    const aBigger = numA * denB > numB * denA;
    const visual = el("div");
    const labelA = visualText(`A = ${numA}/${denA}`, "1.1rem");
    const labelB = visualText(`B = ${numB}/${denB}`, "1.1rem");
    visual.append(labelA, bar(numA, denA, "#38bdf8"), labelB, bar(numB, denB, "#fb923c"));
    rounds.push({
      prompt: "Phân số nào lớn hơn?",
      visual,
      options: options(ctx.rng, aBigger ? `A (${numA}/${denA})` : `B (${numB}/${denB})`, [
        aBigger ? `B (${numB}/${denB})` : `A (${numA}/${denA})`,
        "Hai phân số bằng nhau",
      ]),
      explanation: `Quy đồng hoặc so sánh phần tô: ${numA}/${denA} ${aBigger ? ">" : "<"} ${numB}/${denB}.`,
    });
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #66 Money and Percent ------------------------------------------------- */
function moneyPercent(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: InputRound[] = [];
  for (let i = 0; i < 7; i += 1) {
    const kind = i % 3;
    if (ctx.difficulty === 1) {
      if (kind === 0) {
        const price = ctx.rng.pick([100, 200, 300, 400, 500]);
        const percent = ctx.rng.pick([10, 20, 25, 50]);
        rounds.push({
          prompt: `Một món giá ${price} nghìn đồng, giảm ${percent}%. Giá sau giảm là bao nhiêu nghìn đồng?`,
          answers: [String(price * (1 - percent / 100))],
          placeholder: "Nhập số nghìn đồng",
        });
      } else if (kind === 1) {
        const total = ctx.rng.int(35, 180);
        const paid = total <= 100 ? 100 : 200;
        rounds.push({
          prompt: `Hóa đơn ${total} nghìn đồng, bạn đưa ${paid} nghìn. Tiền thừa là bao nhiêu nghìn đồng?`,
          answers: [String(paid - total)],
          placeholder: "Nhập số nghìn đồng",
        });
      } else {
        const base = ctx.rng.pick([200, 400, 500, 800]);
        const percent = ctx.rng.pick([5, 10, 15, 20]);
        rounds.push({
          prompt: `${percent}% của ${base} là bao nhiêu?`,
          answers: [String((base * percent) / 100)],
          placeholder: "Nhập kết quả",
        });
      }
    } else if (ctx.difficulty === 2) {
      if (kind === 0) {
        const price = ctx.rng.pick([240, 360, 480, 600, 750, 900]);
        const percent = ctx.rng.pick([10, 15, 20, 30, 40]);
        rounds.push({
          prompt: `Giá gốc ${price} nghìn đồng, giảm ${percent}%. Bạn phải trả bao nhiêu nghìn đồng?`,
          answers: [String(price * (1 - percent / 100))],
          placeholder: "Nhập số nghìn đồng",
          explanation: `Phần còn phải trả là ${100 - percent}% của ${price}.`,
        });
      } else if (kind === 1) {
        const principal = ctx.rng.pick([2, 4, 5, 8, 10]);
        const rate = ctx.rng.pick([4, 5, 6, 8]);
        const years = ctx.rng.int(2, 4);
        rounds.push({
          prompt: `Gửi ${principal} triệu đồng, lãi đơn ${rate}%/năm trong ${years} năm. Tiền lãi là bao nhiêu nghìn đồng?`,
          answers: [String(principal * 1000 * (rate / 100) * years)],
          placeholder: "Nhập số nghìn đồng",
          explanation: "Lãi đơn = vốn × lãi suất × số năm.",
        });
      } else {
        const quantity = ctx.rng.int(3, 9);
        const unit = ctx.rng.pick([15, 20, 25, 30, 45]);
        const paid = quantity * unit <= 200 ? 200 : 500;
        rounds.push({
          prompt: `Mua ${quantity} món, mỗi món ${unit} nghìn đồng, đưa ${paid} nghìn. Tiền thừa là bao nhiêu nghìn đồng?`,
          answers: [String(paid - quantity * unit)],
          placeholder: "Nhập số nghìn đồng",
        });
      }
    } else {
      if (kind === 0) {
        const price = ctx.rng.pick([400, 500, 800, 1000]);
        const first = ctx.rng.pick([10, 20, 25]);
        const second = ctx.rng.pick([10, 20]);
        const final = price * (1 - first / 100) * (1 - second / 100);
        rounds.push({
          prompt: `Giá ${price} nghìn đồng giảm ${first}%, rồi giảm tiếp ${second}% trên giá đã giảm. Giá cuối là bao nhiêu nghìn đồng?`,
          answers: [String(final)],
          placeholder: "Nhập số nghìn đồng",
          explanation: "Hai lần giảm nhân nối tiếp, không cộng trực tiếp phần trăm.",
        });
      } else if (kind === 1) {
        const beforeTax = ctx.rng.pick([200, 300, 400, 500, 600]);
        const tax = ctx.rng.pick([5, 8, 10]);
        rounds.push({
          prompt: `Giá chưa thuế ${beforeTax} nghìn đồng, thuế ${tax}%. Tổng phải trả là bao nhiêu nghìn đồng?`,
          answers: [String(beforeTax * (1 + tax / 100))],
          placeholder: "Nhập số nghìn đồng",
        });
      } else {
        const sale = ctx.rng.pick([160, 180, 240, 360, 450]);
        const percent = ctx.rng.pick([20, 25, 40, 50]);
        const original = sale / (1 - percent / 100);
        rounds.push({
          prompt: `Sau khi giảm ${percent}%, giá còn ${sale} nghìn đồng. Giá gốc là bao nhiêu nghìn đồng?`,
          answers: [String(original)],
          placeholder: "Nhập số nghìn đồng",
          explanation: `${sale} tương ứng ${100 - percent}% giá gốc.`,
        });
      }
    }
  }
  return inputRoundsGame(root, ctx, rounds);
}

/* #67 Angle Estimation -------------------------------------------------- */
function angleEstimation(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: SliderRound[] = [];
  for (let i = 0; i < 6; i += 1) {
    const answer =
      ctx.difficulty === 1
        ? ctx.rng.pick([30, 45, 60, 90, 120, 135, 150])
        : ctx.difficulty === 2
          ? ctx.rng.int(15, 165)
          : ctx.rng.int(10, 350);
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    canvas.style.width = "100%";
    canvas.style.maxWidth = "640px";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Một góc cần ước lượng số đo");
    const g = canvas.getContext("2d");
    if (g) {
      g.fillStyle = "#0f172a";
      g.fillRect(0, 0, 640, 360);
      const cx = 320;
      const cy = 250;
      const radius = 190;
      const start = 0;
      const end = (-answer * Math.PI) / 180;
      g.strokeStyle = "#38bdf8";
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + radius, cy);
      g.stroke();
      g.strokeStyle = "#fb923c";
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + radius * Math.cos(end), cy + radius * Math.sin(end));
      g.stroke();
      g.strokeStyle = "#e2e8f0";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, 70, start, end, true);
      g.stroke();
      g.fillStyle = "#e2e8f0";
      g.beginPath();
      g.arc(cx, cy, 8, 0, Math.PI * 2);
      g.fill();
      if (ctx.difficulty === 1) {
        g.font = "24px sans-serif";
        g.fillText("0° →", cx + 120, cy + 34);
        g.fillText("90° ↑", cx - 28, cy - 150);
      }
    }
    rounds.push({
      prompt: "Ước lượng số đo của góc được vẽ (đơn vị độ).",
      visual: canvas,
      min: 0,
      max: ctx.difficulty === 3 ? 360 : 180,
      step: 1,
      answer,
      unit: "°",
      tolerance: ctx.difficulty === 1 ? 8 : ctx.difficulty === 2 ? 10 : 15,
      explanation: `Góc đúng là ${answer}°.`,
    });
  }
  return sliderRoundsGame(root, ctx, rounds);
}

/* #68 Number Sequence --------------------------------------------------- */
function numberSequence(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: InputRound[] = [];
  for (let i = 0; i < 7; i += 1) {
    const kind = ctx.difficulty === 1 ? i % 2 : i % 3;
    if (kind === 0) {
      const start = ctx.rng.int(2, 30);
      const diff = ctx.rng.int(2, ctx.difficulty === 1 ? 9 : 18) * (ctx.rng.bool(0.25) ? -1 : 1);
      const seq = Array.from({ length: 5 }, (_, j) => start + j * diff);
      rounds.push({
        prompt: `Số tiếp theo là gì? ${seq.join(", ")}, ?`,
        answers: [String(start + 5 * diff)],
        placeholder: "Nhập số tiếp theo",
        explanation: `Mỗi số ${diff >= 0 ? "tăng" : "giảm"} ${Math.abs(diff)}.`,
      });
    } else if (kind === 1) {
      const start = ctx.rng.int(1, 8);
      const ratio = ctx.rng.int(2, ctx.difficulty === 1 ? 3 : 4);
      const seq = Array.from({ length: 5 }, (_, j) => start * ratio ** j);
      rounds.push({
        prompt: `Số tiếp theo là gì? ${seq.join(", ")}, ?`,
        answers: [String(start * ratio ** 5)],
        placeholder: "Nhập số tiếp theo",
        explanation: `Mỗi số nhân với ${ratio}.`,
      });
    } else if (ctx.difficulty === 2) {
      const a = ctx.rng.int(1, 12);
      const b = ctx.rng.int(1, 12);
      const seq = [a, b];
      while (seq.length < 6) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      rounds.push({
        prompt: `Số tiếp theo là gì? ${seq.slice(0, 5).join(", ")}, ?`,
        answers: [String(seq[5])],
        placeholder: "Nhập số tiếp theo",
        explanation: "Mỗi số bằng tổng hai số ngay trước nó.",
      });
    } else {
      const start = ctx.rng.int(1, 10);
      const firstDiff = ctx.rng.int(1, 6);
      const secondDiff = ctx.rng.int(1, 5);
      const seq = Array.from(
        { length: 5 },
        (_, j) => start + firstDiff * j + (secondDiff * j * (j - 1)) / 2,
      );
      const answer = start + firstDiff * 5 + (secondDiff * 5 * 4) / 2;
      rounds.push({
        prompt: `Số tiếp theo là gì? ${seq.join(", ")}, ?`,
        answers: [String(answer)],
        placeholder: "Nhập số tiếp theo",
        explanation: `Hiệu giữa hai số liên tiếp tăng thêm ${secondDiff} mỗi bước.`,
      });
    }
  }
  return inputRoundsGame(root, ctx, rounds);
}

/* #69 Prime or Composite ------------------------------------------------ */
function primeOrComposite(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const isPrime = (n: number) => {
    if (n < 2) return false;
    for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false;
    return true;
  };
  const pools: Record<number, number[]> = {
    1: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17],
    2: [21, 23, 27, 29, 31, 33, 37, 39, 41, 43, 49, 51, 53, 57, 59, 61],
    3: [91, 97, 101, 111, 113, 119, 121, 127, 133, 137, 143, 149, 161, 169, 187, 221],
  };
  const items = ctx.rng.sample(pools[ctx.difficulty], ctx.difficulty === 1 ? 8 : 10).map((n) => ({
    label: String(n),
    bin: isPrime(n) ? 0 : 1,
  }));
  return sortingGame(root, ctx, {
    prompt: "Chọn một số, rồi đặt vào nhóm số nguyên tố hoặc hợp số.",
    bins: ["Số nguyên tố", "Hợp số"],
    items,
  });
}

/* #70 Balance Algebra --------------------------------------------------- */
function balanceAlgebra(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: InputRound[] = [];
  for (let i = 0; i < 7; i += 1) {
    if (ctx.difficulty === 1) {
      const x = ctx.rng.int(2, 20);
      const a = ctx.rng.int(2, 15);
      rounds.push({
        prompt: "Cân thăng bằng. Khối x nặng bao nhiêu kg?",
        visual: visualText(`⚖\nx + ${a} kg  =  ${x + a} kg`, "1.5rem"),
        answers: [String(x)],
        placeholder: "Nhập khối lượng x (kg)",
        explanation: `x = ${x + a} − ${a} = ${x}.`,
      });
    } else if (ctx.difficulty === 2) {
      const x = ctx.rng.int(2, 15);
      const coeff = ctx.rng.int(2, 6);
      const a = ctx.rng.int(1, 20);
      rounds.push({
        prompt: "Cân thăng bằng. Khối x nặng bao nhiêu kg?",
        visual: visualText(`⚖\n${coeff}x + ${a} kg  =  ${coeff * x + a} kg`, "1.5rem"),
        answers: [String(x)],
        placeholder: "Nhập khối lượng x (kg)",
        explanation: `${coeff}x = ${coeff * x}; chia hai vế cho ${coeff}.`,
      });
    } else if (i % 2 === 0) {
      const x = ctx.rng.int(3, 18);
      const y = ctx.rng.int(2, 15);
      rounds.push({
        prompt: "Hai cân đều thăng bằng. Khối x nặng bao nhiêu kg?",
        visual: visualText(`x + y = ${x + y}\nx − y = ${x - y}`, "1.5rem"),
        answers: [String(x)],
        placeholder: "Nhập khối lượng x (kg)",
        explanation: `Cộng hai phương trình: 2x = ${2 * x}, nên x = ${x} (y = ${y}).`,
      });
    } else {
      const x = ctx.rng.int(4, 20);
      const coeff = ctx.rng.int(2, 5);
      const a = ctx.rng.int(1, 18);
      const b = ctx.rng.int(1, 12);
      rounds.push({
        prompt: "Cân thăng bằng. Khối x nặng bao nhiêu kg?",
        visual: visualText(`⚖\n${coeff}x + ${a} kg  =  x + ${x + (coeff - 1) * x + a - b} kg + ${b} kg`, "1.35rem"),
        answers: [String(x)],
        placeholder: "Nhập khối lượng x (kg)",
        explanation: `Chuyển x về một vế: ${coeff - 1}x = ${(coeff - 1) * x}.`,
      });
    }
  }
  return inputRoundsGame(root, ctx, rounds);
}

/* #71 Probability Choice ------------------------------------------------ */
function probabilityChoice(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  const rounds: ChoiceRound[] = [];
  for (let i = 0; i < 7; i += 1) {
    if (ctx.difficulty === 3 && i % 2 === 1) {
      const redA = ctx.rng.int(2, 6);
      const totalA = redA + ctx.rng.int(2, 6);
      const redB = ctx.rng.int(2, 6);
      const totalB = redB + ctx.rng.int(2, 6);
      // Probability both draws red without replacement.
      const pA = (redA / totalA) * ((redA - 1) / (totalA - 1));
      const pB = (redB / totalB) * ((redB - 1) / (totalB - 1));
      if (Math.abs(pA - pB) < 0.01) {
        i -= 1;
        continue;
      }
      rounds.push({
        prompt: "Rút ngẫu nhiên 2 viên không hoàn lại. Hộp nào dễ ra cả hai viên đỏ hơn?",
        visual: visualText(
          `Hộp A: ${redA} đỏ, ${totalA - redA} xanh\nHộp B: ${redB} đỏ, ${totalB - redB} xanh`,
        ),
        options: options(ctx.rng, pA > pB ? "Hộp A" : "Hộp B", [pA > pB ? "Hộp B" : "Hộp A", "Hai hộp bằng nhau"]),
        explanation: `Xác suất hai đỏ: A ≈ ${Math.round(pA * 100)}%, B ≈ ${Math.round(pB * 100)}%.`,
      });
      continue;
    }
    const redA = ctx.rng.int(1, ctx.difficulty === 1 ? 6 : 12);
    const totalA = redA + ctx.rng.int(1, ctx.difficulty === 1 ? 6 : 12);
    const redB = ctx.rng.int(1, ctx.difficulty === 1 ? 6 : 12);
    const totalB = redB + ctx.rng.int(1, ctx.difficulty === 1 ? 6 : 12);
    const left = redA * totalB;
    const right = redB * totalA;
    if (left === right) {
      i -= 1;
      continue;
    }
    rounds.push({
      prompt: "Rút ngẫu nhiên một viên. Hộp nào dễ ra viên đỏ hơn?",
      visual: visualText(
        `Hộp A: ${"🔴".repeat(Math.min(redA, 12))} ${"🔵".repeat(Math.min(totalA - redA, 12))}\n(${redA} đỏ / ${totalA} viên)\nHộp B: ${"🔴".repeat(Math.min(redB, 12))} ${"🔵".repeat(Math.min(totalB - redB, 12))}\n(${redB} đỏ / ${totalB} viên)`,
        "1.05rem",
      ),
      options: options(ctx.rng, left > right ? "Hộp A" : "Hộp B", [left > right ? "Hộp B" : "Hộp A", "Hai hộp bằng nhau"]),
      explanation: `So sánh ${redA}/${totalA} với ${redB}/${totalB}, không chỉ so số viên đỏ.`,
    });
  }
  return choiceRoundsGame(root, ctx, rounds);
}

/* #72 Fermi Estimation -------------------------------------------------- */
function fermiEstimation(root: HTMLElement, ctx: MiniGameContext): MiniGameInstance {
  type Item = { prompt: string; answer: number; tolerance: number; explanation: string; unit: string };
  const easy: Item[] = [
    {
      prompt: "Ước lượng: tim đập khoảng 70 lần/phút. Trong 1 giờ tim đập khoảng bao nhiêu lần?",
      answer: 4200,
      tolerance: 700,
      unit: "lần",
      explanation: "70 × 60 = 4.200.",
    },
    {
      prompt: "Ước lượng: mỗi ngày đọc 20 trang sách. Trong 30 ngày đọc khoảng bao nhiêu trang?",
      answer: 600,
      tolerance: 100,
      unit: "trang",
      explanation: "20 × 30 = 600.",
    },
    {
      prompt: "Ước lượng: một lớp có 40 học sinh, mỗi em dùng 2 cây bút/tháng. Cả lớp dùng khoảng bao nhiêu cây bút trong 5 tháng?",
      answer: 400,
      tolerance: 80,
      unit: "cây",
      explanation: "40 × 2 × 5 = 400.",
    },
    {
      prompt: "Ước lượng: uống 8 cốc nước/ngày, mỗi cốc 250 ml. Trong 10 ngày uống khoảng bao nhiêu lít?",
      answer: 20,
      tolerance: 4,
      unit: "lít",
      explanation: "8 × 250 ml × 10 = 20.000 ml = 20 lít.",
    },
    {
      prompt: "Ước lượng số bước chân trong một tuần nếu đi 5.000 bước/ngày.",
      answer: 35000,
      tolerance: 6000,
      unit: "bước",
      explanation: "5.000 × 7 = 35.000.",
    },
  ];
  const medium: Item[] = [
    {
      prompt: "Ước lượng số nhịp tim trong một ngày nếu trung bình 70 lần/phút.",
      answer: 100800,
      tolerance: 20000,
      unit: "nhịp",
      explanation: "70 × 60 × 24 = 100.800.",
    },
    {
      prompt: "Ước lượng số bước chân trong một năm nếu đi 6.000 bước/ngày.",
      answer: 2190000,
      tolerance: 400000,
      unit: "bước",
      explanation: "6.000 × 365 ≈ 2.190.000.",
    },
    {
      prompt: "Ước lượng số lít nước một gia đình 4 người dùng trong 30 ngày nếu mỗi người dùng 80 lít/ngày.",
      answer: 9600,
      tolerance: 2000,
      unit: "lít",
      explanation: "4 × 80 × 30 = 9.600.",
    },
    {
      prompt: "Ước lượng số từ gõ được trong 8 giờ nếu gõ đều 40 từ/phút và nghỉ tổng cộng 1 giờ.",
      answer: 16800,
      tolerance: 3000,
      unit: "từ",
      explanation: "40 × 60 × 7 = 16.800.",
    },
    {
      prompt: "Một tuyến xe buýt có 30 chuyến/ngày, mỗi chuyến chở trung bình 25 khách. Ước lượng lượt khách trong 30 ngày.",
      answer: 22500,
      tolerance: 4000,
      unit: "lượt khách",
      explanation: "30 × 25 × 30 = 22.500.",
    },
  ];
  const hard: Item[] = [
    {
      prompt: "Ước lượng số giây trong một năm (365 ngày).",
      answer: 31536000,
      tolerance: 4000000,
      unit: "giây",
      explanation: "60 × 60 × 24 × 365 = 31.536.000.",
    },
    {
      prompt: "Một rạp có 20 hàng, mỗi hàng 25 ghế, chiếu 5 suất/ngày. Ước lượng số lượt ghế tối đa trong 30 ngày.",
      answer: 75000,
      tolerance: 12000,
      unit: "lượt ghế",
      explanation: "20 × 25 × 5 × 30 = 75.000.",
    },
    {
      prompt: "Ước lượng số chữ trong một cuốn sách 300 trang, mỗi trang khoảng 350 chữ.",
      answer: 105000,
      tolerance: 20000,
      unit: "chữ",
      explanation: "300 × 350 = 105.000.",
    },
    {
      prompt: "Một thang máy chở tối đa 10 người/chuyến và chạy 120 chuyến/ngày. Ước lượng lượt người tối đa trong 365 ngày.",
      answer: 438000,
      tolerance: 70000,
      unit: "lượt người",
      explanation: "10 × 120 × 365 = 438.000.",
    },
    {
      prompt: "Ước lượng số hạt gạo trong 5 kg gạo nếu 1 gam có khoảng 50 hạt.",
      answer: 250000,
      tolerance: 50000,
      unit: "hạt",
      explanation: "5.000 gam × 50 = 250.000 hạt.",
    },
  ];
  const bank = ctx.difficulty === 1 ? easy : ctx.difficulty === 2 ? medium : hard;
  const rounds: InputRound[] = ctx.rng.shuffle(bank).map((item) => ({
    prompt: `${item.prompt} (Đơn vị: ${item.unit}; đáp án gần đúng vẫn được tính.)`,
    answers: [String(item.answer)],
    placeholder: `Nhập ước lượng (${item.unit})`,
    numericTolerance: item.tolerance,
    explanation: item.explanation,
  }));
  return inputRoundsGame(root, ctx, rounds);
}

export const games: Record<string, MiniGameFactory> = {
  "mental-arithmetic": mentalArithmetic,
  "missing-operator": missingOperator,
  "number-line": numberLine,
  "numerosity-estimation": numerosity,
  "fraction-visual": fractionVisual,
  "money-and-percent": moneyPercent,
  "angle-estimation": angleEstimation,
  "number-sequence": numberSequence,
  "prime-or-composite": primeOrComposite,
  "balance-algebra": balanceAlgebra,
  "probability-choice": probabilityChoice,
  "fermi-estimation": fermiEstimation,
};

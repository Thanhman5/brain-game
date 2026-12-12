import { CanvasStage } from "../shell/canvas";
import { DisposeBag, button, el, feedbackBox, normalizeText, promptBox, setFeedback } from "../shell/dom";
import { choiceRoundsGame, inputRoundsGame, sortingGame, type ChoiceRound } from "../shell/engines";
import type { MiniGameContext, MiniGameFactory, MiniGameResult } from "../shell/types";

/** #133–144: creativity, social cognition and applied knowledge. */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function finisher(ctx: MiniGameContext) {
  let done = false;
  return (result: MiniGameResult) => {
    if (done) return;
    done = true;
    ctx.finish(result);
  };
}

function shuffledOptions(ctx: MiniGameContext, correct: string, wrong: string[]): ChoiceRound["options"] {
  return ctx.rng.shuffle([
    { label: correct, correct: true },
    ...wrong.map((label) => ({ label, correct: false })),
  ]);
}

/* 133 — Alternate Uses */
const alternateUses: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const objects = [
    { name: "viên gạch", banned: ["xây", "tường", "nhà"], groups: [["chặn", "kê", "đè"], ["ném", "đập", "phá"], ["vẽ", "màu", "trang trí"], ["tập", "nặng", "thể dục"], ["đo", "thước", "mốc"]] },
    { name: "chiếc thìa", banned: ["ăn", "xúc", "múc"], groups: [["gõ", "nhạc", "âm"], ["soi", "gương", "phản chiếu"], ["đào", "xới", "đất"], ["mở", "nạy", "bật"], ["đo", "đong", "liều"]] },
    { name: "tờ báo cũ", banned: ["đọc", "tin"], groups: [["gói", "bọc", "đệm"], ["gấp", "thuyền", "máy bay"], ["lau", "chùi", "kính"], ["lót", "trải", "sàn"], ["đốt", "lửa", "nhóm"]] },
    { name: "chai nhựa rỗng", banned: ["đựng nước", "uống"], groups: [["chậu", "trồng", "cây"], ["phao", "nổi", "cứu"], ["phễu", "rót", "lọc"], ["đèn", "sáng", "trang trí"], ["bẫy", "bắt", "côn trùng"]] },
    { name: "sợi dây thừng", banned: ["buộc", "trói", "cột"], groups: [["đo", "kẻ", "thẳng"], ["kéo co", "chơi", "thể thao"], ["dệt", "thảm", "trang trí"], ["thang", "leo", "trèo"], ["nhạc", "dây đàn", "rung"]] },
  ];
  const item = ctx.rng.pick(objects);
  const target = [5, 7, 9][ctx.difficulty - 1];
  const duration = 90;
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(`Nghĩ công dụng KHÁC THƯỜNG cho: ${item.name}. Không dùng công dụng hiển nhiên (${item.banned.join(", ")}). Mục tiêu ${target} ý tưởng khác nhau trong ${duration} giây.`));
  const list = el("div", "game-visual", "Chưa có ý tưởng nào.");
  list.style.fontSize = "1.05rem";
  list.style.textAlign = "left";
  const form = el("form", "input-row");
  const input = el("input", "text-input");
  input.type = "text";
  input.placeholder = "Ví dụ: kê chân bàn cho khỏi rung";
  input.setAttribute("aria-label", "Nhập một công dụng khác thường");
  const submit = el("button", "btn btn-primary", "Thêm ý tưởng");
  submit.type = "submit";
  submit.dataset.testid = "primary-action";
  form.append(input, submit);
  const feedback = feedbackBox();
  const doneBtn = button("Hoàn thành", "btn", () => endGame());
  wrap.append(list, form, doneBtn, feedback);
  root.appendChild(wrap);

  const ideas: string[] = [];
  const seen = new Set<string>();
  const containsPhrase = (normalizedText: string, phrase: string) =>
    ` ${normalizedText} `.includes(` ${normalizeText(phrase)} `);
  let elapsed = 0;
  let ended = false;

  function endGame() {
    if (ended) return;
    ended = true;
    const groupsHit = item.groups.filter((group) => ideas.some((idea) => group.some((kw) => containsPhrase(normalizeText(idea), kw)))).length;
    const quantity = Math.min(70, Math.round((ideas.length / target) * 70));
    const diversity = Math.round((groupsHit / item.groups.length) * 30);
    finish({
      score: quantity + diversity, maxScore: 100, correct: ideas.length, total: target,
      message: `Có ${ideas.length} ý tưởng hợp lệ, phủ ${groupsHit}/${item.groups.length} nhóm công dụng khác nhau.`,
      details: { ideas: ideas.length, diversityGroups: groupsHit },
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = input.value.trim();
    const norm = normalizeText(value);
    if (norm.split(" ").filter(Boolean).length < 3) {
      setFeedback(feedback, "Viết rõ hơn: ít nhất 3 từ, nêu dùng để làm gì.", "bad");
      return;
    }
    if (seen.has(norm)) {
      setFeedback(feedback, "Ý này trùng với ý trước rồi.", "bad");
      return;
    }
    if (item.banned.some((b) => containsPhrase(norm, b))) {
      setFeedback(feedback, "Đó là công dụng hiển nhiên bị cấm trong lượt này.", "bad");
      return;
    }
    seen.add(norm);
    ideas.push(value);
    input.value = "";
    list.textContent = ideas.map((idea, i) => `${i + 1}. ${idea}`).join("\n");
    ctx.audio.feedback("tick");
    setFeedback(feedback, `Đã ghi ${ideas.length}/${target} ý tưởng.`, "good");
    ctx.setProgress(Math.min(ideas.length, target), target);
    ctx.setStatus(`${ideas.length}/${target} ý tưởng · còn ${Math.max(0, duration - elapsed)}s`);
    if (ideas.length >= target + 3) endGame();
  });
  bag.interval(() => {
    elapsed += 1;
    ctx.setStatus(`${ideas.length}/${target} ý tưởng · còn ${Math.max(0, duration - elapsed)}s`);
    if (elapsed >= duration) endGame();
  }, 1000);
  ctx.setProgress(0, target);
  ctx.setStatus(`Mục tiêu ${target} ý tưởng trong ${duration} giây.`);
  window.setTimeout(() => input.focus(), 30);
  return { dispose: () => bag.dispose() };
};

/* 134 — Remote Associates */
const remoteAssociates: MiniGameFactory = (root, ctx) => {
  const bank = [
    { clues: "__ trời · __ trăng · __ nạ", answers: ["mặt"], explanation: "mặt trời, mặt trăng, mặt nạ." },
    { clues: "__ hồng · __ sen · __ quả", answers: ["hoa"], explanation: "hoa hồng, hoa sen, hoa quả." },
    { clues: "__ mì · __ ngọt · __ sinh nhật", answers: ["bánh"], explanation: "bánh mì, bánh ngọt, bánh sinh nhật." },
    { clues: "__ lọc · __ mưa · __ ngọt", answers: ["nước"], explanation: "nước lọc, nước mưa, nước ngọt." },
    { clues: "__ chép · __ rô · __ mập", answers: ["cá"], explanation: "cá chép, cá rô, cá mập." },
    { clues: "__ giáo khoa · __ truyện · __ vở", answers: ["sách"], explanation: "sách giáo khoa, sách truyện, sách vở." },
    { clues: "__ đạp · __ máy · __ buýt", answers: ["xe"], explanation: "xe đạp, xe máy, xe buýt." },
    { clues: "__ học · __ chơi · __ ngủ", answers: ["phòng"], explanation: "phòng học, phòng chơi, phòng ngủ." },
    { clues: "bánh __ · ướt __ · sách __ (cùng một tính từ)", answers: ["ướt"], explanation: "bánh ướt, ướt mưa (ướt), sách ướt." },
    { clues: "__ bay · __ bay giấy · __ bay trực thăng", answers: ["máy"], explanation: "máy bay, máy bay giấy, máy bay trực thăng." },
    { clues: "bàn __ · ghế __ · tủ __", answers: ["gỗ"], explanation: "bàn gỗ, ghế gỗ, tủ gỗ." },
    { clues: "áo __ · quần __ · mũ __", answers: ["len", "vải"], explanation: "áo len, quần len, mũ len (hoặc vải)." },
  ];
  const count = [5, 7, 9][ctx.difficulty - 1];
  const rounds = ctx.rng.sample(bank, count).map((item) => ({
    prompt: `Tìm một từ điền vào cả ba chỗ trống:\n${item.clues}`,
    answers: item.answers,
    placeholder: "Nhập từ liên kết",
    explanation: item.explanation,
  }));
  return inputRoundsGame(root, ctx, rounds);
};

/* 135 — Micro Story */
const microStory: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const sets = [
    ["chìa khóa", "cơn mưa", "con mèo"],
    ["ngọn hải đăng", "lá thư", "chiếc thuyền"],
    ["robot", "khu vườn", "mặt trăng"],
    ["cầu thang", "tiếng chuông", "bản đồ"],
    ["hạt giống", "sa mạc", "người bạn"],
    ["chiếc gương", "thư viện", "cơn gió"],
  ];
  const words = ctx.rng.pick(sets);
  const minWords = [35, 50, 65][ctx.difficulty - 1];
  const maxWords = minWords + 55;
  const ending = ctx.rng.pick(["và mọi thứ bắt đầu lại", "nhưng đó chưa phải kết thúc", "từ hôm đó, không ai quên được"]);
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(`Viết truyện ngắn ${minWords}–${maxWords} từ, chứa đủ 3 từ khóa: ${words.join(" · ")}. Ít nhất 3 câu và kết thúc bằng: “…${ending}”.`));
  const area = el("textarea", "text-input");
  area.rows = 8;
  area.style.width = "min(44rem, 100%)";
  area.style.borderRadius = "1rem";
  area.placeholder = "Viết câu chuyện của bạn ở đây…";
  area.setAttribute("aria-label", "Viết truyện ngắn");
  const stats = el("div", "game-feedback", "0 từ · 0/3 từ khóa");
  const submit = button("Nộp truyện", "btn btn-primary", () => endGame());
  submit.dataset.testid = "primary-action";
  wrap.append(area, stats, submit);
  root.appendChild(wrap);

  const analyze = () => {
    const textValue = area.value.trim();
    const wordList = textValue ? textValue.split(/\s+/) : [];
    const norm = normalizeText(textValue);
    const keywordsHit = words.filter((w) => norm.includes(normalizeText(w))).length;
    const sentences = (textValue.match(/[.!?…]+/g) ?? []).length;
    const uniqueRatio = wordList.length ? new Set(wordList.map((w) => normalizeText(w))).size / wordList.length : 0;
    const hasEnding = norm.replace(/[.!?…]+$/, "").endsWith(normalizeText(ending).replace(/[.!?…]+$/, ""));
    return { wordList, keywordsHit, sentences, uniqueRatio, hasEnding };
  };
  area.addEventListener("input", () => {
    const a = analyze();
    stats.textContent = `${a.wordList.length} từ · ${a.keywordsHit}/3 từ khóa · ${a.sentences} câu · kết thúc đúng: ${a.hasEnding ? "có" : "chưa"}`;
    ctx.setProgress(a.keywordsHit, 3);
  });
  let ended = false;
  function endGame() {
    if (ended) return;
    ended = true;
    const a = analyze();
    let score = 0;
    score += a.keywordsHit * 15; // 45
    score += a.wordList.length >= minWords && a.wordList.length <= maxWords ? 25 : a.wordList.length >= minWords * 0.7 ? 12 : 0;
    score += a.sentences >= 3 ? 10 : a.sentences * 3;
    score += a.hasEnding ? 10 : 0;
    score += Math.round(clamp(a.uniqueRatio, 0, 0.85) / 0.85 * 10);
    finish({
      score: Math.min(100, score), maxScore: 100, correct: a.keywordsHit, total: 3,
      message: `Truyện ${a.wordList.length} từ, chứa ${a.keywordsHit}/3 từ khóa, ${a.sentences} câu, độ đa dạng từ ${Math.round(a.uniqueRatio * 100)}%.`,
      details: { words: a.wordList.length, keywords: a.keywordsHit, sentences: a.sentences, ending: a.hasEnding },
    });
  }
  ctx.setProgress(0, 3);
  ctx.setStatus("Chấm theo ràng buộc: từ khóa, độ dài, số câu, câu kết và đa dạng từ.");
  window.setTimeout(() => area.focus(), 30);
  return { dispose: () => bag.dispose() };
};

/* 136 — Shape Composition */
const shapeComposition: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const targets = [
    { name: "ngôi nhà", zones: [{ label: "mái (tam giác phía trên)", shape: "triangle", yMax: 210 }, { label: "thân (vuông/tròn ở giữa)", shape: "square", yMin: 210, yMax: 380 }, { label: "cửa (hình nhỏ phía dưới)", shape: "rect", yMin: 330 }] },
    { name: "tên lửa", zones: [{ label: "mũi (tam giác phía trên)", shape: "triangle", yMax: 190 }, { label: "thân (chữ nhật ở giữa)", shape: "rect", yMin: 170, yMax: 390 }, { label: "cửa sổ (tròn trên thân)", shape: "circle", yMin: 190, yMax: 340 }] },
    { name: "con thuyền", zones: [{ label: "buồm (tam giác phía trên)", shape: "triangle", yMax: 300 }, { label: "thân thuyền (chữ nhật phía dưới)", shape: "rect", yMin: 320 }, { label: "mặt trời (tròn phía trên)", shape: "circle", yMax: 200 }] },
  ];
  const target = ctx.rng.pick(targets);
  const maxPieces = [10, 8, 6][ctx.difficulty - 1];
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(`Dựng hình “${target.name}” bằng tối đa ${maxPieces} mảnh. Cần: ${target.zones.map((z) => z.label).join("; ")}. Bấm nút hình để thêm, kéo để đặt vị trí.`));
  const holder = el("div");
  holder.style.width = "100%";
  const feedback = feedbackBox();
  const palette = el("div", "bin-row");
  wrap.append(holder, palette, feedback);
  root.appendChild(wrap);
  const stage = new CanvasStage(holder, 800, 520);
  stage.canvas.dataset.testid = "primary-action";
  bag.add(() => stage.dispose());

  interface Piece { shape: string; x: number; y: number; color: string; size: number }
  const pieces: Piece[] = [];
  const colors = ["#f97316", "#38bdf8", "#a78bfa", "#22c55e", "#facc15", "#fb7185"];
  let colorIndex = 0;
  let dragging: Piece | null = null;

  const shapeButtons: Array<[string, string]> = [["triangle", "▲ Tam giác"], ["square", "■ Vuông"], ["rect", "▬ Chữ nhật"], ["circle", "● Tròn"]];
  shapeButtons.forEach(([shape, label], i) => {
    const btn = button(label, "btn bin-btn", () => {
      if (pieces.length >= maxPieces) {
        setFeedback(feedback, `Đã đủ ${maxPieces} mảnh. Kéo thả để chỉnh hoặc nộp bài.`, "bad");
        return;
      }
      pieces.push({ shape, x: 400 + (pieces.length % 5 - 2) * 55, y: 260 + Math.floor(pieces.length / 5) * 60, color: colors[colorIndex++ % colors.length], size: 52 });
      ctx.setProgress(pieces.length, maxPieces);
      ctx.setStatus(`Đã dùng ${pieces.length}/${maxPieces} mảnh.`);
    });
    if (i === 0) btn.dataset.testid = "primary-action";
    palette.appendChild(btn);
  });
  const undoBtn = button("Xóa mảnh cuối", "btn", () => { pieces.pop(); ctx.setProgress(pieces.length, maxPieces); });
  const submit = button("Nộp tác phẩm", "btn btn-primary", () => endGame());
  palette.append(undoBtn, submit);

  stage.onPointer("pointerdown", (pos) => {
    dragging = [...pieces].reverse().find((p) => Math.hypot(pos.x - p.x, pos.y - p.y) < p.size + 16) ?? null;
  });
  stage.onPointer("pointermove", (pos) => {
    if (dragging) { dragging.x = clamp(pos.x, 40, 760); dragging.y = clamp(pos.y, 40, 480); }
  });
  stage.onPointer("pointerup", () => { dragging = null; });

  let ended = false;
  function endGame() {
    if (ended) return;
    ended = true;
    let zoneHits = 0;
    for (const zone of target.zones) {
      const hit = pieces.some((p) =>
        p.shape === zone.shape &&
        (zone.yMin === undefined || p.y >= zone.yMin) &&
        (zone.yMax === undefined || p.y <= zone.yMax));
      if (hit) zoneHits += 1;
    }
    const distinctShapes = new Set(pieces.map((p) => p.shape)).size;
    const distinctColors = new Set(pieces.map((p) => p.color)).size;
    const score = Math.round((zoneHits / target.zones.length) * 60 + Math.min(20, distinctShapes * 5) + Math.min(20, distinctColors * 4));
    finish({
      score: Math.min(100, score), maxScore: 100, correct: zoneHits, total: target.zones.length,
      message: `Đạt ${zoneHits}/${target.zones.length} bộ phận bắt buộc, dùng ${pieces.length} mảnh, ${distinctShapes} loại hình, ${distinctColors} màu.`,
      details: { pieces: pieces.length, zoneHits, distinctShapes, distinctColors },
    });
  }

  stage.onDraw(() => {
    const c = stage.ctx;
    stage.clear();
    c.strokeStyle = "rgba(148,163,184,.35)";
    c.setLineDash([7, 7]);
    c.strokeRect(180, 60, 440, 420);
    c.setLineDash([]);
    for (const p of pieces) {
      c.fillStyle = p.color;
      c.strokeStyle = "#fff";
      c.lineWidth = 2;
      c.beginPath();
      if (p.shape === "circle") c.arc(p.x, p.y, p.size * 0.62, 0, Math.PI * 2);
      else if (p.shape === "square") c.rect(p.x - p.size * 0.62, p.y - p.size * 0.62, p.size * 1.24, p.size * 1.24);
      else if (p.shape === "rect") c.rect(p.x - p.size * 0.95, p.y - p.size * 0.45, p.size * 1.9, p.size * 0.9);
      else { c.moveTo(p.x, p.y - p.size * 0.75); c.lineTo(p.x + p.size * 0.72, p.y + p.size * 0.6); c.lineTo(p.x - p.size * 0.72, p.y + p.size * 0.6); c.closePath(); }
      c.fill();
      c.stroke();
    }
    c.fillStyle = "#e2e8f0";
    c.font = "700 20px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(`Đề: ${target.name} · ${pieces.length}/${maxPieces} mảnh`, 400, 34);
  });
  stage.startLoop();
  ctx.setProgress(0, maxPieces);
  ctx.setStatus("Thêm mảnh rồi kéo vào vị trí.");
  return { dispose: () => bag.dispose() };
};

/* 137 — Emotion Recognition */
function faceCanvas(emotion: string, subtle: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 300;
  canvas.style.width = "min(17rem, 80vw)";
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fde68a";
  c.beginPath(); c.arc(150, 150, 118, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "#92400e"; c.lineWidth = 4; c.stroke();
  const k = subtle ? 0.55 : 1;
  // brows
  c.strokeStyle = "#422006"; c.lineWidth = 7; c.lineCap = "round";
  const brow = (x1: number, y1: number, x2: number, y2: number) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  if (emotion === "giận") { brow(78, 92, 122, 112); brow(222, 92, 178, 112); }
  else if (emotion === "sợ" || emotion === "ngạc nhiên") { brow(80, 84 - 8 * k, 122, 78 - 8 * k); brow(178, 78 - 8 * k, 220, 84 - 8 * k); }
  else if (emotion === "buồn") { brow(80, 104, 122, 88); brow(178, 88, 220, 104); }
  else { brow(80, 92, 122, 92); brow(178, 92, 220, 92); }
  // eyes
  const eyeR = emotion === "sợ" || emotion === "ngạc nhiên" ? 15 : emotion === "giận" ? 8 : 11;
  c.fillStyle = "#1c1917";
  c.beginPath(); c.arc(102, 132, eyeR, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(198, 132, eyeR, 0, Math.PI * 2); c.fill();
  // mouth
  c.strokeStyle = "#7c2d12"; c.lineWidth = 8;
  c.beginPath();
  if (emotion === "vui") c.arc(150, 178, 52, Math.PI * 0.15, Math.PI * 0.85);
  else if (emotion === "buồn") c.arc(150, 252, 46, Math.PI * 1.15, Math.PI * 1.85);
  else if (emotion === "giận") { c.moveTo(112, 222); c.lineTo(188, 222); }
  else if (emotion === "ngạc nhiên" || emotion === "sợ") { c.fillStyle = "#7c2d12"; c.ellipse(150, 216, 20 * k + 8, 30 * k + 8, 0, 0, Math.PI * 2); c.fill(); }
  else { c.moveTo(116, 214); c.lineTo(184, 214); }
  c.stroke();
  if (emotion === "vui") {
    c.fillStyle = "rgba(251,113,133,.55)";
    c.beginPath(); c.arc(82, 190, 20, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(218, 190, 20, 0, Math.PI * 2); c.fill();
  }
  return canvas;
}

const emotionRecognition: MiniGameFactory = (root, ctx) => {
  const emotions = ["vui", "buồn", "giận", "sợ", "ngạc nhiên", "bình tĩnh"];
  const count = [5, 7, 9][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = Array.from({ length: count }, () => {
    const emotion = ctx.rng.pick(emotions);
    const wrong = ctx.rng.sample(emotions.filter((e) => e !== emotion), 3);
    return {
      prompt: "Khuôn mặt này thể hiện cảm xúc gì?",
      visual: faceCanvas(emotion, ctx.difficulty >= 3),
      options: shuffledOptions(ctx, emotion, wrong),
      explanation: `Đó là cảm xúc “${emotion}” — nhìn lông mày, mắt và miệng.`,
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
};

/* 138 — False Belief */
const falseBelief: MiniGameFactory = (root, ctx) => {
  const bank: Array<{ story: string; answer: string; wrong: string[]; why: string }> = [
    { story: "Lan cất kẹo vào hộp đỏ rồi ra ngoài. Minh lén chuyển kẹo sang hộp xanh. Lan quay lại, Lan sẽ tìm kẹo ở đâu trước?", answer: "Hộp đỏ", wrong: ["Hộp xanh", "Trên bàn", "Hỏi Minh ngay"], why: "Lan không thấy việc chuyển kẹo nên vẫn tin kẹo ở hộp đỏ." },
    { story: "Hùng thấy bạn đặt chìa khóa dưới thảm. Sau đó Hùng đi học, bạn chuyển chìa khóa vào ngăn kéo. Tối về, Hùng tin chìa khóa ở đâu?", answer: "Dưới thảm", wrong: ["Trong ngăn kéo", "Trên móc treo", "Trong túi bạn"], why: "Hùng không chứng kiến lần chuyển thứ hai." },
    { story: "Mai nghĩ hộp bánh còn đầy vì chưa ai mở. Thực ra em Mai đã ăn hết lúc Mai ngủ. Mai mời bạn ăn bánh, Mai đang tin điều gì?", answer: "Hộp còn bánh", wrong: ["Hộp đã hết", "Em đã ăn hết", "Bạn đã ăn"], why: "Niềm tin của Mai dựa trên thông tin cũ." },
    { story: "Tuấn nhìn thấy quả bóng lăn vào bụi cây A. Gió thổi bóng sang bụi B khi Tuấn quay lưng. Tuấn sẽ tìm ở đâu?", answer: "Bụi cây A", wrong: ["Bụi cây B", "Giữa sân", "Không tìm nữa"], why: "Tuấn chỉ biết vị trí cuối cùng mình nhìn thấy." },
    { story: "Cô giáo nói với cả lớp trừ An (An đang ở ngoài) rằng giờ kiểm tra đổi sang chiều. An sẽ chuẩn bị kiểm tra vào lúc nào?", answer: "Buổi sáng như lịch cũ", wrong: ["Buổi chiều", "Ngày mai", "Không kiểm tra"], why: "An chưa nhận được thông tin mới." },
    { story: "Bình giấu quà trong tủ, rồi đi vắng. Chị Bình chuyển quà lên kệ sách để gói lại. Bình về, Bình nghĩ quà ở đâu?", answer: "Trong tủ", wrong: ["Trên kệ sách", "Dưới gầm giường", "Đã bị lấy mất"], why: "Bình không biết quà đã bị chuyển." },
    { story: "Hoa thấy trời nắng nên không mang ô. Mây đen kéo đến sau khi Hoa vào lớp học kín. Giờ ra chơi, Hoa dự đoán thời tiết thế nào?", answer: "Vẫn nắng", wrong: ["Sắp mưa", "Đang bão", "Có tuyết"], why: "Hoa chưa thấy mây đen kéo đến." },
    { story: "Nam và Đức cùng thấy tiền trong ví trên bàn. Đức rời phòng, Nam lấy tiền đi mua sách. Đức quay lại, Đức tin tiền còn ở đâu?", answer: "Trong ví trên bàn", wrong: ["Trong tiệm sách", "Trong túi Nam", "Đã mất"], why: "Đức không thấy Nam lấy tiền." },
  ];
  const count = [4, 6, 8][ctx.difficulty - 1];
  const rounds = ctx.rng.sample(bank, count).map((item) => ({
    prompt: item.story,
    options: shuffledOptions(ctx, item.answer, item.wrong),
    explanation: item.why,
  }));
  return choiceRoundsGame(root, ctx, rounds);
};

/* 139 — Perspective Taking */
const perspectiveTaking: MiniGameFactory = (root, ctx) => {
  const objectSets = [
    ["cây", "nhà", "xe", "ghế"],
    ["bóng", "sách", "đèn", "cốc"],
    ["mèo", "chó", "chim", "cá"],
  ];
  const count = [4, 6, 8][ctx.difficulty - 1];
  const rounds: ChoiceRound[] = [];
  for (let r = 0; r < count; r += 1) {
    const objects = ctx.rng.sample(ctx.rng.pick(objectSets), ctx.difficulty === 1 ? 3 : 4);
    // positions left->right from above (north up); viewer stands at a side
    const viewer = ctx.rng.pick(["nam (nhìn lên phía bắc)", "bắc (nhìn xuống phía nam)", "tây (nhìn sang phía đông)", "đông (nhìn sang phía tây)"] as const);
    // Row along west-east axis; viewer south sees same L->R, north sees reversed.
    // Viewer west/east: nearest object is at that end; order near->far.
    let seen: string[];
    if (viewer.startsWith("nam")) seen = [...objects];
    else if (viewer.startsWith("bắc")) seen = [...objects].reverse();
    else if (viewer.startsWith("tây")) seen = [...objects];
    else seen = [...objects].reverse();
    const correct = seen.join(" → ");
    const wrongSet = new Set<string>();
    while (wrongSet.size < 3) {
      const shuffled = ctx.rng.shuffle(objects).join(" → ");
      if (shuffled !== correct) wrongSet.add(shuffled);
    }
    const axisNote = viewer.startsWith("nam") || viewer.startsWith("bắc")
      ? "Thứ tự trái → phải trong mắt người đó là gì?"
      : "Thứ tự gần → xa trong mắt người đó là gì?";
    rounds.push({
      prompt: `Nhìn từ trên xuống, các vật xếp thành hàng tây → đông: ${objects.join(" · ")}.\nMột người đứng ở phía ${viewer}. ${axisNote}`,
      options: shuffledOptions(ctx, correct, [...wrongSet]),
      explanation: `Từ phía ${viewer}, thứ tự nhìn thấy là: ${correct}.`,
    });
  }
  return choiceRoundsGame(root, ctx, rounds);
};

/* 140 — Social Cue Sorting */
const socialCueSorting: MiniGameFactory = (root, ctx) => {
  const bins = ["Lịch sự / phù hợp", "Thiếu lịch sự", "Trung tính"];
  const bank: Array<{ label: string; bin: number }> = [
    { label: "Nói cảm ơn khi được giúp", bin: 0 },
    { label: "Chen ngang khi người khác đang nói", bin: 1 },
    { label: "Đi bộ trên vỉa hè", bin: 2 },
    { label: "Giữ cửa cho người đi sau", bin: 0 },
    { label: "Mở loa điện thoại ồn trong thư viện", bin: 1 },
    { label: "Uống nước khi khát", bin: 2 },
    { label: "Xin lỗi khi va vào người khác", bin: 0 },
    { label: "Chê bai ngoại hình người lạ", bin: 1 },
    { label: "Đọc sách ở công viên", bin: 2 },
    { label: "Nhường ghế cho người cao tuổi", bin: 0 },
    { label: "Đọc tin nhắn riêng của bạn khi chưa được phép", bin: 1 },
    { label: "Đội mũ khi trời nắng", bin: 2 },
    { label: "Lắng nghe và gật đầu khi bạn chia sẻ", bin: 0 },
    { label: "Cố ý đến muộn mà không báo trước", bin: 1 },
    { label: "Đi thang máy lên tầng 5", bin: 2 },
    { label: "Hỏi ý kiến trước khi mượn đồ", bin: 0 },
  ];
  const count = [8, 12, 16][ctx.difficulty - 1];
  return sortingGame(root, ctx, {
    prompt: "Chọn một hành vi, rồi chọn nhóm phù hợp nhất trong bối cảnh thông thường.",
    bins,
    items: ctx.rng.sample(bank, count),
  });
};

/* 141 — Geography Guess */
const geographyGuess: MiniGameFactory = (root, ctx) => {
  const bank: Array<{ clue: string; answer: string; wrong: string[]; why: string }> = [
    { clue: "Thủ đô Hà Nội, sông Hồng, vịnh Hạ Long.", answer: "Việt Nam", wrong: ["Thái Lan", "Lào", "Campuchia"], why: "Hà Nội và vịnh Hạ Long thuộc Việt Nam." },
    { clue: "Thủ đô Tokyo, núi Phú Sĩ, quần đảo ở Đông Á.", answer: "Nhật Bản", wrong: ["Hàn Quốc", "Trung Quốc", "Đài Loan"], why: "Tokyo và Phú Sĩ là biểu tượng của Nhật Bản." },
    { clue: "Thủ đô Paris, tháp Eiffel, sông Seine.", answer: "Pháp", wrong: ["Ý", "Tây Ban Nha", "Đức"], why: "Paris và tháp Eiffel ở Pháp." },
    { clue: "Thủ đô Canberra, nhà hát Opera Sydney, chuột túi.", answer: "Úc", wrong: ["New Zealand", "Canada", "Anh"], why: "Canberra là thủ đô của Úc." },
    { clue: "Thủ đô Cairo, sông Nile, kim tự tháp Giza.", answer: "Ai Cập", wrong: ["Maroc", "Tunisia", "Sudan"], why: "Kim tự tháp Giza nằm ở Ai Cập." },
    { clue: "Thủ đô Brasília, rừng Amazon, lễ hội Carnival Rio.", answer: "Brazil", wrong: ["Argentina", "Peru", "Chile"], why: "Brazil là nước lớn nhất Nam Mỹ." },
    { clue: "Thủ đô Ottawa, thác Niagara phía bắc, lá phong.", answer: "Canada", wrong: ["Mỹ", "Mexico", "Iceland"], why: "Ottawa là thủ đô Canada." },
    { clue: "Thủ đô Seoul, sông Hàn, kim chi.", answer: "Hàn Quốc", wrong: ["Nhật Bản", "Triều Tiên", "Mông Cổ"], why: "Seoul là thủ đô Hàn Quốc." },
    { clue: "Thủ đô Bangkok, sông Chao Phraya, chùa Wat Arun.", answer: "Thái Lan", wrong: ["Malaysia", "Myanmar", "Việt Nam"], why: "Bangkok là thủ đô Thái Lan." },
    { clue: "Thủ đô Rome, đấu trường Colosseum, hình chiếc ủng.", answer: "Ý", wrong: ["Hy Lạp", "Pháp", "Bồ Đào Nha"], why: "Ý có hình dáng như chiếc ủng." },
    { clue: "Thủ đô Reykjavik, đảo núi lửa và sông băng ở Bắc Đại Tây Dương.", answer: "Iceland", wrong: ["Ireland", "Na Uy", "Phần Lan"], why: "Reykjavik là thủ đô Iceland." },
    { clue: "Thủ đô Nairobi, thảo nguyên Maasai Mara, hươu cao cổ.", answer: "Kenya", wrong: ["Tanzania", "Ethiopia", "Nam Phi"], why: "Nairobi là thủ đô Kenya." },
  ];
  const count = [5, 8, 10][ctx.difficulty - 1];
  const rounds = ctx.rng.sample(bank, count).map((item) => ({
    prompt: `Đây là quốc gia nào?\n${item.clue}`,
    options: shuffledOptions(ctx, item.answer, item.wrong),
    explanation: item.why,
  }));
  return choiceRoundsGame(root, ctx, rounds);
};

/* 142 — Science Prediction */
const sciencePrediction: MiniGameFactory = (root, ctx) => {
  const bank: Array<{ q: string; answer: string; wrong: string[]; why: string }> = [
    { q: "Thả một viên đá và một tờ giấy phẳng từ cùng độ cao trong không khí. Vật nào chạm đất trước?", answer: "Viên đá", wrong: ["Tờ giấy", "Cùng lúc", "Không vật nào rơi"], why: "Giấy bị sức cản không khí làm chậm nhiều hơn." },
    { q: "Đun nước trong ấm kín có vòi hở, hơi nước thoát ra mạnh nhất khi nào?", answer: "Khi nước sôi", wrong: ["Khi nước lạnh", "Khi tắt bếp lâu", "Không bao giờ"], why: "Nước sôi tạo hơi nước nhanh nhất." },
    { q: "Đặt cây xanh trong tối hoàn toàn nhiều ngày, cây sẽ thế nào?", answer: "Yếu dần, lá nhạt màu", wrong: ["Xanh tốt hơn", "Ra hoa ngay", "Không thay đổi"], why: "Cây cần ánh sáng để quang hợp." },
    { q: "Nam châm đưa gần đinh sắt và gần cục tẩy. Vật nào bị hút?", answer: "Đinh sắt", wrong: ["Cục tẩy", "Cả hai", "Không vật nào"], why: "Nam châm hút vật liệu sắt từ." },
    { q: "Cho đá lạnh vào ly nước ấm. Nhiệt độ nước sẽ?", answer: "Giảm xuống", wrong: ["Tăng lên", "Giữ nguyên mãi", "Sôi lên"], why: "Đá thu nhiệt để tan chảy." },
    { q: "Bóng đèn nối với pin bằng dây đồng kín mạch. Đèn sẽ?", answer: "Sáng", wrong: ["Tối", "Nổ ngay", "Đổi màu xanh"], why: "Mạch kín cho dòng điện chạy qua đèn." },
    { q: "Thả quả bóng cao su xuống sàn cứng, nó sẽ?", answer: "Nảy lên thấp hơn độ cao thả", wrong: ["Nảy cao hơn mãi", "Đứng yên trên không", "Tan chảy"], why: "Một phần năng lượng mất đi khi va chạm." },
    { q: "Muối cho vào nước và khuấy đều. Điều gì xảy ra?", answer: "Muối tan trong nước", wrong: ["Muối nổi thành lớp dầu", "Nước biến thành đá", "Muối bốc cháy"], why: "Muối ăn tan tốt trong nước." },
    { q: "Mặt Trăng sáng trên bầu trời đêm chủ yếu vì?", answer: "Phản chiếu ánh sáng Mặt Trời", wrong: ["Tự phát sáng như đèn", "Phản chiếu đèn thành phố", "Cháy khí"], why: "Ánh trăng là ánh sáng Mặt Trời phản chiếu." },
    { q: "Để một ly nước đá ngoài trời nóng, mặt ngoài ly xuất hiện giọt nước vì?", answer: "Hơi nước trong không khí ngưng tụ", wrong: ["Nước thấm qua thủy tinh", "Đá bốc hơi ra ngoài", "Ly tự tiết nước"], why: "Không khí ẩm gặp bề mặt lạnh nên ngưng tụ." },
    { q: "Hai xe cùng tốc độ, xe nặng hơn cần quãng phanh thế nào (cùng điều kiện)?", answer: "Thường dài hơn", wrong: ["Ngắn hơn hẳn", "Bằng 0", "Không cần phanh"], why: "Khối lượng lớn hơn có động lượng lớn hơn." },
    { q: "Trộn giấm với baking soda, hiện tượng nổi bật là?", answer: "Sủi bọt khí CO₂", wrong: ["Đóng băng", "Phát sáng", "Đổi thành kim loại"], why: "Axit + bazơ tạo khí carbon dioxide." },
  ];
  const count = [5, 8, 10][ctx.difficulty - 1];
  const rounds = ctx.rng.sample(bank, count).map((item) => ({
    prompt: item.q,
    options: shuffledOptions(ctx, item.answer, item.wrong),
    explanation: item.why,
  }));
  return choiceRoundsGame(root, ctx, rounds);
};

/* 143 — Timeline Ordering */
const timelineOrdering: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const sets: Array<Array<{ label: string; year: number }>> = [
    [
      { label: "Kim tự tháp Giza được xây", year: -2560 },
      { label: "Đế chế La Mã thành lập", year: -27 },
      { label: "Máy in Gutenberg", year: 1440 },
      { label: "Con người lần đầu lên Mặt Trăng", year: 1969 },
      { label: "World Wide Web ra đời", year: 1989 },
      { label: "Điện thoại thông minh phổ biến toàn cầu", year: 2007 },
    ],
    [
      { label: "Bánh xe xuất hiện", year: -3500 },
      { label: "Vạn Lý Trường Thành bắt đầu xây dựng lớn", year: -220 },
      { label: "Kính thiên văn Galileo quan sát bầu trời", year: 1610 },
      { label: "Máy hơi nước công nghiệp", year: 1776 },
      { label: "Bóng đèn điện thương mại", year: 1879 },
      { label: "Máy bay có động cơ đầu tiên", year: 1903 },
      { label: "Internet mở cho công chúng", year: 1991 },
    ],
    [
      { label: "Chữ viết hình nêm Sumer", year: -3400 },
      { label: "Olympic cổ đại đầu tiên", year: -776 },
      { label: "La bàn hàng hải ở Trung Quốc", year: 1044 },
      { label: "Kính hiển vi quan sát vi sinh vật", year: 1674 },
      { label: "Vắc-xin đậu mùa Jenner", year: 1796 },
      { label: "Thuyết tiến hóa Darwin công bố", year: 1859 },
      { label: "DNA cấu trúc xoắn kép công bố", year: 1953 },
      { label: "Kính viễn vọng Hubble phóng lên", year: 1990 },
    ],
  ];
  const set = ctx.rng.pick(sets);
  const count = Math.min(set.length, [4, 6, 8][ctx.difficulty - 1]);
  const events = [...set].sort((a, b) => a.year - b.year).slice(0, count);
  const shuffled = ctx.rng.shuffle(events);
  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox("Bấm các sự kiện theo thứ tự thời gian từ xưa nhất đến gần nhất."));
  const chosenBox = el("div", "game-visual", "Chưa chọn sự kiện nào.");
  chosenBox.style.fontSize = "1.05rem";
  const grid = el("div", "choice-grid");
  const feedback = feedbackBox();
  wrap.append(chosenBox, grid, feedback);
  root.appendChild(wrap);

  const picked: typeof events = [];
  let correctPositions = 0;
  shuffled.forEach((event, i) => {
    const btn = button(event.label, "btn choice-btn", () => {
      btn.disabled = true;
      const expected = events[picked.length];
      const isCorrect = event === expected;
      if (isCorrect) correctPositions += 1;
      btn.classList.add(isCorrect ? "is-correct" : "is-wrong");
      picked.push(event);
      chosenBox.textContent = picked.map((e, idx) => `${idx + 1}. ${e.label} (${e.year < 0 ? `${-e.year} TCN` : e.year})`).join("\n");
      ctx.setProgress(picked.length, events.length);
      ctx.setStatus(`Đã xếp ${picked.length}/${events.length} · đúng vị trí ${correctPositions}`);
      if (picked.length >= events.length) {
        bag.timeout(() => {
          finish({
            score: correctPositions * 10, maxScore: events.length * 10, correct: correctPositions, total: events.length,
            message: `Xếp đúng vị trí ${correctPositions}/${events.length} sự kiện. Thứ tự đúng: ${events.map((e) => e.label).join(" → ")}.`,
          });
        }, 900);
      }
    });
    if (i === 0) btn.dataset.testid = "primary-action";
    grid.appendChild(btn);
  });
  ctx.setProgress(0, events.length);
  ctx.setStatus("Bấm sự kiện xưa nhất trước.");
  return { dispose: () => bag.dispose() };
};

/* 144 — Resource Decision */
const resourceDecision: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const finish = finisher(ctx);
  const scenarios = [
    {
      title: "Bạn có 100 điểm ngân sách cho một hội chợ trường. Phân bổ cho 3 hạng mục để tổng hiệu quả cao nhất.",
      projects: [
        { name: "Trang trí", per10: 7, cap: 50 },
        { name: "Âm thanh", per10: 9, cap: 40 },
        { name: "Quà tặng", per10: 5, cap: 70 },
      ],
    },
    {
      title: "Đội robot có 100 điểm tài nguyên. Phân bổ cho khung, cảm biến và pin để điểm thi đấu cao nhất.",
      projects: [
        { name: "Khung chắc", per10: 6, cap: 60 },
        { name: "Cảm biến", per10: 10, cap: 40 },
        { name: "Pin dự phòng", per10: 4, cap: 80 },
      ],
    },
    {
      title: "Khu vườn cộng đồng có 100 điểm. Phân bổ cho hạt giống, tưới nước và phân bón.",
      projects: [
        { name: "Hạt giống", per10: 8, cap: 50 },
        { name: "Tưới nước", per10: 9, cap: 50 },
        { name: "Phân bón", per10: 5, cap: 60 },
      ],
    },
    {
      title: "Chiến dịch truyền thông có 100 điểm. Phân bổ cho nội dung, quảng cáo và sự kiện.",
      projects: [
        { name: "Nội dung", per10: 9, cap: 60 },
        { name: "Quảng cáo", per10: 7, cap: 50 },
        { name: "Sự kiện", per10: 11, cap: 30 },
      ],
    },
  ];
  const roundsCount = [2, 3, 4][ctx.difficulty - 1];
  const chosen = ctx.rng.sample(scenarios, roundsCount);
  let round = 0;
  let totalScore = 0;

  const optimal = (projects: typeof scenarios[0]["projects"]) => {
    let best = 0;
    for (let a = 0; a <= 100; a += 10) for (let b = 0; b <= 100 - a; b += 10) {
      const cAlloc = 100 - a - b;
      const alloc = [a, b, cAlloc];
      const value = projects.reduce((sum, p, i) => sum + (Math.min(alloc[i], p.cap) / 10) * p.per10, 0);
      best = Math.max(best, value);
    }
    return best;
  };

  const render = () => {
    if (bag.isDisposed) return;
    if (round >= chosen.length) {
      finish({
        score: totalScore, maxScore: chosen.length * 100, correct: totalScore, total: chosen.length * 100,
        message: `Hiệu quả phân bổ đạt ${totalScore}/${chosen.length * 100} so với phương án tối ưu.`,
      });
      return;
    }
    const scenario = chosen[round];
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(`${scenario.title}\nMỗi hạng mục: hiệu quả mỗi 10 điểm và trần hữu ích được ghi rõ. Tổng phải đúng 100.`));
    const sliders: HTMLInputElement[] = [];
    const labels: HTMLDivElement[] = [];
    scenario.projects.forEach((project, i) => {
      const label = el("div", "game-feedback", "");
      const slider = el("input", "game-slider");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.step = "10";
      slider.value = i === 0 ? "40" : i === 1 ? "30" : "30";
      slider.setAttribute("aria-label", `Phân bổ cho ${project.name}`);
      sliders.push(slider);
      labels.push(label);
      wrap.append(label, slider);
    });
    const totalLabel = el("div", "slider-value", "");
    const feedback = feedbackBox();
    const update = () => {
      const alloc = sliders.map((s) => Number(s.value));
      const sum = alloc.reduce((a, b) => a + b, 0);
      scenario.projects.forEach((project, i) => {
        labels[i].textContent = `${project.name}: ${alloc[i]} điểm · hiệu quả ${project.per10}/10 điểm · trần hữu ích ${project.cap}`;
      });
      totalLabel.textContent = `Tổng: ${sum}/100`;
      totalLabel.style.color = sum === 100 ? "#86efac" : "#fca5a5";
      ctx.setProgress(round, chosen.length);
      ctx.setStatus(`Tình huống ${round + 1}/${chosen.length} · tổng phân bổ ${sum}/100`);
    };
    sliders.forEach((s) => s.addEventListener("input", update));
    let locked = false;
    const submit = button("Chốt phân bổ", "btn btn-primary", () => {
      if (locked) return;
      const alloc = sliders.map((s) => Number(s.value));
      const sum = alloc.reduce((a, b) => a + b, 0);
      if (sum !== 100) {
        setFeedback(feedback, `Tổng đang là ${sum}, cần đúng 100.`, "bad");
        return;
      }
      locked = true;
      const value = scenario.projects.reduce((acc, p, i) => acc + (Math.min(alloc[i], p.cap) / 10) * p.per10, 0);
      const best = optimal(scenario.projects);
      const earned = Math.round((value / best) * 100);
      totalScore += earned;
      ctx.audio.feedback(earned >= 80 ? "good" : "bad");
      setFeedback(feedback, `Hiệu quả ${value} so với tối ưu ${best} → ${earned} điểm. Điểm vượt trần hữu ích không tạo thêm hiệu quả.`, earned >= 80 ? "good" : "bad");
      bag.timeout(() => { round += 1; render(); }, 1600);
    });
    submit.dataset.testid = "primary-action";
    wrap.append(totalLabel, submit, feedback);
    root.appendChild(wrap);
    update();
  };
  render();
  return { dispose: () => bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "alternate-uses": alternateUses,
  "remote-associates": remoteAssociates,
  "micro-story": microStory,
  "shape-composition": shapeComposition,
  "emotion-recognition": emotionRecognition,
  "false-belief": falseBelief,
  "perspective-taking": perspectiveTaking,
  "social-cue-sorting": socialCueSorting,
  "geography-guess": geographyGuess,
  "science-prediction": sciencePrediction,
  "timeline-ordering": timelineOrdering,
  "resource-decision": resourceDecision,
};

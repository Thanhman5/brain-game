import {
  DisposeBag,
  button,
  choiceGrid,
  el,
  feedbackBox,
  normalizeText,
  promptBox,
  setFeedback,
  textInputRow,
} from "../shell/dom";
import { choiceRoundsGame, inputRoundsGame, type ChoiceRound } from "../shell/engines";
import type { MiniGameContext, MiniGameFactory, MiniGameInstance } from "../shell/types";

const roundCount = (ctx: MiniGameContext): number => [5, 7, 9][ctx.difficulty - 1];

interface Qa {
  prompt: string;
  answer: string;
  options?: string[];
  explanation: string;
  visual?: string;
}

function choiceGame(root: HTMLElement, ctx: MiniGameContext, pool: Qa[]): MiniGameInstance {
  const selected = ctx.rng.sample(pool, Math.min(roundCount(ctx), pool.length));
  const rounds: ChoiceRound[] = selected.map((qa) => {
    const distractors = qa.options
      ? qa.options.filter((option) => option !== qa.answer)
      : ctx.rng.sample(
          pool.map((item) => item.answer).filter((answer) => answer !== qa.answer),
          3,
        );
    const labels = ctx.rng.shuffle([qa.answer, ...distractors.slice(0, 3)]);
    return {
      prompt: qa.prompt,
      visual: qa.visual,
      explanation: qa.explanation,
      options: labels.map((label) => ({ label, correct: label === qa.answer })),
    };
  });
  return choiceRoundsGame(root, ctx, rounds);
}

/* ------------------------------- 73 Anagram ------------------------------ */

const ANAGRAMS: Record<number, Array<{ answer: string; hint: string }>> = {
  1: [
    { answer: "học tập", hint: "Việc làm ở trường" },
    { answer: "bạn bè", hint: "Người thân thiết cùng trang lứa" },
    { answer: "mặt trời", hint: "Ngôi sao chiếu sáng ban ngày" },
    { answer: "cây xanh", hint: "Thực vật có lá" },
    { answer: "mưa rào", hint: "Cơn mưa ngắn, hạt lớn" },
    { answer: "bánh mì", hint: "Món ăn làm từ bột mì" },
    { answer: "xe đạp", hint: "Phương tiện hai bánh dùng sức người" },
    { answer: "hoa hồng", hint: "Loài hoa có gai" },
    { answer: "sông dài", hint: "Dòng nước chảy ra biển" },
  ],
  2: [
    { answer: "thư viện", hint: "Nơi mượn và đọc sách" },
    { answer: "khám phá", hint: "Tìm ra điều chưa biết" },
    { answer: "sáng tạo", hint: "Tạo ra cái mới" },
    { answer: "kiên nhẫn", hint: "Chịu đựng chờ đợi, không nóng vội" },
    { answer: "trí tưởng", hint: "Khả năng hình dung trong đầu (hai tiếng đầu của một cụm quen thuộc)" },
    { answer: "bảo vệ", hint: "Giữ cho khỏi bị hại" },
    { answer: "phát triển", hint: "Lớn lên, tiến bộ hơn" },
    { answer: "hợp tác", hint: "Cùng làm việc với nhau" },
    { answer: "trách nhiệm", hint: "Việc mình phải gánh vác" },
  ],
  3: [
    { answer: "nghị lực", hint: "Sức mạnh tinh thần để vượt khó" },
    { answer: "tưởng tượng", hint: "Hình dung điều không có trước mắt" },
    { answer: "kỷ niệm chương", hint: "Huy chương ghi dấu một sự kiện" },
    { answer: "thí nghiệm", hint: "Làm thử để kiểm chứng" },
    { answer: "chuyên nghiệp", hint: "Làm việc có trình độ, bài bản" },
    { answer: "bền vững", hint: "Lâu dài, không dễ đổ vỡ" },
    { answer: "truyền thống", hint: "Nếp cũ được lưu truyền" },
    { answer: "khởi nghiệp", hint: "Bắt đầu dựng một doanh nghiệp" },
    { answer: "suy luận", hint: "Từ điều đã biết rút ra điều mới" },
  ],
};

const anagram: MiniGameFactory = (root, ctx) => {
  const pool = ANAGRAMS[ctx.difficulty];
  const selected = ctx.rng.sample(pool, Math.min(roundCount(ctx), pool.length));
  return inputRoundsGame(
    root,
    ctx,
    selected.map((item) => {
      const letters = item.answer.replace(/\s/g, "").split("");
      let scrambled = letters.join("");
      for (let attempt = 0; attempt < 20 && normalizeText(scrambled) === normalizeText(item.answer); attempt += 1) {
        scrambled = ctx.rng.shuffle(letters).join("");
      }
      return {
        prompt: `Sắp xếp các chữ cái thành từ/cụm từ đúng. Gợi ý: ${item.hint}.`,
        visual: scrambled.toUpperCase().split("").join(" · "),
        answers: [item.answer],
        placeholder: "Nhập từ/cụm từ",
        explanation: `Đáp án: ${item.answer}.`,
      };
    }),
  );
};

/* ----------------------------- 74 Word Ladder ---------------------------- */

const LADDERS: Record<number, string[][]> = {
  1: [
    ["bàn", "bán", "bạn"],
    ["mèo", "méo", "mẹo"],
    ["cây", "cấy", "cậy"],
    ["hoa", "hòa", "hỏa"],
    ["sông", "sống", "sổng"],
    ["nhà", "nhá", "nhả"],
  ],
  2: [
    ["ba", "bá", "bả", "bã"],
    ["co", "có", "cỏ", "cọ"],
    ["đi", "dí", "dì", "dị"],
    ["la", "lá", "lả", "lã"],
    ["ma", "má", "mả", "mã"],
    ["tay", "bay", "bày", "bầy"],
  ],
  3: [
    ["ba", "bá", "bả", "bã", "bạ"],
    ["đi", "dí", "dì", "dị", "dĩ"],
    ["la", "lá", "lả", "lã", "lạ"],
    ["ma", "má", "mả", "mã", "mạ"],
    ["tay", "bay", "bày", "bầy", "bậy"],
    ["cơm", "cớm", "cốm", "cốp", "cộp"],
  ],
};
const LADDER_DISTRACTORS = ["chó", "gà", "vịt", "nắng", "mưa", "sách", "bút", "đèn", "cửa", "trăng", "gió", "đất"];

const wordLadder: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const chain = ctx.rng.pick(LADDERS[ctx.difficulty]);
  const totalSteps = chain.length - 1;
  let step = 0;
  let correct = 0;
  let finished = false;

  const render = () => {
    if (bag.isDisposed || finished) return;
    if (step >= totalSteps) {
      finished = true;
      ctx.finish({
        score: correct * 10,
        maxScore: totalSteps * 10,
        correct,
        total: totalSteps,
        message: `Hoàn thành thang từ ${chain.join(" → ")} với ${correct}/${totalSteps} bước đúng ngay lần đầu.`,
      });
      return;
    }
    ctx.setProgress(step + 1, totalSteps);
    ctx.setStatus(`Bước ${step + 1}/${totalSteps}: đổi đúng một chữ/dấu thanh`);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(`Từ “${chain[step]}” hãy đổi đúng một chữ cái hoặc dấu thanh để tiến tới “${chain[chain.length - 1]}”.`));
    const visual = el("div", "game-visual", chain.slice(0, step + 1).join(" → ") + " → ?");
    const feedback = feedbackBox();
    const optionCount = ctx.difficulty + 2;
    const distractors = ctx.rng.sample(
      LADDER_DISTRACTORS.filter((word) => !chain.includes(word)),
      optionCount - 1,
    );
    const labels = ctx.rng.shuffle([chain[step + 1], ...distractors]);
    const grid = choiceGrid(
      labels.map((label) => ({ label, correct: label === chain[step + 1] })),
      (option) => {
        if (option.correct) {
          correct += 1;
          ctx.audio.feedback("good");
          setFeedback(feedback, "Đúng một bước của thang từ.", "good");
        } else {
          ctx.audio.feedback("bad");
          setFeedback(feedback, `Bước đúng là “${chain[step + 1]}”.`, "bad");
        }
        bag.timeout(() => {
          step += 1;
          render();
        }, 1000);
      },
    );
    wrap.append(visual, grid, feedback);
    root.appendChild(wrap);
  };
  render();
  return { dispose: () => bag.dispose() };
};

/* ------------------------- 75/76 Fluency (timed) ------------------------- */

interface FluencyConfig {
  prompt: string;
  accepted: string[];
  seconds: number;
  target: number;
  placeholder: string;
  validate?: (normalized: string) => boolean;
}

function fluencyGame(root: HTMLElement, ctx: MiniGameContext, config: FluencyConfig): MiniGameInstance {
  const bag = new DisposeBag();
  const accepted = new Set(config.accepted.map(normalizeText));
  const found = new Set<string>();
  let secondsLeft = config.seconds;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const prompt = promptBox(config.prompt);
  const timer = el("div", "game-visual", `${secondsLeft} giây · Đã tìm 0/${config.target}`);
  const list = el("div", "game-feedback", "Chưa có từ nào.");
  const feedback = feedbackBox();

  let timerId = 0;
  const finish = () => {
    if (finished || bag.isDisposed) return;
    finished = true;
    window.clearInterval(timerId);
    const valid = Math.min(found.size, config.target);
    ctx.setProgress(valid, config.target);
    ctx.finish({
      score: valid * 10,
      maxScore: config.target * 10,
      correct: valid,
      total: config.target,
      message: `Tìm được ${found.size} từ hợp lệ, mục tiêu ${config.target}.`,
      details: { words: [...found].join(", ") },
    });
  };

  const form = textInputRow(config.placeholder, "Thêm từ", (value) => {
    if (finished || !value) return;
    const normalized = normalizeText(value);
    if (found.has(normalized)) {
      setFeedback(feedback, "Từ này đã có rồi.", "info");
      return;
    }
    const valid = accepted.has(normalized) && (config.validate?.(normalized) ?? true);
    if (!valid) {
      ctx.audio.feedback("bad");
      setFeedback(feedback, `“${value}” chưa nằm trong danh sách đáp án của vòng này. Thử từ khác.`, "bad");
      return;
    }
    found.add(normalized);
    ctx.audio.feedback("good");
    list.textContent = [...found].join(" · ");
    timer.textContent = `${secondsLeft} giây · Đã tìm ${found.size}/${config.target}`;
    ctx.setProgress(Math.min(found.size, config.target), config.target);
    ctx.setStatus(`Đã tìm ${found.size}/${config.target} từ`);
    setFeedback(feedback, "Hợp lệ!", "good");
    const input = form.querySelector("input");
    if (input) input.value = "";
    if (found.size >= config.target) finish();
  });

  const doneButton = button("Kết thúc sớm", "btn", finish);
  wrap.append(prompt, timer, form, list, feedback, doneButton);
  root.appendChild(wrap);
  ctx.setProgress(0, config.target);
  ctx.setStatus(`Tìm ${config.target} từ trong ${config.seconds} giây`);

  timerId = bag.interval(() => {
    secondsLeft -= 1;
    timer.textContent = `${Math.max(0, secondsLeft)} giây · Đã tìm ${found.size}/${config.target}`;
    if (secondsLeft <= 0) finish();
  }, 1000);

  return { dispose: () => bag.dispose() };
}

const CATEGORIES: Record<number, Array<{ name: string; words: string[] }>> = {
  1: [
    { name: "con vật", words: ["chó", "mèo", "gà", "vịt", "heo", "bò", "trâu", "ngựa", "dê", "cừu", "thỏ", "chuột", "voi", "hổ", "sư tử", "gấu", "khỉ", "cá", "tôm", "cua", "ếch", "rắn", "chim", "ong", "bướm", "kiến", "nhện", "ốc", "sò", "mực"] },
    { name: "trái cây", words: ["táo", "cam", "chuối", "xoài", "dưa hấu", "nho", "dâu", "lê", "đào", "mận", "ổi", "đu đủ", "dứa", "mít", "sầu riêng", "chôm chôm", "vải", "nhãn", "bưởi", "chanh", "quýt", "hồng", "kiwi", "lựu", "măng cụt", "thanh long", "dừa", "me", "khế", "cóc"] },
  ],
  2: [
    { name: "nghề nghiệp", words: ["bác sĩ", "giáo viên", "kỹ sư", "nông dân", "công nhân", "đầu bếp", "tài xế", "cảnh sát", "lính cứu hỏa", "y tá", "luật sư", "nhà báo", "họa sĩ", "ca sĩ", "diễn viên", "thợ điện", "thợ mộc", "thợ may", "bán hàng", "lập trình viên", "kiến trúc sư", "phi công", "thuyền trưởng", "bảo vệ", "nhân viên văn phòng"] },
    { name: "phương tiện giao thông", words: ["xe đạp", "xe máy", "ô tô", "xe buýt", "tàu hỏa", "máy bay", "tàu thủy", "thuyền", "ca nô", "xe tải", "xe cứu thương", "xe cứu hỏa", "trực thăng", "tàu điện", "xe ba gác", "xích lô", "xe ngựa", "tàu ngầm", "khinh khí cầu", "xe lăn"] },
    { name: "đồ dùng trong nhà", words: ["bàn", "ghế", "giường", "tủ", "đèn", "quạt", "tivi", "tủ lạnh", "máy giặt", "bếp", "nồi", "chảo", "bát", "đĩa", "cốc", "ấm", "chổi", "gương", "rèm", "thảm", "gối", "chăn", "đồng hồ", "máy tính", "điện thoại"] },
  ],
  3: [
    { name: "đồ dùng nhà bếp", words: ["nồi", "chảo", "dao", "thớt", "muỗng", "đũa", "nĩa", "bát", "đĩa", "cốc", "ấm đun", "bếp ga", "lò vi sóng", "tủ lạnh", "máy xay", "rổ", "giá", "kẹp", "muôi", "vá", "bình nước", "hộp đựng", "khăn lau", "găng tay lò"] },
    { name: "động vật có cánh", words: ["chim sẻ", "bồ câu", "gà", "vịt", "ngỗng", "đại bàng", "cú", "dơi", "ong", "bướm", "chuồn chuồn", "ruồi", "muỗi", "kiến cánh", "mối", "ve sầu", "chim én", "chim cánh cụt", "đà điểu", "cò", "vạc", "sếu", "hải âu", "chim ruồi"] },
    { name: "môn thể thao", words: ["bóng đá", "bóng rổ", "bóng chuyền", "cầu lông", "tennis", "bóng bàn", "bơi", "chạy", "đạp xe", "võ thuật", "quyền anh", "cử tạ", "thể dục dụng cụ", "golf", "bóng chày", "khúc côn cầu", "trượt băng", "leo núi", "bắn cung", "đấu kiếm", "nhảy xa", "nhảy cao", "marathon", "yoga"] },
  ],
};

const categoryFluency: MiniGameFactory = (root, ctx) => {
  const category = ctx.rng.pick(CATEGORIES[ctx.difficulty]);
  const seconds = [45, 40, 35][ctx.difficulty - 1];
  const target = [6, 8, 10][ctx.difficulty - 1];
  return fluencyGame(root, ctx, {
    prompt: `Kể tên các ${category.name}. Mỗi lần nhập một tên rồi bấm “Thêm từ”.`,
    accepted: category.words,
    seconds,
    target,
    placeholder: `Một ${category.name}…`,
  });
};

const LETTER_WORDS: Record<number, Array<{ letter: string; words: string[] }>> = {
  1: [
    { letter: "b", words: ["bàn", "bánh", "bạn", "biển", "bóng", "bút", "bếp", "bò", "bướm", "bầu trời", "bác sĩ", "bánh mì", "bóng đá", "bông hoa"] },
    { letter: "c", words: ["cá", "cây", "cửa", "cơm", "cầu", "chim", "chó", "cát", "cốc", "cà phê", "cánh đồng", "con mèo", "cửa sổ"] },
    { letter: "m", words: ["mèo", "mưa", "mắt", "mũi", "miệng", "mùa", "mây", "mặt trời", "máy bay", "món ăn", "màu xanh", "mẹ"] },
    { letter: "t", words: ["tay", "tóc", "trăng", "trời", "táo", "tàu", "thuyền", "trường", "tủ", "tivi", "tình bạn", "thành phố"] },
  ],
  2: [
    { letter: "h", words: ["hoa", "học", "hồ", "hát", "hè", "hộp", "hình", "hương", "hạnh phúc", "học sinh", "hoa hồng", "hải đảo"] },
    { letter: "n", words: ["nắng", "nước", "núi", "nhà", "người", "ngày", "niềm vui", "nông dân", "ngôi sao", "nhạc", "nụ cười"] },
    { letter: "s", words: ["sông", "sách", "sao", "sáng", "sữa", "sân", "sóng", "sức khỏe", "sinh nhật", "sân trường", "sông dài"] },
    { letter: "v", words: ["vịt", "vườn", "vui", "vàng", "vở", "việc", "văn", "vòng", "vũ trụ", "vườn hoa", "việc làm"] },
  ],
  3: [
    { letter: "g", words: ["gia đình", "giao thông", "giáo viên", "gương mặt", "giọng nói", "gió mùa", "gà trống", "gạo nếp", "giấc mơ", "gánh hàng"] },
    { letter: "k", words: ["kỷ niệm", "khu vườn", "khám phá", "kính mắt", "kho báu", "kỹ năng", "khởi đầu", "kết bạn", "khu phố", "khăn quàng"] },
    { letter: "p", words: ["phong cảnh", "phố phường", "phương tiện", "phòng học", "phấn trắng", "phim ảnh", "phong bì", "pháo hoa", "phân công", "phục vụ"] },
    { letter: "x", words: ["xanh lá", "xe đạp", "xóm làng", "xuân về", "xưởng may", "xách tay", "xây dựng", "xếp hàng", "xoài chín", "xúc xắc"] },
  ],
};

const letterFluency: MiniGameFactory = (root, ctx) => {
  const entry = ctx.rng.pick(LETTER_WORDS[ctx.difficulty]);
  const seconds = [45, 40, 35][ctx.difficulty - 1];
  const target = [6, 7, 8][ctx.difficulty - 1];
  const minLetters = ctx.difficulty === 3 ? 4 : 2;
  return fluencyGame(root, ctx, {
    prompt: `Tìm từ/cụm từ bắt đầu bằng chữ “${entry.letter.toUpperCase()}”${ctx.difficulty === 3 ? ", dài ít nhất 4 chữ cái" : ""}.`,
    accepted: entry.words,
    seconds,
    target,
    placeholder: `Từ bắt đầu bằng ${entry.letter}…`,
    validate: (normalized) =>
      normalized.startsWith(entry.letter) && normalized.replace(/\s/g, "").length >= minLetters,
  });
};

/* --------------------------- 77–79, 81–83 QA ---------------------------- */

const SYNONYM_ANTONYM: Qa[] = [
  { prompt: "Từ nào đồng nghĩa với “vui vẻ”?", answer: "hân hoan", options: ["hân hoan", "u sầu", "mệt mỏi", "lo lắng"], explanation: "“Hân hoan” và “vui vẻ” đều chỉ trạng thái vui." },
  { prompt: "Từ nào trái nghĩa với “cao”?", answer: "thấp", options: ["thấp", "dài", "rộng", "sâu"], explanation: "Cao ↔ thấp." },
  { prompt: "Từ nào đồng nghĩa với “nhanh”?", answer: "mau", options: ["mau", "chậm", "yếu", "nhẹ"], explanation: "Nhanh và mau gần nghĩa nhau." },
  { prompt: "Từ nào trái nghĩa với “sáng”?", answer: "tối", options: ["tối", "trong", "mờ", "nhạt"], explanation: "Sáng ↔ tối." },
  { prompt: "Từ nào đồng nghĩa với “chăm chỉ”?", answer: "siêng năng", options: ["siêng năng", "lười biếng", "vội vàng", "cẩu thả"], explanation: "Chăm chỉ = siêng năng." },
  { prompt: "Từ nào trái nghĩa với “mở”?", answer: "đóng", options: ["đóng", "khóa", "che", "gập"], explanation: "Mở ↔ đóng." },
  { prompt: "Từ nào đồng nghĩa với “đẹp”?", answer: "xinh", options: ["xinh", "xấu", "lạ", "mới"], explanation: "Đẹp và xinh gần nghĩa." },
  { prompt: "Từ nào trái nghĩa với “nặng”?", answer: "nhẹ", options: ["nhẹ", "mỏng", "nhỏ", "yếu"], explanation: "Nặng ↔ nhẹ." },
  { prompt: "Từ nào đồng nghĩa với “bắt đầu”?", answer: "khởi đầu", options: ["khởi đầu", "kết thúc", "tiếp tục", "dừng lại"], explanation: "Bắt đầu = khởi đầu." },
  { prompt: "Từ nào trái nghĩa với “gần”?", answer: "xa", options: ["xa", "sát", "kề", "cạnh"], explanation: "Gần ↔ xa." },
  { prompt: "Từ nào đồng nghĩa với “thông minh”?", answer: "sáng dạ", options: ["sáng dạ", "chậm hiểu", "ngây thơ", "hiền lành"], explanation: "Sáng dạ chỉ người thông minh, nhanh hiểu." },
  { prompt: "Từ nào trái nghĩa với “tiết kiệm”?", answer: "lãng phí", options: ["lãng phí", "cẩn thận", "dè sẻn", "giữ gìn"], explanation: "Tiết kiệm ↔ lãng phí." },
];

const ODD_WORD: Qa[] = [
  { prompt: "Từ nào không cùng nhóm với các từ còn lại?", answer: "bàn", options: ["chó", "mèo", "gà", "bàn"], explanation: "Chó, mèo, gà là con vật; bàn là đồ vật." },
  { prompt: "Từ nào không cùng nhóm?", answer: "bánh", options: ["đỏ", "xanh", "vàng", "bánh"], explanation: "Đỏ, xanh, vàng là màu sắc; bánh là thức ăn." },
  { prompt: "Từ nào không cùng nhóm?", answer: "sông", options: ["bác sĩ", "giáo viên", "kỹ sư", "sông"], explanation: "Ba từ đầu là nghề nghiệp." },
  { prompt: "Từ nào không cùng nhóm?", answer: "mưa", options: ["xe đạp", "ô tô", "tàu hỏa", "mưa"], explanation: "Ba từ đầu là phương tiện giao thông." },
  { prompt: "Từ nào không cùng nhóm?", answer: "bánh mì", options: ["táo", "cam", "chuối", "bánh mì"], explanation: "Táo, cam, chuối là trái cây." },
  { prompt: "Từ nào không cùng nhóm?", answer: "đàn ghi-ta", options: ["bóng đá", "cầu lông", "bơi", "đàn ghi-ta"], explanation: "Ba mục đầu là môn thể thao." },
  { prompt: "Từ nào không cùng nhóm?", answer: "mùa xuân", options: ["thứ hai", "thứ ba", "chủ nhật", "mùa xuân"], explanation: "Ba mục đầu là ngày trong tuần." },
  { prompt: "Từ nào không cùng nhóm?", answer: "xe đạp", options: ["sách", "vở", "bút", "xe đạp"], explanation: "Sách, vở, bút là đồ dùng học tập; xe đạp là phương tiện." },
  { prompt: "Từ nào không cùng nhóm?", answer: "voi", options: ["cá", "tôm", "cua", "voi"], explanation: "Cá, tôm, cua sống dưới nước; voi sống trên cạn." },
  { prompt: "Từ nào không cùng nhóm?", answer: "mây", options: ["mặt trời", "ngôi sao", "hành tinh", "mây"], explanation: "Mặt trời, ngôi sao, hành tinh là thiên thể; mây là hơi nước trong khí quyển." },
  { prompt: "Từ nào không cùng nhóm?", answer: "màu đỏ", options: ["ngọt", "mặn", "đắng", "màu đỏ"], explanation: "Ngọt, mặn, đắng là vị; màu đỏ là màu sắc." },
  { prompt: "Từ nào không cùng nhóm?", answer: "hình tròn", options: ["hình vuông", "hình chữ nhật", "hình tam giác", "hình tròn"], explanation: "Hình tròn không có cạnh thẳng/góc như ba hình còn lại." },
];

const SENTENCE_COMPLETION: Qa[] = [
  { prompt: "Điền từ thích hợp: “Trời sắp mưa nên em mang theo ___.”", answer: "ô", options: ["ô", "kính râm", "quạt", "mũ len"], explanation: "Mang ô để che mưa." },
  { prompt: "“Con cá bơi dưới ___.”", answer: "nước", options: ["nước", "đất", "trời", "cây"], explanation: "Cá bơi dưới nước." },
  { prompt: "“Muốn khỏe mạnh, chúng ta nên ăn uống ___ và tập thể dục.”", answer: "điều độ", options: ["điều độ", "thất thường", "vội vàng", "qua loa"], explanation: "Ăn uống điều độ tốt cho sức khỏe." },
  { prompt: "“Chiếc lá rơi xuống mặt đất vì ___ thổi.”", answer: "gió", options: ["gió", "nắng", "mưa đá", "sương"], explanation: "Gió thổi làm lá rơi." },
  { prompt: "“Học sinh chăm chỉ thường ___ bài trước khi đến lớp.”", answer: "chuẩn bị", options: ["chuẩn bị", "quên", "bỏ", "giấu"], explanation: "Chuẩn bị bài trước khi đến lớp." },
  { prompt: "“Nước trong ấm sôi thì ___ bốc lên.”", answer: "hơi nước", options: ["hơi nước", "khói đen", "bụi", "tuyết"], explanation: "Nước sôi tạo hơi nước." },
  { prompt: "“Cây cần ánh sáng, nước và ___ để lớn lên.”", answer: "chất dinh dưỡng", options: ["chất dinh dưỡng", "tiếng ồn", "bóng tối", "gió lạnh"], explanation: "Cây cần chất dinh dưỡng từ đất." },
  { prompt: "“Vì đường trơn, tài xế lái xe ___ hơn bình thường.”", answer: "chậm", options: ["chậm", "nhanh", "ẩu", "liều"], explanation: "Đường trơn cần lái chậm, cẩn thận." },
  { prompt: "“Quyển sách này rất ___ nên tôi đọc mãi không chán.”", answer: "hấp dẫn", options: ["hấp dẫn", "nhàm chán", "khó hiểu", "cũ kỹ"], explanation: "Hấp dẫn nên đọc không chán." },
  { prompt: "“Sau cơn mưa, bầu trời xuất hiện một chiếc ___ bảy màu.”", answer: "cầu vồng", options: ["cầu vồng", "cầu thang", "cầu chì", "cầu nguyện"], explanation: "Cầu vồng xuất hiện sau mưa khi có nắng." },
  { prompt: "“Để tiết kiệm điện, khi ra khỏi phòng ta nên ___ đèn.”", answer: "tắt", options: ["tắt", "bật", "thay", "sơn"], explanation: "Tắt đèn khi không dùng." },
  { prompt: "“Người lái tàu phải chú ý quan sát ___ để tránh va chạm.”", answer: "tín hiệu", options: ["tín hiệu", "hành lý", "vé tàu", "ghế ngồi"], explanation: "Quan sát tín hiệu giao thông đường sắt." },
];

const SPELLING: Qa[] = [
  { prompt: "Trong câu “Cô ấy mặc chiếc váy xinh sắn”, từ nào viết sai?", answer: "xinh sắn", options: ["xinh sắn", "chiếc váy", "cô ấy", "mặc"], explanation: "Đúng là “xinh xắn”." },
  { prompt: "Trong câu “Mẹ dành dụm tiền để mua nhà”, cụm nào viết đúng?", answer: "dành dụm", options: ["dành dụm", "giành dụm", "dành dũm", "giành dũm"], explanation: "“Dành dụm” là tích góp để dành." },
  { prompt: "Trong câu “Anh ấy rất trân thành với bạn bè”, từ nào viết sai?", answer: "trân thành", options: ["trân thành", "bạn bè", "anh ấy", "rất"], explanation: "Đúng là “chân thành”." },
  { prompt: "Trong câu “Bác thợ sữa chữa chiếc xe”, từ nào viết sai?", answer: "sữa chữa", options: ["sữa chữa", "chiếc xe", "bác thợ", "chữa"], explanation: "Đúng là “sửa chữa”." },
  { prompt: "Trong câu “Cô gái có vẻ đẹp lảng mạn”, từ nào viết sai?", answer: "lảng mạn", options: ["lảng mạn", "vẻ đẹp", "cô gái", "có"], explanation: "Đúng là “lãng mạn”." },
  { prompt: "Trong câu “Xắc suất thắng là rất thấp”, từ nào viết sai?", answer: "xắc suất", options: ["xắc suất", "rất thấp", "thắng", "là"], explanation: "Đúng là “xác suất”." },
  { prompt: "Trong câu “Hôm nay là một ngày đặt biệt”, từ nào viết sai?", answer: "đặt biệt", options: ["đặt biệt", "hôm nay", "một ngày", "là"], explanation: "Đúng là “đặc biệt”." },
  { prompt: "Trong câu “Chuyến đi là một trãi nghiệm thú vị”, từ nào viết sai?", answer: "trãi nghiệm", options: ["trãi nghiệm", "chuyến đi", "thú vị", "một"], explanation: "Đúng là “trải nghiệm”." },
  { prompt: "Trong câu “Mọi người đã sẳn sàng lên đường”, từ nào viết sai?", answer: "sẳn sàng", options: ["sẳn sàng", "mọi người", "lên đường", "đã"], explanation: "Đúng là “sẵn sàng”." },
  { prompt: "Trong câu “Bầu trời rực rở trong nắng chiều”, từ nào viết sai?", answer: "rực rở", options: ["rực rở", "bầu trời", "nắng chiều", "trong"], explanation: "Đúng là “rực rỡ”." },
  { prompt: "Trong câu “Đoàn khách đi thăm quang bảo tàng”, từ nào viết sai?", answer: "thăm quang", options: ["thăm quang", "bảo tàng", "đoàn khách", "đi"], explanation: "Đúng là “tham quan”." },
  { prompt: "Trong câu “Em phải giữ dìn sách vở sạch đẹp”, từ nào viết sai?", answer: "giữ dìn", options: ["giữ dìn", "sách vở", "sạch đẹp", "em phải"], explanation: "Đúng là “giữ gìn”." },
];

const DEFINITIONS: Qa[] = [
  { prompt: "“Nơi chứa sách cho mọi người đến đọc, mượn” là gì?", answer: "thư viện", options: ["thư viện", "bảo tàng", "nhà hát", "sân vận động"], explanation: "Thư viện là nơi lưu giữ và cho mượn sách." },
  { prompt: "“Dụng cụ đo nhiệt độ” là gì?", answer: "nhiệt kế", options: ["nhiệt kế", "thước kẻ", "cân", "đồng hồ"], explanation: "Nhiệt kế đo nhiệt độ." },
  { prompt: "“Người chữa bệnh cho bệnh nhân” là ai?", answer: "bác sĩ", options: ["bác sĩ", "giáo viên", "kỹ sư", "đầu bếp"], explanation: "Bác sĩ khám và chữa bệnh." },
  { prompt: "“Khoảng thời gian từ lúc mặt trời mọc đến lúc lặn” gọi là gì?", answer: "ban ngày", options: ["ban ngày", "ban đêm", "bình minh", "hoàng hôn"], explanation: "Đó là ban ngày." },
  { prompt: "“Chất lỏng không màu, không mùi, cần cho sự sống” là gì?", answer: "nước", options: ["nước", "dầu", "sữa", "mật ong"], explanation: "Nước cần thiết cho sự sống." },
  { prompt: "“Hình có ba cạnh và ba góc” là hình gì?", answer: "hình tam giác", options: ["hình tam giác", "hình vuông", "hình tròn", "hình chữ nhật"], explanation: "Tam giác có ba cạnh." },
  { prompt: "“Việc làm đi làm lại để thành thạo” gọi là gì?", answer: "luyện tập", options: ["luyện tập", "nghỉ ngơi", "vui chơi", "quan sát"], explanation: "Luyện tập giúp thành thạo." },
  { prompt: "“Người viết sách, truyện” gọi là gì?", answer: "tác giả", options: ["tác giả", "độc giả", "diễn viên", "họa sĩ"], explanation: "Tác giả là người sáng tác." },
  { prompt: "“Nơi máy bay cất cánh và hạ cánh” là gì?", answer: "sân bay", options: ["sân bay", "bến tàu", "bến xe", "cảng biển"], explanation: "Máy bay dùng sân bay." },
  { prompt: "“Âm thanh phát ra khi ta nói, hát” gọi là gì?", answer: "giọng", options: ["giọng", "tiếng vang", "nhịp", "giai điệu"], explanation: "Giọng là âm thanh do người phát ra." },
  { prompt: "“Phần đất nhô cao hơn vùng xung quanh” là gì?", answer: "đồi", options: ["đồi", "thung lũng", "đồng bằng", "bãi biển"], explanation: "Đồi là vùng đất nhô cao vừa phải." },
  { prompt: "“Sự thay đổi vị trí của vật theo thời gian” gọi là gì?", answer: "chuyển động", options: ["chuyển động", "đứng yên", "trọng lượng", "thể tích"], explanation: "Chuyển động là thay đổi vị trí theo thời gian." },
];

const IDIOMS: Qa[] = [
  { prompt: "Thành ngữ “ăn quả nhớ kẻ trồng cây” khuyên điều gì?", answer: "Biết ơn người tạo ra thành quả mình hưởng", options: ["Biết ơn người tạo ra thành quả mình hưởng", "Ăn trái cây phải rửa sạch", "Trồng cây phải tưới nước", "Không nên ăn quả xanh"], explanation: "Khuyên lòng biết ơn nguồn gốc thành quả." },
  { prompt: "“Có công mài sắt, có ngày nên kim” nghĩa là gì?", answer: "Kiên trì luyện tập sẽ thành công", options: ["Kiên trì luyện tập sẽ thành công", "Sắt mài lâu sẽ mòn", "Kim dùng để khâu vá", "Làm việc phải có dụng cụ"], explanation: "Kiên trì bền bỉ sẽ đạt kết quả." },
  { prompt: "Hoàn thiện tục ngữ: “Uống nước nhớ ___.”", answer: "nguồn", options: ["nguồn", "sông", "giếng", "mưa"], explanation: "Uống nước nhớ nguồn." },
  { prompt: "“Một cây làm chẳng nên non” nói về điều gì?", answer: "Sức mạnh của đoàn kết", options: ["Sức mạnh của đoàn kết", "Trồng cây trên núi", "Cây lớn che bóng", "Rừng cần nhiều cây"], explanation: "Một mình khó làm việc lớn; đoàn kết tạo sức mạnh." },
  { prompt: "Hoàn thiện: “Lá lành đùm ___.”", answer: "lá rách", options: ["lá rách", "lá xanh", "lá vàng", "lá khô"], explanation: "Lá lành đùm lá rách: người khá giúp người khó." },
  { prompt: "“Đi một ngày đàng, học một sàng khôn” nghĩa là gì?", answer: "Đi nhiều, trải nghiệm nhiều thì hiểu biết thêm", options: ["Đi nhiều, trải nghiệm nhiều thì hiểu biết thêm", "Đi bộ tốt cho sức khỏe", "Học phải có thầy", "Đường xa cần chuẩn bị"], explanation: "Trải nghiệm giúp mở rộng hiểu biết." },
  { prompt: "Hoàn thiện: “Tốt gỗ hơn tốt ___.”", answer: "nước sơn", options: ["nước sơn", "màu vẽ", "bề ngoài", "hình dáng"], explanation: "Tốt gỗ hơn tốt nước sơn: chất lượng thật quan trọng hơn vẻ ngoài." },
  { prompt: "“Chậm mà chắc” khuyên điều gì?", answer: "Làm cẩn thận, vững vàng hơn là vội vàng", options: ["Làm cẩn thận, vững vàng hơn là vội vàng", "Đi chậm sẽ đến muộn", "Chắc chắn thì không cần nhanh", "Làm ít việc thôi"], explanation: "Ưu tiên chắc chắn, cẩn thận." },
  { prompt: "Hoàn thiện: “Học thầy không tày học ___.”", answer: "bạn", options: ["bạn", "sách", "trường", "nhà"], explanation: "Học thầy không tày học bạn." },
  { prompt: "“Nước chảy đá mòn” nghĩa là gì?", answer: "Kiên trì lâu dài sẽ vượt qua khó khăn", options: ["Kiên trì lâu dài sẽ vượt qua khó khăn", "Nước làm đá sạch", "Đá rất cứng", "Sông chảy mạnh"], explanation: "Bền bỉ lâu dài tạo kết quả." },
  { prompt: "Hoàn thiện: “Gần mực thì đen, gần đèn thì ___.”", answer: "sáng", options: ["sáng", "ấm", "nóng", "rõ"], explanation: "Môi trường ảnh hưởng đến con người." },
  { prompt: "“Thất bại là mẹ thành công” nghĩa là gì?", answer: "Từ thất bại rút kinh nghiệm để thành công", options: ["Từ thất bại rút kinh nghiệm để thành công", "Thất bại luôn đáng sợ", "Thành công đến từ may mắn", "Không nên thử việc khó"], explanation: "Thất bại dạy bài học cho thành công sau." },
];

/* ------------------------- 80 Speed Reading Check ------------------------ */

interface Passage {
  title: string;
  text: string;
  questions: Qa[];
}

const PASSAGES: Record<number, Passage[]> = {
  1: [
    {
      title: "Cây bàng trước sân",
      text: "Trước sân trường có một cây bàng lớn. Mùa hè, lá bàng xanh um, che mát cả một góc sân. Học sinh thường ngồi dưới gốc cây đọc sách vào giờ ra chơi. Mùa đông, lá bàng chuyển sang màu đỏ rồi rụng dần. Bác bảo vệ quét lá và gom thành từng đống nhỏ ở góc vườn.",
      questions: [
        { prompt: "Cây bàng nằm ở đâu?", answer: "Trước sân trường", options: ["Trước sân trường", "Sau thư viện", "Bên bờ sông", "Trên đồi"], explanation: "Đoạn văn nói cây bàng trước sân trường." },
        { prompt: "Mùa đông, lá bàng thế nào?", answer: "Chuyển đỏ rồi rụng dần", options: ["Chuyển đỏ rồi rụng dần", "Xanh um hơn", "Nở hoa vàng", "Không thay đổi"], explanation: "Lá bàng đỏ và rụng vào mùa đông." },
        { prompt: "Học sinh làm gì dưới gốc cây vào giờ ra chơi?", answer: "Đọc sách", options: ["Đọc sách", "Đá bóng", "Trồng hoa", "Vẽ tranh"], explanation: "Học sinh ngồi đọc sách dưới gốc cây." },
      ],
    },
    {
      title: "Chuyến xe buýt buổi sáng",
      text: "Mỗi sáng, Lan đi xe buýt đến trường. Xe dừng ở trạm gần nhà lúc sáu giờ ba mươi. Trên xe, Lan thường ngồi cạnh cửa sổ và ngắm phố phường. Khi xe qua cây cầu lớn, Lan nhìn thấy dòng sông lấp lánh dưới nắng sớm. Đến trường, Lan cảm ơn bác tài xế rồi xuống xe.",
      questions: [
        { prompt: "Xe buýt dừng ở trạm gần nhà Lan lúc mấy giờ?", answer: "Sáu giờ ba mươi", options: ["Sáu giờ ba mươi", "Sáu giờ", "Bảy giờ", "Năm giờ ba mươi"], explanation: "Xe dừng lúc sáu giờ ba mươi." },
        { prompt: "Lan thường ngồi ở đâu trên xe?", answer: "Cạnh cửa sổ", options: ["Cạnh cửa sổ", "Cuối xe", "Cạnh tài xế", "Đứng giữa xe"], explanation: "Lan ngồi cạnh cửa sổ." },
        { prompt: "Lan nhìn thấy gì khi xe qua cầu?", answer: "Dòng sông lấp lánh", options: ["Dòng sông lấp lánh", "Ngọn núi cao", "Cánh đồng lúa", "Khu chợ đông"], explanation: "Lan thấy dòng sông dưới nắng sớm." },
      ],
    },
  ],
  2: [
    {
      title: "Thư viện lưu động",
      text: "Ở một huyện miền núi, thư viện lưu động là một chiếc xe tải nhỏ chở theo hơn hai nghìn cuốn sách. Mỗi tháng, xe đến từng xã một lần và dừng ở sân ủy ban trong hai ngày. Trẻ em được mượn tối đa ba cuốn, người lớn được mượn năm cuốn. Ngoài sách, xe còn mang theo máy tính xách tay để người dân tra cứu thông tin nông nghiệp. Nhờ thư viện lưu động, nhiều em nhỏ lần đầu được đọc truyện tranh màu và sách khoa học.",
      questions: [
        { prompt: "Thư viện lưu động chở theo khoảng bao nhiêu cuốn sách?", answer: "Hơn hai nghìn cuốn", options: ["Hơn hai nghìn cuốn", "Năm trăm cuốn", "Một nghìn cuốn", "Mười nghìn cuốn"], explanation: "Xe chở hơn hai nghìn cuốn sách." },
        { prompt: "Trẻ em được mượn tối đa mấy cuốn?", answer: "Ba cuốn", options: ["Ba cuốn", "Năm cuốn", "Hai cuốn", "Mười cuốn"], explanation: "Trẻ em mượn tối đa ba cuốn." },
        { prompt: "Ngoài sách, xe còn mang theo gì?", answer: "Máy tính xách tay", options: ["Máy tính xách tay", "Đồ chơi", "Thuốc men", "Hạt giống"], explanation: "Xe mang máy tính để tra cứu thông tin nông nghiệp." },
        { prompt: "Xe dừng ở mỗi xã bao lâu?", answer: "Hai ngày", options: ["Hai ngày", "Một tuần", "Một buổi", "Ba ngày"], explanation: "Xe dừng hai ngày ở sân ủy ban." },
      ],
    },
    {
      title: "Vườn rau trên mái nhà",
      text: "Gia đình chị Mai trồng rau trên mái nhà bằng các thùng xốp tái chế. Chị lót đáy thùng bằng sỏi để thoát nước, rồi phủ đất trộn phân hữu cơ. Rau muống và cải xanh lớn nhanh nhất, chỉ ba tuần đã thu hoạch được. Vào mùa nắng gắt, chị tưới hai lần mỗi ngày, sáng sớm và chiều mát. Vườn rau không chỉ cung cấp thực phẩm sạch mà còn giúp mái nhà mát hơn vào buổi trưa.",
      questions: [
        { prompt: "Chị Mai trồng rau bằng gì?", answer: "Thùng xốp tái chế", options: ["Thùng xốp tái chế", "Chậu sứ", "Túi vải", "Ống nhựa"], explanation: "Chị dùng thùng xốp tái chế." },
        { prompt: "Lớp sỏi ở đáy thùng có tác dụng gì?", answer: "Thoát nước", options: ["Thoát nước", "Giữ ẩm", "Bón phân", "Chống sâu"], explanation: "Sỏi giúp thoát nước." },
        { prompt: "Rau nào lớn nhanh nhất?", answer: "Rau muống và cải xanh", options: ["Rau muống và cải xanh", "Cà chua và ớt", "Bí và bầu", "Hành và tỏi"], explanation: "Rau muống, cải xanh thu hoạch sau ba tuần." },
        { prompt: "Ngoài thực phẩm, vườn rau còn giúp gì?", answer: "Mái nhà mát hơn", options: ["Mái nhà mát hơn", "Nhà cao hơn", "Ít tiếng ồn", "Có thêm phòng"], explanation: "Vườn giúp mái nhà mát hơn buổi trưa." },
      ],
    },
  ],
  3: [
    {
      title: "Hệ thống cảnh báo lũ sớm",
      text: "Tại lưu vực sông Vu Gia, các trạm đo mưa tự động truyền số liệu về trung tâm mỗi mười lăm phút qua sóng di động. Khi lượng mưa tích lũy vượt ngưỡng 100 mm trong sáu giờ và mực nước tại trạm hạ lưu tăng nhanh hơn 20 cm mỗi giờ, hệ thống tự động gửi tin nhắn cảnh báo đến chính quyền xã và các hộ dân ven sông. Tuy nhiên, các chuyên gia lưu ý cảnh báo chỉ hiệu quả khi người dân có sẵn kế hoạch sơ tán và điểm tập kết an toàn. Trong đợt lũ năm ngoái, thời gian cảnh báo sớm trung bình là năm giờ, đủ để di dời gia súc và tài sản quan trọng lên vùng cao.",
      questions: [
        { prompt: "Trạm đo mưa truyền số liệu bao lâu một lần?", answer: "Mỗi mười lăm phút", options: ["Mỗi mười lăm phút", "Mỗi giờ", "Mỗi ngày", "Mỗi năm phút"], explanation: "Số liệu truyền mỗi mười lăm phút." },
        { prompt: "Ngưỡng mưa tích lũy để cảnh báo là bao nhiêu?", answer: "100 mm trong sáu giờ", options: ["100 mm trong sáu giờ", "50 mm trong một giờ", "200 mm trong một ngày", "20 mm trong sáu giờ"], explanation: "Ngưỡng là 100 mm/6 giờ kèm mực nước tăng nhanh." },
        { prompt: "Theo chuyên gia, cảnh báo chỉ hiệu quả khi nào?", answer: "Người dân có kế hoạch sơ tán và điểm tập kết", options: ["Người dân có kế hoạch sơ tán và điểm tập kết", "Trời tạnh mưa", "Có nhiều trạm đo hơn", "Sóng di động mạnh"], explanation: "Cần kế hoạch sơ tán và điểm tập kết an toàn." },
        { prompt: "Thời gian cảnh báo sớm trung bình đợt lũ năm ngoái là bao lâu?", answer: "Năm giờ", options: ["Năm giờ", "Một giờ", "Mười hai giờ", "Ba mươi phút"], explanation: "Cảnh báo sớm trung bình năm giờ." },
        { prompt: "Ý chính của đoạn văn là gì?", answer: "Hệ thống cảnh báo lũ sớm và điều kiện để nó hiệu quả", options: ["Hệ thống cảnh báo lũ sớm và điều kiện để nó hiệu quả", "Cách đo mưa bằng tay", "Lịch sử sông Vu Gia", "Thiệt hại của lũ lụt"], explanation: "Đoạn văn mô tả hệ thống và điều kiện hiệu quả." },
      ],
    },
    {
      title: "Pin mặt trời cho đảo xa",
      text: "Trên đảo Bạch Long Vĩ, điện lưới từ đất liền không thể kéo tới, nên người dân từng phụ thuộc vào máy phát diesel tốn kém và gây ồn. Năm 2022, một hệ thống pin mặt trời kết hợp pin lưu trữ được lắp đặt, cung cấp điện cho trường học, trạm y tế và hơn hai trăm hộ dân. Vào ngày nắng, hệ thống đáp ứng gần như toàn bộ nhu cầu ban ngày; buổi tối, pin lưu trữ xả điện trong khoảng sáu giờ. Thách thức lớn nhất là mùa đông ít nắng kéo dài, khi máy phát diesel vẫn phải chạy hỗ trợ. Dù vậy, chi phí nhiên liệu đã giảm hơn một nửa so với trước.",
      questions: [
        { prompt: "Trước đây người dân đảo dùng điện từ đâu?", answer: "Máy phát diesel", options: ["Máy phát diesel", "Điện lưới đất liền", "Thủy điện", "Điện gió"], explanation: "Đảo phụ thuộc máy phát diesel." },
        { prompt: "Hệ thống mới cung cấp điện cho những nơi nào?", answer: "Trường học, trạm y tế và hơn hai trăm hộ dân", options: ["Trường học, trạm y tế và hơn hai trăm hộ dân", "Chỉ trường học", "Chỉ hộ dân", "Cảng cá và chợ"], explanation: "Hệ thống phục vụ trường, trạm y tế và hơn 200 hộ." },
        { prompt: "Buổi tối pin lưu trữ xả điện khoảng bao lâu?", answer: "Sáu giờ", options: ["Sáu giờ", "Hai giờ", "Cả đêm mười hai giờ", "Ba mươi phút"], explanation: "Pin xả khoảng sáu giờ buổi tối." },
        { prompt: "Thách thức lớn nhất của hệ thống là gì?", answer: "Mùa đông ít nắng kéo dài", options: ["Mùa đông ít nắng kéo dài", "Thiếu kỹ thuật viên", "Pin quá nặng", "Gió biển mạnh"], explanation: "Ít nắng mùa đông khiến diesel phải chạy hỗ trợ." },
        { prompt: "Chi phí nhiên liệu thay đổi thế nào?", answer: "Giảm hơn một nửa", options: ["Giảm hơn một nửa", "Tăng gấp đôi", "Không đổi", "Giảm một phần mười"], explanation: "Chi phí nhiên liệu giảm hơn một nửa." },
      ],
    },
  ],
};

const speedReading: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const passage = ctx.rng.pick(PASSAGES[ctx.difficulty]);
  const readSeconds = [40, 35, 30][ctx.difficulty - 1];
  let secondsLeft = readSeconds;
  let inner: MiniGameInstance | null = null;
  let startedQuestions = false;

  const startQuestions = () => {
    if (startedQuestions || bag.isDisposed) return;
    startedQuestions = true;
    const rounds: ChoiceRound[] = passage.questions.map((qa) => ({
      prompt: qa.prompt,
      explanation: qa.explanation,
      options: ctx.rng
        .shuffle(qa.options ?? [qa.answer])
        .map((label) => ({ label, correct: label === qa.answer })),
    }));
    inner = choiceRoundsGame(root, ctx, rounds);
  };

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const timer = el("div", "game-visual", `Còn ${secondsLeft} giây để đọc`);
  const text = el("div", "game-prompt", `${passage.title}\n\n${passage.text}`);
  text.style.whiteSpace = "pre-wrap";
  text.style.textAlign = "left";
  const done = button("Tôi đã đọc xong — trả lời câu hỏi", "btn btn-primary", startQuestions);
  done.dataset.testid = "primary-action";
  wrap.append(timer, text, done);
  root.appendChild(wrap);
  ctx.setProgress(0, passage.questions.length);
  ctx.setStatus(`Đọc đoạn văn trong ${readSeconds} giây, sau đó trả lời ${passage.questions.length} câu hỏi`);

  bag.interval(() => {
    if (startedQuestions) return;
    secondsLeft -= 1;
    timer.textContent = `Còn ${Math.max(0, secondsLeft)} giây để đọc`;
    if (secondsLeft <= 0) startQuestions();
  }, 1000);

  return {
    dispose: () => {
      bag.dispose();
      inner?.dispose();
    },
  };
};

/* -------------------------- 84 Foreign Vocabulary ------------------------ */

interface ForeignWord {
  word: string;
  meaning: string;
  options: string[];
}

const FOREIGN: Record<number, ForeignWord[]> = {
  1: [
    { word: "apple", meaning: "quả táo", options: ["quả táo", "quả cam", "quả chuối", "quả nho"] },
    { word: "book", meaning: "quyển sách", options: ["quyển sách", "cái bút", "cái bàn", "cái ghế"] },
    { word: "water", meaning: "nước", options: ["nước", "lửa", "đất", "gió"] },
    { word: "house", meaning: "ngôi nhà", options: ["ngôi nhà", "con đường", "cây cầu", "khu vườn"] },
    { word: "friend", meaning: "bạn bè", options: ["bạn bè", "thầy giáo", "hàng xóm", "anh em"] },
    { word: "school", meaning: "trường học", options: ["trường học", "bệnh viện", "chợ", "công viên"] },
    { word: "happy", meaning: "vui vẻ", options: ["vui vẻ", "buồn bã", "mệt mỏi", "tức giận"] },
    { word: "big", meaning: "to lớn", options: ["to lớn", "nhỏ bé", "dài", "ngắn"] },
    { word: "morning", meaning: "buổi sáng", options: ["buổi sáng", "buổi tối", "buổi trưa", "nửa đêm"] },
  ],
  2: [
    { word: "journey", meaning: "chuyến đi", options: ["chuyến đi", "hành lý", "bản đồ", "vé tàu"] },
    { word: "weather", meaning: "thời tiết", options: ["thời tiết", "mùa vụ", "khí hậu nóng", "cơn bão"] },
    { word: "careful", meaning: "cẩn thận", options: ["cẩn thận", "vội vàng", "lơ đãng", "mạnh mẽ"] },
    { word: "borrow", meaning: "mượn", options: ["mượn", "cho mượn", "trả lại", "mua"] },
    { word: "lend", meaning: "cho mượn", options: ["cho mượn", "mượn", "bán", "tặng"] },
    { word: "remember", meaning: "nhớ", options: ["nhớ", "quên", "nhắc nhở", "học thuộc"] },
    { word: "remind", meaning: "nhắc nhở", options: ["nhắc nhở", "nhớ", "quên", "ghi chép"] },
    { word: "arrive", meaning: "đến nơi", options: ["đến nơi", "rời đi", "ở lại", "đi qua"] },
    { word: "healthy", meaning: "khỏe mạnh", options: ["khỏe mạnh", "ốm yếu", "mệt mỏi", "đói"] },
  ],
  3: [
    { word: "affect", meaning: "ảnh hưởng (động từ)", options: ["ảnh hưởng (động từ)", "kết quả (danh từ)", "hiệu quả", "cố gắng"] },
    { word: "effect", meaning: "kết quả/tác động (danh từ)", options: ["kết quả/tác động (danh từ)", "ảnh hưởng (động từ)", "nguyên nhân", "mục đích"] },
    { word: "sensible", meaning: "hợp lý, biết điều", options: ["hợp lý, biết điều", "nhạy cảm", "cảm động", "giác quan"] },
    { word: "sensitive", meaning: "nhạy cảm", options: ["nhạy cảm", "hợp lý", "thông minh", "cẩn thận"] },
    { word: "actually", meaning: "thật ra, thực tế là", options: ["thật ra, thực tế là", "hiện tại", "chắc chắn", "cuối cùng"] },
    { word: "eventually", meaning: "cuối cùng thì", options: ["cuối cùng thì", "ngay lập tức", "thỉnh thoảng", "có thể"] },
    { word: "compliment", meaning: "lời khen", options: ["lời khen", "phần bổ sung", "lời phàn nàn", "lời chào"] },
    { word: "complement", meaning: "bổ sung cho hoàn thiện", options: ["bổ sung cho hoàn thiện", "lời khen", "thay thế", "đối lập"] },
    { word: "economic", meaning: "thuộc về kinh tế", options: ["thuộc về kinh tế", "tiết kiệm", "đắt đỏ", "miễn phí"] },
  ],
};

const foreignVocabulary: MiniGameFactory = (root, ctx) => {
  const pool = FOREIGN[ctx.difficulty];
  const selected = ctx.rng.sample(pool, Math.min(roundCount(ctx), pool.length));
  const rounds: ChoiceRound[] = selected.map((item) => {
    const visual = el("div", "game-stack");
    const wordLabel = el("div", "big-symbol", item.word);
    wordLabel.style.fontSize = "clamp(2rem, 8vw, 3.5rem)";
    const listen = button("🔊 Nghe phát âm", "btn btn-chip", () => {
      try {
        const utterance = new SpeechSynthesisUtterance(item.word);
        utterance.lang = "en-US";
        utterance.rate = 0.85;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      } catch {
        ctx.audio.feedback("tick");
      }
    });
    visual.append(wordLabel, listen);
    return {
      prompt: `Từ tiếng Anh “${item.word}” nghĩa là gì?`,
      visual,
      explanation: `“${item.word}” nghĩa là “${item.meaning}”.`,
      options: ctx.rng
        .shuffle(item.options)
        .map((label) => ({ label, correct: label === item.meaning })),
    };
  });
  const inner = choiceRoundsGame(root, ctx, rounds);
  return {
    dispose: () => {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Speech synthesis may be unavailable; nothing to clean up.
      }
      inner.dispose();
    },
  };
};

export const games: Record<string, MiniGameFactory> = {
  anagram,
  "word-ladder": wordLadder,
  "category-fluency": categoryFluency,
  "letter-fluency": letterFluency,
  "synonym-antonym": (root, ctx) => choiceGame(root, ctx, SYNONYM_ANTONYM),
  "odd-word-out": (root, ctx) => choiceGame(root, ctx, ODD_WORD),
  "sentence-completion": (root, ctx) => choiceGame(root, ctx, SENTENCE_COMPLETION),
  "speed-reading-check": speedReading,
  "spelling-error-hunt": (root, ctx) => choiceGame(root, ctx, SPELLING),
  "definition-match": (root, ctx) => choiceGame(root, ctx, DEFINITIONS),
  "idiom-and-proverb": (root, ctx) => choiceGame(root, ctx, IDIOMS),
  "foreign-vocabulary": foreignVocabulary,
};

import { DisposeBag, button, el, feedbackBox, promptBox, setFeedback } from "../shell/dom";
import type { MiniGameContext, MiniGameFactory, MiniGameInstance } from "../shell/types";

/**
 * Audio mini games. Audio only starts from an explicit user button
 * (autoplay policy). All sound is synthesized with ctx.audio —
 * no external assets, no speech synthesis.
 */

const midi = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

interface AudioRound {
  prompt: string;
  play: () => Promise<void>;
  options: string[];
  correctIndex: number;
  explanation: string;
  playLabel?: string;
}

/** Sequential listen-then-answer rounds with replay. */
function audioChoiceGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  intro: string,
  rounds: AudioRound[],
): MiniGameInstance {
  const bag = new DisposeBag();
  let index = 0;
  let correct = 0;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const prompt = promptBox(intro);
  const feedback = feedbackBox();
  const playBtn = button("▶ Nghe", "btn btn-primary btn-large");
  playBtn.dataset.testid = "primary-action";
  const answerRow = el("div", "choice-grid");
  wrap.append(prompt, playBtn, answerRow, feedback);
  root.appendChild(wrap);

  const render = () => {
    if (bag.isDisposed || finished) return;
    if (index >= rounds.length) {
      finished = true;
      ctx.finish({
        score: correct * 10,
        maxScore: rounds.length * 10,
        correct,
        total: rounds.length,
        message: `Nghe đúng ${correct}/${rounds.length} lượt.`,
      });
      return;
    }
    const round = rounds[index];
    let played = false;
    let locked = false;
    prompt.textContent = round.prompt;
    playBtn.disabled = false;
    playBtn.textContent = round.playLabel ?? "▶ Nghe âm thanh";
    ctx.setProgress(index + 1, rounds.length);
    ctx.setStatus(`Lượt ${index + 1}/${rounds.length} · Đúng ${correct} · Dùng tai nghe nếu có`);
    setFeedback(feedback, "Bấm nút nghe trước, rồi chọn đáp án. Có thể nghe lại.", "info");

    answerRow.replaceChildren();
    const optionButtons: HTMLButtonElement[] = [];
    round.options.forEach((text, i) => {
      const btn = button(text, "btn choice-btn", () => {
        if (!played || locked) return;
        locked = true;
        const ok = i === round.correctIndex;
        if (ok) correct += 1;
        btn.classList.add(ok ? "is-correct" : "is-wrong");
        optionButtons.forEach((b, j) => {
          b.disabled = true;
          if (j === round.correctIndex) b.classList.add("is-correct");
        });
        playBtn.disabled = true;
        ctx.audio.feedback(ok ? "good" : "bad");
        setFeedback(feedback, round.explanation, ok ? "good" : "bad");
        bag.timeout(() => {
          index += 1;
          render();
        }, 1400);
      });
      btn.disabled = true;
      optionButtons.push(btn);
      answerRow.appendChild(btn);
    });

    playBtn.onclick = () => {
      if (locked) return;
      playBtn.disabled = true;
      playBtn.textContent = "Đang phát…";
      void ctx.audio.ensure()
        .then(() => round.play())
        .then(() => {
          if (bag.isDisposed || locked) return;
          played = true;
          playBtn.disabled = false;
          playBtn.textContent = "↻ Nghe lại";
          optionButtons.forEach((b) => { b.disabled = false; });
          setFeedback(feedback, "Chọn đáp án của bạn.", "info");
        })
        .catch(() => {
          if (bag.isDisposed) return;
          playBtn.disabled = false;
          playBtn.textContent = "▶ Thử nghe lại";
          setFeedback(feedback, "Trình duyệt chưa cho phát âm thanh. Bấm lại nút nghe.", "bad");
        });
    };
  };

  render();
  return { dispose: () => bag.dispose() };
}

function shuffledOptions(ctx: MiniGameContext, labels: string[], correctIndex: number) {
  const pairs = ctx.rng.shuffle(labels.map((text, i) => ({ text, correct: i === correctIndex })));
  return {
    options: pairs.map((p) => p.text),
    correctIndex: pairs.findIndex((p) => p.correct),
  };
}

function roundTotal(ctx: MiniGameContext, base = 4): number {
  return base + ctx.difficulty;
}

/* ---------- #109 Pitch Comparison ---------- */

const pitchComparison: MiniGameFactory = (root, ctx) => {
  const semitones = [7, 4, 2][ctx.difficulty - 1];
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const baseNote = ctx.rng.int(57, 72);
    const relation = ctx.rng.pick(["higher", "lower", "same"] as const);
    const second = relation === "same" ? baseNote : baseNote + (relation === "higher" ? semitones : -semitones);
    const { options, correctIndex } = shuffledOptions(
      ctx,
      ["Âm thứ hai cao hơn", "Hai âm bằng nhau", "Âm thứ hai thấp hơn"],
      relation === "higher" ? 0 : relation === "same" ? 1 : 2,
    );
    return {
      prompt: "Nghe hai âm. Âm thứ hai cao hơn, thấp hơn hay bằng âm đầu?",
      play: async () => {
        await ctx.audio.tone(midi(baseNote), 0.55, { type: ctx.difficulty === 3 ? "triangle" : "sine" });
        await ctx.audio.tone(midi(second), 0.55, { type: ctx.difficulty === 3 ? "sine" : "sine", delaySec: 0.7 });
        await new Promise((r) => window.setTimeout(r, 1350));
      },
      options,
      correctIndex,
      explanation: relation === "same"
        ? "Hai âm bằng nhau."
        : `Âm thứ hai ${relation === "higher" ? "cao" : "thấp"} hơn ${semitones} nửa cung.`,
    };
  });
  return audioChoiceGame(root, ctx, "So sánh cao độ hai âm.", rounds);
};

/* ---------- #110 Interval Recognition ---------- */

const INTERVALS: Array<{ semitones: number; name: string }> = [
  { semitones: 1, name: "Nửa cung (2 thứ)" },
  { semitones: 2, name: "Nguyên cung (2 trưởng)" },
  { semitones: 3, name: "Quãng 3 thứ" },
  { semitones: 4, name: "Quãng 3 trưởng" },
  { semitones: 5, name: "Quãng 4 đúng" },
  { semitones: 7, name: "Quãng 5 đúng" },
  { semitones: 9, name: "Quãng 6 trưởng" },
  { semitones: 12, name: "Quãng 8 (octave)" },
];

const intervalRecognition: MiniGameFactory = (root, ctx) => {
  const pool = ctx.difficulty === 1
    ? INTERVALS.filter((i) => [4, 7, 12].includes(i.semitones))
    : ctx.difficulty === 2
      ? INTERVALS.filter((i) => [2, 3, 4, 5, 7].includes(i.semitones))
      : INTERVALS;
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const interval = ctx.rng.pick(pool);
    const baseNote = ctx.rng.int(57, 67);
    const descending = ctx.difficulty >= 2 && ctx.rng.bool();
    const second = descending ? baseNote - interval.semitones : baseNote + interval.semitones;
    const distractors = ctx.rng.sample(pool.filter((i) => i.semitones !== interval.semitones), 3);
    const labels = [interval.name, ...distractors.map((d) => d.name)];
    const { options, correctIndex } = shuffledOptions(ctx, labels, 0);
    return {
      prompt: `Nghe hai nốt ${descending ? "(nốt sau thấp hơn)" : ""}. Đó là quãng nhạc nào?`,
      play: async () => {
        await ctx.audio.sequence([
          { frequency: midi(baseNote), durationSec: 0.6, gapSec: 0.15 },
          { frequency: midi(second), durationSec: 0.7 },
        ]);
      },
      options,
      correctIndex,
      explanation: `Đó là ${interval.name.toLowerCase()} (${interval.semitones} nửa cung).`,
    };
  });
  return audioChoiceGame(root, ctx, "Nhận diện quãng nhạc giữa hai nốt.", rounds);
};

/* ---------- #111 Rhythm Repeat (tap back) ---------- */

const rhythmRepeat: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const totalRounds = 2 + ctx.difficulty;
  const beatMs = [620, 520, 430][ctx.difficulty - 1];
  let round = 0;
  let score = 0;
  let correct = 0;
  let finished = false;
  let pattern: number[] = []; // onset times in beats
  let taps: number[] = [];
  let tapStart = 0;
  let accepting = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const prompt = promptBox("Nghe mẫu nhịp, rồi gõ lại đúng số nhịp và khoảng cách giữa chúng.");
  const feedback = feedbackBox();
  const playBtn = button("▶ Nghe mẫu nhịp", "btn btn-primary btn-large");
  playBtn.dataset.testid = "primary-action";
  const tapBtn = button("🥁 Gõ nhịp", "btn btn-large");
  tapBtn.disabled = true;
  const controls = el("div", "bin-row");
  controls.append(playBtn, tapBtn);
  wrap.append(prompt, controls, feedback);
  root.appendChild(wrap);

  const newPattern = () => {
    const hits = 3 + ctx.difficulty + ctx.rng.int(0, 1);
    const slots = hits + 3;
    const chosen = new Set<number>([0]);
    while (chosen.size < hits) chosen.add(ctx.rng.int(1, slots - 1));
    pattern = [...chosen].sort((a, b) => a - b);
  };

  const setupRound = () => {
    newPattern();
    taps = [];
    accepting = false;
    tapBtn.disabled = true;
    playBtn.disabled = false;
    playBtn.textContent = "▶ Nghe mẫu nhịp";
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Mẫu ${round + 1}/${totalRounds} · ${pattern.length} nhịp · Đúng ${correct}`);
    setFeedback(feedback, "Bấm nghe, ghi nhớ nhịp, rồi gõ lại trên nút trống.", "info");
  };

  playBtn.onclick = () => {
    if (finished) return;
    playBtn.disabled = true;
    tapBtn.disabled = true;
    accepting = false;
    void ctx.audio.ensure().then(async () => {
      for (const beat of pattern) {
        void ctx.audio.tone(880, 0.12, { type: "sine", gain: 0.5, delaySec: (beat * beatMs) / 1000 });
      }
      const totalMs = (pattern[pattern.length - 1] + 1) * beatMs;
      await new Promise((r) => window.setTimeout(r, totalMs));
      if (bag.isDisposed || finished) return;
      taps = [];
      accepting = true;
      tapBtn.disabled = false;
      playBtn.disabled = false;
      playBtn.textContent = "↻ Nghe lại mẫu";
      setFeedback(feedback, `Gõ lại ${pattern.length} nhịp. Nhịp đầu tiên bắt đầu tính giờ.`, "info");
    });
  };

  tapBtn.onclick = () => {
    if (!accepting || finished) return;
    const now = performance.now();
    if (taps.length === 0) tapStart = now;
    taps.push(now - tapStart);
    void ctx.audio.tone(660, 0.1, { gain: 0.4 });
    setFeedback(feedback, `Đã gõ ${taps.length}/${pattern.length} nhịp.`, "info");
    if (taps.length < pattern.length) return;
    accepting = false;
    tapBtn.disabled = true;
    playBtn.disabled = true;
    // Compare normalized intervals.
    let totalError = 0;
    for (let i = 1; i < pattern.length; i += 1) {
      const expected = (pattern[i] - pattern[i - 1]) * beatMs;
      const actual = taps[i] - taps[i - 1];
      totalError += Math.abs(actual - expected) / expected;
    }
    const meanError = totalError / Math.max(1, pattern.length - 1);
    const earned = meanError <= 0.18 ? 10 : meanError <= 0.35 ? 5 : 0;
    if (earned === 10) correct += 1;
    score += earned;
    ctx.audio.feedback(earned > 0 ? "good" : "bad");
    setFeedback(
      feedback,
      `Sai lệch nhịp trung bình ${(meanError * 100).toFixed(0)}%. ${earned === 10 ? "Rất khớp!" : earned === 5 ? "Khá gần." : "Chưa khớp mẫu."}`,
      earned > 0 ? "good" : "bad",
    );
    bag.timeout(() => {
      round += 1;
      if (round >= totalRounds) {
        finished = true;
        ctx.finish({
          score, maxScore: totalRounds * 10, correct, total: totalRounds,
          message: `Gõ khớp ${correct}/${totalRounds} mẫu nhịp.`,
        });
      } else setupRound();
    }, 1500);
  };

  setupRound();
  return { dispose: () => bag.dispose() };
};

/* ---------- #112 Beat Synchronization ---------- */

const beatSynchronization: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const audibleBeats = 6;
  const silentBeats = [4, 6, 8][ctx.difficulty - 1];
  const beatMs = [700, 600, 500][ctx.difficulty - 1];
  let finished = false;
  let started = false;
  let expected: number[] = [];
  let taps: number[] = [];

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const prompt = promptBox(
    `Nghe ${audibleBeats} nhịp dẫn, chạm theo nhịp. Khi tiếng dẫn tắt, tiếp tục chạm giữ nhịp thêm ${silentBeats} nhịp.`,
  );
  const feedback = feedbackBox();
  const tapBtn = button("▶ Bắt đầu", "btn btn-primary btn-large");
  tapBtn.dataset.testid = "primary-action";
  wrap.append(prompt, tapBtn, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, audibleBeats + silentBeats);
  ctx.setStatus("Sẵn sàng giữ nhịp khi tiếng dẫn tắt.");
  setFeedback(feedback, "Bấm bắt đầu, rồi chạm nút theo từng nhịp.", "info");

  const finishGame = () => {
    if (finished) return;
    finished = true;
    tapBtn.disabled = true;
    const errors = expected.map((time, i) => Math.abs((taps[i] ?? time + beatMs) - time));
    const silentErrors = errors.slice(audibleBeats);
    const meanSilent = silentErrors.reduce((a, b) => a + b, 0) / Math.max(1, silentErrors.length);
    const score = Math.max(0, Math.round(100 - (meanSilent / beatMs) * 160));
    ctx.audio.feedback(score >= 60 ? "good" : "bad");
    ctx.finish({
      score, maxScore: 100, total: audibleBeats + silentBeats,
      message: `Lệch nhịp trung bình khi mất tiếng dẫn: ${Math.round(meanSilent)}ms.`,
      details: { meanSilentErrorMs: Math.round(meanSilent), tempoMs: beatMs },
    });
  };

  tapBtn.onclick = () => {
    if (finished) return;
    if (!started) {
      started = true;
      tapBtn.textContent = "👆 Chạm theo nhịp";
      void ctx.audio.ensure().then(() => {
        const startAt = performance.now() + 500;
        expected = Array.from({ length: audibleBeats + silentBeats }, (_, i) => startAt + i * beatMs);
        for (let i = 0; i < audibleBeats; i += 1) {
          bag.timeout(() => {
            void ctx.audio.tone(i === 0 ? 1046 : 784, 0.12, { gain: 0.45 });
            setFeedback(feedback, `Nhịp dẫn ${i + 1}/${audibleBeats} — chạm theo!`, "info");
          }, 500 + i * beatMs);
        }
        bag.timeout(() => {
          setFeedback(feedback, "Tiếng dẫn đã tắt — tự giữ nhịp!", "info");
        }, 500 + audibleBeats * beatMs);
        bag.timeout(finishGame, 500 + (audibleBeats + silentBeats) * beatMs + 450);
      });
      return;
    }
    taps.push(performance.now());
    ctx.setProgress(Math.min(taps.length, expected.length), expected.length);
    setFeedback(feedback, `Đã chạm ${taps.length}/${expected.length} nhịp.`, "info");
    if (taps.length >= expected.length) {
      bag.timeout(finishGame, 250);
    }
  };

  return { dispose: () => bag.dispose() };
};

/* ---------- #113 Melody Memory ---------- */

const melodyMemory: MiniGameFactory = (root, ctx) => {
  const length = [4, 5, 7][ctx.difficulty - 1];
  const scale = [60, 62, 64, 65, 67, 69, 71, 72];
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx, 3) }, () => {
    const melody = Array.from({ length }, () => ctx.rng.pick(scale));
    const changed = ctx.rng.bool();
    const second = [...melody];
    let changedIndex = -1;
    if (changed) {
      changedIndex = ctx.rng.int(0, length - 1);
      let replacement = ctx.rng.pick(scale);
      while (replacement === second[changedIndex]) replacement = ctx.rng.pick(scale);
      second[changedIndex] = replacement;
    }
    const { options, correctIndex } = shuffledOptions(
      ctx,
      ["Hai giai điệu giống hệt", "Có một nốt bị đổi"],
      changed ? 1 : 0,
    );
    const playMelody = async (notes: number[]) => {
      await ctx.audio.sequence(notes.map((n) => ({ frequency: midi(n), durationSec: 0.34, gapSec: 0.06 })));
    };
    return {
      prompt: "Nghe giai điệu hai lần. Lần hai có nốt nào bị đổi không?",
      playLabel: "▶ Nghe hai giai điệu",
      play: async () => {
        await playMelody(melody);
        await new Promise((r) => window.setTimeout(r, 650));
        await playMelody(second);
      },
      options,
      correctIndex,
      explanation: changed
        ? `Có một nốt bị đổi ở vị trí thứ ${changedIndex + 1}.`
        : "Hai giai điệu giống hệt nhau.",
    };
  });
  return audioChoiceGame(root, ctx, "Ghi nhớ giai điệu và phát hiện nốt bị đổi.", rounds);
};

/* ---------- #114 Sound Localization ---------- */

const soundLocalization: MiniGameFactory = (root, ctx) => {
  const positions = ctx.difficulty === 1
    ? [{ name: "Bên trái", pan: -0.9 }, { name: "Ở giữa", pan: 0 }, { name: "Bên phải", pan: 0.9 }]
    : ctx.difficulty === 2
      ? [
          { name: "Trái hẳn", pan: -1 }, { name: "Hơi trái", pan: -0.45 },
          { name: "Ở giữa", pan: 0 }, { name: "Hơi phải", pan: 0.45 }, { name: "Phải hẳn", pan: 1 },
        ]
      : [
          { name: "Trái hẳn", pan: -1 }, { name: "Trái vừa", pan: -0.6 }, { name: "Hơi trái", pan: -0.25 },
          { name: "Hơi phải", pan: 0.25 }, { name: "Phải vừa", pan: 0.6 }, { name: "Phải hẳn", pan: 1 },
        ];
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const target = ctx.rng.pick(positions);
    const freq = midi(ctx.rng.int(62, 76));
    const { options, correctIndex } = shuffledOptions(ctx, positions.map((p) => p.name), positions.indexOf(target));
    return {
      prompt: "Âm thanh phát ra từ hướng nào? (Cần tai nghe hoặc loa stereo.)",
      play: async () => {
        await ctx.audio.tone(freq, 0.5, { pan: target.pan, gain: 0.55 });
        await ctx.audio.tone(freq, 0.5, { pan: target.pan, gain: 0.55, delaySec: 0.65 });
        await new Promise((r) => window.setTimeout(r, 1250));
      },
      options,
      correctIndex,
      explanation: `Âm thanh ở vị trí: ${target.name.toLowerCase()}.`,
    };
  });
  return audioChoiceGame(root, ctx, "Định vị nguồn âm thanh stereo.", rounds);
};

/* ---------- #115 Timbre Identification ---------- */

interface TimbreProfile {
  name: string;
  play: (ctx: MiniGameContext, freq: number) => Promise<void>;
}

const TIMBRES: TimbreProfile[] = [
  {
    name: "Sáo (âm thuần)",
    play: async (ctx, freq) => { await ctx.audio.tone(freq, 0.9, { type: "sine", gain: 0.55 }); },
  },
  {
    name: "Đàn gỗ (ấm)",
    play: async (ctx, freq) => {
      await Promise.all([
        ctx.audio.tone(freq, 0.9, { type: "triangle", gain: 0.5 }),
        ctx.audio.tone(freq * 2, 0.5, { type: "sine", gain: 0.14 }),
      ]);
    },
  },
  {
    name: "Kèn (sáng, nhiều họa âm)",
    play: async (ctx, freq) => {
      await Promise.all([
        ctx.audio.tone(freq, 0.9, { type: "sawtooth", gain: 0.2 }),
        ctx.audio.tone(freq * 2, 0.9, { type: "sawtooth", gain: 0.08 }),
        ctx.audio.tone(freq * 3, 0.7, { type: "sine", gain: 0.06 }),
      ]);
    },
  },
  {
    name: "Điện tử (vuông)",
    play: async (ctx, freq) => {
      await Promise.all([
        ctx.audio.tone(freq, 0.9, { type: "square", gain: 0.22 }),
        ctx.audio.tone(freq * 3, 0.9, { type: "square", gain: 0.05 }),
      ]);
    },
  },
];

const timbreIdentification: MiniGameFactory = (root, ctx) => {
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const profile = ctx.rng.pick(TIMBRES);
    const freq = midi(ctx.rng.int(60, 72));
    const { options, correctIndex } = shuffledOptions(ctx, TIMBRES.map((t) => t.name), TIMBRES.indexOf(profile));
    return {
      prompt: "Cùng một cao độ, nhưng âm sắc thuộc loại nào?",
      play: async () => {
        await profile.play(ctx, freq);
        await new Promise((r) => window.setTimeout(r, 1000));
      },
      options,
      correctIndex,
      explanation: `Đó là âm sắc: ${profile.name.toLowerCase()}.`,
    };
  });
  return audioChoiceGame(root, ctx, "Nhận diện âm sắc của âm thanh tổng hợp.", rounds);
};

/* ---------- #116 Dichotic Listening ---------- */

const dichoticListening: MiniGameFactory = (root, ctx) => {
  const steps = [3, 4, 5][ctx.difficulty - 1];
  const describe = (notes: number[]) =>
    notes.map((n, i) => (i === 0 ? "•" : n > notes[i - 1] ? "↗" : n < notes[i - 1] ? "↘" : "→")).join(" ");
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx, 3) }, () => {
    const makeSeq = () => {
      const seq = [ctx.rng.int(62, 69)];
      for (let i = 1; i < steps; i += 1) seq.push(seq[i - 1] + ctx.rng.pick([-4, -2, 2, 4]));
      return seq;
    };
    const left = makeSeq();
    let right = makeSeq();
    while (describe(right) === describe(left)) right = makeSeq();
    const targetEar = ctx.rng.pick(["left", "right"] as const);
    const target = targetEar === "left" ? left : right;
    const other = targetEar === "left" ? right : left;
    const decoy = [...target];
    decoy[decoy.length - 1] += decoy[decoy.length - 1] > decoy[decoy.length - 2] ? -6 : 6;
    const labels = [describe(target), describe(other), describe(decoy)];
    const { options, correctIndex } = shuffledOptions(ctx, labels, 0);
    return {
      prompt: `Hai tai nghe hai chuỗi khác nhau cùng lúc. Chỉ chú ý tai ${targetEar === "left" ? "TRÁI" : "PHẢI"}: chuỗi cao độ của tai đó đi thế nào? (• bắt đầu, ↗ lên, ↘ xuống)`,
      playLabel: "▶ Nghe cả hai tai",
      play: async () => {
        for (let i = 0; i < steps; i += 1) {
          void ctx.audio.tone(midi(left[i]), 0.42, { pan: -1, gain: 0.5, delaySec: i * 0.52 });
          void ctx.audio.tone(midi(right[i]), 0.42, { pan: 1, gain: 0.5, delaySec: i * 0.52 });
        }
        await new Promise((r) => window.setTimeout(r, steps * 520 + 500));
      },
      options,
      correctIndex,
      explanation: `Chuỗi tai ${targetEar === "left" ? "trái" : "phải"} là: ${describe(target)}`,
    };
  });
  return audioChoiceGame(root, ctx, "Nghe chọn lọc một tai khi hai tai có hai luồng âm (cần tai nghe).", rounds);
};

/* ---------- #117 Tone Counting ---------- */

const toneCounting: MiniGameFactory = (root, ctx) => {
  const gapMs = [520, 400, 300][ctx.difficulty - 1];
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const count = ctx.rng.int(3, 5 + ctx.difficulty * 2);
    const labels = [count - 1, count, count + 1, count + 2].map(String);
    const { options, correctIndex } = shuffledOptions(ctx, labels, 1);
    return {
      prompt: "Đếm số tiếng bíp bạn nghe được.",
      play: async () => {
        for (let i = 0; i < count; i += 1) {
          const jitter = ctx.difficulty === 3 ? ctx.rng.float(-0.05, 0.05) : 0;
          void ctx.audio.tone(880, 0.14, { gain: 0.5, delaySec: i * (gapMs / 1000) + jitter });
        }
        await new Promise((r) => window.setTimeout(r, count * gapMs + 350));
      },
      options,
      correctIndex,
      explanation: `Có đúng ${count} tiếng bíp.`,
    };
  });
  return audioChoiceGame(root, ctx, "Đếm tiếng bíp trong chuỗi nhanh.", rounds);
};

/* ---------- #118 Chord Quality ---------- */

const CHORDS = [
  { name: "Trưởng (sáng)", intervals: [0, 4, 7] },
  { name: "Thứ (trầm)", intervals: [0, 3, 7] },
  { name: "Tăng (lơ lửng)", intervals: [0, 4, 8] },
  { name: "Giảm (căng)", intervals: [0, 3, 6] },
];

const chordQuality: MiniGameFactory = (root, ctx) => {
  const pool = ctx.difficulty === 1 ? CHORDS.slice(0, 2) : CHORDS;
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx) }, () => {
    const chord = ctx.rng.pick(pool);
    const rootNote = ctx.rng.int(55, 64);
    const inversion = ctx.difficulty === 3 ? ctx.rng.int(0, 2) : 0;
    const notes = chord.intervals.map((iv, i) => rootNote + iv + (i < inversion ? 12 : 0));
    const { options, correctIndex } = shuffledOptions(ctx, pool.map((c) => c.name), pool.indexOf(chord));
    return {
      prompt: "Hợp âm này thuộc loại nào?",
      play: async () => {
        await Promise.all(notes.map((n) => ctx.audio.tone(midi(n), 1.1, { type: "triangle", gain: 0.3 })));
        await new Promise((r) => window.setTimeout(r, 1200));
      },
      options,
      correctIndex,
      explanation: `Đó là hợp âm ${chord.name.toLowerCase()}${inversion ? " (đảo thế)" : ""}.`,
    };
  });
  return audioChoiceGame(root, ctx, "Phân biệt hợp âm trưởng, thứ, tăng, giảm.", rounds);
};

/* ---------- #119 Missing Beat ---------- */

const missingBeat: MiniGameFactory = (root, ctx) => {
  const slots = [8, 12, 16][ctx.difficulty - 1];
  const beatMs = [460, 400, 340][ctx.difficulty - 1];
  const rounds: AudioRound[] = Array.from({ length: roundTotal(ctx, 3) }, () => {
    const missing = ctx.rng.int(2, slots - 2); // 1-based position, not first/last
    const candidates = [...new Set([missing - 1, missing, missing + 1, missing + 2].filter((n) => n >= 1 && n <= slots))];
    while (candidates.length < 4) candidates.push(ctx.rng.int(1, slots));
    const labels = candidates.map((n) => `Phách ${n}`);
    const { options, correctIndex } = shuffledOptions(ctx, labels, candidates.indexOf(missing));
    return {
      prompt: `Chuỗi ${slots} phách đều nhau nhưng một phách bị mất tiếng. Phách số mấy bị thiếu?`,
      playLabel: "▶ Nghe chuỗi phách",
      play: async () => {
        for (let i = 1; i <= slots; i += 1) {
          if (i === missing) continue;
          void ctx.audio.tone(i % 4 === 1 ? 1046 : 784, 0.11, {
            gain: 0.45,
            delaySec: ((i - 1) * beatMs) / 1000,
          });
        }
        await new Promise((r) => window.setTimeout(r, slots * beatMs + 350));
      },
      options,
      correctIndex,
      explanation: `Phách bị thiếu là phách ${missing}.`,
    };
  });
  return audioChoiceGame(root, ctx, "Tìm phách bị thiếu trong chuỗi đều.", rounds);
};

/* ---------- #120 Voice Recognition (synthesized voice-like profiles) ---------- */

interface VoiceProfile {
  name: string;
  baseNote: number;
  formants: number[];
  contour: number[]; // semitone offsets, a spoken-phrase-like contour
  type: OscillatorType;
}

const VOICES: VoiceProfile[] = [
  { name: "Giọng A (trầm, đều)", baseNote: 50, formants: [1, 2.1, 3.2], contour: [0, 0, 2, 0, -2], type: "sawtooth" },
  { name: "Giọng B (cao, lên giọng cuối)", baseNote: 62, formants: [1, 2.6, 4.1], contour: [0, 2, 1, 3, 5], type: "sawtooth" },
  { name: "Giọng C (trung, xuống giọng cuối)", baseNote: 56, formants: [1, 2.3, 3.7], contour: [3, 2, 1, 0, -3], type: "triangle" },
  { name: "Giọng D (cao, dao động)", baseNote: 65, formants: [1, 2.9, 4.6], contour: [0, 4, 0, 4, 0], type: "triangle" },
];

async function playVoice(ctx: MiniGameContext, voice: VoiceProfile, noise = false): Promise<void> {
  const stepSec = 0.24;
  voice.contour.forEach((offset, i) => {
    const freq = midi(voice.baseNote + offset);
    voice.formants.forEach((mult, fi) => {
      void ctx.audio.tone(freq * mult, stepSec * 0.95, {
        type: fi === 0 ? voice.type : "sine",
        gain: fi === 0 ? 0.16 : 0.16 / (fi * 2.2),
        delaySec: i * stepSec,
      });
    });
  });
  if (noise) void ctx.audio.noise(voice.contour.length * stepSec, 0.03);
  await new Promise((r) => window.setTimeout(r, voice.contour.length * stepSec * 1000 + 250));
}

const voiceRecognition: MiniGameFactory = (root, ctx) => {
  const bag = new DisposeBag();
  const profiles = VOICES.slice(0, ctx.difficulty === 1 ? 3 : 4);
  const totalRounds = roundTotal(ctx, 3);
  let round = 0;
  let correct = 0;
  let finished = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  const prompt = promptBox("Nghe mẫu từng giọng tổng hợp, ghi nhớ đặc điểm, rồi nhận diện giọng bí ẩn.");
  const feedback = feedbackBox();
  const learnRow = el("div", "bin-row");
  const playBtn = button("▶ Nghe giọng bí ẩn", "btn btn-primary btn-large");
  playBtn.dataset.testid = "primary-action";
  const answerRow = el("div", "choice-grid");
  wrap.append(prompt, learnRow, playBtn, answerRow, feedback);
  root.appendChild(wrap);
  ctx.setStatus("Nghe mẫu các giọng trước (âm thanh tổng hợp, không phải giọng người thật).");
  setFeedback(feedback, "Bấm nghe mẫu từng giọng, sau đó bắt đầu nhận diện.", "info");

  profiles.forEach((voice, i) => {
    const btn = button(`Nghe ${voice.name}`, "btn", () => {
      void ctx.audio.ensure().then(() => playVoice(ctx, voice));
      void i;
    });
    learnRow.appendChild(btn);
  });

  const buildRound = () => {
    if (bag.isDisposed || finished) return;
    if (round >= totalRounds) {
      finished = true;
      ctx.finish({
        score: correct * 10,
        maxScore: totalRounds * 10,
        correct,
        total: totalRounds,
        message: `Nhận diện đúng ${correct}/${totalRounds} giọng tổng hợp.`,
      });
      return;
    }
    const target = ctx.rng.pick(profiles);
    let played = false;
    let locked = false;
    prompt.textContent = `Lượt ${round + 1}: giọng bí ẩn là giọng nào?`;
    playBtn.disabled = false;
    playBtn.textContent = "▶ Nghe giọng bí ẩn";
    ctx.setProgress(round + 1, totalRounds);
    ctx.setStatus(`Lượt ${round + 1}/${totalRounds} · Đúng ${correct}`);
    answerRow.replaceChildren();
    const optionButtons: HTMLButtonElement[] = [];
    profiles.forEach((voice) => {
      const btn = button(voice.name, "btn choice-btn", () => {
        if (!played || locked) return;
        locked = true;
        const ok = voice === target;
        if (ok) correct += 1;
        btn.classList.add(ok ? "is-correct" : "is-wrong");
        optionButtons.forEach((b, j) => {
          b.disabled = true;
          if (profiles[j] === target) b.classList.add("is-correct");
        });
        playBtn.disabled = true;
        ctx.audio.feedback(ok ? "good" : "bad");
        setFeedback(feedback, ok ? "Đúng giọng!" : `Đó là ${target.name}.`, ok ? "good" : "bad");
        bag.timeout(() => {
          round += 1;
          buildRound();
        }, 1400);
      });
      btn.disabled = true;
      optionButtons.push(btn);
      answerRow.appendChild(btn);
    });
    playBtn.onclick = () => {
      if (locked) return;
      playBtn.disabled = true;
      playBtn.textContent = "Đang phát…";
      void ctx.audio.ensure()
        .then(() => playVoice(ctx, target, ctx.difficulty === 3))
        .then(() => {
          if (bag.isDisposed || locked) return;
          played = true;
          playBtn.disabled = false;
          playBtn.textContent = "↻ Nghe lại giọng bí ẩn";
          optionButtons.forEach((b) => { b.disabled = false; });
        });
    };
  };

  buildRound();
  return { dispose: () => bag.dispose() };
};

export const games: Record<string, MiniGameFactory> = {
  "pitch-comparison": pitchComparison,
  "interval-recognition": intervalRecognition,
  "rhythm-repeat": rhythmRepeat,
  "beat-synchronization": beatSynchronization,
  "melody-memory": melodyMemory,
  "sound-localization": soundLocalization,
  "timbre-identification": timbreIdentification,
  "dichotic-listening": dichoticListening,
  "tone-counting": toneCounting,
  "chord-quality": chordQuality,
  "missing-beat": missingBeat,
  "voice-recognition": voiceRecognition,
};

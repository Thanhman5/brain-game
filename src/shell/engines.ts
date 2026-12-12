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
  type ChoiceOption,
} from "./dom";
import type { MiniGameContext, MiniGameInstance } from "./types";

export interface ChoiceRound {
  prompt: string;
  visual?: HTMLElement | string;
  options: ChoiceOption[];
  explanation?: string;
}

/**
 * Sequential multiple-choice rounds. Content is supplied by the game;
 * the engine owns flow, scoring, feedback and disposal.
 */
export function choiceRoundsGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  rounds: ChoiceRound[],
  options: { pointsPerCorrect?: number; advanceMs?: number } = {},
): MiniGameInstance {
  const bag = new DisposeBag();
  const points = options.pointsPerCorrect ?? 10;
  let index = 0;
  let correct = 0;

  const render = () => {
    if (bag.isDisposed) return;
    if (index >= rounds.length) {
      ctx.finish({
        score: correct * points,
        maxScore: rounds.length * points,
        correct,
        total: rounds.length,
        message: correct === rounds.length ? "Hoàn hảo, đúng tất cả!" : `Đúng ${correct}/${rounds.length} câu.`,
      });
      return;
    }
    const round = rounds[index];
    ctx.setProgress(index + 1, rounds.length);
    ctx.setStatus(`Câu ${index + 1}/${rounds.length} · Đúng ${correct}`);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(round.prompt));
    if (round.visual) {
      const visual = el("div", "game-visual");
      if (typeof round.visual === "string") visual.textContent = round.visual;
      else visual.appendChild(round.visual);
      wrap.appendChild(visual);
    }
    const feedback = feedbackBox();
    const grid = choiceGrid(round.options, (option) => {
      if (option.correct) {
        correct += 1;
        ctx.audio.feedback("good");
        setFeedback(feedback, round.explanation ?? "Chính xác!", "good");
      } else {
        ctx.audio.feedback("bad");
        const right = round.options.find((item) => item.correct);
        setFeedback(
          feedback,
          round.explanation ?? `Chưa đúng. Đáp án đúng: ${right?.label ?? ""}`,
          "bad",
        );
      }
      bag.timeout(() => {
        index += 1;
        render();
      }, options.advanceMs ?? 1100);
    });
    wrap.append(grid, feedback);
    root.appendChild(wrap);
  };

  render();
  return { dispose: () => bag.dispose() };
}

export interface InputRound {
  prompt: string;
  visual?: HTMLElement | string;
  answers: string[];
  placeholder?: string;
  explanation?: string;
  /** Accept numeric answers within this tolerance. */
  numericTolerance?: number;
}

export function inputRoundsGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  rounds: InputRound[],
): MiniGameInstance {
  const bag = new DisposeBag();
  let index = 0;
  let correct = 0;

  const render = () => {
    if (bag.isDisposed) return;
    if (index >= rounds.length) {
      ctx.finish({
        score: correct * 10,
        maxScore: rounds.length * 10,
        correct,
        total: rounds.length,
        message: `Đúng ${correct}/${rounds.length} câu.`,
      });
      return;
    }
    const round = rounds[index];
    ctx.setProgress(index + 1, rounds.length);
    ctx.setStatus(`Câu ${index + 1}/${rounds.length} · Đúng ${correct}`);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(round.prompt));
    if (round.visual) {
      const visual = el("div", "game-visual");
      if (typeof round.visual === "string") visual.textContent = round.visual;
      else visual.appendChild(round.visual);
      wrap.appendChild(visual);
    }
    const feedback = feedbackBox();
    let locked = false;
    const form = textInputRow(round.placeholder ?? "Nhập đáp án", "Trả lời", (value) => {
      if (locked || !value) return;
      locked = true;
      const normalized = normalizeText(value);
      const numeric = Number(value.replace(",", "."));
      const isCorrect = round.answers.some((answer) => {
        if (normalizeText(answer) === normalized) return true;
        const expected = Number(answer.replace(",", "."));
        return (
          round.numericTolerance !== undefined &&
          Number.isFinite(numeric) &&
          Number.isFinite(expected) &&
          Math.abs(numeric - expected) <= round.numericTolerance
        );
      });
      if (isCorrect) {
        correct += 1;
        ctx.audio.feedback("good");
        setFeedback(feedback, round.explanation ?? "Chính xác!", "good");
      } else {
        ctx.audio.feedback("bad");
        setFeedback(feedback, round.explanation ?? `Đáp án đúng: ${round.answers[0]}`, "bad");
      }
      bag.timeout(() => {
        index += 1;
        render();
      }, 1200);
    });
    wrap.append(form, feedback);
    root.appendChild(wrap);
  };

  render();
  return { dispose: () => bag.dispose() };
}

export interface SliderRound {
  prompt: string;
  visual?: HTMLElement | string;
  min: number;
  max: number;
  step: number;
  answer: number;
  unit?: string;
  tolerance: number;
  explanation?: string;
}

/** Estimation rounds scored by closeness. */
export function sliderRoundsGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  rounds: SliderRound[],
): MiniGameInstance {
  const bag = new DisposeBag();
  let index = 0;
  let score = 0;

  const render = () => {
    if (bag.isDisposed) return;
    if (index >= rounds.length) {
      ctx.finish({
        score,
        maxScore: rounds.length * 10,
        total: rounds.length,
        message: `Điểm ước lượng ${score}/${rounds.length * 10}.`,
      });
      return;
    }
    const round = rounds[index];
    ctx.setProgress(index + 1, rounds.length);
    root.replaceChildren();
    const wrap = el("div", "game-stack");
    wrap.appendChild(promptBox(round.prompt));
    if (round.visual) {
      const visual = el("div", "game-visual");
      if (typeof round.visual === "string") visual.textContent = round.visual;
      else visual.appendChild(round.visual);
      wrap.appendChild(visual);
    }
    const valueLabel = el("div", "slider-value");
    const slider = el("input", "game-slider");
    slider.type = "range";
    slider.min = String(round.min);
    slider.max = String(round.max);
    slider.step = String(round.step);
    slider.value = String((round.min + round.max) / 2);
    slider.setAttribute("aria-label", round.prompt);
    const show = () => {
      valueLabel.textContent = `${slider.value}${round.unit ? ` ${round.unit}` : ""}`;
    };
    slider.addEventListener("input", show);
    show();
    const feedback = feedbackBox();
    let locked = false;
    const submit = button("Chốt đáp án", "btn btn-primary", () => {
      if (locked) return;
      locked = true;
      slider.disabled = true;
      submit.disabled = true;
      const guess = Number(slider.value);
      const error = Math.abs(guess - round.answer);
      const earned = error <= round.tolerance ? 10 : error <= round.tolerance * 2.5 ? 5 : 0;
      score += earned;
      ctx.audio.feedback(earned > 0 ? "good" : "bad");
      setFeedback(
        feedback,
        `${round.explanation ?? ""} Đáp án: ${round.answer}${round.unit ? ` ${round.unit}` : ""}. Bạn được ${earned} điểm.`.trim(),
        earned > 0 ? "good" : "bad",
      );
      bag.timeout(() => {
        index += 1;
        render();
      }, 1500);
    });
    submit.dataset.testid = "primary-action";
    wrap.append(valueLabel, slider, submit, feedback);
    root.appendChild(wrap);
  };

  render();
  return { dispose: () => bag.dispose() };
}

/** Click an item, then click its bin. Accessible alternative to drag-and-drop. */
export function sortingGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  config: {
    prompt: string;
    bins: string[];
    items: Array<{ label: string; bin: number }>;
  },
): MiniGameInstance {
  const bag = new DisposeBag();
  let selected: number | null = null;
  let correct = 0;
  let placed = 0;
  const done = new Set<number>();

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox(config.prompt));
  const itemGrid = el("div", "choice-grid");
  const binRow = el("div", "bin-row");
  const feedback = feedbackBox();
  const itemButtons: HTMLButtonElement[] = [];

  config.items.forEach((item, index) => {
    const node = button(item.label, "btn choice-btn", () => {
      if (done.has(index)) return;
      selected = index;
      itemButtons.forEach((btn, i) => btn.classList.toggle("is-selected", i === index));
      ctx.setStatus(`Đã chọn “${item.label}”. Giờ chọn nhóm.`);
    });
    if (index === 0) node.dataset.testid = "primary-action";
    itemButtons.push(node);
    itemGrid.appendChild(node);
  });

  config.bins.forEach((binLabel, binIndex) => {
    const node = button(binLabel, "btn bin-btn", () => {
      if (selected === null) {
        setFeedback(feedback, "Chọn một mục trước, rồi chọn nhóm.", "info");
        return;
      }
      const item = config.items[selected];
      const isCorrect = item.bin === binIndex;
      if (isCorrect) correct += 1;
      placed += 1;
      done.add(selected);
      itemButtons[selected].disabled = true;
      itemButtons[selected].classList.remove("is-selected");
      itemButtons[selected].classList.add(isCorrect ? "is-correct" : "is-wrong");
      ctx.audio.feedback(isCorrect ? "good" : "bad");
      setFeedback(
        feedback,
        isCorrect ? "Đúng nhóm!" : `“${item.label}” thuộc nhóm “${config.bins[item.bin]}”.`,
        isCorrect ? "good" : "bad",
      );
      selected = null;
      ctx.setProgress(placed, config.items.length);
      if (placed >= config.items.length) {
        bag.timeout(() => {
          ctx.finish({
            score: correct * 10,
            maxScore: config.items.length * 10,
            correct,
            total: config.items.length,
            message: `Phân loại đúng ${correct}/${config.items.length}.`,
          });
        }, 900);
      }
    });
    binRow.appendChild(node);
  });

  wrap.append(itemGrid, binRow, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, config.items.length);
  return { dispose: () => bag.dispose() };
}

/** Memory pair matching with face-down cards. */
export function pairMatchingGame(
  root: HTMLElement,
  ctx: MiniGameContext,
  pairs: Array<{ a: string; b: string }>,
): MiniGameInstance {
  const bag = new DisposeBag();
  const cards = ctx.rng.shuffle(
    pairs.flatMap((pair, pairId) => [
      { label: pair.a, pairId },
      { label: pair.b, pairId },
    ]),
  );
  let first: number | null = null;
  let matched = 0;
  let moves = 0;
  let locked = false;

  root.replaceChildren();
  const wrap = el("div", "game-stack");
  wrap.appendChild(promptBox("Lật hai thẻ để tìm cặp khớp nhau."));
  const grid = el("div", "memory-grid");
  const feedback = feedbackBox();
  const nodes: HTMLButtonElement[] = [];

  cards.forEach((card, index) => {
    const node = button("?", "btn memory-card", () => {
      if (locked || node.disabled || first === index) return;
      node.textContent = card.label;
      node.classList.add("is-open");
      if (first === null) {
        first = index;
        return;
      }
      moves += 1;
      const firstCard = cards[first];
      if (firstCard.pairId === card.pairId) {
        node.disabled = true;
        nodes[first].disabled = true;
        node.classList.add("is-correct");
        nodes[first].classList.add("is-correct");
        matched += 1;
        first = null;
        ctx.audio.feedback("good");
        setFeedback(feedback, `Khớp! Đã tìm ${matched}/${pairs.length} cặp.`, "good");
        ctx.setProgress(matched, pairs.length);
        if (matched >= pairs.length) {
          const maxScore = pairs.length * 10;
          const score = Math.max(10, maxScore - Math.max(0, moves - pairs.length) * 2);
          bag.timeout(() => {
            ctx.finish({
              score,
              maxScore,
              correct: matched,
              total: pairs.length,
              message: `Tìm đủ ${pairs.length} cặp sau ${moves} lượt lật.`,
            });
          }, 700);
        }
      } else {
        locked = true;
        ctx.audio.feedback("bad");
        const firstIndex = first;
        first = null;
        bag.timeout(() => {
          node.textContent = "?";
          nodes[firstIndex].textContent = "?";
          node.classList.remove("is-open");
          nodes[firstIndex].classList.remove("is-open");
          locked = false;
        }, 750);
      }
    });
    if (index === 0) node.dataset.testid = "primary-action";
    nodes.push(node);
    grid.appendChild(node);
  });

  wrap.append(grid, feedback);
  root.appendChild(wrap);
  ctx.setProgress(0, pairs.length);
  return { dispose: () => bag.dispose() };
}

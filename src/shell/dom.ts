/** Small DOM helpers shared by mini games. No framework, real buttons/inputs. */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, className = "btn", onClick?: () => void): HTMLButtonElement {
  const node = el("button", className, label);
  node.type = "button";
  if (onClick) node.addEventListener("click", onClick);
  return node;
}

/** Tracks timers/listeners/intervals so a game can dispose cleanly. */
export class DisposeBag {
  private cleanups: Array<() => void> = [];
  private disposed = false;

  add(cleanup: () => void): void {
    if (this.disposed) cleanup();
    else this.cleanups.push(cleanup);
  }

  timeout(handler: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      if (!this.disposed) handler();
    }, ms);
    this.add(() => window.clearTimeout(id));
    return id;
  }

  interval(handler: () => void, ms: number): number {
    const id = window.setInterval(() => {
      if (!this.disposed) handler();
    }, ms);
    this.add(() => window.clearInterval(id));
    return id;
  }

  listen<E extends Event = Event>(
    target: HTMLElement | Window | Document,
    type: string,
    handler: (event: E) => void,
    options?: AddEventListenerOptions,
  ): void {
    const wrapped = handler as EventListener;
    target.addEventListener(type, wrapped, options);
    this.add(() => target.removeEventListener(type, wrapped, options));
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const cleanup of this.cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch {
        // A failing cleanup must not block the rest.
      }
    }
  }
}

export function promptBox(text: string): HTMLDivElement {
  const box = el("div", "game-prompt", text);
  box.setAttribute("role", "status");
  return box;
}

export function feedbackBox(): HTMLDivElement {
  const box = el("div", "game-feedback");
  box.setAttribute("aria-live", "polite");
  return box;
}

export function setFeedback(box: HTMLElement, text: string, kind: "good" | "bad" | "info" = "info"): void {
  box.textContent = text;
  box.dataset.kind = kind;
}

export interface ChoiceOption {
  label: string;
  correct: boolean;
  detail?: string;
}

/**
 * Render a set of answer buttons. Calls onPick once, marks correct/incorrect.
 * Returns the container; caller decides when to advance.
 */
export function choiceGrid(
  options: ChoiceOption[],
  onPick: (option: ChoiceOption, index: number) => void,
  className = "choice-grid",
): HTMLDivElement {
  const grid = el("div", className);
  let locked = false;
  options.forEach((option, index) => {
    const node = button(option.label, "btn choice-btn");
    if (index === 0) node.dataset.testid = "primary-action";
    node.addEventListener("click", () => {
      if (locked) return;
      locked = true;
      grid.querySelectorAll("button").forEach((btn, i) => {
        btn.disabled = true;
        if (options[i].correct) btn.classList.add("is-correct");
        else if (i === index) btn.classList.add("is-wrong");
      });
      onPick(option, index);
    });
    grid.appendChild(node);
  });
  return grid;
}

export function textInputRow(
  placeholder: string,
  submitLabel: string,
  onSubmit: (value: string) => void,
): HTMLFormElement {
  const form = el("form", "input-row");
  const input = el("input", "text-input");
  input.type = "text";
  input.placeholder = placeholder;
  input.autocomplete = "off";
  input.setAttribute("aria-label", placeholder);
  const submit = el("button", "btn btn-primary", submitLabel);
  submit.type = "submit";
  submit.dataset.testid = "primary-action";
  form.append(input, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onSubmit(input.value.trim());
  });
  window.setTimeout(() => input.focus(), 30);
  return form;
}

export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
}

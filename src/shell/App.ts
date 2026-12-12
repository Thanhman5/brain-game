import { CATALOG, CATEGORIES } from "../games/catalog";
import { loadAllFactories, loadFactory, validateCatalog } from "../games/registry";
import { AudioEngine } from "./audio";
import { button, el } from "./dom";
import { loadProgress, recordResult, type ProgressData } from "./progress";
import { Rng, seedFromString } from "./rng";
import type { CategoryId, Difficulty, MiniGameInstance, MiniGameMeta, MiniGameResult } from "./types";

const RENDERER_LABEL: Record<MiniGameMeta["renderer"], string> = {
  dom: "Chữ / DOM",
  canvas2d: "Canvas 2D",
  three: "Three.js 3D",
  audio: "Âm thanh",
  mixed: "Kết hợp",
};

const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: "Dễ", 2: "Vừa", 3: "Khó" };

export class App {
  private readonly root: HTMLElement;
  private readonly audio = new AudioEngine();
  private progress: ProgressData = loadProgress();
  private current: MiniGameInstance | null = null;
  private currentMeta: MiniGameMeta | null = null;
  private difficulty: Difficulty = 2;
  private seed: number | null = null;
  private finished = false;
  private search = "";
  private categoryFilter: CategoryId | "all" = "all";

  constructor(root: HTMLElement) {
    this.root = root;
    const errors = validateCatalog();
    if (errors.length > 0) console.error("Catalog errors", errors);
    this.exposeTestHooks();
  }

  start(): void {
    const params = new URLSearchParams(window.location.search);
    const gameId = params.get("game");
    const difficulty = Number(params.get("difficulty"));
    if (difficulty === 1 || difficulty === 2 || difficulty === 3) this.difficulty = difficulty;
    const seed = params.get("seed");
    if (seed) this.seed = Number(seed) || seedFromString(seed);
    if (gameId && CATALOG.some((meta) => meta.id === gameId)) {
      void this.openGame(gameId);
    } else {
      this.renderHome();
    }
  }

  private exposeTestHooks(): void {
    const hooks = {
      catalog: CATALOG,
      categories: CATEGORIES,
      validateCatalog,
      loadAllFactories,
      openGame: (id: string, difficulty: Difficulty = 2, seed?: number) => {
        this.difficulty = difficulty;
        this.seed = seed ?? null;
        return this.openGame(id);
      },
      goHome: () => this.renderHome(),
      get currentGameId() {
        return document.querySelector<HTMLElement>("[data-game-id]")?.dataset.gameId ?? null;
      },
    };
    (window as unknown as { __BRAIN_GAME__: typeof hooks }).__BRAIN_GAME__ = hooks;
  }

  private disposeCurrent(): void {
    try {
      this.current?.dispose();
    } catch (error) {
      console.error("Dispose failed", error);
    }
    this.current = null;
  }

  private stats(): { completed: number; plays: number; percent: number } {
    const entries = Object.values(this.progress.games);
    const completed = entries.filter((entry) => entry.completions > 0).length;
    const plays = entries.reduce((sum, entry) => sum + entry.plays, 0);
    return { completed, plays, percent: Math.round((completed / CATALOG.length) * 100) };
  }

  renderHome(): void {
    this.disposeCurrent();
    this.currentMeta = null;
    window.history.replaceState(null, "", window.location.pathname);
    const stats = this.stats();

    const page = el("div", "page");
    const hero = el("header", "hero");
    const eyebrow = el("p", "eyebrow", "144 mini game · 12 nhóm kỹ năng · 2D + 3D + âm thanh");
    const title = el("h1", "", "Brain Game");
    const subtitle = el(
      "p",
      "hero-subtitle",
      "Trí nhớ, chú ý, logic, ngôn ngữ, hình học không gian, ảo ảnh thị giác, âm nhạc, vận động và sáng tạo — mỗi game một vòng chơi ngắn, có điểm và độ khó riêng.",
    );
    const statRow = el("div", "stat-row");
    statRow.append(
      this.statCard(`${stats.completed}/144`, "game đã hoàn thành"),
      this.statCard(String(stats.plays), "lượt chơi"),
      this.statCard(`${stats.percent}%`, "tiến trình bộ sưu tập"),
    );
    const randomButton = button("🎲 Chơi ngẫu nhiên", "btn btn-primary btn-large", () => {
      const meta = CATALOG[Math.floor(Math.random() * CATALOG.length)];
      void this.openGame(meta.id);
    });
    const dailyButton = button("⭐ Thử thách hôm nay", "btn btn-large", () => {
      const today = new Date().toISOString().slice(0, 10);
      const meta = CATALOG[seedFromString(today) % CATALOG.length];
      void this.openGame(meta.id);
    });
    const heroActions = el("div", "hero-actions");
    heroActions.append(randomButton, dailyButton);
    hero.append(eyebrow, title, subtitle, statRow, heroActions);

    const toolbar = el("section", "toolbar");
    const searchInput = el("input", "search-input");
    searchInput.type = "search";
    searchInput.placeholder = "Tìm mini game…";
    searchInput.value = this.search;
    searchInput.setAttribute("aria-label", "Tìm mini game");
    searchInput.addEventListener("input", () => {
      this.search = searchInput.value;
      this.renderGrid(grid);
    });
    const difficultyWrap = el("div", "difficulty-picker");
    difficultyWrap.appendChild(el("span", "", "Độ khó:"));
    ([1, 2, 3] as Difficulty[]).forEach((level) => {
      const node = button(DIFFICULTY_LABEL[level], "btn btn-chip", () => {
        this.difficulty = level;
        difficultyWrap.querySelectorAll("button").forEach((btn, i) => {
          btn.classList.toggle("is-active", i === level - 1);
        });
      });
      node.classList.toggle("is-active", level === this.difficulty);
      difficultyWrap.appendChild(node);
    });
    toolbar.append(searchInput, difficultyWrap);

    const chips = el("nav", "category-chips");
    chips.setAttribute("aria-label", "Nhóm kỹ năng");
    const allChip = button("Tất cả", "btn btn-chip", () => {
      this.categoryFilter = "all";
      this.renderHome();
    });
    allChip.classList.toggle("is-active", this.categoryFilter === "all");
    chips.appendChild(allChip);
    for (const category of CATEGORIES) {
      const chip = button(category.title, "btn btn-chip", () => {
        this.categoryFilter = category.id;
        this.renderHome();
      });
      chip.classList.toggle("is-active", this.categoryFilter === category.id);
      chips.appendChild(chip);
    }

    const grid = el("main", "game-grid");
    this.renderGrid(grid);
    page.append(hero, toolbar, chips, grid);
    this.root.replaceChildren(page);
    window.scrollTo({ top: 0 });
  }

  private statCard(value: string, label: string): HTMLDivElement {
    const card = el("div", "stat-card");
    card.append(el("strong", "", value), el("span", "", label));
    return card;
  }

  private renderGrid(grid: HTMLElement): void {
    const query = this.search.trim().toLowerCase();
    const items = CATALOG.filter((meta) => {
      if (this.categoryFilter !== "all" && meta.category !== this.categoryFilter) return false;
      if (!query) return true;
      return `${meta.number} ${meta.title} ${meta.instructions}`.toLowerCase().includes(query);
    });
    grid.replaceChildren();
    if (items.length === 0) {
      grid.appendChild(el("p", "empty-state", "Không tìm thấy mini game phù hợp."));
      return;
    }
    for (const meta of items) {
      const progress = this.progress.games[meta.id];
      const category = CATEGORIES.find((item) => item.id === meta.category);
      const card = el("article", "game-card");
      const top = el("div", "game-card-top");
      top.append(
        el("span", "game-number", `#${meta.number}`),
        el("span", "renderer-badge", RENDERER_LABEL[meta.renderer]),
      );
      const heading = el("h2", "", meta.title);
      const desc = el("p", "game-card-desc", meta.instructions);
      const metaLine = el(
        "p",
        "game-card-meta",
        `${category?.title ?? meta.category} · ${meta.form}${progress ? ` · Kỷ lục ${progress.bestPercent}%` : ""}`,
      );
      const play = button(progress ? "Chơi lại" : "Chơi", "btn btn-primary", () => {
        void this.openGame(meta.id);
      });
      play.dataset.gameLink = meta.id;
      card.append(top, heading, desc, metaLine, play);
      if (progress) card.classList.add("is-completed");
      grid.appendChild(card);
    }
  }

  async openGame(gameId: string): Promise<void> {
    const meta = CATALOG.find((item) => item.id === gameId);
    if (!meta) return;
    this.disposeCurrent();
    this.currentMeta = meta;
    this.finished = false;
    const seed = this.seed ?? seedFromString(`${meta.id}:${Date.now()}:${Math.random()}`);
    const url = new URL(window.location.href);
    url.searchParams.set("game", meta.id);
    url.searchParams.set("difficulty", String(this.difficulty));
    url.searchParams.set("seed", String(seed));
    window.history.replaceState(null, "", url);

    const page = el("div", "page game-page");
    const header = el("header", "game-header");
    const back = button("← Danh sách", "btn", () => this.renderHome());
    back.dataset.testid = "back-home";
    const headingWrap = el("div", "game-heading");
    const category = CATEGORIES.find((item) => item.id === meta.category);
    headingWrap.append(
      el("p", "eyebrow", `#${meta.number} · ${category?.title ?? ""} · ${RENDERER_LABEL[meta.renderer]} · ${DIFFICULTY_LABEL[this.difficulty]}`),
      el("h1", "", meta.title),
      el("p", "game-instructions", meta.instructions),
    );
    const restart = button("↻ Chơi lại", "btn", () => {
      this.seed = null;
      void this.openGame(meta.id);
    });
    header.append(back, headingWrap, restart);

    const statusBar = el("div", "status-bar");
    const status = el("span", "status-text", "Đang tải…");
    status.setAttribute("aria-live", "polite");
    const progressTrack = el("div", "progress-track");
    const progressFill = el("div", "progress-fill");
    progressTrack.appendChild(progressFill);
    statusBar.append(status, progressTrack);

    const stage = el("main", "game-stage");
    stage.dataset.gameId = meta.id;
    stage.dataset.testid = "game-stage";
    const resultPanel = el("section", "result-panel");
    resultPanel.hidden = true;

    page.append(header, statusBar, stage, resultPanel);
    this.root.replaceChildren(page);
    window.scrollTo({ top: 0 });

    try {
      const factory = await loadFactory(meta.id);
      // The user may have navigated away while the chunk loaded.
      if (this.currentMeta !== meta) return;
      const ctx = {
        meta,
        difficulty: this.difficulty,
        rng: new Rng(seed),
        audio: this.audio,
        setStatus: (text: string) => {
          status.textContent = text;
        },
        setProgress: (current: number, total: number) => {
          const percent = total > 0 ? Math.max(0, Math.min(100, (current / total) * 100)) : 0;
          progressFill.style.width = `${percent}%`;
        },
        finish: (result: MiniGameResult) => {
          if (this.finished || this.currentMeta !== meta) return;
          this.finished = true;
          this.progress = recordResult(this.progress, meta.id, this.difficulty, result);
          status.textContent = "Hoàn thành";
          progressFill.style.width = "100%";
          this.showResult(resultPanel, meta, result);
        },
      };
      this.current = await factory(stage, ctx);
      if (this.currentMeta !== meta) {
        this.disposeCurrent();
        return;
      }
      if (status.textContent === "Đang tải…") status.textContent = "Bắt đầu!";
      stage.dataset.ready = "true";
    } catch (error) {
      console.error(error);
      stage.replaceChildren(
        el("p", "error-state", `Không tải được game này: ${error instanceof Error ? error.message : String(error)}`),
      );
      status.textContent = "Lỗi tải game";
    }
  }

  private showResult(panel: HTMLElement, meta: MiniGameMeta, result: MiniGameResult): void {
    const percent = result.maxScore > 0 ? Math.round((result.score / result.maxScore) * 100) : 0;
    panel.replaceChildren();
    panel.hidden = false;
    panel.dataset.testid = "result-panel";
    panel.append(
      el("h2", "", percent >= 80 ? "Xuất sắc!" : percent >= 50 ? "Hoàn thành!" : "Đã xong một lượt"),
      el("p", "result-score", `${result.score}/${result.maxScore} điểm · ${percent}%`),
      el("p", "", result.message),
    );
    const actions = el("div", "result-actions");
    const again = button("Chơi lại", "btn btn-primary", () => {
      this.seed = null;
      void this.openGame(meta.id);
    });
    const nextMeta = CATALOG[(meta.number) % CATALOG.length];
    const next = button(`Game tiếp theo: ${nextMeta.title}`, "btn", () => {
      this.seed = null;
      void this.openGame(nextMeta.id);
    });
    const home = button("Về danh sách", "btn", () => this.renderHome());
    actions.append(again, next, home);
    panel.appendChild(actions);
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

import type { AudioEngine } from "./audio";
import type { Rng } from "./rng";

export type CategoryId =
  | "memory"
  | "attention"
  | "speed"
  | "executive"
  | "logic"
  | "math"
  | "language"
  | "spatial"
  | "illusion"
  | "audio"
  | "motor"
  | "creative-social";

export type RendererKind = "dom" | "canvas2d" | "three" | "audio" | "mixed";
export type Difficulty = 1 | 2 | 3;

export interface CategoryDefinition {
  id: CategoryId;
  title: string;
}

export interface MiniGameMeta {
  id: string;
  number: number;
  title: string;
  category: CategoryId;
  renderer: RendererKind;
  form: string;
  instructions: string;
  durationSec: number;
}

export interface MiniGameResult {
  score: number;
  maxScore: number;
  correct?: number;
  total?: number;
  message: string;
  details?: Record<string, string | number | boolean>;
}

export interface MiniGameContext {
  meta: MiniGameMeta;
  difficulty: Difficulty;
  rng: Rng;
  audio: AudioEngine;
  /** Update the shell status line (aria-live). */
  setStatus: (text: string) => void;
  /** Update shell progress, e.g. round 3/10. */
  setProgress: (current: number, total: number) => void;
  /** Finish exactly once; the shell records progress and shows the result. */
  finish: (result: MiniGameResult) => void;
}

export interface MiniGameInstance {
  dispose: () => void;
}

export type MiniGameFactory = (
  root: HTMLElement,
  ctx: MiniGameContext,
) => MiniGameInstance | Promise<MiniGameInstance>;

/** Every category module exports this shape, keyed by catalog id. */
export interface CategoryModule {
  games: Record<string, MiniGameFactory>;
}

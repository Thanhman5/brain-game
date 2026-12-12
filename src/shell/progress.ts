import type { Difficulty, MiniGameResult } from "./types";

export interface GameProgress {
  plays: number;
  completions: number;
  bestScore: number;
  bestPercent: number;
  lastDifficulty: Difficulty;
  lastPlayedAt: string;
}

export interface ProgressData {
  version: 2;
  games: Record<string, GameProgress>;
}

const KEY = "brain-game-progress-v2";

export function loadProgress(): ProgressData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { version: 2, games: {} };
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    if (parsed.version !== 2 || typeof parsed.games !== "object" || !parsed.games) {
      return { version: 2, games: {} };
    }
    return { version: 2, games: parsed.games };
  } catch {
    return { version: 2, games: {} };
  }
}

export function recordResult(
  data: ProgressData,
  gameId: string,
  difficulty: Difficulty,
  result: MiniGameResult,
): ProgressData {
  const previous = data.games[gameId];
  const percent = result.maxScore > 0 ? Math.round((result.score / result.maxScore) * 100) : 0;
  const next: ProgressData = {
    version: 2,
    games: {
      ...data.games,
      [gameId]: {
        plays: (previous?.plays ?? 0) + 1,
        completions: (previous?.completions ?? 0) + 1,
        bestScore: Math.max(previous?.bestScore ?? 0, result.score),
        bestPercent: Math.max(previous?.bestPercent ?? 0, percent),
        lastDifficulty: difficulty,
        lastPlayedAt: new Date().toISOString(),
      },
    },
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Progress is best-effort; the game remains playable without storage.
  }
  return next;
}

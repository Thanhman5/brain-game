const SAVE_KEY = "brain-game-save-v1";

interface SaveData {
  version: 1;
  bestScore: number;
}

export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return 0;

    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return parsed.version === 1 && Number.isFinite(parsed.bestScore)
      ? Math.max(0, Math.floor(parsed.bestScore ?? 0))
      : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(bestScore: number): void {
  try {
    const data: SaveData = { version: 1, bestScore };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // The game remains playable when storage is unavailable
    // (for example, in a restricted private-browsing context).
  }
}

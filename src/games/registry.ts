import type { CategoryId, CategoryModule, MiniGameFactory } from "../shell/types";
import { CATALOG } from "./catalog";

/**
 * Category chunks are loaded on demand. In particular Three.js is
 * only downloaded when a spatial/illusion/motor 3D game is opened.
 */
const LOADERS: Record<CategoryId, () => Promise<CategoryModule>> = {
  memory: () => import("./memory"),
  attention: () => import("./attention"),
  speed: () => import("./speed"),
  executive: () => import("./executive"),
  logic: () => import("./logic"),
  math: () => import("./math"),
  language: () => import("./language"),
  spatial: () => import("./spatial"),
  illusion: () => import("./illusion"),
  audio: () => import("./audio"),
  motor: () => import("./motor"),
  "creative-social": () => import("./creativeSocial"),
};

const cache = new Map<CategoryId, Promise<CategoryModule>>();

export function validateCatalog(): string[] {
  const errors: string[] = [];
  if (CATALOG.length !== 144) errors.push(`Catalog phải có 144 game, hiện có ${CATALOG.length}`);
  const ids = new Set<string>();
  const numbers = new Set<number>();
  for (const meta of CATALOG) {
    if (ids.has(meta.id)) errors.push(`Trùng id: ${meta.id}`);
    if (numbers.has(meta.number)) errors.push(`Trùng số: ${meta.number}`);
    ids.add(meta.id);
    numbers.add(meta.number);
    if (!meta.title || !meta.instructions) errors.push(`Thiếu metadata: ${meta.id}`);
  }
  for (let n = 1; n <= 144; n += 1) {
    if (!numbers.has(n)) errors.push(`Thiếu game số ${n}`);
  }
  return errors;
}

export async function loadFactory(gameId: string): Promise<MiniGameFactory> {
  const meta = CATALOG.find((item) => item.id === gameId);
  if (!meta) throw new Error(`Không tìm thấy game: ${gameId}`);
  let pending = cache.get(meta.category);
  if (!pending) {
    pending = LOADERS[meta.category]();
    cache.set(meta.category, pending);
  }
  const module = await pending;
  const factory = module.games[gameId];
  if (!factory) throw new Error(`Game ${gameId} chưa được triển khai trong module ${meta.category}`);
  return factory;
}

/** Used by automated checks to prove every catalog id has a factory. */
export async function loadAllFactories(): Promise<Record<string, MiniGameFactory>> {
  const modules = await Promise.all(
    (Object.keys(LOADERS) as CategoryId[]).map(async (category) => {
      let pending = cache.get(category);
      if (!pending) {
        pending = LOADERS[category]();
        cache.set(category, pending);
      }
      return pending;
    }),
  );
  return Object.assign({}, ...modules.map((module) => module.games));
}

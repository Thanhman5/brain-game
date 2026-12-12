import type { LevelDefinition } from "./types";

/**
 * The catalog is metadata only. Each playable level will get its own
 * module so geometry and optical-illusion mechanics do not leak into
 * the shared renderer, camera, HUD, or save system.
 */
export const LEVEL_CATALOG: readonly LevelDefinition[] = [
  {
    id: "glowing-target",
    title: "Đích phát sáng",
    kind: "reaction",
    status: "playable",
    description: "Màn kiểm tra khung 3D, camera, input và tính điểm.",
  },
  {
    id: "spatial-geometry",
    title: "Hình học không gian",
    kind: "spatial-geometry",
    status: "planned",
    description: "Xoay, cắt, chiếu và nhận diện khối trong không gian 3D.",
  },
  {
    id: "optical-illusions",
    title: "Ảo ảnh thị giác",
    kind: "optical-illusion",
    status: "planned",
    description: "Màn chơi dùng góc camera, phối cảnh và tương phản để đánh lừa thị giác.",
  },
] as const;

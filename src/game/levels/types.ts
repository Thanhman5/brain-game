export type LevelKind =
  | "spatial-geometry"
  | "optical-illusion"
  | "reaction";

export type LevelStatus = "playable" | "planned";

export interface LevelDefinition {
  id: string;
  title: string;
  kind: LevelKind;
  status: LevelStatus;
  description: string;
}

export type MoveInHome = "alone" | "beside the older one";

export type MoveInScene =
  | { kind: "asks"; held?: string; version: string }
  | { kind: "moves" }
  | { hasDisk: boolean; home?: MoveInHome; kind: "in" }
  | { kind: "leaves" }
  | { kind: "failed"; why: string[] }
  | { kind: "stuck" };

export interface MoveInShell {
  onScene: (cb: (scene: MoveInScene) => void) => () => void;
  press: () => void;
  said: () => void;
  scene: () => Promise<MoveInScene>;
}

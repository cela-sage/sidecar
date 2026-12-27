export type MoveInHome = "alone" | "beside the older one";

export type MoveInScene =
  | { held?: string; home?: MoveInHome; kind: "asks"; version: string }
  | { kind: "moves" }
  | { hasDisk: boolean; home?: MoveInHome; kind: "in" }
  | { kind: "leaves" }
  | { kind: "failed"; reason: string }
  | { kind: "refused" }
  | { kind: "stuck" };

export interface MoveInShell {
  onScene: (cb: (scene: MoveInScene) => void) => () => void;
  press: () => void;
  said: () => void;
  scene: () => Promise<MoveInScene>;
}

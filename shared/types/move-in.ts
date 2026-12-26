export type MoveInScene =
  | { kind: "asks"; held?: string; version: string }
  | { kind: "moves" }
  | { hasDisk: boolean; kind: "in" }
  | { kind: "leaves" }
  | { kind: "failed"; reason: string }
  | { kind: "stuck" };

export interface MoveInShell {
  onScene: (cb: (scene: MoveInScene) => void) => () => void;
  press: () => void;
  said: () => void;
  scene: () => Promise<MoveInScene>;
}

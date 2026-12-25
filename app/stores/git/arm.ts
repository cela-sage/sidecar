import type { GitPanel } from "~~/shared/types/git/plan";

export interface GitHeld {
  id: string;
  panel: GitPanel;
  run: () => unknown;
  label?: string;
  tip?: string;
}

export type GitArmed =
  { kind: "blocked" | "file" | "land" | "push" } | { kind: "held"; held: GitHeld } | { kind: "hunk"; change: number };

/** The one press that waits for a second, with the panel that says what it will do. */
export const $gitArm = defineStore(() => {
  const sidecar = $sidecar();
  const now = shallowRef<GitArmed>();
  const held = computed(() => (now.value?.kind === "held" ? now.value.held : undefined));

  const isOn = (kind: GitArmed["kind"]): boolean => now.value?.kind === kind;

  const isOnHunk = (change: number): boolean => now.value?.kind === "hunk" && now.value.change === change;

  const set = (next: GitArmed): void => {
    now.value = next;
  };

  const drop = (): void => {
    now.value = undefined;
  };

  watch(() => sidecar.sessionKey, drop);

  return { drop, held, isOn, isOnHunk, now, set };
});

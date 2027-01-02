import type { CodeBranch, CodeTree } from "~~/shared/types/code";
import type { GitAt } from "~~/shared/api/git";
import type { GitLanding } from "~~/shared/types/git/plan";
import { $branches } from "./branches.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";

export type CodeAct = "close" | "commit" | "merge" | "pull" | "push" | "switch";

export const $act = defineStore(() => {
  const place = $place();
  const branches = $branches();
  const picked = $picked();
  const { run: commitFiles } = useAction(api.code.commit);
  const { run: mergeBranch } = useAction(api.code.merge);
  const { run: land } = useAction(api.git.land);
  const { run: update } = useAction(api.git.update);
  const { run: switchTo } = useAction(api.git.switch);
  const { run: dismiss } = useAction(api.git.dismissLanding);
  const pressed = ref<CodeAct>();
  const isAsking = ref(false);
  const failure = ref<string>();
  const refused = ref<GitLanding>();
  const words = ref<Record<string, string>>({});
  const left = ref<Record<string, string[]>>({});

  const branch = computed(() => picked.work ?? (picked.pick?.kind === "branch" ? branches.picked : undefined));
  const landing = computed((): GitLanding | undefined => branch.value?.tree?.landing);
  const isRunning = computed(() => isAsking.value || landing.value?.phase === "running");
  const doing = computed(() => (isRunning.value ? pressed.value : undefined));
  const stopped = computed(() => refused.value ?? (landing.value?.phase === "stopped" ? landing.value : undefined));

  const draftKey = computed(() => `${picked.work?.tree?.path} ${picked.work?.sha}`);
  const message = computed({
    get: () => words.value[draftKey.value] ?? "",
    set: (next) => (words.value = { ...words.value, [draftKey.value]: next }),
  });
  const without = computed(() => new Set(left.value[draftKey.value]));
  const paths = computed(() => picked.files.map((one) => one.path).filter((one) => !without.value.has(one)));
  const toggle = (path: string): void => {
    const next = new Set(without.value);
    if (!next.delete(path)) next.add(path);
    left.value = { ...left.value, [draftKey.value]: [...next] };
  };

  const atTree = ({ path: tree }: CodeTree): GitAt => ({ key: place.key, tree });

  const clear = (): void => {
    failure.value = undefined;
    refused.value = undefined;
  };

  const act = async (what: CodeAct, run: () => Promise<unknown>): Promise<void> => {
    if (isAsking.value) return;
    isAsking.value = true;
    pressed.value = what;
    clear();
    failure.value = await failureOf(run, (error) => failLine(error, "Sidecar's server didn't answer."));
    await branches.refresh();
    isAsking.value = false;
  };

  const commit = async (isPush: boolean): Promise<void> => {
    const { at } = place;
    const tree = picked.work?.tree?.path;
    if (!at || !tree || !paths.value.length) return;
    await act("commit", () => commitFiles(at, { isPush, paths: paths.value, tree, words: message.value }));
  };

  const push = async ({ sha, tree }: CodeBranch): Promise<void> => {
    if (tree) await act("push", () => land(atTree(tree), sha));
  };

  const pull = async ({ tree }: CodeBranch): Promise<void> => {
    if (tree) await act("pull", () => update(atTree(tree)));
  };

  const merge = async ({ name }: CodeBranch): Promise<void> => {
    const { at } = place;
    if (at) await act("merge", () => mergeBranch(at, name));
  };

  // A branch with a checkout of its own takes the user there, and nothing on disk changes.
  const goTo = async ({ name, tree }: CodeBranch): Promise<void> => {
    if (tree) return branches.moveTo(tree.path);
    const { folder, key } = place;
    await act("switch", async () => {
      const landed = await switchTo({ key, tree: folder }, name);
      if (landed.phase === "stopped") refused.value = landed;
      else branches.moveTo(folder);
    });
  };

  const close = async (): Promise<void> => {
    const tree = branch.value?.tree;
    clear();
    if (tree?.landing) await act("close", () => dismiss(atTree(tree)));
  };

  watch([() => JSON.stringify(picked.pick), () => place.folder], clear);

  return {
    branch,
    close,
    commit,
    doing,
    failure,
    goTo,
    isRunning,
    merge,
    message,
    paths,
    pull,
    push,
    stopped,
    toggle,
    without,
  };
});

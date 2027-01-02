import type { CodeAsk, CodeBranch, CodeRef, CodeTree } from "~~/shared/types/code";
import type { GitAt } from "~~/shared/api/git";
import type { GitLanding } from "~~/shared/types/git/plan";
import { $branches } from "./branches.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";

export type CodeAct = CodeAsk | "close" | "commit" | "look" | "open" | "pull" | "rebase" | "rename";

export const $act = defineStore(() => {
  const place = $place();
  const branches = $branches();
  const picked = $picked();
  const { run: commitFiles } = useAction(api.code.commit);
  const { run: openBranch } = useAction(api.code.branch.open);
  const { run: rebaseBranch } = useAction(api.code.branch.rebase);
  const { run: renameBranch } = useAction(api.code.branch.rename);
  const { run: update } = useAction(api.git.update);
  const { run: dismiss } = useAction(api.git.dismissLanding);
  const pressed = ref<CodeAct>();
  const isAsking = ref(false);
  const failure = ref<string>();
  const words = ref<Record<string, string>>({});
  const left = ref<Record<string, string[]>>({});

  const branch = computed(() => picked.work ?? (picked.pick?.kind === "branch" ? branches.picked : undefined));
  const landing = computed((): GitLanding | undefined => branch.value?.tree?.landing);
  const isRunning = computed(() => isAsking.value || landing.value?.phase === "running");
  const doing = computed(() => (isRunning.value ? pressed.value : undefined));
  const stopped = computed(() => (landing.value?.phase === "stopped" ? landing.value : undefined));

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
  };

  /** One at a time, and true once it is done. What was refused stays in `failure` until the next one. */
  const act = async (what: CodeAct, run: () => Promise<unknown>): Promise<boolean> => {
    if (isAsking.value) return false;
    isAsking.value = true;
    pressed.value = what;
    clear();
    failure.value = await failureOf(run, (error) => failLine(error, "Sidecar's server didn't answer."));
    if (what !== "look") await branches.refresh();
    isAsking.value = false;
    return !failure.value;
  };

  const commit = async (): Promise<boolean> => {
    const { at } = place;
    const tree = picked.work?.tree?.path;
    if (!at || !tree || !paths.value.length) return false;
    const isDone = await act("commit", () => commitFiles(at, { paths: paths.value, tree, words: message.value }));
    return isDone && !stopped.value;
  };

  const pull = async ({ tree }: CodeBranch): Promise<void> => {
    if (tree) await act("pull", () => update(atTree(tree)));
  };

  const rebase = async ({ name }: CodeBranch): Promise<void> => {
    const { at } = place;
    if (at) await act("rebase", () => rebaseBranch(at, name));
  };

  const rename = async (branch: string, name: string): Promise<boolean> => {
    const { at } = place;
    if (!at) return false;
    const isDone = await act("rename", () => renameBranch(at, { branch, name }));
    if (isDone) picked.takeRef({ kind: "local", name });
    return isDone;
  };

  /** Every branch opens in a folder of its own, which is made for one that has none. */
  const open = async (ref: CodeRef): Promise<void> => {
    const { at } = place;
    if (!at) return;
    let { name } = ref;
    const isThere = ref.kind === "local" && !!branches.named(name)?.tree;
    if (!isThere && !(await act("open", async () => void (name = await openBranch(at, ref))))) return;
    const tree = branches.named(name)?.tree;
    if (!tree) return;
    branches.open(tree.path);
    picked.takeRef({ kind: "local", name });
    if (!place.isOpen) place.open();
  };

  const close = async (): Promise<void> => {
    const tree = branch.value?.tree;
    clear();
    if (tree?.landing) await act("close", () => dismiss(atTree(tree)));
  };

  watch([() => JSON.stringify(picked.pick), () => place.folder], clear);

  return {
    act,
    branch,
    close,
    commit,
    doing,
    failure,
    isRunning,
    message,
    open,
    paths,
    pull,
    rebase,
    rename,
    stopped,
    toggle,
    without,
  };
});

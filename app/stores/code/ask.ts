import type { CodeAsk, CodeBranch, CodeOutcome } from "~~/shared/types/code";
import { $act } from "./act.ts";
import { $branches } from "./branches.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";

interface Asking {
  branch: CodeBranch;
  look: CodeOutcome;
  what: CodeAsk;
}

/** What can't be taken back is asked first, with what it would do read before the question opens. */
export const $ask = defineStore(() => {
  const act = $act();
  const branches = $branches();
  const picked = $picked();
  const place = $place();
  const { run: lookAt } = useAction(api.code.branch.look);
  const { run: doIt } = useAction(api.code.branch.act);
  const asking = shallowRef<Asking>();
  const sha = ref<string>();

  const isOpen = computed(() => !!asking.value);
  const isHeld = computed(() => act.isRunning || !!asking.value?.look.lost);

  const look = async (what: CodeAsk, branch: CodeBranch): Promise<void> => {
    const { at } = place;
    if (at) asking.value = { branch, look: await lookAt(at, { branch: branch.name, what }), what };
  };

  const open = async (what: CodeAsk, branch: CodeBranch): Promise<void> => {
    sha.value = undefined;
    await act.act("look", () => look(what, branch));
  };

  const close = (): void => {
    asking.value = undefined;
  };

  const { data: change } = useApi(
    () => {
      const { commits, from, sha: to } = asking.value?.look ?? {};
      if (!from || !to || !commits?.length) return undefined;
      return api.git.change({ key: place.key, tree: place.folder }, sha.value ? { to: sha.value } : { rev: from, to });
    },
    { watch: [asking, sha] },
  );
  const files = computed(() => change.value?.files ?? []);

  const leave = ({ tree }: CodeBranch): void => {
    if (tree?.path === branches.opened.path) branches.open(place.folder);
    picked.takeRef(branches.main && { kind: "local", name: branches.main.name });
  };

  // A refusal often means the branch moved on, so what is shown is read again under it.
  const sure = async (): Promise<void> => {
    const { at } = place;
    const one = asking.value;
    if (!at || !one || isHeld.value) return;
    const { branch, look: seen, what } = one;
    const isDone = await act.act(what, () => doIt(at, { branch: branch.name, sha: seen.sha, what }));
    if (!isDone) return void (await look(what, branch).catch(() => undefined));
    if (what === "delete") leave(branch);
    close();
  };

  return { asking, close, files, isHeld, isOpen, open, sha, sure };
});

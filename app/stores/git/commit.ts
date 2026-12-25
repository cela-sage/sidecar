import type { GitMessage } from "~~/shared/api/git";
import type { GitButton } from "./land";
import { $arm } from "./arm.ts";
import { $land } from "./land.ts";
import { $stage } from "./stage.ts";
import { $tab } from "./tab.ts";

export interface GitSecondButton extends GitButton {
  isPrimary: boolean;
  run: () => void;
}

const NEEDS_STAGE = "Check a file or a hunk first";
const NEEDS_SUBJECT = "Write a subject first";

/** The message being written, and the commit, amend or push it makes. */
export const $commit = defineStore(() => {
  const sidecar = $sidecar();
  const tab = $tab();
  const arm = $arm();
  const stage = $stage();
  const land = $land();
  const { run: send } = useAction(api.git.commit);
  const { run: amend } = useAction(api.git.amend);
  const { isPending: isDrafting, run: write } = useAction(api.git.draft);
  const { run: sendUndo } = useAction(api.git.undoCommit);
  const subject = ref("");
  const body = ref("");
  const isAmend = ref(false);
  const hasDraft = ref(false);
  const isRecentOpen = ref(false);
  let drafting: AbortController | undefined;
  let beforeAmend: GitMessage | undefined;

  const pushPlan = computed(() => tab.repo?.commitPush);
  const last = computed(() => tab.repo?.last);
  const isPushArmed = computed(() => arm.isOn("push"));
  const hasSubject = computed(() => !!subject.value.trim());

  const fill = (message?: GitMessage): void => {
    subject.value = message?.subject ?? "";
    body.value = message?.body ?? "";
  };

  const reset = (): void => {
    fill();
    isAmend.value = false;
    hasDraft.value = false;
  };

  const showPushBlock = (): void => {
    if (arm.isOn("blocked")) arm.drop();
    else arm.set({ kind: "blocked" });
  };

  const commit = async (isPush: boolean): Promise<void> => {
    const plan = isPush ? pushPlan.value : undefined;
    if (plan?.kind === "blocked") return showPushBlock();
    const here = tab.repo;
    const tree = here?.tree;
    if (!tree || !hasSubject.value || !(tab.stagedCount || isAmend.value) || tab.isRunning) return;
    if (plan?.armedLabel && !isPushArmed.value) return arm.set({ kind: "push" });
    arm.drop();
    await tab.act((key) =>
      send(key, {
        body: body.value,
        head: here.sha,
        isAmend: isAmend.value,
        isPush,
        subject: subject.value,
        tree,
      }),
    );
  };

  const toggleAmend = async (): Promise<void> => {
    if (!last.value) return;
    if (isAmend.value) {
      isAmend.value = false;
      return fill(beforeAmend);
    }
    if (last.value.remotes.length) return tab.act(amend);
    beforeAmend = { body: body.value, subject: subject.value };
    isAmend.value = true;
    fill(last.value);
  };

  const draft = async (): Promise<GitMessage | undefined> => {
    const key = sidecar.sessionKey;
    if (!key || !tab.stagedCount || isDrafting.value) return undefined;
    drafting = new AbortController();
    const { signal } = drafting;
    const got = await tab.tried(write(key, { signal, turn: stage.onlyTurn }));
    if (signal.aborted) tab.failure = undefined;
    hasDraft.value = !!got;
    return got;
  };

  const stopDraft = (): void => drafting?.abort();

  const undo = async (): Promise<void> => {
    const here = tab.repo;
    const key = sidecar.sessionKey;
    if (!here || !key) return;
    const message = await tab.tried(sendUndo(key, here.sha));
    if (message) fill(message);
    await tab.refresh();
  };

  const label = computed(() => {
    if (isAmend.value) return "Amend";
    return tab.stagedCount && pushPlan.value?.kind === "blocked" ? "Commit alone" : "Commit";
  });

  const button = computed<GitButton>(() => {
    if (tab.isRunning) return { isOff: true, label: isAmend.value ? "Amending" : "Committing", tip: "" };
    if (!tab.stagedCount && !isAmend.value) return { isOff: true, label: label.value, tip: NEEDS_STAGE };
    if (!hasSubject.value) return { isOff: true, label: label.value, tip: NEEDS_SUBJECT };
    const does = isAmend.value ? `Amend ${last.value?.short ?? ""}` : label.value;
    return { isOff: false, label: label.value, tip: `${does} · ⌘↵` };
  });

  const secondButton = computed<GitSecondButton | undefined>(() => {
    if (isAmend.value) return undefined;
    const plan = pushPlan.value;
    const run = (): void => void commit(true);
    if (isPushArmed.value && plan?.kind === "open" && plan.armedLabel) {
      return {
        isOff: false,
        isPrimary: true,
        label: plan.armedLabel,
        run,
        tip: "Press again to run · esc cancels",
      };
    }
    if (!tab.stagedCount) {
      return land.button && { ...land.button, isPrimary: true, run: () => void land.press() };
    }
    if (plan?.kind === "blocked") {
      return {
        isOff: tab.isRunning,
        isPrimary: false,
        label: plan.label,
        run: showPushBlock,
        tip: `${plan.why} · press to see why`,
      };
    }
    return (
      plan && {
        isOff: !hasSubject.value || tab.isRunning,
        isPrimary: false,
        label: "Commit and push",
        run,
        tip: hasSubject.value ? "Commit, then push, with one confirm · ⇧⌘↵" : NEEDS_SUBJECT,
      }
    );
  });

  const target = computed<{ k: string; v: string }>(() => {
    const branch = tab.repo?.label ?? "";
    const count = tab.stagedCount;
    if (isAmend.value) {
      return { k: "amends", v: `${last.value?.short ?? ""} on ${branch} · ${plural(count, "more file")}` };
    }
    if (tab.repo?.isDetached) return { k: "commits to", v: "a detached HEAD, so no branch holds it" };
    const { onlyTurn } = stage;
    if (onlyTurn) return { k: "commits to", v: `${branch} · turn ${onlyTurn} · ${plural(count, "file")}` };
    return { k: "commits to", v: `${branch} · ${count ? plural(count, "file") : "nothing staged"}` };
  });

  const amendTip = computed(() => {
    if (!last.value) return "";
    const { remotes, short } = last.value;
    return remotes.length
      ? `${short} is on ${remotes[0]}, so it can't be amended · press to see why`
      : `Amend ${short}, it is not on a remote yet · ⌥⌘A`;
  });

  watch(
    () => pushPlan.value?.kind,
    () => {
      if (isPushArmed.value || arm.isOn("blocked")) arm.drop();
    },
  );
  let clearedFor: string | undefined;
  watch(
    () => tab.repo?.landing,
    (now) => {
      const first = now?.steps[0];
      if (first?.label !== "Commit" || first.mark !== "done" || clearedFor === now?.id) return;
      clearedFor = now?.id;
      reset();
    },
  );
  watch(() => sidecar.sessionKey, reset);

  return {
    amendTip,
    body,
    button,
    commit,
    draft,
    hasDraft,
    isAmend,
    isDrafting,
    isPushArmed,
    isRecentOpen,
    secondButton,
    stopDraft,
    subject,
    target,
    toggleAmend,
    undo,
  };
});

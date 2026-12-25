import type { GitMessage } from "~~/shared/api/git";
import type { GitButton } from "./land";

export interface GitSecondButton extends GitButton {
  isPrimary: boolean;
  run: () => void;
}

const NEEDS_STAGE = "Check a file or a hunk first";
const NEEDS_SUBJECT = "Write a subject first";

/** The message being written, and the commit, amend or push it makes. */
export const $gitCommit = defineStore(() => {
  const sidecar = $sidecar();
  const git = $git();
  const arm = $gitArm();
  const stage = $gitStage();
  const landing = $gitLand();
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

  const pushPlan = computed(() => git.repo?.commitPush);
  const last = computed(() => git.repo?.last);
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
    const here = git.repo;
    const tree = here?.tree;
    if (!tree || !hasSubject.value || !(git.stagedCount || isAmend.value) || git.isRunning) return;
    if (plan?.armedLabel && !isPushArmed.value) return arm.set({ kind: "push" });
    arm.drop();
    await git.act((key) =>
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
    if (last.value.remotes.length) return git.act(amend);
    beforeAmend = { body: body.value, subject: subject.value };
    isAmend.value = true;
    fill(last.value);
  };

  const draft = async (): Promise<GitMessage | undefined> => {
    const key = sidecar.sessionKey;
    if (!key || !git.stagedCount || isDrafting.value) return undefined;
    drafting = new AbortController();
    const { signal } = drafting;
    const got = await git.tried(write(key, { signal, turn: stage.onlyTurn }));
    if (signal.aborted) git.failure = undefined;
    hasDraft.value = !!got;
    return got;
  };

  const stopDraft = (): void => drafting?.abort();

  const undo = async (): Promise<void> => {
    const here = git.repo;
    const key = sidecar.sessionKey;
    if (!here || !key) return;
    const message = await git.tried(sendUndo(key, here.sha));
    if (message) fill(message);
    await git.refresh();
  };

  const label = computed(() => {
    if (isAmend.value) return "Amend";
    return git.stagedCount && pushPlan.value?.kind === "blocked" ? "Commit alone" : "Commit";
  });

  const button = computed<GitButton>(() => {
    if (git.isRunning) return { isOff: true, label: isAmend.value ? "Amending" : "Committing", tip: "" };
    if (!git.stagedCount && !isAmend.value) return { isOff: true, label: label.value, tip: NEEDS_STAGE };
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
    if (!git.stagedCount) {
      return landing.button && { ...landing.button, isPrimary: true, run: () => void landing.press() };
    }
    if (plan?.kind === "blocked") {
      return {
        isOff: git.isRunning,
        isPrimary: false,
        label: plan.label,
        run: showPushBlock,
        tip: `${plan.why} · press to see why`,
      };
    }
    return (
      plan && {
        isOff: !hasSubject.value || git.isRunning,
        isPrimary: false,
        label: "Commit and push",
        run,
        tip: hasSubject.value ? "Commit, then push, with one confirm · ⇧⌘↵" : NEEDS_SUBJECT,
      }
    );
  });

  const target = computed<{ k: string; v: string }>(() => {
    const branch = git.repo?.label ?? "";
    const count = git.stagedCount;
    if (isAmend.value) {
      return { k: "amends", v: `${last.value?.short ?? ""} on ${branch} · ${plural(count, "more file")}` };
    }
    if (git.repo?.isDetached) return { k: "commits to", v: "a detached HEAD, so no branch holds it" };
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
    () => git.repo?.landing,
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

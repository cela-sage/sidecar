export interface GitButton {
  label: string;
  tip: string;
  isOff: boolean;
}

/** The button that sends what is here where it goes next, such as a push or a worktree's landing. */
export const $gitLand = defineStore(() => {
  const git = $git();
  const arm = $gitArm();
  const { run: land } = useAction(api.git.land);
  const { run: dismiss } = useAction(api.git.dismissLanding);

  const button = computed<GitButton | undefined>(() => {
    if (arm.held?.label) return { isOff: false, label: arm.held.label, tip: arm.held.tip ?? "" };
    const plan = git.repo?.plan;
    if (!plan) return undefined;
    if (git.isRunning) return { isOff: true, label: "Pushing", tip: "" };
    if (plan.isOff) return { isOff: true, label: plan.label, tip: "" };
    if (arm.isOn("land") && plan.armedLabel) {
      return { isOff: false, label: plan.armedLabel, tip: "Press again to push · esc cancels" };
    }
    return { isOff: false, label: plan.label, tip: git.repo?.landing?.retryTip ?? plan.tip };
  });

  const press = async (): Promise<void> => {
    if (arm.held?.label) {
      await arm.held.run();
      return;
    }
    const here = git.repo;
    if (!here?.plan || here.plan.isOff || git.isRunning) return;
    if (here.plan.armedLabel && !arm.isOn("land")) return arm.set({ kind: "land" });
    arm.drop();
    await git.act((key) => land(key, here.sha));
  };

  const close = async (): Promise<void> => {
    if (!git.isRunning) await git.act(dismiss);
  };

  return { button, close, press };
});

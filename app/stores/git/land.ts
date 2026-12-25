import { $arm } from "./arm.ts";
import { $tab } from "./tab.ts";
export interface GitButton {
  label: string;
  tip: string;
  isOff: boolean;
}

/** The button that sends what is here where it goes next, such as a push or a worktree's landing. */
export const $land = defineStore(() => {
  const tab = $tab();
  const arm = $arm();
  const { run: land } = useAction(api.git.land);
  const { run: dismiss } = useAction(api.git.dismissLanding);

  const button = computed<GitButton | undefined>(() => {
    if (arm.held?.label) return { isOff: false, label: arm.held.label, tip: arm.held.tip ?? "" };
    const plan = tab.repo?.plan;
    if (!plan) return undefined;
    if (tab.isRunning) return { isOff: true, label: "Pushing", tip: "" };
    if (plan.isOff) return { isOff: true, label: plan.label, tip: "" };
    if (arm.isOn("land") && plan.armedLabel) {
      return { isOff: false, label: plan.armedLabel, tip: "Press again to push · esc cancels" };
    }
    return { isOff: false, label: plan.label, tip: tab.repo?.landing?.retryTip ?? plan.tip };
  });

  const press = async (): Promise<void> => {
    if (arm.held?.label) {
      await arm.held.run();
      return;
    }
    const here = tab.repo;
    if (!here?.plan || here.plan.isOff || tab.isRunning) return;
    if (here.plan.armedLabel && !arm.isOn("land")) return arm.set({ kind: "land" });
    arm.drop();
    await tab.act((key) => land(key, here.sha));
  };

  const close = async (): Promise<void> => {
    if (!tab.isRunning) await tab.act(dismiss);
  };

  return { button, close, press };
});

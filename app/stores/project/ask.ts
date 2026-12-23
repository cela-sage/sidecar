import type { FlowStep } from "./flow";

const HINTS: Partial<Record<FlowStep, string>> = {
  domains: "Ask Chief of Staff to add, rename or remove domains",
  folders: "Ask Chief of Staff to find a folder",
  name: "Ask Chief of Staff for another icon or name",
  reading: "Ask Chief of Staff to leave a folder out",
  teams: "Ask Chief of Staff to add, split or remove teams",
};
const LEAVE_OUT = /^(?:please\s+)?(?:leave out|leave|remove|drop|delete|skip|ignore|without)\s+(?:the\s+)?/i;

const plainOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** What the prompt under every step of onboarding does with what the user asks Chief of Staff. */
export const $projectAsk = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const proposal = $projectProposal();
  const chart = $projectChart();
  const rules = $projectRule();
  const text = ref("");
  const refusal = ref<string>();
  const isThinking = ref(false);

  const openRule = computed(() => {
    const { open } = rules;
    if (!open) return undefined;
    const found = chart.find(open.id);
    return { id: open.id, name: (found?.team ?? found?.domain)?.name ?? np.draft.name };
  });
  const placeholder = computed(() =>
    openRule.value
      ? `Ask Chief of Staff to change ${openRule.value.name}'s rules`
      : (HINTS[flow.step ?? "folders"] ?? ""),
  );
  const isBusy = computed(() => {
    const job = openRule.value && rules.jobOf(openRule.value.id);
    return isThinking.value || proposal.isAsked || job?.kind === "changing";
  });
  const error = computed(() => refusal.value ?? proposal.askFailure ?? (chart.naming ? undefined : chart.note));

  const folderNamed = (said: string): string | undefined => {
    const asked = plainOf(said.replace(LEAVE_OUT, ""));
    return np.scanned.find(({ name }) => asked.includes(plainOf(name)))?.path;
  };

  const askFolders = async (said: string): Promise<void> => {
    const left = LEAVE_OUT.test(said) ? folderNamed(said) : undefined;
    if (left) return np.removeFolder(left);
    const body = { folders: np.draft.folders, text: said };
    const { path } = await $fetch<{ path: string }>("/api/projects/find", { body, method: "POST" });
    await np.addFolders([path]);
  };

  const askReading = async (said: string): Promise<void> => {
    const left = folderNamed(said);
    if (!left) return failWith("No folder here has that name.");
    np.removeFolder(left);
    await flow.goTo("folders");
  };

  const askChart = async (said: string): Promise<void> => {
    if (!chart.ask(said, flow.step === "teams")) await proposal.ask(said);
  };

  const askName = async (told: string): Promise<void> => {
    const { domains, icon, name, summary } = np.draft;
    const icons = NameIcon.names();
    const body = { domains: domains.map((one) => one.name), icons, name, summary, told, ...(icon ? { icon } : {}) };
    const next = await $fetch<{ icon?: string; name?: string }>("/api/projects/identity", { body, method: "POST" });
    const drawn = icons.find((one) => one === next.icon);
    if (next.name) np.setName(next.name);
    if (drawn) np.setFace({ icon: drawn });
    if (!next.name && !drawn) return failWith("Chief of Staff has no other to offer. Say what it should be.");
  };

  const ASKS: Partial<Record<FlowStep, (said: string) => Promise<void>>> = {
    domains: askChart,
    folders: askFolders,
    name: askName,
    reading: askReading,
    teams: askChart,
  };

  const send = async (said: string): Promise<void> => {
    refusal.value = undefined;
    if (openRule.value) return rules.change(openRule.value.id, said);
    isThinking.value = true;
    await ASKS[flow.step ?? "folders"]?.(said).catch((failure: unknown) => {
      refusal.value = failReason(failure) ?? "Chief of Staff did not get it. Send it again.";
      text.value = said;
    });
    isThinking.value = false;
  };

  // The prompt empties as it sends, so an ask that did not land comes back into it.
  const takeBack = (unsent?: string): void => {
    if (unsent) text.value = unsent;
  };
  watch(() => proposal.unsent, takeBack);
  watch(
    () => flow.step,
    () => (refusal.value = undefined),
  );

  return { error, isBusy, placeholder, send, text };
});

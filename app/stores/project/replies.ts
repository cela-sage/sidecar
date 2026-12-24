import type { FlowStep } from "~/utils/project";

export interface Reply {
  /** `now` has nobody to answer it, `read` is only seen, and `typed` waits for the answer to be typed. */
  pace: "now" | "read" | "typed";
  /** What it does. One that does nothing by itself is sent as the user's own words. */
  run?: () => void;
  say: string;
}

const YES =
  /^(?:(?:ok|okay|yes|yep|yeah|yup|sure|cool|nice|great|perfect|good|done|next|go|let'?s go|love (?:it|them)|(?:it |they )?looks? (?:good|great)|(?:they|it)(?:'re|'s| are| is) (?:perfect|great|good)|that'?s (?:all(?: of (?:it|them))?|it|everything)|all good|keep it)[\s,.!]*)+$/i;
const NO = /^(?:no|nope|nah|drop it|undo|leave it)[\s.!]*$/i;
const SELLS = /brand|growth|market|sales/i;
const SUGGESTION = "Add marketing";

const isSaid = (one: string, other: string): boolean => one.trim().toLowerCase() === other.trim().toLowerCase();

/** What there is to answer on each step, the first being the way on. */
export const $projectReplies = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const proposal = $projectProposal();
  const chart = $projectChart();
  const rules = $projectRule();
  const voices = $projectVoices();
  const creation = $projectCreation();

  const read = (): void => {
    if (proposal.isCurrent && np.draft.domains.length) return void flow.goTo("chart");
    void proposal.read();
    void flow.goTo("reading");
  };

  const writeOwn = (): void => {
    proposal.writeOwn();
    void flow.goTo("chart");
  };

  const make = (): void => {
    void creation.create();
    void flow.goTo("running");
  };

  const ofRules = (id: string): Reply[] => {
    const kind = rules.jobOf(id)?.kind;
    if (kind === "changing" || kind === "writing") return [];
    if (kind === "failed") return [{ pace: "now", run: () => rules.retry(id), say: "Try again" }];
    if (kind === "proposed")
      return [
        { pace: "now", run: () => rules.keep(id), say: "Keep it" },
        { pace: "now", run: () => rules.forget(id), say: "Drop it" },
      ];
    return [{ pace: "now", run: rules.close, say: "Looks good" }];
  };

  const canSuggest = computed(
    () =>
      !np.isEdited && chart.canAdd && chart.domains.length > 0 && !chart.domains.some(({ name }) => SELLS.test(name)),
  );
  const ofChart = (): Reply[] => {
    if (rules.open) return ofRules(rules.open);
    if (!chart.domains.length) return [];
    const on: Reply = { pace: "typed", run: () => void flow.goTo("voices"), say: "Love it" };
    return canSuggest.value ? [on, { pace: "typed", say: SUGGESTION }] : [on];
  };

  const isNamed = computed(() => !!np.draft.name.trim() && np.isTokenValid && !np.tokenClash && !np.nameClash);

  const ofRunning = (): Reply[] => {
    if (creation.refusal)
      return [
        { pace: "now", run: () => void creation.create(), say: "Try again" },
        { pace: "now", run: () => void flow.goTo("name"), say: "Go back" },
      ];
    if (!creation.late.length) return [];
    return [
      { pace: "now", run: () => void creation.retry(), say: "Try again" },
      { pace: "now", run: flow.finish, say: "Open anyway" },
    ];
  };

  const LISTS: Record<FlowStep, () => Reply[]> = {
    chart: ofChart,
    folders: () => (np.scanned.length && !np.toFix ? [{ pace: "read", run: read, say: "That's all of it" }] : []),
    name: () => (isNamed.value ? [{ pace: "typed", run: make, say: `${np.draft.name.trim()} it is` }] : []),
    reading: () =>
      proposal.phase === "failed"
        ? [
            { pace: "now", run: () => void proposal.retry(), say: "Try again" },
            { pace: "now", run: writeOwn, say: "I'll name them myself" },
          ]
        : [],
    running: ofRunning,
    voices: () =>
      voices.open || voices.isBusy
        ? []
        : [{ pace: "typed", run: () => void flow.goTo("name"), say: "They're perfect" }],
  };
  const list = computed(() => (flow.step ? LISTS[flow.step]() : []));

  /** The reply that typed words stand for. */
  const heard = (told: string): Reply | undefined => {
    const [first, second] = list.value;
    const same = list.value.find(({ say }) => isSaid(say, told));
    if (same?.run) return same;
    if (first && YES.test(told)) return first;
    const isAsked = !!rules.open && rules.jobOf(rules.open)?.kind === "proposed";
    return isAsked && NO.test(told) ? second : undefined;
  };

  return { heard, list };
});

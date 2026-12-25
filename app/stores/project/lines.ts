import type { FlowStep } from "~/utils/project";

export interface StageLine {
  /** Seconds into the step. */
  at: number;
  text: string;
  /** It is part of the talk, and not only about what is on screen. */
  isTalk?: boolean;
  /** A command to type somewhere else, or a wait. */
  look?: "code" | "dots";
}

const line = (text: string, at = 0): StageLine => ({ at, text });
const talk = (text: string, at = 0): StageLine => ({ at, isTalk: true, text });

// The second thing said waits until the first has been read.
const SECOND = 1.3;

/** What is said to the user on each step, over the face of the one who says it. */
export const $projectLines = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();
  const proposal = $projectProposal();
  const chart = $projectChart();
  const rules = $projectRule();
  const outfits = $projectOutfits();
  const voices = $projectVoices();
  const creation = $projectCreation();
  const ask = $projectAsk();
  const icons = $projectIcon();
  const setup = $setupScene();

  const ofRules = (id: string): StageLine[] => {
    const domain = chart.find(id)?.domain;
    if (!domain) return [];
    const { lead, name } = domain;
    const job = rules.jobOf(id);
    if (job?.kind === "proposed") return [line("like this?")];
    if (job?.kind === "failed") return [line("i couldn't write my rules, sorry"), line(job.failure, 0.4)];
    if (job?.kind === "writing" || !rules.storedOf(id).trim())
      return [line(`i'm ${lead}`, 0.15), line(`still writing how i'll run ${name}`, 0.9)];
    const miss = rules.missOf(id);
    if (miss) return [line(miss)];
    return [line(`i'm ${lead}. here's how i'll run ${name}`, 0.15), line("click any line to change it", 0.9)];
  };

  const isPoured = ref(false);
  const isMet = ref(false);
  const isSetUp = ref(false);
  watch(
    () => flow.step,
    (_, was) => {
      isPoured.value = was === "reading";
      isSetUp.value = was === "setup";
      isMet.value = !!was;
    },
    { flush: "sync" },
  );
  const { scene } = storeToRefs($setup());
  watch(scene, () => (isMet.value = true), { flush: "sync" });
  watch(
    () => rules.open,
    (open) => open && (isPoured.value = false),
  );

  const isReadable = computed(() => chart.domains.some(({ rule }) => !!rule.trim()));
  const ofChart = (): StageLine[] => {
    if (!chart.domains.length) return [talk("ok, you name them"), talk("what's the first one? like add product", 0.6)];
    const [here, tap] = isPoured.value ? [1.1, 3.6] : [0, 0.8];
    return [
      talk("love it. here's who i'd put on it", here),
      ...(isReadable.value ? [line("tap one to see how they work", tap)] : []),
    ];
  };

  const hello = computed(() => talk(flow.isFirst ? "hey, i'm your Chief of Staff" : "ooh, a new project", 0.5));

  const ofFolders = (): StageLine[] => {
    const isOne = np.toFix === 1;
    const fix = isOne ? "one of these needs a fix first" : "a few of these need a fix first";
    const asks = np.scanned.length ? "is this everything?" : "what are we working on?";
    const opens = isMet.value ? [] : [hello.value];
    const before = isSetUp.value ? [talk("all set", 0.5)] : opens;
    const at = before.length ? SECOND : 0.5;
    return [...before, np.toFix ? line(fix, at) : talk(asks, at)];
  };
  const ofSetup = (): StageLine[] => {
    const { says } = setup.scene;
    return isMet.value ? says : [hello.value, ...says.map((one) => ({ ...one, at: SECOND + one.at }))];
  };

  const proposed = computed(() => np.draft.proposed.name ?? ProjectDrafts.nameFrom(np.draft.folders[0]));
  const ofName = (): StageLine[] => {
    const { nameClash, tokenClash } = np;
    if (nameClash) return [talk(`you already have a ${nameClash.name}. what else?`)];
    if (tokenClash) return [talk(`${tokenClash.name} uses the tag ${np.draft.token} already. another one?`)];
    return [talk(`last thing. i'd call it ${proposed.value}`, 1.3)];
  };

  const ofRunning = (): StageLine[] => {
    const { isMaking, isSettled, late, made, refusal } = creation;
    if (refusal) return [line("hmm, that didn't work"), line(refusal, 0.4)];
    const [first] = late;
    if (first) return [line(`${first.lead} didn't wake up`), line(first.failure ?? "want me to try again?", 0.4)];
    if (isSettled) return [talk(DraftTalk.LIVE, 2)];
    const starting = made?.leads.find(({ state }) => state === "starting");
    if (starting) return [line(`waking up ${starting.lead}`, 1.2)];
    const [writing] = rules.coming;
    if (isMaking && writing) return [line(`one sec, writing the rules of ${writing}`, 1.2)];
    const [bare] = outfits.coming;
    return [line(isMaking && bare ? `one sec, ${bare} is getting dressed` : "one sec, getting everyone in", 1.2)];
  };

  const LINES: Record<FlowStep, () => StageLine[]> = {
    chart: ofChart,
    folders: ofFolders,
    name: ofName,
    reading: () =>
      proposal.phase === "failed"
        ? [line("the reading stopped, sorry"), line(proposal.failure ?? "want me to try again?", 0.4)]
        : [],
    running: ofRunning,
    setup: ofSetup,
    voices: () => [
      voices.opened
        ? line(`how should ${voices.opened.lead} text?`)
        : talk("they're in! tap one to change how they text"),
    ],
  };

  const list = computed((): StageLine[] => {
    if (!flow.step) return [];
    if (icons.saying) return [line(icons.saying)];
    if (ask.said) return [line(ask.said)];
    return rules.open ? ofRules(rules.open) : LINES[flow.step]();
  });

  return { list };
});

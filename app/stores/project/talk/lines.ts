import type { FlowStep } from "~/utils/project";
import { $ask } from "./ask.ts";
import { $chiefTalk } from "./chief.ts";
import { $chart } from "../chart.ts";
import { $creation } from "../creation.ts";
import { $editor } from "../editor.ts";
import { $flow } from "../flow.ts";
import { $outfits } from "../outfits.ts";
import { $proposal } from "../proposal.ts";
import { $rules } from "../rules.ts";
import { $voices } from "../voices.ts";

export interface StageLine {
  at: number;
  text: string;
  isTalk?: boolean;
  look?: "code" | "download";
}

const line = (text: string, at = 0): StageLine => ({ at, text });
const talk = (text: string, at = 0): StageLine => ({ at, isTalk: true, text });

const FILMED = 2;
const SECOND = 1.3;

export const $lines = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const proposal = $proposal();
  const chart = $chart();
  const rules = $rules();
  const outfits = $outfits();
  const voices = $voices();
  const creation = $creation();
  const ask = $ask();
  const chief = $chiefTalk();
  const { scene, status } = $setup();

  const ofRules = (id: string): StageLine[] => {
    const domain = chart.find(id)?.domain;
    if (!domain) return [];
    const { lead, name } = domain;
    const job = rules.jobOf(id);
    if (job?.kind === "proposed") return [line("Like this?")];
    if (job?.kind === "failed") return [line("Sorry, I couldn't write my rules."), line(job.failure, 0.4)];
    if (job?.kind === "writing" || !rules.storedOf(id).trim())
      return [line(`I'm ${lead}.`, 0.15), line(`I'm still writing how I'll run ${name}.`, 0.9)];
    const miss = rules.missOf(id);
    if (miss) return [line(miss)];
    return [line(`I'm ${lead}. Here's how I'll run ${name}.`, 0.15), line("Click any line to change it.", 0.9)];
  };

  const isPoured = ref(false);
  const isMet = ref(!!sidecarShell().hasMovedIn);
  const isSetUp = ref(false);
  watch(
    () => flow.step,
    (_, was) => {
      isPoured.value = was === "reading";
      isSetUp.value = was === "setup";
      isMet.value = !!was || (isMet.value && flow.isFirst);
    },
    { flush: "sync" },
  );
  watch(
    () => status.scene,
    () => (isMet.value = true),
    { flush: "sync" },
  );
  watch(
    () => rules.open,
    (open) => open && (isPoured.value = false),
  );

  const isReadable = computed(() => chart.domains.some(({ rule }) => !!rule.trim()));
  const ofChart = (): StageLine[] => {
    if (!chart.domains.length)
      return [talk("OK, you name them."), talk('What\'s the first one? Say "add product", for example.', 0.6)];
    const [here, tap] = isPoured.value ? [1.1, 3.6] : [0, 0.8];
    return [
      talk(ChartSaid.drawn(editor.draft.way?.why), here),
      ...(isReadable.value ? [line("Tap one to see how they work.", tap)] : []),
    ];
  };

  const hello = computed(() => talk(flow.isFirst ? "Hey, I'm your Chief of Staff." : "Ooh, a new project.", 0.5));

  const ofFolders = (): StageLine[] => {
    const isOne = editor.toFix === 1;
    const fix = isOne ? "One of these needs a fix first." : "A few of these need a fix first.";
    const asks = editor.scanned.length ? "Is this everything?" : "What are we working on?";
    const opens = isMet.value ? [] : [hello.value];
    const before = isSetUp.value ? [talk("All set.", 0.5)] : opens;
    const at = before.length ? SECOND : 0.5;
    return [...before, editor.toFix ? line(fix, at) : talk(asks, at)];
  };
  const ofDownload = (): StageLine[] =>
    flow.step === "setup" ? scene.scene.says.filter(({ look }) => look === "download") : [];
  const ofSetup = (): StageLine[] => {
    const { says } = scene.scene;
    return isMet.value ? says : [hello.value, ...says.map((one) => ({ ...one, at: SECOND + one.at }))];
  };

  const proposed = computed(() => editor.draft.proposed.name ?? ProjectDrafts.nameFrom(editor.draft.folders[0]));
  const ofName = (): StageLine[] => {
    const { nameClash, tokenClash } = editor;
    if (nameClash) return [talk(`you already have a ${nameClash.name}. what else?`)];
    if (tokenClash) return [talk(`${tokenClash.name} uses the tag ${editor.draft.token} already. another one?`)];
    return [talk(`last thing. i'd call it ${proposed.value}`, 1.3)];
  };

  const ofRunning = (): StageLine[] => {
    const { face, isMaking, isSettled, isUp, late, place, refusal, waking } = creation;
    if (refusal) return [line("hmm, that didn't work"), line(refusal, 0.4)];
    const [first] = late;
    if (first) return [line(`${first.lead} didn't wake up`), line(first.failure ?? "want me to try again?", 0.4)];
    if (voices.opened) return [line(`How should ${face.name} text?`)];
    const at = Motion.isReduced() ? 0 : FILMED;
    if (isSettled && !isUp) return [line(`one sec, ${face.name} is getting dressed`, at)];
    if (isUp) return [place === "away" ? talk("and we're live 🎉", at) : talk(`${face.name} leads it from here`)];
    const [woken, ...more] = waking;
    if (woken) return [line(more.length ? "waking everyone up" : `waking up ${woken.lead}`, 1.2)];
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
        ? [line("Sorry, the reading stopped."), line(proposal.failure ?? "Should I try again?", 0.4)]
        : [],
    running: ofRunning,
    setup: ofSetup,
    voices: () => [
      voices.opened
        ? line(`How should ${voices.opened.lead} text?`)
        : talk("They're in! Tap one to change how they text."),
    ],
  };

  const list = computed((): StageLine[] => {
    if (!flow.step) return [];
    if (chief.saying) return [line(ChiefSaid.written(chief.saying, flow.step))];
    if (ask.said) return [line(ask.said), ...ofDownload()];
    return rules.open ? ofRules(rules.open) : LINES[flow.step]();
  });

  return { list };
});

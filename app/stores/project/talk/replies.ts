import type { ChartChange } from "~~/shared/utils/project";
import type { ChiefAnswer } from "~/stores/project/talk/chief";
import type { FlowStep } from "~/utils/project";
import { $chart } from "../chart.ts";
import { $creation } from "../creation.ts";
import { $editor } from "../editor.ts";
import { $flow } from "../flow.ts";
import { $proposal } from "../proposal.ts";
import { $rules } from "../rules.ts";
import { $voices } from "../voices.ts";

export interface Reply {
  /** `now` has nobody to answer it, `read` is only seen, and `typed` waits for the answer to be typed. */
  pace: "now" | "read" | "typed";
  /** What it does. One that does nothing by itself is sent as the user's own words. */
  run?: () => void;
  /** The changes it makes to the chart, which are answered like any other ask. */
  does?: ChartChange[];
  /** Does what was just done once more, another way. */
  again?: (signal: AbortSignal) => Promise<Partial<ChiefAnswer>>;
  say: string;
}

const YES =
  /^(?:(?:ok|okay|yes|yep|yeah|yup|sure|cool|nice|great|perfect|good|done|next|go|let'?s go|love (?:it|them)|(?:it |they |that )?(?:looks?|sounds?) (?:good|great)|(?:they|it)(?:'re|'s| are| is) (?:perfect|great|good)|that'?s (?:all(?: of (?:it|them))?|it|everything)|all good|keep it)[\s,.!]*)+$/i;
const AGREES = /^(?:(?:ok|okay|yes|yep|yeah|yup|sure|please|do it|go ahead)[\s,.!]*)+$/i;
const NO = /^(?:no|nope|nah|drop it|undo|leave it)[\s.!]*$/i;
const AGAIN = /^(?:no|nope|nah|again|(?:another|a new) one|(?:do|draw|redo|try) (?:it|that) again)[\s.!]*$/i;
const DECLINES = /^(?:(?:no|nope|nah)[\s,.!]*)?(?:keep\b.*)?$/i;

const isSaid = (one: string, other: string): boolean => one.trim().toLowerCase() === other.trim().toLowerCase();

/** What it does is known here, and nobody has to think about its words. */
const isKnown = ({ again, does, pace, run }: Reply): boolean => pace === "now" || !!(again ?? does ?? run);

/** What there is to answer on each step, the first being the way on. */
export const $replies = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const proposal = $proposal();
  const chart = $chart();
  const rules = $rules();
  const voices = $voices();
  const creation = $creation();
  const { scene } = $setup();
  const asked = ref<Reply[]>();

  const read = (): void => {
    if (proposal.isCurrent && editor.draft.domains.length) return void flow.goTo("chart");
    editor.draft.talk = DraftTalk.restarted(editor.draft.talk);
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

  const suggested = computed(() =>
    ChartSuggestions.fitting({
      canAdd: chart.canAdd,
      domains: chart.domains,
      gone: editor.gone,
      suggestions: editor.draft.suggestions,
    }).map(({ does, suggest }): Reply => ({ does, pace: "typed", say: suggest })),
  );
  const ofChart = (): Reply[] => {
    if (rules.open) return ofRules(rules.open);
    if (!chart.domains.length) return [];
    const on: Reply = { pace: "typed", run: () => void flow.goTo("voices"), say: "Love it" };
    return [on, ...suggested.value];
  };

  const ofVoices = (): Reply[] => {
    if (voices.open)
      return voices.isWriting(voices.open) ? [] : [{ pace: "now", run: voices.close, say: "Sounds good" }];
    return voices.isBusy ? [] : [{ pace: "typed", run: () => void flow.goTo("name"), say: "They're perfect" }];
  };

  const isNamed = computed(
    () => !!editor.draft.name.trim() && editor.isTokenValid && !editor.tokenClash && !editor.nameClash,
  );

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
    folders: () =>
      editor.scanned.length && !editor.toFix ? [{ pace: "read", run: read, say: "That's all of it" }] : [],
    name: () => (isNamed.value ? [{ pace: "typed", run: make, say: `${editor.draft.name.trim()} it is` }] : []),
    reading: () =>
      proposal.phase === "failed"
        ? [
            { pace: "now", run: () => void proposal.retry(), say: "Try again" },
            { pace: "now", run: writeOwn, say: "I'll name them myself" },
          ]
        : [],
    running: ofRunning,
    setup: () => scene.scene.replies,
    voices: ofVoices,
  };
  const ofStep = computed(() => (flow.step ? LISTS[flow.step]() : []));
  const list = computed(() => (asked.value?.length ? asked.value : ofStep.value));

  // Any words but a plain yes or no are for whoever asked, and so is a yes that nothing here can carry out.
  const toQuestion = (told: string, [yes, no]: Reply[]): Reply | undefined => {
    if (no?.again && AGAIN.test(told)) return no;
    if (AGREES.test(told) || (no?.again && YES.test(told))) return yes && isKnown(yes) ? yes : undefined;
    return DECLINES.test(told) && no?.run ? no : undefined;
  };

  /** The reply that typed words stand for. */
  const heard = (told: string): Reply | undefined => {
    const same = [...list.value, ...ofStep.value].find((one) => isKnown(one) && isSaid(one.say, told));
    if (same) return same;
    const question = asked.value;
    if (question && (question.length || AGREES.test(told))) return toQuestion(told, question);
    const [first, second] = ofStep.value;
    if (first && YES.test(told)) return first;
    const isRuleAsked = !!rules.open && rules.jobOf(rules.open)?.kind === "proposed";
    return isRuleAsked && NO.test(told) ? second : undefined;
  };

  return { asked, heard, isKnown, list };
});

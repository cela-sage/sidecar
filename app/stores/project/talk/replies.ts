import { Splits, type ChartChange } from "~~/shared/utils/project";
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
  pace: "now" | "read" | "typed";
  run?: () => void;
  does?: ChartChange[];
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

const isKnown = ({ again, does, pace, run }: Reply): boolean => pace === "now" || !!(again ?? does ?? run);

const ASKS_MOST = 2;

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
  const turning = computed((): Reply[] => {
    const by = editor.turned?.split;
    return by ? [{ does: [{ by, kind: "split" }], pace: "typed", say: Splits.askOf(by) }] : [];
  });
  const ofChart = (): Reply[] => {
    if (rules.open) return ofRules(rules.open);
    if (!chart.domains.length) return [];
    const on: Reply = { pace: "typed", run: () => void flow.goTo("voices"), say: "Love it" };
    return [on, ...[...turning.value, ...suggested.value].slice(0, ASKS_MOST)];
  };

  const ofOpened = (id: string): Reply[] =>
    voices.isWriting(id) ? [] : [{ pace: "now", run: voices.close, say: "Sounds good" }];
  const ofVoices = (): Reply[] => {
    if (voices.open) return ofOpened(voices.open);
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
    if (flow.isDone) return [];
    if (creation.isMet)
      return voices.open ? ofOpened(voices.open) : [{ pace: "now", run: flow.finish, say: "Let's go" }];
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

  const toQuestion = (told: string, [yes, no]: Reply[]): Reply | undefined => {
    if (no?.again && AGAIN.test(told)) return no;
    if (AGREES.test(told) || (no?.again && YES.test(told))) return yes && isKnown(yes) ? yes : undefined;
    return DECLINES.test(told) && no?.run ? no : undefined;
  };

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

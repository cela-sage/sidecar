import { lowerFirst } from "es-toolkit";
import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import { CLAUDE_INSTALL, CLAUDE_LINK } from "~~/shared/utils/claude";
import type { SetupAsking } from "./status";
import type { StageLine } from "~/stores/project/talk/lines";
import type { Reply } from "~/stores/project/talk/replies";
import { $status } from "./status.ts";

interface Scene {
  /** What typed words hear back, since only Claude Code could think about them. */
  answer?: string;
  replies: Reply[];
  says: StageLine[];
}

type SetupOf<K extends ClaudeSetup["kind"]> = Extract<ClaudeSetup, { kind: K }>;

const APART = 0.4;
const FIND = "which claude";
const PATH = /(?:^|\s)['"]?[~/]/;
const HINTS: Partial<Record<ClaudeSetup["kind"], string>> = {
  installing: "One moment",
  "signing-in": "Finish in your browser",
};
const PAY = "how do you pay for Claude?";
const PAYS = "a plan like Pro or Max has it included, an API key is billed by what you use";

const SIGNING: Record<LoginMethod, string> = {
  claudeai: "signing in with your Claude plan",
  console: "signing in for an API key, which is billed by what you use",
  sso: "signing in with your company's account",
};

const saying = (...texts: string[]): StageLine[] => texts.map((text, at) => ({ at: APART * at, text }));
const then = (says: StageLine[], next: Pick<StageLine, "look" | "text">): StageLine[] => [
  ...says,
  { at: APART * says.length, ...next },
];

/** Chief of Staff asking for Claude Code, which has to be there and signed in before it can read a folder. */
export const $scene = defineStore(() => {
  const status = $status();
  const { flow } = $project();
  const copy = useCopy();

  const now = (say: string, run: () => unknown): Reply => ({ pace: "now", run: () => void run(), say });
  const ask = (asking: SetupAsking) => (): void => {
    status.asking = asking;
  };

  const landed = (): string =>
    status.download ? `Claude Code ${status.download.version} is in, at ${CLAUDE_LINK}` : "it's in";

  const SCENES: { [K in ClaudeSetup["kind"]]: (state: SetupOf<K>) => Scene } = {
    failed: ({ reason }) => ({
      answer: "i need Claude Code to answer that, and it didn't install",
      replies: [now("Try again", status.install), now("I'll do it myself", ask("self"))],
      says: saying("it didn't install, sorry", reason),
    }),
    installing: () => ({
      answer: `it's Anthropic's own installer. it downloads Claude Code and puts it at ${CLAUDE_LINK}, in your home folder`,
      replies: [],
      says: then(then(saying("getting it from Anthropic, this is what runs"), { look: "code", text: CLAUDE_INSTALL }), {
        look: "download",
        text: "",
      }),
    }),
    missing: () => ({
      answer: `i need Claude Code to answer that. installing it downloads it from Anthropic and puts it at ${CLAUDE_LINK}, in your home folder`,
      replies: [now("Install it", status.install), now("I already have it", ask("path"))],
      says: then(
        saying(
          flow.isFirst
            ? "i run on Claude Code, and this Mac doesn't have it yet"
            : "i need Claude Code for it, and it's gone from this Mac",
          "i can run Anthropic's own installer, a download of a few hundred MB",
        ),
        { look: "code", text: CLAUDE_INSTALL },
      ),
    }),
    ready: () => ({ replies: [], says: [] }),
    "signed-out": ({ reason }) => ({
      answer: `${PAYS}. i can answer the rest once you're in`,
      replies: SIGN_INS.map(({ method, say }) => now(say, () => status.signIn(method))),
      says: reason
        ? saying("the sign-in didn't go through", reason)
        : saying(
            ...(status.isNew ? [landed(), PAY] : [`i run on Claude Code, and it's signed out on this Mac. ${PAY}`]),
            PAYS,
          ),
    }),
    "signing-in": ({ method }) => ({
      answer: `you're ${SIGNING[method]}. you can still change that, and i can answer the rest once you're in`,
      replies: [
        now("Open it again", () => status.signIn(method)),
        ...SIGN_INS.filter((other) => other.method !== method).map((other) =>
          now(`${other.say} instead`, () => status.signIn(other.method)),
        ),
      ],
      says: saying(SIGNING[method], "finish in your browser, i'll wait here"),
    }),
  };
  const sceneOf = <K extends ClaudeSetup["kind"]>(state: SetupOf<K> & { kind: K }): Scene => SCENES[state.kind](state);

  const ASKING: Record<SetupAsking, () => Scene> = {
    path: () => ({
      replies: [now("Install it instead", status.install)],
      says: then(saying("where is it?", "run this in a terminal and paste what it says"), { look: "code", text: FIND }),
    }),
    self: () => ({
      answer: "i need Claude Code to answer that, and that line gets it",
      replies: [now("Copy it", () => copy(CLAUDE_INSTALL))],
      says: then(saying("paste this in a terminal, i'll notice when it's there"), {
        look: "code",
        text: CLAUDE_INSTALL,
      }),
    }),
  };

  const scene = computed((): Scene => {
    if (!status.state) return { replies: [], says: [] };
    const now = status.asking ? ASKING[status.asking]() : sceneOf(status.state);
    return status.refusal ? { ...now, says: saying("hmm, that didn't work", status.refusal) } : now;
  });

  const hint = computed(() => {
    if (status.asking === "path") return "/opt/homebrew/bin/claude";
    return (status.state && HINTS[status.state.kind]) ?? "Pick one to go on";
  });

  /** Takes typed words as the way to Claude Code where they can be one, and says what stands in the way where they can't. */
  const tell = async (told: string): Promise<string | undefined> => {
    if (!status.isGone || (status.asking !== "path" && !PATH.test(told))) return scene.value.answer;
    await status.locate(told);
    return undefined;
  };
  const refusalOf = (error: unknown): string => lowerFirst(failReason(error) ?? "that didn't go through");

  return { hint, refusalOf, scene, tell };
});

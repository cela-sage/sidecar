import { lowerFirst } from "es-toolkit";
import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import { CLAUDE_INSTALLER } from "~~/shared/utils/claude";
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
const INSTALL = `curl -fsSL ${CLAUDE_INSTALLER} | bash`;
const PATH = /(?:^|\s)['"]?[~/]/;
const HINTS: Partial<Record<ClaudeSetup["kind"], string>> = {
  installing: "One moment",
  "signing-in": "Finish in your browser",
};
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

  const SCENES: { [K in ClaudeSetup["kind"]]: (state: SetupOf<K>) => Scene } = {
    failed: ({ reason }) => ({
      answer: "i need Claude Code to answer that, and it didn't install",
      replies: [now("Try again", status.install), now("I'll do it myself", ask("self"))],
      says: saying("it didn't install, sorry", reason),
    }),
    installing: () => ({
      answer:
        "i'm running Anthropic's own installer from claude.ai, and it's getting Claude Code. it says nothing until it's done",
      replies: [],
      says: then(saying("getting it from Anthropic now, it takes about a minute"), { look: "dots", text: "" }),
    }),
    missing: () => ({
      answer: "i need Claude Code to answer that. it comes from Anthropic, and i can install it for you",
      replies: [now("Install it", status.install), now("I already have it", ask("path"))],
      says: saying(
        flow.isFirst
          ? "i run on Claude Code, and this Mac doesn't have it yet"
          : "i need Claude Code for it, and it's gone from this Mac",
      ),
    }),
    ready: () => ({ replies: [], says: [] }),
    "signed-out": ({ reason }) => ({
      answer: `${PAYS}. i can answer the rest once you're in`,
      replies: SIGN_INS.map(({ method, say }) => now(say, () => status.signIn(method))),
      says: reason
        ? saying("the sign-in didn't go through", reason)
        : saying(
            status.isNew
              ? "it's in. how do you pay for Claude?"
              : "i run on Claude Code, and it's signed out on this Mac. how do you pay for Claude?",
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
      replies: [now("Copy it", () => copy(INSTALL))],
      says: then(saying("paste this in a terminal, i'll notice when it's there"), { look: "code", text: INSTALL }),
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

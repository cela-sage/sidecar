import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import { CLAUDE_INSTALL, CLAUDE_LINK } from "~~/shared/utils/claude";
import type { SetupAsking } from "./status";
import type { StageLine } from "~/stores/project/talk/lines";
import type { Reply } from "~/stores/project/talk/replies";
import { $status } from "./status.ts";

interface Scene {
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
const PAY = "How do you pay for Claude?";
const PAYS = "A plan like Pro or Max has it included. An API key is billed by what you use.";

const SIGNING: Record<LoginMethod, string> = {
  claudeai: "signing in with your Claude plan",
  console: "signing in for an API key, which is billed by what you use",
  sso: "signing in with your company's account",
};

const written = (words: string): string => ChiefSaid.written(words, "setup");
const saying = (...texts: string[]): StageLine[] => texts.map((text, at) => ({ at: APART * at, text }));
const then = (says: StageLine[], next: Pick<StageLine, "look" | "text">): StageLine[] => [
  ...says,
  { at: APART * says.length, ...next },
];

export const $scene = defineStore(() => {
  const status = $status();
  const { flow } = $project();
  const copy = useCopy();

  const now = (say: string, run: () => unknown): Reply => ({ pace: "now", run: () => void run(), say });
  const ask = (asking: SetupAsking) => (): void => {
    status.asking = asking;
  };

  const landed = (): string =>
    status.download ? `Claude Code ${status.download.version} is in, at ${CLAUDE_LINK}.` : "It's in.";

  const SCENES: { [K in ClaudeSetup["kind"]]: (state: SetupOf<K>) => Scene } = {
    failed: ({ reason }) => ({
      answer: "I need Claude Code to answer that, and it didn't install.",
      replies: [now("Try again", status.install), now("I'll do it myself", ask("self"))],
      says: saying("Sorry, it didn't install.", written(reason)),
    }),
    installing: () => ({
      answer: `It's Anthropic's own installer. It downloads Claude Code and puts it at ${CLAUDE_LINK}, in your home folder.`,
      replies: [],
      says: then(
        then(saying("I'm getting it from Anthropic. This is what runs:"), { look: "code", text: CLAUDE_INSTALL }),
        { look: "download", text: "" },
      ),
    }),
    missing: () => ({
      answer: `I need Claude Code to answer that. Installing it downloads it from Anthropic and puts it at ${CLAUDE_LINK}, in your home folder.`,
      replies: [now("Install it", status.install), now("I already have it", ask("path"))],
      says: then(
        saying(
          flow.isFirst
            ? "I run on Claude Code, and this Mac doesn't have it yet."
            : "I need Claude Code for it, and it's gone from this Mac.",
          "I can run Anthropic's own installer, a download of a few hundred MB.",
        ),
        { look: "code", text: CLAUDE_INSTALL },
      ),
    }),
    ready: () => ({ replies: [], says: [] }),
    "signed-out": ({ reason }) => ({
      answer: `${PAYS} I can answer the rest once you're in.`,
      replies: SIGN_INS.map(({ method, say }) => now(say, () => status.signIn(method))),
      says: reason
        ? saying("The sign-in didn't go through.", written(reason))
        : saying(
            ...(status.isNew ? [landed(), PAY] : [`I run on Claude Code, and it's signed out on this Mac. ${PAY}`]),
            PAYS,
          ),
    }),
    "signing-in": ({ method }) => ({
      answer: `You're ${SIGNING[method]}. You can still change that, and I can answer the rest once you're in.`,
      replies: [
        now("Open it again", () => status.signIn(method)),
        ...SIGN_INS.filter((other) => other.method !== method).map((other) =>
          now(`${other.say} instead`, () => status.signIn(other.method)),
        ),
      ],
      says: saying(`You're ${SIGNING[method]}.`, "Finish in your browser, I'll wait here."),
    }),
  };
  const sceneOf = <K extends ClaudeSetup["kind"]>(state: SetupOf<K> & { kind: K }): Scene => SCENES[state.kind](state);

  const ASKING: Record<SetupAsking, () => Scene> = {
    path: () => ({
      replies: [now("Install it instead", status.install)],
      says: then(saying("Where is it?", "Run this in a terminal and paste what it says:"), {
        look: "code",
        text: FIND,
      }),
    }),
    self: () => ({
      answer: "I need Claude Code to answer that, and that line gets it.",
      replies: [now("Copy it", () => copy(CLAUDE_INSTALL))],
      says: then(saying("Paste this in a terminal. I'll notice when it's there."), {
        look: "code",
        text: CLAUDE_INSTALL,
      }),
    }),
  };

  const scene = computed((): Scene => {
    if (!status.state) return { replies: [], says: [] };
    const now = status.asking ? ASKING[status.asking]() : sceneOf(status.state);
    return status.refusal ? { ...now, says: saying("Hmm, that didn't work.", written(status.refusal)) } : now;
  });

  const hint = computed(() => {
    if (status.asking === "path") return "/opt/homebrew/bin/claude";
    return (status.state && HINTS[status.state.kind]) ?? "Pick one to go on";
  });

  const tell = async (told: string): Promise<string | undefined> => {
    if (!status.isGone || (status.asking !== "path" && !PATH.test(told))) return scene.value.answer;
    await status.locate(told);
    return undefined;
  };
  const refusalOf = (error: unknown): string => written(failReason(error) ?? "That didn't go through");

  return { hint, refusalOf, scene, tell };
});

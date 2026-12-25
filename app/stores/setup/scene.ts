import { lowerFirst } from "es-toolkit";
import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import { CLAUDE_INSTALLER } from "~~/shared/utils/claude";
import type { SetupAsking } from "./claude";
import type { StageLine } from "~/stores/project/lines";
import type { Reply } from "~/stores/project/replies";

interface Scene {
  replies: Reply[];
  says: StageLine[];
}

type SetupOf<K extends ClaudeSetup["kind"]> = Extract<ClaudeSetup, { kind: K }>;

const APART = 0.4;
const FIND = "which claude";
const INSTALL = `curl -fsSL ${CLAUDE_INSTALLER} | bash`;
const PATH = /(?:^|\s)['"]?[~/]/;
const METHODS: { method: LoginMethod; say: string }[] = [
  { method: "claudeai", say: "Sign in with Claude" },
  { method: "console", say: "Use the Console" },
];

const saying = (...texts: string[]): StageLine[] => texts.map((text, at) => ({ at: APART * at, text }));
const then = (says: StageLine[], next: Pick<StageLine, "look" | "text">): StageLine[] => [
  ...says,
  { at: APART * says.length, ...next },
];

/** Chief of Staff asking for Claude Code, which has to be there and signed in before it can read a folder. */
export const $setupScene = defineStore(() => {
  const setup = $setup();
  const flow = $projectFlow();
  const copy = useCopy();

  const now = (say: string, run: () => unknown): Reply => ({ pace: "now", run: () => void run(), say });
  const signIns = (): Reply[] => METHODS.map(({ method, say }) => now(say, () => setup.signIn(method)));
  const ask = (asking: SetupAsking) => (): void => {
    setup.asking = asking;
  };

  const SCENES: { [K in ClaudeSetup["kind"]]: (state: SetupOf<K>) => Scene } = {
    failed: ({ reason }) => ({
      replies: [now("Try again", setup.install), now("I'll do it myself", ask("self"))],
      says: saying("it didn't install, sorry", reason),
    }),
    installing: () => ({ replies: [], says: then(saying("getting it now"), { look: "dots", text: "" }) }),
    missing: () => ({
      replies: [now("Install it", setup.install), now("I already have it", ask("path"))],
      says: saying(
        flow.isFirst
          ? "i run on Claude Code, and this Mac doesn't have it yet"
          : "i need Claude Code for it, and it's gone from this Mac",
      ),
    }),
    ready: () => ({ replies: [], says: [] }),
    "signed-out": ({ reason }) => ({
      replies: signIns(),
      says: reason
        ? saying("the sign-in didn't go through", reason)
        : saying(
            setup.isNew ? "it's in. sign in and we can start" : "i run on Claude Code, and it's signed out on this Mac",
          ),
    }),
    "signing-in": ({ method }) => ({
      replies: [
        now("Open it again", () => setup.signIn(method)),
        ...signIns().filter(({ say }) => !METHODS.some((one) => one.method === method && one.say === say)),
      ],
      says: saying("finish in your browser, i'll wait here"),
    }),
  };
  const sceneOf = <K extends ClaudeSetup["kind"]>(state: SetupOf<K> & { kind: K }): Scene => SCENES[state.kind](state);

  const ASKING: Record<SetupAsking, () => Scene> = {
    path: () => ({
      replies: [now("Install it instead", setup.install)],
      says: then(saying("where is it?", "run this in a terminal and paste what it says"), { look: "code", text: FIND }),
    }),
    self: () => ({
      replies: [now("Copy it", () => copy(INSTALL))],
      says: then(saying("paste this in a terminal, i'll notice when it's there"), { look: "code", text: INSTALL }),
    }),
  };

  const scene = computed((): Scene => {
    if (!setup.state) return { replies: [], says: [] };
    const now = setup.asking ? ASKING[setup.asking]() : sceneOf(setup.state);
    return setup.refusal ? { ...now, says: saying("hmm, that didn't work", setup.refusal) } : now;
  });

  const hint = computed(() => {
    if (setup.asking === "path") return "/opt/homebrew/bin/claude";
    return setup.state?.kind === "installing" ? "One moment" : "Pick one to go on";
  });

  /** Takes typed words as the way to Claude Code where they can be one, and says what stands in the way where they can't. */
  const tell = async (told: string): Promise<string | undefined> => {
    if (!setup.isGone) return "i can't answer that before you sign in";
    if (setup.asking !== "path" && !PATH.test(told)) return "i can't answer that before Claude Code is here";
    await setup.locate(told);
    return undefined;
  };
  const refusalOf = (error: unknown): string => lowerFirst(failReason(error) ?? "that didn't go through");

  return { hint, refusalOf, scene, tell };
});

import { lowerFirst } from "es-toolkit";
import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import { CLAUDE_INSTALLER } from "~~/shared/utils/claude";
import type { SetupAsking } from "./status";
import type { StageLine } from "~/stores/project/talk/lines";
import type { Reply } from "~/stores/project/talk/replies";
import { $status } from "./status.ts";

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
export const $scene = defineStore(() => {
  const status = $status();
  const { flow } = $project();
  const copy = useCopy();

  const now = (say: string, run: () => unknown): Reply => ({ pace: "now", run: () => void run(), say });
  const signIns = (): Reply[] => METHODS.map(({ method, say }) => now(say, () => status.signIn(method)));
  const ask = (asking: SetupAsking) => (): void => {
    status.asking = asking;
  };

  const SCENES: { [K in ClaudeSetup["kind"]]: (state: SetupOf<K>) => Scene } = {
    failed: ({ reason }) => ({
      replies: [now("Try again", status.install), now("I'll do it myself", ask("self"))],
      says: saying("it didn't install, sorry", reason),
    }),
    installing: () => ({ replies: [], says: then(saying("getting it now"), { look: "dots", text: "" }) }),
    missing: () => ({
      replies: [now("Install it", status.install), now("I already have it", ask("path"))],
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
            status.isNew
              ? "it's in. sign in and we can start"
              : "i run on Claude Code, and it's signed out on this Mac",
          ),
    }),
    "signing-in": ({ method }) => ({
      replies: [
        now("Open it again", () => status.signIn(method)),
        ...signIns().filter(({ say }) => !METHODS.some((one) => one.method === method && one.say === say)),
      ],
      says: saying("finish in your browser, i'll wait here"),
    }),
  };
  const sceneOf = <K extends ClaudeSetup["kind"]>(state: SetupOf<K> & { kind: K }): Scene => SCENES[state.kind](state);

  const ASKING: Record<SetupAsking, () => Scene> = {
    path: () => ({
      replies: [now("Install it instead", status.install)],
      says: then(saying("where is it?", "run this in a terminal and paste what it says"), { look: "code", text: FIND }),
    }),
    self: () => ({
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
    return status.state?.kind === "installing" ? "One moment" : "Pick one to go on";
  });

  /** Takes typed words as the way to Claude Code where they can be one, and says what stands in the way where they can't. */
  const tell = async (told: string): Promise<string | undefined> => {
    if (!status.isGone) return "i can't answer that before you sign in";
    if (status.asking !== "path" && !PATH.test(told)) return "i can't answer that before Claude Code is here";
    await status.locate(told);
    return undefined;
  };
  const refusalOf = (error: unknown): string => lowerFirst(failReason(error) ?? "that didn't go through");

  return { hint, refusalOf, scene, tell };
});

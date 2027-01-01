import type { AskSeedOf } from "../../../../shared/types/asks.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { AskWords } from "../../../../shared/utils/ask-words.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ClaudeSetups } from "../../claude/setup.ts";
import { ClaudeUpdate } from "../../claude/update.ts";
import { FolderAsks } from "../../project/folder/trust.ts";
import { BlockedCalls } from "../../permission/calls.ts";
import { TurnBus } from "../../conversation/turn/bus.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { OpenQuestions } from "../../question/open.ts";
import { Stopped } from "../../conversation/turn/stopped.ts";
import type { AskSource } from "./source.ts";

const iso = (ms: number): string => new Date(ms).toISOString();

export const QuestionSource: AskSource = {
  kinds: ["question", "permission"],
  read: () => ({
    open: OpenQuestions.open().flatMap(({ key, ref, questions: [first] }): AskSeedOf<"question" | "permission">[] =>
      first && !BlockedCalls.holds(ref)
        ? [
            {
              id: Notices.questionId(ref),
              kind: first.tool ? "permission" : "question",
              from: key,
              source: ref,
              what: first.tool ? first.tool.input : first.question,
              detail: { key, ref },
              at: iso(OpenQuestions.sinceOf(ref)),
            },
          ]
        : [],
    ),
  }),
};

const promptOf = ({ key, waitingSince, lastActive, needs }: LiveSession): AskSeedOf<"prompt"> => {
  const since = waitingSince ?? lastActive ?? 0;
  return {
    id: Notices.promptId(key, since),
    kind: "prompt",
    from: key,
    source: key,
    what: needs ?? "Waits on your answer",
    detail: { key, ...filled({ needs }) },
    at: iso(since),
  };
};

export const PromptSource: AskSource = {
  kinds: ["prompt"],
  read: () => {
    const busy = TurnBus.snapshot();
    const asked = new Set(OpenQuestions.open().flatMap(({ key, ref }) => (BlockedCalls.holds(ref) ? [key] : [])));
    return {
      open: liveSessions({ scope: "live" })
        .filter(({ key, presence, status }) => presence === "online" && (status === "waiting" || !!busy[key]?.asking))
        .filter(({ key }) => !asked.has(key))
        .map(promptOf),
    };
  },
};

export const StoppedSource: AskSource = {
  kinds: ["stopped"],
  read: () => ({
    open: Stopped.list("connection").map(({ key, at, words }): AskSeedOf<"stopped"> => ({
      id: Notices.stoppedId(key, at),
      kind: "stopped",
      from: key,
      source: key,
      what: words,
      detail: { key },
      at: iso(at),
    })),
  }),
};

export const SetupSource: AskSource = {
  kinds: ["setup"],
  read: () => {
    const since = ClaudeSetups.goneSince();
    if (!since) return { open: [] };
    const seed: AskSeedOf<"setup"> = {
      id: Notices.setupId(since),
      kind: "setup",
      from: "Claude Code",
      source: "claude",
      what: AskWords.setup.headline,
      detail: { since },
      at: iso(since),
    };
    return { open: [seed] };
  },
};

export const TrustSource: AskSource = { kinds: ["trust"], read: () => ({ open: FolderAsks.asked() }) };

export const UpdateSource: AskSource = {
  kinds: ["update"],
  read: () => ({
    open: ClaudeUpdate.pending().map((one): AskSeedOf<"update"> => ({
      id: Notices.updateId(one.to),
      kind: "update",
      from: "Claude Code",
      source: one.to,
      what: `${one.to} is available, and this is ${one.from}`,
      detail: one,
      at: iso(one.at),
    })),
  }),
};

import type { AskSeedOf } from "../../../../shared/types/asks.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { AskWords } from "../../../../shared/utils/ask-words.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ClaudeSetups } from "../../claude/setup.ts";
import { ClaudeUpdate } from "../../claude/update.ts";
import { Blocked } from "../../permission/blocked.ts";
import { TurnBus } from "../../conversation/turn/bus.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { OpenLogins } from "../../account.ts";
import { OpenQuestions } from "../../question/open.ts";
import { Stopped } from "../../conversation/turn/stopped.ts";
import type { AskSource } from "./source.ts";

const BLOCK_RAISED_MS = 60 * 60 * 1000;

const iso = (ms: number): string => new Date(ms).toISOString();

export const QuestionSource: AskSource = {
  kinds: ["question", "permission"],
  read: () => ({
    open: OpenQuestions.open().flatMap(({ key, ref, questions: [first] }): AskSeedOf<"question" | "permission">[] =>
      first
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
    return {
      open: liveSessions({ scope: "live" })
        .filter(({ key, presence, status }) => presence === "online" && (status === "waiting" || !!busy[key]?.asking))
        .map(promptOf),
    };
  },
};

// A block more than an hour old is for the list, or the first load after a release would raise a month of them.
export const BlockSource: AskSource = {
  kinds: ["block"],
  read: () => ({
    open: Blocked.list()
      .filter((row) => !row.isGone && Date.now() - row.at <= BLOCK_RAISED_MS)
      .map((row): AskSeedOf<"block"> => ({
        id: Notices.blockId(row.id, row.at),
        kind: "block",
        from: row.key,
        source: row.id,
        what: row.command,
        detail: { key: row.key, id: row.id },
        at: iso(row.at),
      })),
  }),
};

export const StoppedSource: AskSource = {
  kinds: ["stopped"],
  read: () => ({
    open: Stopped.list().map(({ key, at, words }): AskSeedOf<"stopped"> => ({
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

export const LoginSource: AskSource = {
  kinds: ["login"],
  read: () => ({
    open: OpenLogins.list().map(({ key, since }): AskSeedOf<"login"> => ({
      id: Notices.loginId(key, since),
      kind: "login",
      from: key,
      source: key,
      what: "Not logged in",
      detail: { key, since },
      at: iso(since),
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

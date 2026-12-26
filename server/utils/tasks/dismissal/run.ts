import { randomUUID } from "node:crypto";
import { isError } from "h3";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { AskOf, DismissDetail, DismissKind } from "../../../../shared/types/asks.ts";
import { OwnerAsks } from "../../../../shared/utils/owner.ts";
import { Asks } from "../../asks/store.ts";
import { Owner } from "../../owner.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { deliver } from "../../conversation/reach/inbox.ts";
import { refreshJobs } from "../../conversation/list/jobs.ts";
import { andList } from "../../../../shared/utils/text.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { DismissCheck } from "./check.ts";
import { DismissLand } from "./land.ts";
import { DismissTargets } from "./targets.ts";

const Body = z.object({
  session: z.string(),
  targets: z.array(z.string().min(1)).min(1),
  project: z.string().optional(),
  reason: z.string().optional(),
});

export interface Dismissed {
  said: string;
}

type DismissAskRow = AskOf<"dismiss">;

interface Ending {
  state?: "answered" | "void";
  how: "approved" | "no";
  text: string;
}

const tell = (ask: DismissAskRow, text: string): void => {
  if (!ask.from) return;
  const labels = andList(ask.detail.rows.map((one) => one.name));
  deliver({
    key: ask.from,
    text: `On your ask to dismiss ${labels}: ${text}`,
    fromPlugin: OwnPage.ORIGIN,
    isRelay: false,
  }).catch((error: unknown) => console.error(`[dismiss] could not tell ${ask.from} the outcome`, error));
};

const fileAsk = (kind: DismissKind, detail: DismissDetail): DismissAskRow => {
  const hex = randomUUID().slice(0, 8);
  const ask: DismissAskRow = {
    id: `dismiss:${hex}`,
    kind: "dismiss",
    ...filled({ from: detail.asker.key }),
    source: hex,
    what: detail.reason,
    detail,
    options: [{ label: "Approve", touch: true }, { label: "No" }],
    state: "open",
    at: new Date().toISOString(),
  };
  Asks.put(ask);
  return ask;
};

// A conversation with no role reads as the user, but a model types its command, so only a call with no session lands at once.
const run = async (
  kind: DismissKind,
  { session, targets, project, reason }: z.infer<typeof Body>,
): Promise<Dismissed> => {
  const asker = DismissTargets.askerOf(session);
  const caller = DismissTargets.callerOf(asker, project);
  await refreshJobs();
  const rows = DismissCheck.rowsOf({ kind, given: targets, caller });
  if (!session) {
    const result = await DismissLand.remove({ kind, rows, removed: [] });
    if (result.failed) throw new Refusal(result.failed, 2);
    return { said: DismissLand.saidOf(kind, result) };
  }
  const why = reason?.trim();
  if (!why) throw new Refusal(`dismissing asks ${SidecarConfig.user()}, so say why with --reason "<why>"`, 2);
  const ask = fileAsk(kind, {
    target: kind,
    asker,
    ...filled({ project: caller.project }),
    reason: why,
    rows,
    removed: [],
  });
  const labels = andList(rows.map((one) => one.name));
  return {
    said: `asked ${SidecarConfig.user()} to dismiss ${labels} as ask ${ask.source}, and you hear the answer as a message`,
  };
};

const withDetail = (ask: DismissAskRow, change: Partial<DismissDetail>): DismissAskRow => ({
  ...ask,
  detail: { ...ask.detail, ...change },
});

const finish = (ask: DismissAskRow, { state = "answered", how, text }: Ending): DismissAskRow => {
  const closed: DismissAskRow = { ...ask, state, outcome: { how, at: new Date().toISOString(), text } };
  Asks.put(closed);
  tell(closed, text);
  return closed;
};

const scanned = async ({ detail: { asker, target: kind, rows, removed } }: DismissAskRow): Promise<void> => {
  const pending = rows.filter((one) => !one.gone);
  const count = pending.flatMap((one) => one.goes).filter((one) => !removed.includes(one)).length;
  const actor = DismissTargets.actorOf(asker);
  const reason = OwnerAsks.dismissed({ actor, kind, names: pending.map((one) => one.name), count });
  await Owner.confirm(reason).catch((error: unknown) => {
    if (!isError(error)) throw error;
    throw new Refusal(`Nothing changed, ${error.statusMessage}.`, 2);
  });
};

const approve = async (ask: DismissAskRow): Promise<DismissAskRow> => {
  await refreshJobs();
  const fresh = DismissCheck.again(ask.detail);
  if (!fresh.rows.some((one) => !one.gone))
    return finish(withDetail(ask, fresh), { state: "void", how: "approved", text: fresh.line ?? "nothing was left" });
  if (fresh.line) {
    const changed = withDetail(ask, fresh);
    Asks.put(changed);
    return changed;
  }
  await scanned(ask);
  let current = withDetail(ask, { line: undefined, isFailed: undefined });
  const result = await DismissLand.remove({
    kind: ask.detail.target,
    rows: ask.detail.rows,
    removed: ask.detail.removed,
    onStep: (rows, removed) => {
      current = withDetail(current, { rows, removed });
      Asks.put(current);
    },
  });
  if (result.failed) {
    const stopped: DismissAskRow = {
      ...withDetail(current, { rows: result.rows, removed: result.removed, line: `${result.failed}.`, isFailed: true }),
      options: [{ label: "Try again", touch: true }, { label: "No" }],
    };
    Asks.put(stopped);
    tell(stopped, `${SidecarConfig.user()} approved it, but ${result.failed}.`);
    return stopped;
  }
  const said = DismissLand.saidOf(ask.detail.target, result);
  const done = withDetail(current, { rows: result.rows, removed: result.removed });
  return finish(done, { how: "approved", text: `${said}.` });
};

const answer = (ask: DismissAskRow, pick: string): Promise<DismissAskRow> => {
  if (pick === "No")
    return Promise.resolve(finish(ask, { how: "no", text: `${SidecarConfig.user()} said no, so nothing changed.` }));
  if (pick === "Approve" || pick === "Try again") return approve(ask);
  throw new Refusal("a dismissal takes Approve, Try again or No", 2);
};

export const Dismissal = { Body, answer, run };

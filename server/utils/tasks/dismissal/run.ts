import { randomUUID } from "node:crypto";
import { isEqual } from "es-toolkit";
import { isError } from "h3";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { AskOf, DismissDetail, DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import { OwnerAsks } from "../../../../shared/utils/owner.ts";
import { Asks } from "../../asks/store.ts";
import { Owner, type OwnerRefusal } from "../../owner.ts";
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

// A Chief of Staff that removed its own project is gone by then.
const tell = (ask: DismissAskRow, text: string): void => {
  if (!ask.from || ask.detail.removed.includes(ask.from)) return;
  const labels = andList(ask.detail.rows.map((one) => one.name));
  deliver({ key: ask.from, text: `On your ask to dismiss ${labels}: ${text}` }).catch((error: unknown) =>
    console.error(`[dismiss] could not tell ${ask.from} the outcome`, error),
  );
};

const fileAsk = (detail: DismissDetail): void => {
  const hex = randomUUID().slice(0, 8);
  const ask: DismissAskRow = {
    id: `dismiss:${hex}`,
    kind: "dismiss",
    ...filled({ from: detail.asker.key }),
    source: hex,
    what: detail.reason,
    detail,
    options: [{ label: "Try again", touch: true }, { label: "Dismiss" }],
    state: "open",
    at: new Date().toISOString(),
  };
  Asks.put(ask);
};

const leftOf = (rows: DismissRow[]): string[] =>
  rows
    .filter((one) => !one.gone)
    .map(({ key }) => key)
    .toSorted();

/** The ask an earlier miss left for the same, so a second one leaves no other. */
const standingOf = ({ asker, rows, target }: DismissDetail): DismissAskRow | undefined =>
  Asks.open().find(
    (one): one is DismissAskRow =>
      one.kind === "dismiss" &&
      one.from === asker.key &&
      one.detail.target === target &&
      isEqual(leftOf(one.detail.rows), leftOf(rows)),
  );

const isMissed = ({ kind }: OwnerRefusal): boolean => kind === "unanswered" || kind === "unable";

const reasonOf = ({ asker, reason: why, removed, rows, target: kind }: DismissDetail): string => {
  const pending = rows.filter((one) => !one.gone);
  return OwnerAsks.dismissed({
    actor: DismissTargets.actorOf(asker),
    kind,
    names: pending.map((one) => one.name),
    teams: pending.flatMap(({ teams = [] }) => teams.map((one) => one.name)),
    people: DismissTargets.namesOf(pending.flatMap(({ goes }) => goes).filter((one) => !removed.includes(one))),
    why,
  });
};

// A conversation with no role reads as the user, but a model types its command, so only a call with no session lands at once.
const run = async (
  kind: DismissKind,
  { session, targets, project, reason }: z.infer<typeof Body>,
): Promise<Dismissed> => {
  const asker = DismissTargets.askerOf(session);
  const caller = DismissTargets.callerOf(asker, project);
  const look = async (): Promise<DismissRow[]> => {
    await refreshJobs();
    return DismissCheck.rowsOf({ kind, given: targets, caller });
  };
  const rows = await look();
  const land = async (): Promise<string> => {
    const result = await DismissLand.remove({ kind, rows, removed: [] });
    if (result.failed) throw new Refusal(result.failed, 2);
    return DismissLand.saidOf(kind, result);
  };
  if (!session) return { said: await land() };
  const user = SidecarConfig.user();
  const why = reason?.trim();
  if (!why) throw new Refusal(`dismissing asks ${user}, so say why with --reason "<why>"`, 2);
  const detail: DismissDetail = {
    target: kind,
    asker,
    ...filled({ project: caller.project }),
    reason: why,
    rows,
    removed: [],
  };
  const labels = andList(rows.map((one) => one.name));
  const refusal = await Owner.ask({
    reason: reasonOf(detail),
    held: `${asker.key}\n${kind} dismiss\n${leftOf(rows).join()}`,
  });
  const standing = standingOf(detail);
  const close = (how: Ending["how"], text: string): void => {
    if (standing)
      Asks.close({
        id: standing.id,
        outcome: { how, at: new Date().toISOString(), text },
      });
  };
  if (refusal && isMissed(refusal)) {
    if (!standing) fileAsk({ ...detail, line: "You missed Touch ID" });
    return {
      said: `${Owner.told(refusal)} yet. The ask to dismiss ${labels} now waits for ${user} as a notification with Try again and Dismiss, and you hear the answer as a message.`,
    };
  }
  if (refusal) {
    if (refusal.kind === "no") close("no", Owner.told(refusal));
    throw new Refusal(Owner.told(refusal), 2);
  }
  if (!isEqual((await look()).map(DismissCheck.placesOf), rows.map(DismissCheck.placesOf)))
    throw new Refusal(`${user} approved it on Touch ID, but meanwhile ${labels} changed, so ask again`, 2);
  const said = await land();
  close("approved", said);
  return { said };
};

const withDetail = (ask: DismissAskRow, change: Partial<DismissDetail>): DismissAskRow => ({
  ...ask,
  detail: { ...ask.detail, ...change },
});

const finish = (ask: DismissAskRow, { state = "answered", how, text }: Ending): DismissAskRow => {
  const closed: DismissAskRow = {
    ...ask,
    state,
    outcome: { how, at: new Date().toISOString(), text },
  };
  Asks.put(closed);
  tell(closed, text);
  return closed;
};

const scanned = async ({ detail }: DismissAskRow): Promise<void> => {
  await Owner.confirm(reasonOf(detail)).catch((error: unknown) => {
    if (!isError(error)) throw error;
    throw new Refusal(`Nothing changed, ${error.statusMessage}.`, 2);
  });
};

const approve = async (ask: DismissAskRow): Promise<DismissAskRow> => {
  await refreshJobs();
  const fresh = DismissCheck.again(ask.detail);
  if (!fresh.rows.some((one) => !one.gone))
    return finish(withDetail(ask, fresh), {
      state: "void",
      how: "approved",
      text: fresh.line ?? "nothing was left",
    });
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
    const { removed, rows } = result;
    const stopped = withDetail(current, {
      rows,
      removed,
      line: `${result.failed}.`,
      isFailed: true,
    });
    Asks.put(stopped);
    tell(stopped, `${SidecarConfig.user()} approved it, but ${result.failed}.`);
    return stopped;
  }
  const said = DismissLand.saidOf(ask.detail.target, result);
  const done = withDetail(current, {
    rows: result.rows,
    removed: result.removed,
  });
  return finish(done, { how: "approved", text: `${said}.` });
};

const answer = (ask: DismissAskRow, pick?: string): Promise<DismissAskRow> => {
  const options = ask.options ?? [];
  const picked = options.find(({ label }) => label === pick);
  if (!picked) throw new Refusal(`this card takes ${options.map(({ label }) => label).join(" or ")}`, 2);
  if (picked.touch) return approve(ask);
  return Promise.resolve(
    finish(ask, {
      how: "no",
      text: `${SidecarConfig.user()} said no, so nothing changed.`,
    }),
  );
};

export const Dismissal = { Body, answer, run };

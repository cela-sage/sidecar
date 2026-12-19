import { randomUUID } from "node:crypto";
import { isError } from "h3";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { RuleStore } from "../../../../lib/rule/store.ts";
import type { AskOf, DismissDetail, DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import { OwnerAsks } from "../../../../shared/utils/owner.ts";
import { Asks } from "../../asks/store.ts";
import { Owner } from "../../owner.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { deliver } from "../../conversation/reach/inbox.ts";
import { refreshJobs } from "../../conversation/list/jobs.ts";
import { removeSession } from "../../conversation/process/removal.ts";
import type { Caller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskLane } from "../../workstream/lane.ts";
import { TaskTrash } from "../../workstream/trash.ts";
import { Projects } from "../../project/index.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { TaskNotice } from "../../workstream/notice.ts";
import { DismissCheck } from "./check.ts";
import { DismissTargets } from "./targets.ts";

const Body = z.object({
  session: z.string(),
  targets: z.array(z.string().min(1)).min(1),
  project: z.string().optional(),
  reason: z.string().optional(),
});

interface DismissAsk extends Omit<z.infer<typeof Body>, "session" | "targets"> {
  target: DismissKind;
  given: string[];
}

export interface Dismissed {
  said: string;
}

type DismissAskRow = AskOf<"dismiss">;

interface Removal {
  kind: DismissKind;
  rows: DismissRow[];
  removed: string[];
  onStep?: (rows: DismissRow[], removed: string[]) => void;
}

interface Removed {
  rows: DismissRow[];
  removed: string[];
  names: string[];
  failed?: string;
}

interface Ending {
  state?: "answered" | "void";
  how: "approved" | "no";
  text: string;
}

const OWNER: Caller = { who: "YOU" };
const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });
const NOUNS: Record<DismissKind, string> = {
  team: "conversation",
  domain: "lead",
  agent: "conversation",
  project: "conversation",
};

const archive = async (slug: string): Promise<void> => {
  TaskLane.setKind({ given: slug, caller: OWNER, kind: "temporary" });
  await TaskLane.state({ given: slug, caller: OWNER, state: "archived" });
};

// Lanes archive while the project exists, then go to the trash, so a project onboarded again gets their slugs.
const endProject = async (key: string): Promise<void> => {
  const open = TaskFiles.all().filter((one) => one.task.project === key && !Workstreams.isArchived(one.task.state));
  for (const file of open.filter((one) => !Workstreams.isDomain(one.task))) await archive(file.slug);
  for (const file of open.filter((one) => Workstreams.isDomain(one.task)))
    await TaskLane.dismissDomain({ given: file.slug, caller: OWNER });
  for (const file of TaskFiles.all().filter((one) => one.task.project === key)) TaskTrash.trash(file);
  TaskTrash.trashRules(key, RuleStore.folderOf(key));
  Projects.remove(key);
};

const LAND: Record<DismissKind, (slug: string) => Promise<void>> = {
  team: archive,
  domain: async (slug) => {
    await TaskLane.dismissDomain({ given: slug, caller: OWNER });
  },
  agent: async () => undefined,
  project: endProject,
};

const isAre = (many: unknown[]): string => (many.length === 1 ? "is" : "are");

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? "" : "s"}`;

const saidOf = (kind: DismissKind, { rows, names }: Pick<Removed, "rows" | "names">): string => {
  const gone = names.length ? `${LIST.format(names)} ${isAre(names)} removed` : "";
  if (kind === "agent") return gone || "nothing was removed";
  const labels = rows.filter((one) => one.isDone).map((one) => one.name);
  const done = `${LIST.format(labels)} ${isAre(labels)} dismissed and archived`;
  return gone ? `${done}, and ${gone}` : done;
};

const doneSub = (kind: DismissKind, { goes }: DismissRow): string => {
  if (kind === "agent") return "removed";
  return goes.length ? `archived, its ${plural(goes.length, NOUNS[kind])} removed` : "archived";
};

const removeRows = async ({ kind, rows, removed: before, onStep }: Removal): Promise<Removed> => {
  let removed = [...before];
  let now = rows;
  const names: string[] = [];
  const swap = (row: DismissRow): DismissRow[] => now.map((one) => (one.key === row.key ? row : one));
  for (const row of rows.filter((one) => !one.gone)) {
    for (const key of row.goes.filter((one) => !removed.includes(one))) {
      const [name = key] = DismissTargets.namesOf([key]);
      const outcome = await removeSession(key);
      if (outcome.refused) {
        const left = row.goes.filter((one) => !removed.includes(one)).length;
        now = swap({ ...row, sub: `${left} of its ${plural(row.goes.length, NOUNS[kind])} left` });
        const failed = `${name} did not stop: ${outcome.refused}, so ${row.name} stays until the rest go`;
        return { rows: now, removed, names, failed };
      }
      removed = [...removed, key];
      names.push(name);
      onStep?.(now, removed);
    }
    await LAND[kind](row.key);
    now = swap({ ...row, gone: doneSub(kind, row), isDone: true });
    onStep?.(now, removed);
  }
  return { rows: now, removed, names };
};

const tell = (ask: DismissAskRow, text: string): void => {
  if (!ask.from) return;
  const labels = LIST.format(ask.detail.rows.map((one) => one.name));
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
    ...(detail.asker.key ? { from: detail.asker.key } : {}),
    source: hex,
    what: detail.reason,
    detail,
    options: [{ label: "Approve", touch: true }, { label: "No" }],
    state: "open",
    at: new Date().toISOString(),
  };
  Asks.put(ask);
  const { rows } = detail;
  const count = rows.flatMap((row) => row.goes).length;
  TaskNotice.raise({
    title: `${DismissTargets.actorOf(detail.asker)} asks to ${kind === "project" ? "remove" : "dismiss"} ${rows.length > 1 ? `${rows.length} ${kind}s` : (rows[0]?.name ?? kind)}`,
    subtitle: `${LIST.format(rows.map((one) => one.name))}, ${plural(count, NOUNS[kind])}`,
    text: detail.reason,
  });
  return ask;
};

// A conversation with no role reads as the user, but a model types its command, so only a call with no session lands at once.
const run = async ({ target: kind, given, project, reason }: DismissAsk, session: string): Promise<Dismissed> => {
  const asker = DismissTargets.askerOf(session);
  const caller = DismissTargets.callerOf(asker, project);
  await refreshJobs();
  const rows = DismissCheck.rowsOf({ kind, given, caller });
  if (!session) {
    const result = await removeRows({ kind, rows, removed: [] });
    if (result.failed) throw new Refusal(result.failed, 2);
    return { said: saidOf(kind, result) };
  }
  const why = reason?.trim();
  if (!why) throw new Refusal(`dismissing asks ${SidecarConfig.user()}, so say why with --reason "<why>"`, 2);
  const ask = fileAsk(kind, {
    target: kind,
    asker,
    ...(caller.project ? { project: caller.project } : {}),
    reason: why,
    rows,
    removed: [],
  });
  const labels = LIST.format(rows.map((one) => one.name));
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
  const result = await removeRows({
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
  const said = saidOf(ask.detail.target, result);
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

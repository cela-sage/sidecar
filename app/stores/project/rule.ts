import { until } from "@vueuse/core";
import z from "zod";
import type { ScopeLine } from "~~/shared/types/project";
import { RuleSize } from "~~/shared/utils/project";

/** Which rule is open in place: the project's own, a domain's, or a team's. */
export interface OpenRule {
  domainId?: string;
  id: string;
  teamId?: string;
}

export type RuleJob =
  | { kind: "writing"; text: string }
  | { kind: "changing"; text: string; told: string }
  | { kind: "proposed"; text: string }
  | { kind: "failed"; failure: string };

interface Target {
  home?: string;
  id: string;
  level: "domain" | "project" | "team";
  name: string;
  text: string;
}

interface Writing {
  signal: AbortSignal;
  target: Target;
  told?: string;
}

const PROJECT = "project";
const MOST_AT_ONCE = 3;
const UNWRITTEN = "The rules were not written";

const Line: z.ZodType<ScopeLine> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("note"), note: z.string() }),
  z.object({ kind: z.literal("block"), text: z.string() }),
  z.object({ kind: z.literal("done") }),
  z.object({ failure: z.string(), kind: z.literal("failed") }),
]);

export const $projectRule = defineStore(() => {
  const np = $newProject();
  const chart = $projectChart();
  const open = ref<OpenRule>();
  const jobs = ref<Record<string, RuleJob>>({});
  const stoppers = new Map<string, AbortController>();

  const targets = computed((): Target[] =>
    np.draft.domains.flatMap(({ id, name, rule, teams }): Target[] => [
      { id, level: "domain", name, text: rule },
      ...teams.map((one): Target => ({ home: name, id: one.id, level: "team", name: one.name, text: one.rule })),
    ]),
  );
  const isWriting = computed(() => Object.values(jobs.value).some(({ kind }) => kind === "writing"));

  const targetOf = (id: string): Target | undefined =>
    id === PROJECT
      ? { id, level: "project", name: np.draft.name, text: np.draft.rule }
      : targets.value.find((one) => one.id === id);

  const jobOf = (id: string): RuleJob | undefined => jobs.value[id];
  const storedOf = (id: string): string => targetOf(id)?.text ?? "";
  const textOf = (id: string): string => {
    const job = jobOf(id);
    return job?.kind === "writing" ? job.text : storedOf(id);
  };

  /** Why a rule cannot be saved as it stands. */
  const missOf = (id: string): string | undefined => {
    const target = targetOf(id);
    return target && RuleSize.missOf(target);
  };
  const miss = computed(() => [PROJECT, ...targets.value.map((one) => one.id)].map(missOf).find(Boolean));

  const store = (id: string, { isTyped, rule }: { isTyped: boolean; rule: string }): void => {
    if (id === PROJECT) np.setRule(rule, isTyped);
    else np.amend(id, { isRuleTyped: isTyped, rule });
  };

  const forget = (id: string): void => {
    stoppers.get(id)?.abort();
    stoppers.delete(id);
    const { [id]: _, ...rest } = jobs.value;
    jobs.value = rest;
  };

  const streamed = async ({ signal, target, told }: Writing): Promise<string> => {
    const { home, id, level, name, text } = target;
    const { draft } = np;
    const body = {
      current: draft.domains.map((one) => ({
        name: one.name,
        note: one.note,
        teams: one.teams.map((team) => ({ name: team.name, note: team.note })),
      })),
      folders: draft.folders,
      level,
      name,
      project: draft.name,
      ...(home ? { home } : {}),
      ...(draft.proposalId ? { proposal: draft.proposalId } : {}),
      ...(told ? { change: { text, told } } : {}),
    };
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/projects/scope", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    const blocks: string[] = [];
    let isDone = false;
    const onLine = (line: ScopeLine): void => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "done") isDone = true;
      if (line.kind === "note" && !told && id !== PROJECT) np.amend(id, { note: line.note });
      if (line.kind !== "block") return;
      blocks.push(line.text);
      const job = jobOf(id);
      if (job && "text" in job) jobs.value[id] = { ...job, text: blocks.join("\n\n") };
    };
    await jsonLines(stream, { onLine, shape: Line, signal });
    if (!isDone) return failWith("Chief of Staff stopped halfway.");
    return blocks.join("\n\n");
  };

  const run = async (target: Target, told?: string): Promise<void> => {
    const { id } = target;
    forget(id);
    const stopper = new AbortController();
    const { signal } = stopper;
    stoppers.set(id, stopper);
    jobs.value[id] = told ? { kind: "changing", text: "", told } : { kind: "writing", text: "" };
    const text = await streamed({ signal, target, ...(told ? { told } : {}) }).catch((error: unknown) => {
      if (signal.aborted) return undefined;
      const reason = failReason(error);
      jobs.value[id] = { failure: reason ? failSentence(UNWRITTEN, reason) : `${UNWRITTEN}.`, kind: "failed" };
      return undefined;
    });
    if (signal.aborted || !text) return;
    if (told) jobs.value[id] = { kind: "proposed", text };
    else {
      forget(id);
      store(id, { isTyped: false, rule: text });
    }
  };

  const due = computed((): Target[] => {
    const busy = Object.values(jobs.value).filter(({ kind }) => kind === "writing").length;
    const missing = targets.value.filter(({ id, text }) => !text.trim() && !jobOf(id));
    return missing.slice(0, Math.max(0, MOST_AT_ONCE - busy));
  });
  const isDue = computed(() => due.value.length > 0);
  // Everything on the chart that has no rule, a few at a time.
  const writeMissing = (): void => {
    for (const target of due.value) void run(target);
  };

  const type = (id: string, text: string): void => {
    if (text === textOf(id)) return;
    forget(id);
    store(id, { isTyped: true, rule: text });
  };

  const revise = (id: string, text: string): void => {
    if (jobOf(id)?.kind === "proposed") jobs.value[id] = { kind: "proposed", text };
  };

  const change = (id: string, told: string): void => {
    const target = targetOf(id);
    if (target) void run(target, told);
  };

  const retry = (id: string): void => {
    const target = targetOf(id);
    if (target) void run(target);
  };

  const show = (id: string): void => {
    const found = chart.find(id);
    if (!found) return;
    chart.drop();
    open.value = { domainId: found.domain.id, id, ...(found.team ? { teamId: id } : {}) };
  };
  const showProject = (): void => {
    open.value = { id: PROJECT };
  };
  const close = (): void => {
    open.value = undefined;
  };

  /** Closes the open rule with what Chief of Staff proposed in it kept. */
  const done = (): void => {
    const job = open.value && jobOf(open.value.id);
    if (open.value && job?.kind === "proposed") type(open.value.id, job.text);
    close();
  };

  /** Lands once nothing is being written, and what failed gets one more try, since a domain needs its rule. */
  const settled = async (): Promise<void> => {
    for (const { id, text } of targets.value) if (!text.trim() && jobOf(id)?.kind === "failed") forget(id);
    writeMissing();
    if (isWriting.value) await until(() => isWriting.value || isDue.value).toBe(false);
  };

  const clear = (): void => {
    for (const id of Object.keys(jobs.value)) forget(id);
    close();
  };

  // What left the chart needs no rule, and an open one closes with it.
  const dropGone = (): void => {
    const ids = new Set([PROJECT, ...targets.value.map((one) => one.id)]);
    for (const id of Object.keys(jobs.value)) if (!ids.has(id)) forget(id);
    if (open.value && !ids.has(open.value.id)) close();
  };
  watch(targets, dropGone);

  return {
    change,
    clear,
    close,
    done,
    forget,
    isDue,
    isWriting,
    jobOf,
    miss,
    missOf,
    open,
    retry,
    revise,
    settled,
    show,
    showProject,
    storedOf,
    textOf,
    type,
    writeMissing,
  };
});

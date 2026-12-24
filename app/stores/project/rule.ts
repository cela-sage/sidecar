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

const MOST_AT_ONCE = 4;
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

  const project = computed((): Target => ({
    id: ProjectDrafts.PROJECT,
    level: "project",
    name: np.draft.name,
    text: np.draft.rule,
  }));
  const targets = computed((): Target[] => {
    const { domains } = np.draft;
    const teams = domains.flatMap((home) =>
      home.teams.map(({ id, name, rule }): Target => ({ home: home.name, id, level: "team", name, text: rule })),
    );
    return [
      ...domains.map(({ id, name, rule }): Target => ({ id, level: "domain", name, text: rule })),
      project.value,
      ...teams,
    ];
  });
  const isWriting = computed(() => Object.values(jobs.value).some(({ kind }) => kind === "writing"));

  const targetOf = (id: string): Target | undefined => targets.value.find((one) => one.id === id);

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
  const miss = computed(() => targets.value.map(({ id }) => missOf(id)).find(Boolean));

  const store = (id: string, { isTyped, rule }: { isTyped: boolean; rule: string }): void => {
    if (id === ProjectDrafts.PROJECT) np.setRule(rule, isTyped);
    else np.amend(id, { isRuleTyped: isTyped, rule });
  };

  const forget = (id: string): void => {
    stoppers.get(id)?.abort();
    stoppers.delete(id);
    const { [id]: _, ...rest } = jobs.value;
    jobs.value = rest;
  };

  const noteOf = (id: string): string | undefined => {
    const found = chart.find(id);
    return (found?.team ?? found?.domain)?.note;
  };

  const streamed = async ({ signal, target, told }: Writing): Promise<string> => {
    const { home, id, level, name, text } = target;
    const { draft } = np;
    const body = {
      current: ProjectDrafts.namesOf(draft.domains),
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
      if (line.kind === "note" && noteOf(id) === "") np.amend(id, { note: line.note });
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
    const rule = ProjectDrafts.titled(text, targetOf(id)?.name ?? target.name);
    if (told) jobs.value[id] = { kind: "proposed", text: rule };
    else {
      forget(id);
      store(id, { isTyped: false, rule });
    }
  };

  const due = computed((): Target[] => {
    const busy = Object.values(jobs.value).filter(({ kind }) => kind === "writing").length;
    const missing = targets.value.filter(({ id, text }) => !text.trim() && !jobOf(id));
    return missing.slice(0, Math.max(0, MOST_AT_ONCE - busy));
  });
  const isDue = computed(() => due.value.length > 0);
  const coming = computed((): string[] => {
    const left = targets.value.filter(({ id, text }) => !text.trim() && (!jobOf(id) || jobOf(id)?.kind === "writing"));
    return left.toSorted((one, other) => Number(!jobOf(one.id)) - Number(!jobOf(other.id))).map(({ name }) => name);
  });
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

  const change = async (id: string, told: string): Promise<void> => {
    const target = targetOf(id);
    if (target) await run(target, told);
  };

  const retry = (id: string): void => {
    const target = targetOf(id);
    if (target) void run(target);
  };

  const showProject = (): void => {
    open.value = { id: ProjectDrafts.PROJECT };
  };

  /** The rule of what the user or Chief of Staff names, by its id. */
  const named = (name: string): string | undefined =>
    targets.value.find((one) => ProjectDrafts.isSame(one.name, name))?.id;

  const show = (id: string): void => {
    if (id === ProjectDrafts.PROJECT) return showProject();
    const found = chart.find(id);
    if (!found) return;
    chart.drop();
    open.value = { domainId: found.domain.id, id, ...(found.team ? { teamId: id } : {}) };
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
    const ids = new Set(targets.value.map((one) => one.id));
    for (const id of Object.keys(jobs.value)) if (!ids.has(id)) forget(id);
    if (open.value && !ids.has(open.value.id)) close();
  };
  watch(targets, dropGone);

  return {
    change,
    clear,
    close,
    coming,
    done,
    forget,
    isDue,
    isWriting,
    jobOf,
    miss,
    missOf,
    named,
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

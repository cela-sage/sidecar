import { useThrottleFn } from "@vueuse/core";
import type { ProjectProposal, ProposalAsk, ProposalPhase } from "~~/shared/types/project";

const LISTEN_MS = 120;
const ROOT = "/api/projects/proposals";

const pathOf = (id: string): string => `${ROOT}/${encodeURIComponent(id)}`;

const isSameList = (one: string[], other: string[]): boolean => [...one].sort().join() === [...other].sort().join();

export const $projectProposal = defineStore(() => {
  const np = $newProject();
  const made = ref<ProjectProposal>();
  const failure = ref<string>();
  const askFailure = ref<string>();
  const unsent = ref<string>();

  const phase = computed<ProposalPhase>(() => {
    if (!np.draft.isAwaiting) return "ready";
    return failure.value ? "failed" : (made.value?.phase ?? "reading");
  });
  const isAsked = computed(() => np.draft.isAwaiting && !!made.value?.ask);
  const isCurrent = computed(() => isSameList(np.draft.folders, np.draft.counted));

  // The words of an ask that did not land go back in the prompt.
  const refuse = (told: string, why?: string): void => {
    np.draft.isAwaiting = false;
    unsent.value = told;
    askFailure.value = why ?? "Chief of Staff did not finish that. Send it again.";
  };

  const land = ({ ask, domains, reads, rule, summary, teams }: ProjectProposal): void => {
    const held = np.draft;
    held.isAwaiting = false;
    held.counted = reads.map((one) => one.path);
    if (summary) held.summary = summary;
    const next = ProjectDrafts.adopted({ before: held.domains, domains, teams, ...(ask ? { asked: ask } : {}) });
    if (ask) np.edit(next);
    else held.domains = next;
    if (!held.isRuleTyped)
      np.setRule(rule.state === "drafted" ? rule.text : held.rule || ProjectDrafts.starterOf(held.name), false);
  };

  const adopt = (next: ProjectProposal): void => {
    made.value = next;
    np.draft.proposalId = next.id;
    if (!np.draft.isAwaiting) return;
    if (next.phase === "ready") return land(next);
    if (next.phase !== "failed") return;
    if (next.ask) refuse(next.ask.told, next.failure);
    else failure.value = next.failure ?? "The last part did not finish.";
  };

  const send = async (run: () => Promise<ProjectProposal>): Promise<void> => {
    np.draft.isAwaiting = true;
    failure.value = undefined;
    askFailure.value = undefined;
    adopt(await run());
  };

  const start = (ask?: ProposalAsk): Promise<ProjectProposal> =>
    $fetch<ProjectProposal>(ROOT, { body: { folders: np.draft.folders, ...(ask ? { ask } : {}) }, method: "POST" });

  const fail = (error: unknown): void => {
    failure.value = failReason(error) ?? "Sidecar did not start reading.";
  };

  /** Reads what is not read yet. A proposal the server no longer holds starts over. */
  const read = async (): Promise<void> => {
    const { folders, proposalId: id } = np.draft;
    made.value = undefined;
    await send(async () => {
      const again =
        id && (await $fetch<ProjectProposal>(pathOf(id), { body: { folders }, method: "PUT" }).catch(() => undefined));
      return again || start();
    }).catch(fail);
  };

  const retry = async (): Promise<void> => {
    const id = np.draft.proposalId;
    if (!id) return read();
    await send(() => $fetch<ProjectProposal>(`${pathOf(id)}/retry`, { method: "POST" })).catch(read);
  };

  const ask = async (told: string): Promise<void> => {
    const id = np.draft.proposalId;
    const current = np.draft.domains.map(({ name, note, teams }) => ({
      name,
      note,
      teams: teams.map((one) => ({ name: one.name, note: one.note })),
    }));
    const asked = { current, told };
    await send(async () => {
      const again =
        id &&
        (await $fetch<ProjectProposal>(`${pathOf(id)}/ask`, { body: asked, method: "POST" }).catch(() => undefined));
      return again || start(asked);
    }).catch((error: unknown) => refuse(told, failReason(error)));
  };

  const load = async (): Promise<void> => {
    const id = np.draft.proposalId;
    if (!id || !np.draft.isAwaiting) return;
    const next = await $fetch<ProjectProposal>(pathOf(id)).catch(() => undefined);
    if (next) return adopt(next);
    np.draft.proposalId = undefined;
    if (np.draft.domains.length) np.draft.isAwaiting = false;
    else await read();
  };

  const listen = useThrottleFn(() => void load(), LISTEN_MS, true);

  const heard = ({ id }: { id: string }): void => {
    if (id === np.draft.proposalId) void listen();
  };

  const writeOwn = (): void => {
    np.draft.isAwaiting = false;
    np.draft.counted = [...np.draft.folders];
    failure.value = undefined;
  };

  const discard = (): void => {
    const id = np.draft.proposalId;
    if (id) void $fetch(pathOf(id), { method: "DELETE" }).catch(() => undefined);
    made.value = undefined;
    failure.value = undefined;
    askFailure.value = undefined;
    np.clear();
  };

  void load();

  return { ask, askFailure, discard, failure, heard, isAsked, isCurrent, made, phase, read, retry, unsent, writeOwn };
});

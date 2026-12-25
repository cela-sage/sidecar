import { useThrottleFn } from "@vueuse/core";
import type { ProjectProposal, ProposalPhase } from "~~/shared/types/project";

const LISTEN_MS = 120;

const isSameList = (one: string[], other: string[]): boolean => [...one].sort().join() === [...other].sort().join();

export const $projectProposal = defineStore(() => {
  const np = $newProject();
  const made = ref<ProjectProposal>();
  const failure = ref<string>();
  const { run: start } = useAction(api.proposal.start);
  const { run: setFolders } = useAction(api.proposal.setFolders);
  const { run: retryProposal } = useAction(api.proposal.retry);
  const { run: readProposal } = useAction(api.proposal.read);
  const { run: drop } = useAction(api.proposal.drop);

  const phase = computed<ProposalPhase>(() => {
    if (!np.draft.isAwaiting) return "ready";
    return failure.value ? "failed" : (made.value?.phase ?? "reading");
  });
  const isCurrent = computed(() => isSameList(np.draft.folders, np.draft.counted));

  const land = ({ domains, face = {}, reads, suggestions = [], summary, teams }: ProjectProposal): void => {
    const held = np.draft;
    held.isAwaiting = false;
    held.counted = reads.map((one) => one.path);
    if (summary) held.summary = summary;
    held.domains = ProjectDrafts.adopted({ before: held.domains, domains, teams });
    held.suggestions = suggestions;
    if (!held.isRuleTyped) held.rule = "";
    np.adoptFace(face);
  };

  const adopt = (next: ProjectProposal): void => {
    made.value = next;
    np.draft.proposalId = next.id;
    if (!np.draft.isAwaiting) return;
    if (next.phase === "ready") return land(next);
    if (next.phase === "failed") failure.value = next.failure ?? "The last part did not finish.";
  };

  const send = async (run: () => Promise<ProjectProposal>): Promise<void> => {
    np.draft.isAwaiting = true;
    failure.value = undefined;
    adopt(await run());
  };

  const fail = (error: unknown): void => {
    failure.value = failReason(error) ?? "Sidecar did not start reading.";
  };

  /** Reads what is not read yet. A proposal the server no longer holds starts over. */
  const read = async (): Promise<void> => {
    const { folders, proposalId: id } = np.draft;
    made.value = undefined;
    await send(async () => {
      const again = id && (await setFolders(id, folders).catch(() => undefined));
      return again || start(folders);
    }).catch(fail);
  };

  const retry = async (): Promise<void> => {
    const id = np.draft.proposalId;
    if (!id) return read();
    await send(() => retryProposal(id)).catch(read);
  };

  const load = async (): Promise<void> => {
    const id = np.draft.proposalId;
    if (!id || !np.draft.isAwaiting) return;
    const next = await readProposal(id).catch(() => undefined);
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
    if (id) void drop(id).catch(() => undefined);
    made.value = undefined;
    failure.value = undefined;
    np.clear();
  };

  void load();

  return { discard, failure, heard, isCurrent, made, phase, read, retry, writeOwn };
});

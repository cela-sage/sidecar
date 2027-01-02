import { clamp } from "es-toolkit";
import type { GitBlameLine, GitLogRow } from "~~/shared/types/git/log";
import type { GitMaker } from "~~/shared/types/git/person";
import type { GitLogAsk } from "~~/shared/api/git";
import { $tab } from "./tab.ts";

export interface GitBlameShown {
  sha: string;
  text: string;
  tip: string;
  isUncommitted: boolean;
}

export interface GitBlameAsk {
  path: string;
  rev?: string;
}

export const $log = defineStore(() => {
  const sidecar = $sidecar();
  const tab = $tab();
  const stage = $face();
  const picks = $picks();
  const rows = shallowRef<GitLogRow[]>([]);
  const hasMore = ref(false);
  const text = ref("");
  const author = ref<string>();
  const path = ref<string>();
  const branch = ref<string>();
  const selected = ref<string>();
  const { data: card, refresh: readCard } = useApi(
    () => (sidecar.sessionKey && selected.value ? api.git.show(sidecar.sessionKey, selected.value) : undefined),
    { immediate: false, watch: selected },
  );
  const { run: readPage } = useAction(api.git.log);
  const { run: readBlame } = useAction(api.git.blame);
  const { run: readReceipts } = useAction(api.conversation.receipts);
  const isBlame = ref(false);
  const blameLines = shallowRef<GitBlameLine[]>([]);
  let stamp = "";

  const isFiltering = computed(() => !!text.value.trim() || !!author.value || !!path.value);

  const queryOf = (skip: number): GitLogAsk => ({
    author: author.value,
    branch: branch.value,
    path: path.value,
    ...filled({ skip }),
    ...(text.value.trim() ? { text: text.value.trim() } : {}),
  });

  const pick = (sha: string): void => {
    if (selected.value === sha) void readCard();
    else selected.value = sha;
  };

  const load = async (): Promise<void> => {
    const key = sidecar.sessionKey;
    if (!key) return;
    const got = await readPage(key, queryOf(0)).catch(() => undefined);
    if (!got) return;
    rows.value = got.rows;
    hasMore.value = got.hasMore;
    if (!got.rows.some((one) => one.sha === selected.value)) selected.value = got.rows[0]?.sha;
  };

  const more = async (): Promise<void> => {
    const key = sidecar.sessionKey;
    if (!key || !hasMore.value) return;
    const got = await readPage(key, queryOf(rows.value.length)).catch(() => undefined);
    if (!got) return;
    rows.value = [...rows.value, ...got.rows];
    hasMore.value = got.hasMore;
  };

  const loadNew = async (): Promise<void> => {
    if (tab.chip !== "log" || !tab.repo) return;
    const next = `${tab.repo.sha}:${tab.repo.fetchedAt ?? 0}`;
    if (next === stamp) return;
    stamp = next;
    await load();
  };

  const move = (by: number): void => {
    const at = rows.value.findIndex((one) => one.sha === selected.value);
    const row = rows.value[clamp(at + by, 0, rows.value.length - 1)];
    if (row) pick(row.sha);
  };

  const clearFilters = (): void => {
    text.value = "";
    author.value = undefined;
    path.value = undefined;
    branch.value = undefined;
  };

  const open = async (sha: string): Promise<void> => {
    clearFilters();
    pick(sha);
    await load();
    if (!rows.value.some((one) => one.sha === sha)) {
      text.value = shortSha(sha);
      await load();
    }
  };

  const openMaker = async ({ at, key }: GitMaker): Promise<void> => {
    const read = await readReceipts(key).catch(() => undefined);
    const turn = read?.turns.findLast((one) => one.at <= at)?.turn;
    $nav().go({ key, kind: "conversation" });
    picks.turn = turn ? String(turn) : undefined;
    stage.set("history");
  };

  const loadBlame = async ({ path: file, rev }: GitBlameAsk): Promise<void> => {
    const key = sidecar.sessionKey;
    if (key) blameLines.value = await readBlame(key, { path: file, rev }).catch(() => []);
  };

  const blameShown = computed<GitBlameShown[]>(() =>
    blameLines.value.map((line, index) => {
      const age = When.age(line.authoredAt, tab.now);
      const who = line.maker?.face.name ?? line.author;
      const words = line.isUncommitted ? "Not committed" : `${line.short} ${who} ${age}`;
      return {
        isUncommitted: !!line.isUncommitted,
        sha: line.sha,
        text: line.sha === blameLines.value[index - 1]?.sha ? "" : words,
        tip: line.isUncommitted
          ? "Not committed"
          : `${line.short} · ${who} · ${age} · ${line.subject} · opens it in the log`,
      };
    }),
  );

  let typing: ReturnType<typeof setTimeout> | undefined;
  watch([text, author, path, branch], () => {
    const TYPING_MS = 200;
    clearTimeout(typing);
    typing = setTimeout(() => void load(), TYPING_MS);
  });

  tab.onRead(loadNew);

  watch(() => tab.chip, loadNew);
  watch(
    () => sidecar.sessionKey,
    () => {
      stamp = "";
      rows.value = [];
      selected.value = undefined;
      clearFilters();
    },
  );

  return {
    author,
    blameLines,
    blameShown,
    branch,
    card,
    hasMore,
    isBlame,
    isFiltering,
    load,
    loadBlame,
    more,
    move,
    open,
    openMaker,
    path,
    pick,
    rows,
    selected,
    text,
  };
});

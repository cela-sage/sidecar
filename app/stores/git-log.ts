import type { GitBlameLine, GitCommitCard, GitLogPage, GitLogRow, GitMaker } from "~~/shared/types/git";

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

export const $gitLog = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const historyPick = useConversationPick("hi:picks");
  const rows = shallowRef<GitLogRow[]>([]);
  const hasMore = ref(false);
  const text = ref("");
  const author = ref<string>();
  const path = ref<string>();
  const branch = ref<string>();
  const selected = ref<string>();
  const card = shallowRef<GitCommitCard>();
  const isBlame = ref(false);
  const blameLines = shallowRef<GitBlameLine[]>([]);
  let stamp = "";

  const urlOf = (tail: string): string | undefined => {
    const key = sc.sessionKey.value;
    return key ? `/api/sessions/${encodeURIComponent(key)}/git${tail}` : undefined;
  };

  const isFiltering = computed(() => !!text.value.trim() || !!author.value || !!path.value);

  const queryOf = (skip: number): Record<string, string | number | undefined> => ({
    author: author.value,
    branch: branch.value,
    path: path.value,
    ...(skip ? { skip } : {}),
    ...(text.value.trim() ? { text: text.value.trim() } : {}),
  });

  const loadCard = async (sha: string): Promise<void> => {
    const url = urlOf("/show");
    if (!url) return;
    const got = await $fetch<GitCommitCard>(url, { query: { sha } }).catch(() => undefined);
    if (got && selected.value === sha) card.value = got;
  };

  const pick = (sha: string): void => {
    selected.value = sha;
    void loadCard(sha);
  };

  const load = async (): Promise<void> => {
    const url = urlOf("/log");
    if (!url) return;
    const got = await $fetch<GitLogPage>(url, { query: queryOf(0) }).catch(() => undefined);
    if (!got) return;
    rows.value = got.rows;
    hasMore.value = got.hasMore;
    if (got.rows.some((one) => one.sha === selected.value)) return;
    const [first] = got.rows;
    selected.value = first?.sha;
    if (first) void loadCard(first.sha);
    else card.value = undefined;
  };

  const more = async (): Promise<void> => {
    const url = urlOf("/log");
    if (!url || !hasMore.value) return;
    const got = await $fetch<GitLogPage>(url, { query: queryOf(rows.value.length) }).catch(() => undefined);
    if (!got) return;
    rows.value = [...rows.value, ...got.rows];
    hasMore.value = got.hasMore;
  };

  const refresh = async (nextStamp: string): Promise<void> => {
    if (nextStamp === stamp) return;
    stamp = nextStamp;
    await load();
  };

  const move = (by: number): void => {
    const at = rows.value.findIndex((one) => one.sha === selected.value);
    const row = rows.value[Math.min(Math.max(at + by, 0), rows.value.length - 1)];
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
    selected.value = sha;
    await load();
    if (!rows.value.some((one) => one.sha === sha)) {
      text.value = sha.slice(0, 7);
      await load();
    }
    void loadCard(sha);
  };

  const openMaker = ({ key, turn }: GitMaker): void => {
    $nav().go({ key, kind: "conversation" });
    historyPick.value = String(turn);
    chrome.view.set("history");
  };

  const loadBlame = async ({ path: file, rev }: GitBlameAsk): Promise<void> => {
    const url = urlOf("/blame");
    if (!url) return;
    blameLines.value = (await $fetch<GitBlameLine[]>(url, { query: { path: file, rev } }).catch(() => undefined)) ?? [];
  };

  const blameShown = computed<GitBlameShown[]>(() =>
    blameLines.value.map((line, index) => {
      const age = relativeAge(new Date(line.at).toISOString());
      const words = line.isUncommitted ? "Not committed" : `${line.short} ${line.author} ${age}`;
      return {
        isUncommitted: !!line.isUncommitted,
        sha: line.sha,
        text: line.sha === blameLines.value[index - 1]?.sha ? "" : words,
        tip: line.isUncommitted
          ? "Not committed"
          : `${line.short} · ${line.author} · ${age} ago · ${line.subject} · opens it in the log`,
      };
    }),
  );

  let typing: ReturnType<typeof setTimeout> | undefined;
  watch([text, author, path, branch], () => {
    const TYPING_MS = 200;
    clearTimeout(typing);
    typing = setTimeout(() => void load(), TYPING_MS);
  });

  watch(
    () => sc.sessionKey.value,
    () => {
      stamp = "";
      rows.value = [];
      selected.value = undefined;
      card.value = undefined;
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
    refresh,
    rows,
    selected,
    text,
  };
});

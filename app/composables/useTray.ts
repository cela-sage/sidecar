import type { ComputedRef } from "vue";

export type TrayKind = "comment" | "element" | "reply" | "task";

export interface TrayChatLine {
  role: "assistant" | "user";
  text: string;
}

export interface TrayReply {
  at: string;
  by: string;
  id: string;
  text: string;
}

export interface TrayItem {
  block?: string;
  chat?: TrayChatLine[];
  file?: string;
  id: string;
  /** Handed to Claude already: a comment stays to keep its pin on the page, and never rides a send again. */
  isSent?: boolean;
  kind: TrayKind;
  mark?: string;
  path?: string;
  quote?: string;
  replies?: TrayReply[];
  source?: string;
  text: string;
  thread?: string;
  top?: number;
}

export interface TrayDraft {
  /** `<intent>:<entity>`, never the bare entity: two intents on one thread must coexist, a re-drop of one replace. */
  block?: string;
  chat?: TrayChatLine[];
  file?: string;
  id?: string;
  kind: TrayKind;
  mark?: string;
  path?: string;
  quote?: string;
  replies?: TrayReply[];
  source?: string;
  text: string;
  thread?: string;
  top?: number;
}

export interface TrayHandover {
  settle: () => void;
  text: string;
}

export interface Tray {
  add: (draft: TrayDraft) => string | undefined;
  count: ComputedRef<number>;
  handOver: (prompt: string, id?: string) => TrayHandover;
  items: ComputedRef<TrayItem[]>;
  patch: (id: string, next: Partial<Omit<TrayItem, "id">>) => void;
  remove: (id: string) => void;
}

// Claude can read the lines or the block itself, so the quote only anchors the note and stays one short line.
const QUOTE_MAX = 160;

const line = (item: TrayItem): string => {
  if (item.kind === "task") return `Task: ${item.text}`;
  const at = item.quote ? `“${shorten(item.quote, QUOTE_MAX)}”` : item.source;
  const where = [item.path, item.file].filter(Boolean).join(" in ");
  const loc = [at, where].filter(Boolean).join(" · ");
  const head = loc ? `${loc} — ${item.text}` : item.text;
  const extra = [
    ...(item.replies ?? []).map((reply) => `${reply.by}: ${reply.text}`),
    ...(item.chat ?? []).map((turn) => `${turn.role}: ${turn.text}`),
  ];
  if (!extra.length) return head;
  return `${head}\n${extra.join("\n")}`;
};

export const useTray = (): Tray => {
  const sc = useSidecar();
  const held = useState<Record<string, TrayItem[]>>("sc:tray", () => ({}));

  // Chips belong to the conversation they were made in; the session poll can swap the key under them.
  const items = computed<TrayItem[]>(() => {
    const key = sc.sessionKey.value;
    return (key && held.value[key]) || [];
  });

  // A refresh empties the chips, but the open threads they stood for are still in the page's review file.
  const onPage = computed<TrayItem[]>(() => {
    const page = sc.artifact.value;
    const mine = sc.sessions.value.find((one) => one.key === sc.sessionKey.value)?.artifacts;
    if (!page || !mine?.includes(page.slug)) return [];
    const linked = new Set(items.value.map((row) => row.thread));
    return page.threads
      .filter((thread) => thread.status === "open" && thread.by !== "claude" && !linked.has(thread.id))
      .map((thread): TrayItem => ({
        id: `thread:${thread.id}`,
        kind: "comment",
        path: thread.anchor?.sel,
        quote: thread.anchor?.quote || thread.anchor?.text,
        replies: thread.replies.map(({ at, body, by, id }) => ({ at, by, id, text: body })),
        source: page.slug,
        text: thread.body,
        thread: thread.id,
      }));
  });

  const waiting = computed(() => [...items.value.filter((item) => !item.isSent), ...onPage.value]);
  const count = computed(() => waiting.value.length);

  const write = (key: string, bucket: TrayItem[]): void => {
    held.value = { ...held.value, [key]: bucket };
  };

  const add = (draft: TrayDraft): string | undefined => {
    const key = sc.sessionKey.value;
    if (!key) return undefined;
    const id = draft.id || crypto.randomUUID();
    const item: TrayItem = { ...draft, id };
    const bucket = items.value;
    const known = bucket.some((row) => row.id === id);
    write(key, known ? bucket.map((row) => (row.id === id ? item : row)) : [...bucket, item]);
    return id;
  };

  const remove = (id: string): void => {
    const key = sc.sessionKey.value;
    if (!key) return;
    write(
      key,
      items.value.filter((row) => row.id !== id),
    );
  };

  const patch = (id: string, next: Partial<Omit<TrayItem, "id">>): void => {
    const key = sc.sessionKey.value;
    if (!key) return;
    write(
      key,
      items.value.map((row) => (row.id === id ? { ...row, ...next, id } : row)),
    );
  };

  const handOver = (prompt: string, id?: string): TrayHandover => {
    const key = sc.sessionKey.value;
    const going = id ? waiting.value.filter((row) => row.id === id) : waiting.value;
    const sent = new Set(going.map((row) => row.id));
    const fromPage = new Set(onPage.value.map((row) => row.id));
    const text = [prompt.trim(), ...going.map(line)].filter(Boolean).join("\n");

    // Settles only what this turn carried: a chip dropped while the post was in flight rides the next one.
    const settle = (): void => {
      if (!key) return;
      // Bare markers, with no mark or quote for the gutter to draw, that only keep their thread from counting again.
      const marked = going
        .filter((row) => fromPage.has(row.id))
        .map((row): TrayItem => ({ id: row.id, isSent: true, kind: row.kind, text: row.text, thread: row.thread }));
      write(key, [
        ...(held.value[key] ?? []).flatMap((row) => {
          if (!sent.has(row.id)) return [row];
          return row.kind === "comment" ? [{ ...row, isSent: true }] : [];
        }),
        ...marked,
      ]);
    };

    return { settle, text };
  };

  return { add, count, handOver, items, patch, remove };
};

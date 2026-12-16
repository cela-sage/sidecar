import type { Killed, Refused, Resumed } from "~~/shared/types/channel";
import type { DeskAsk, DeskTriage, LeadJoined, TaskAssigned, TaskRemoved } from "~~/shared/types/desk";
import type { HistoryEntry } from "~~/shared/types/history";
import type { Retitled } from "~~/shared/types/session";
import type { TaskState } from "~~/shared/types/task";
import type { OrgConversation } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

export interface DeskShelveOptions {
  meta: TaskMeta;
  state: TaskState;
  what: string;
}

export const $desk = defineStore(() => {
  const UNDO_MS = 8000;
  const sc = useSidecar();
  const chrome = useChrome();
  const task = $task();
  const asks = ref<DeskAsk[]>([]);
  const carrying = ref<string>();
  const renaming = ref<string>();
  let last: { undo: () => Promise<unknown>; until: number } | undefined;

  const load = async (): Promise<void> => {
    const triage = await $fetch<DeskTriage>("/api/desk").catch(() => undefined);
    if (!triage) return;
    asks.value = triage.asks;
  };

  const unassign = (slug: string): Promise<TaskAssigned> =>
    $fetch<TaskAssigned>(`/api/tasks/${encodeURIComponent(slug)}`, { method: "PATCH", body: {} });

  const titleOf = (meta: TaskMeta): string => meta.title || deslug(meta.slug);

  const undo = async (): Promise<void> => {
    const taken = last;
    last = undefined;
    await taken?.undo();
  };

  const offer = (text: string, undoing: () => Promise<unknown>): void => {
    last = { undo: undoing, until: Date.now() + UNDO_MS };
    chrome.notify({ text, action: "Undo", tip: "Undo · ⌘Z", open: () => void undo() });
  };

  const named = (key: string, title: string): void => {
    sc.sessions.value = sc.sessions.value.map((one) => (one.key === key ? { ...one, name: title } : one));
  };

  const rename = async (key: string, title: string): Promise<boolean> => {
    const done = await $fetch<Retitled>(`/api/sessions/${key}`, { method: "PATCH", body: { title } }).catch(
      () => undefined,
    );
    if (done) named(key, title);
    return !!done;
  };

  const renameConversation = async ({
    key,
    title,
    name,
  }: {
    key: string;
    title: string;
    name: string;
  }): Promise<void> => {
    if (await rename(key, title)) return chrome.toast(`Renamed ${name} to ${title}`);
    chrome.toast(withNextStep(`Could not rename ${name}`, "Rename it again from its menu."), "destructive");
  };

  const removeConversation = async ({ key, name }: { key: string; name: string }): Promise<void> => {
    try {
      await $fetch(`/api/sessions/${key}`, { method: "DELETE" });
      sc.sessions.value = sc.sessions.value.filter((session) => session.key !== key);
      chrome.toast(`Removed ${name}. Its transcript stays on disk.`, "success");
    } catch (error) {
      const said = failSentence(`Could not remove ${name}`, failReason(error) ?? "The sidecar refused it.");
      chrome.toast(withNextStep(said, "Remove it again from its menu."), "destructive");
    }
  };

  // Each action the tree or a page presses hands its failure back as a sentence, for the place that pressed it to show.
  const lead = async (row: OrgConversation, meta: TaskMeta): Promise<string | undefined> => {
    const was = sc.sessions.value.find((one) => one.key === row.key)?.name;
    const at = `/api/tasks/${encodeURIComponent(meta.slug)}/lead`;
    const joined = await $fetch<LeadJoined>(at, { method: "POST", body: { key: row.key } }).catch(() => undefined);
    if (!joined) return `Could not put ${row.name} on ${titleOf(meta)}.`;
    named(row.key, joined.title);
    offer(`${row.name} joined ${titleOf(meta)} as an Individual Contributor, and reads it next.`, async () => {
      await $fetch(at, { method: "DELETE", query: { key: row.key } }).catch(() => undefined);
      if (was && !(await rename(row.key, was)))
        chrome.toast(withNextStep(`Could not rename ${row.name} back`, "Rename it from its menu."), "destructive");
    });
  };

  const carry = (event: DragEvent, row: OrgConversation): void => {
    event.dataTransfer?.setData("text/plain", row.title);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    requestAnimationFrame(() => (carrying.value = row.key));
  };

  const letGo = (): void => {
    carrying.value = undefined;
  };

  const shelve = async ({ meta, state, what }: DeskShelveOptions): Promise<string | undefined> => {
    try {
      await task.move(meta.slug, state);
      return undefined;
    } catch (error) {
      return failLine(error, what);
    }
  };

  const restore = async (meta: TaskMeta): Promise<string | undefined> => {
    const at = `/api/tasks/${encodeURIComponent(meta.slug)}/history`;
    const { entries } = await $fetch<{ entries: HistoryEntry[] }>(at).catch(() => ({ entries: [] }));
    const back = Tasks.stateBeforeArchive(entries);
    const failure = await shelve({ meta, state: back, what: `Could not restore ${titleOf(meta)}` });
    if (failure) return failure;
    offer(`${titleOf(meta)} is back, with its channel. Its agents stay offline.`, async () => {
      const again = await shelve({ meta, state: "archived", what: `Could not archive ${titleOf(meta)} again` });
      if (again) chrome.toast(again, "destructive");
    });
    return undefined;
  };

  const killWorkstream = (slug: string): Promise<Killed> =>
    $fetch<Killed>(`/api/tasks/${encodeURIComponent(slug)}/kill`, { method: "POST" });

  const unkillWorkstream = (slug: string, keys: string[]): Promise<Resumed> =>
    $fetch<Resumed>(`/api/tasks/${encodeURIComponent(slug)}/resume`, { method: "POST", body: { keys } });

  const refusedLine = (refused: Refused[]): string =>
    new Intl.ListFormat("en").format(
      refused.map(({ key, reason }) => {
        const session = sc.sessions.value.find((one) => one.key === key);
        return `${session?.agent?.name ?? (session ? nameOf(session) : key)} (${reason})`;
      }),
    );

  const takeOffline = async (meta: TaskMeta): Promise<void> => {
    const again = "Take them offline again from the team's menu.";
    const done = await killWorkstream(meta.slug).catch((error: unknown) => {
      chrome.toast(
        withNextStep(failLine(error, `Could not take ${titleOf(meta)}'s agents offline`), again),
        "destructive",
      );
      return undefined;
    });
    if (!done) return;
    if (done.refused.length)
      chrome.toast(withNextStep(`Could not stop ${refusedLine(done.refused)}`, again), "destructive");
    if (done.stopping.length)
      chrome.toast(
        `${plural(done.stopping.length, "agent")} on ${titleOf(meta)} still stopping, and each goes offline when it ends.`,
        "warning",
      );
    if (!done.killed.length) return;
    offer(
      `${plural(done.killed.length, "agent")} on ${titleOf(meta)} offline. The Domain Lead, the Solution Lead and your Chief of Staff stay.`,
      async () => {
        const each = "Resume each one from its row.";
        const back = await unkillWorkstream(meta.slug, done.killed).catch((error: unknown) => {
          chrome.toast(
            withNextStep(failLine(error, `Could not bring ${titleOf(meta)}'s agents back`), each),
            "destructive",
          );
          return undefined;
        });
        if (back?.refused.length)
          chrome.toast(withNextStep(`Could not resume ${refusedLine(back.refused)}`, each), "destructive");
      },
    );
  };

  const remove = async (meta: TaskMeta): Promise<void> => {
    const at = `/api/tasks/${encodeURIComponent(meta.slug)}`;
    const gone = await $fetch<TaskRemoved>(at, { method: "DELETE" }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? `Could not remove ${titleOf(meta)}`, "destructive");
      return undefined;
    });
    if (!gone) return;
    if (task.slug === meta.slug) task.close();
    await task.readTasks();
    const stopped = gone.stopped.length
      ? ` ${plural(gone.stopped.length, "Individual Contributor")} stopped and stay stopped if you undo.`
      : "";
    offer(`${titleOf(meta)} is removed.${stopped}`, async () => {
      const back = await $fetch(`${at}/restore`, { method: "POST" }).catch(() => undefined);
      await task.readTasks();
      if (!back) chrome.toast(`Could not bring ${titleOf(meta)} back.`, "destructive");
    });
  };

  const renameTask = async (meta: TaskMeta, title: string): Promise<string | undefined> => {
    renaming.value = undefined;
    if (title === titleOf(meta)) return undefined;
    const at = `/api/tasks/${encodeURIComponent(meta.slug)}`;
    let failure: string | undefined;
    const done = await $fetch(at, { method: "PATCH", body: { title } }).catch((error: unknown) => {
      failure = failLine(error, `Could not rename ${titleOf(meta)}`);
      return undefined;
    });
    if (done) await Promise.all([task.readTasks(), task.slug === meta.slug ? task.refresh() : undefined]);
    return failure;
  };

  const undoLast = (): boolean => {
    if (!last || last.until < Date.now()) return false;
    void undo();
    return true;
  };

  return {
    asks,
    carry,
    carrying,
    lead,
    letGo,
    load,
    remove,
    removeConversation,
    renameConversation,
    renameTask,
    renaming,
    restore,
    takeOffline,
    unassign,
    offer,
    undoLast,
  };
});

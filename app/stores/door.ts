import type { Started } from "~~/shared/types/conversation/spawn";
import type { AttachedFile } from "~~/shared/types/file";
import type { Delivery, LiveSession } from "~~/shared/types/conversation/status";
import type { TaskState } from "~~/shared/types/workstream/state";
import type { Attachment } from "~/utils/attachments";
import type { DoorContext, DoorExchange, DoorMode, DoorReceipt, DoorSend, DoorTarget, FirstStatus } from "~/types/door";
import type { DoorFollower, DoorFollowOptions, DoorRunCommandOptions } from "~/utils/door";

interface Following {
  stop: () => void;
  heard: (slug: string, now: TaskState) => void;
}

const FOLLOW_MS = 15 * 60_000;
const OPEN_MS = 2000;

const FAILED: Record<Exclude<Delivery, { delivered: true }>["reason"], string> = {
  "no-live-session": "isn't running and didn't wake, so it never got the message",
  "refused-by-inbox": "refused the message, try again in a moment",
  "mod-not-ready": "hasn't finished starting, so it never got the message. Try again in a moment",
  "dropped-as-repeat":
    "never read it, since Claude Code dropped it as a repeat of your last message. Change the words and send it again",
};

// A receipt draws from the catalogue, and keeps the last title it saw for a task that leaves it.
export const $door = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const desk = $desk();
  const prompt = $prompt();
  const front = $frontProject();
  const isOpen = ref(false);
  const draft = ref("");
  const composeAsked = ref(0);
  const attached = ref<Attachment[]>([]);
  const target = ref<DoorTarget>({ kind: "assistant" });
  const exchanges = ref<DoorExchange[]>([]);
  const firstStatus = ref<FirstStatus>();
  const following = new Map<string, Following>();

  const showFirstStatus = (status: FirstStatus): void => {
    firstStatus.value = status;
    isOpen.value = true;
  };

  watch(isOpen, (open) => {
    if (!open) firstStatus.value = undefined;
  });

  const project = computed(() => front.project);

  const chief = computed(() => (project.value ? `${project.value.name}'s Chief of Staff` : "Chief of Staff"));

  const isAssistant = (session: LiveSession): boolean =>
    session.seat?.role === "EA" && session.seat.project === project.value?.key;

  const assistants = computed(() =>
    sc.sessions.value
      .filter(isAssistant)
      .sort(
        (a, b) =>
          Number(b.presence === "online") - Number(a.presence === "online") ||
          (b.lastActive ?? 0) - (a.lastActive ?? 0),
      ),
  );

  const key = computed(
    () => (target.value.project === project.value?.key ? target.value.key : undefined) ?? assistants.value[0]?.key,
  );

  const assistant = computed(() => assistants.value.find((one) => one.key === key.value));

  const mode = computed<DoorMode>(() => (key.value ? "assistant" : "new"));

  const thread = computed(() =>
    exchanges.value.filter((one) => one.project === project.value?.key && one.to === key.value),
  );

  const find = (id: string): DoorExchange | undefined => exchanges.value.find((one) => one.id === id);

  const update = (id: string, patch: Partial<DoorExchange>): void => {
    const live = find(id);
    if (live) Object.assign(live, patch);
  };

  const settle = (made: DoorExchange, patch: Partial<DoorExchange>): DoorExchange => {
    update(made.id, patch);
    return made;
  };

  const follow = ({ id, to, isTaken = false }: DoorFollowOptions): Promise<void> => {
    const source = Stream.open(`/api/sessions/${encodeURIComponent(to)}/stream`);
    const states = new Map(Tasks.of(sc.catalogue.value).map((one) => [one.slug, one.task.state]));
    const follower: DoorFollower = { id, isOurs: isTaken, isWaiting: false };
    const stop = (): void => {
      source.close();
      clearTimeout(timer);
      following.delete(id);
    };
    const timer = setTimeout(stop, FOLLOW_MS);
    const heard = (slug: string, now: TaskState): void => {
      const was = states.get(slug);
      states.set(slug, now);
      const live = find(id);
      if (!was || was === now || live?.step !== "working" || live.isQueued || live.isFolded) return;
      const meta = Tasks.of(sc.catalogue.value).find((one) => one.slug === slug);
      live.receipts.push({ slug, title: meta?.title || deslug(slug), was, now });
    };
    following.set(id, { stop, heard });
    source.addEventListener("turn", (event: MessageEvent<string>) => {
      const turn = parseTurn(event.data);
      const thread = exchanges.value.filter((one) => one.to === to);
      if (turn && DoorTurns.hear({ thread, follower, turn })) stop();
    });
    return new Promise((ready) => {
      source.addEventListener("open", () => ready(), { once: true });
      setTimeout(ready, OPEN_MS);
    });
  };

  watch(
    () => sc.catalogue.value,
    (catalogue) => {
      const titles = new Map(Tasks.of(catalogue).map((one) => [one.slug, one.title]));
      for (const receipt of exchanges.value.flatMap((one) => one.receipts)) {
        receipt.title = titles.get(receipt.slug) || receipt.title;
      }
    },
  );

  const hearChange = (slug: string, now: TaskState): void => {
    for (const one of following.values()) one.heard(slug, now);
  };

  const undo = async (receipt: DoorReceipt): Promise<void> => {
    await desk.unassign(receipt.slug).catch(() => undefined);
    receipt.isUndone = true;
    await task.readTasks();
  };

  const composed = ({ text, context, files = [] }: DoorSend): string => {
    const said = Attachments.message(text, files);
    return context?.kind === "conversation"
      ? `About the conversation ${context.title} (${context.key}):\n\n${said}`
      : said;
  };

  // A file that did not attach comes back as its sentence, for the composer that took it to show.
  const attach = async (file: File): Promise<AttachedFile | string> => {
    try {
      const got = await Attachments.upload(file);
      attached.value = [...attached.value, got];
      return got;
    } catch (error) {
      return failLine(error, `${file.name} did not attach`);
    }
  };

  const slugOf = (context?: DoorContext): string | undefined => (context?.kind === "task" ? context.slug : undefined);

  // The pushed copy is the reactive one, so later writes go through it.
  const exchange = (text: string, to?: string): DoorExchange => {
    const made: DoorExchange = {
      id: crypto.randomUUID(),
      text,
      step: "working",
      receipts: [],
      ...(to ? { to } : {}),
      ...(project.value ? { project: project.value.key } : {}),
    };
    exchanges.value.push(made);
    return find(made.id) ?? made;
  };

  const tell = ({ key: to, text, slug }: { key: string; text: string; slug?: string }): Promise<Delivery> =>
    $fetch<Delivery>(`/api/sessions/${encodeURIComponent(to)}/message`, {
      body: { text, ...(slug ? { slug } : {}) },
      method: "POST",
    }).catch((): Delivery => ({ delivered: false, reason: "refused-by-inbox" }));

  const ask = async (sent: DoorSend, to: string): Promise<DoorExchange> => {
    const made = exchange(sent.text, to);
    await follow({ id: made.id, to });
    update(made.id, { isWaking: isOffline(sc.sessions.value, to) });
    const reply = await tell({ key: to, text: composed(sent), slug: slugOf(sent.context) });
    update(made.id, { isWaking: false });
    if (reply.delivered) return made;
    following.get(made.id)?.stop();
    return settle(made, { step: "failed", failure: `${chief.value} ${FAILED[reply.reason]}.` });
  };

  const runCommand = async ({ command, to, where = {} }: DoorRunCommandOptions): Promise<DoorExchange> => {
    const made = exchange(SlashCommand.line(command), to);
    update(made.id, { isWaking: !!to && isOffline(sc.sessions.value, to) });
    const ran = await prompt.run({ key: to, command, where });
    update(made.id, { isWaking: false });
    if (ran === "sent" || ran === "shown") return settle(made, { step: "answered" });
    if (ran === "docked")
      return settle(made, { step: "answered", answer: [{ text: `/${command.name} is open in the terminal below.` }] });
    const reached = SlashCommand.sidecarOf(prompt.commandsOf(to), command) ? "run" : `reach ${chief.value}`;
    return settle(made, { step: "failed", failure: `/${command.name} did not ${reached}.` });
  };

  const start = async (sent: DoorSend): Promise<DoorExchange> => {
    const made = exchange(sent.text);
    const slug = slugOf(sent.context);
    const at = made.project;
    const started = await $fetch<Started>("/api/assistant", {
      body: { text: composed(sent), ...(slug ? { slug } : {}), ...(at ? { project: at } : {}) },
      method: "POST",
    }).catch((): Started => ({ started: false, reason: "Sidecar could not reach its server." }));
    if (!started.started)
      return settle(made, { step: "failed", failure: failSentence(`${chief.value} did not start`, started.reason) });
    if (!started.key)
      return settle(made, {
        step: "answered",
        answer: [{ text: "Started. It lists in the tree once Claude Code registers it." }],
      });
    made.to = started.key;
    target.value = { kind: "assistant", key: started.key, ...(at ? { project: at } : {}) };
    void follow({ id: made.id, to: started.key, isTaken: true });
    return made;
  };

  // Its step says whether the words got through, failed with the reason in its failure, so a caller knows without reading the thread.
  const deliver = async (sent: DoorSend): Promise<DoorExchange | undefined> => {
    const text = sent.text.trim();
    if (!text) return undefined;
    const to = mode.value === "assistant" ? key.value : undefined;
    const command = SlashCommand.parse(text);
    if (command && (to || SlashCommand.sidecarOf([], command))) return runCommand({ command, to, where: sent.where });
    if (to) return ask({ ...sent, text }, to);
    return start({ ...sent, text });
  };

  // Only the door's own send takes its draft and attachments, so a prompt sent from elsewhere leaves them be.
  const send = async (sent: DoorSend): Promise<DoorExchange | undefined> => {
    if (!sent.text.trim()) return undefined;
    firstStatus.value = undefined;
    const files = attached.value;
    draft.value = "";
    attached.value = [];
    Attachments.release(files);
    return deliver({ ...sent, files });
  };

  const compose = (text: string): void => {
    draft.value = text;
    composeAsked.value += 1;
  };

  const clear = (): void => {
    const gone = new Set(thread.value.map((one) => one.id));
    for (const id of gone) following.get(id)?.stop();
    exchanges.value = exchanges.value.filter((one) => !gone.has(one.id));
  };

  return {
    assistant,
    assistants,
    attach,
    attached,
    chief,
    clear,
    compose,
    composeAsked,
    deliver,
    draft,
    firstStatus,
    hearChange,
    isOpen,
    key,
    mode,
    project,
    send,
    showFirstStatus,
    target,
    thread,
    undo,
  };
});

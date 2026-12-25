import { omit } from "es-toolkit";
import type { SessionCommand } from "~~/shared/types/command";
import type { Topics } from "~~/shared/types/events";
import type { ElementPick } from "~~/shared/types/pick";
import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { Delivery, DeliveryRefusal } from "~~/shared/types/conversation/status";
import type { ViewBox } from "~/types/frame";
import type { Attachment } from "~/utils/attachments";
import type { Draft, PromptBlock, PromptNote, PromptRemark } from "~/utils/composer";
import type { PickThreadRef } from "~~/shared/utils/pick-block";
import type { CommandCall } from "~~/shared/utils/command";

export interface PromptRemarking {
  /** The piece in the composer it was opened again from, which it stands over. */
  at?: ViewBox;
  id?: string;
  remark: PromptRemark;
  /** The bubble it is written under. */
  spot?: string;
}

export interface PromptAttach {
  id?: string;
  label: string;
  note?: PromptNote;
  pick?: ElementPick;
  text: string;
}

export interface PromptEdit {
  key: string;
  text: string;
  files: Attachment[];
  blocks: PromptBlock[];
}

export interface PromptMention {
  key: string;
  title: string;
}

export interface PromptSent {
  key: string;
  text: string;
  at: number;
  isQueued: boolean;
}

export interface PromptPick {
  model: string;
  at: number;
  isResent?: true;
}

export interface PromptLevel {
  level: string;
  at: number;
}

export interface PromptMove {
  mode: string;
  at: number;
}

export type PromptRun = "sent" | "docked" | "shown" | "failed";

interface Listed {
  at: number;
  list: SessionCommand[];
}

const COMMANDS_FRESH_MS = 60_000;

interface Outgoing {
  one: PromptSent;
  /** The newest reaction it carries, which its agent has read once it lands. */
  reactedTo?: number;
  went: Draft;
}

type Unanswered = "no-answer";

const FAILED: Record<DeliveryRefusal | Unanswered, string> = {
  "no-answer": "Sidecar did not answer, so your message did not go. Try again in a moment.",
  "no-live-session": "This conversation isn't running and didn't wake, so it never got the message.",
  "no-claude-code": `${CLAUDE_GONE}, so this conversation can't wake up and never got the message.`,
  "refused-by-inbox": "The conversation refused the message, try again in a moment.",
  "dropped-as-repeat":
    "Claude Code dropped it as a repeat of your last message, so change the words and send it again.",
  "mod-not-ready": "This conversation hasn't finished starting, so it never got the message. Try again in a moment.",
};

type PromptReply = { delivered: true } | { delivered: false; reason: DeliveryRefusal | Unanswered };

const isAnswered = (error: unknown): boolean => error instanceof Error && "response" in error && !!error.response;

const replyOf = (asked: Promise<Delivery>): Promise<PromptReply> =>
  asked.catch((error: unknown): PromptReply => ({
    delivered: false,
    reason: isAnswered(error) ? "refused-by-inbox" : "no-answer",
  }));

const nameOf = (text: string): string => shorten(text.split(/\s+/).filter(Boolean).slice(0, 4).join(" "), 28);

export interface PromptDeliverOptions {
  key: string;
  send: () => Promise<Delivery>;
  /** What the user wrote, which starts Chief of Staff where it has no conversation yet. */
  text?: string;
}

export interface PromptReplyOptions extends Pick<PromptRemark, "message" | "quote" | "source"> {
  key: string;
}

export interface PromptModelOptions {
  key: string;
  model: string;
}

export interface PromptLandOptions extends PromptModelOptions {
  isResent?: boolean;
}

export interface PromptSwitchOptions {
  key: string;
  mode: string;
  /** What switches to it, without the slash. */
  command: string;
}

export interface PromptCompose {
  project: string;
  said: string;
}

export interface PromptRunOptions {
  key?: string;
  command: CommandCall;
  where?: SpawnWhere;
}

export const $prompt = defineStore(() => {
  const sidecar = $sidecar();
  const chief = $chief();
  const comment = $comment();
  const toasts = $toasts();
  const stage = $face();
  const reaction = $reaction();
  const shell = $shell();
  const sidecarCommand = useSidecarCommand();
  const dock = $dock();
  const pickThreads = usePickThreads();
  const { run: sendMessage } = useAction(api.conversation.message);
  const { run: sendCommand } = useAction(api.command.run);
  const { run: readCommands } = useAction(api.command.list);
  const { run: sendModel } = useAction(api.model.pick);
  const { run: sendUsed } = useAction(api.command.used);
  const { run: sendStop } = useAction(api.conversation.stop);
  const busy = $busy();
  const commandScreen = $commandScreen();
  const commandForms = $commandForms();
  const drafts = ref<Partial<Record<string, Draft>>>({});
  const sent = ref<PromptSent[]>([]);
  const chosen = ref<Partial<Record<string, PromptPick>>>({});
  const holding = ref<Partial<Record<string, string>>>({});
  const leveled = ref<Partial<Record<string, PromptLevel>>>({});
  const moved = ref<Partial<Record<string, PromptMove>>>({});
  const listed = ref<Partial<Record<string, Listed>>>({});
  const remarking = ref<PromptRemarking>();
  const focusAsked = ref(0);
  const endAsked = ref(0);
  const isSending = ref(false);
  const wakingKey = ref<string>();
  const asking = new Map<string, Promise<SessionCommand[]>>();
  const outbox = new Map<string, Outgoing[]>();
  const isDraining = new Set<string>();
  const landing = new Map<string, Promise<void>>();

  const draftOf = (key: string): Draft => (drafts.value[key] ??= { text: "", files: [], blocks: [] });
  const key = computed(() => (chief.isHearing ? chief.talk : sidecar.sessionKey));
  const front = (): Draft | undefined => (key.value ? draftOf(key.value) : undefined);
  const held = computed(() => (key.value ? drafts.value[key.value] : undefined));
  const failures = ref<Record<string, string>>({});
  const failure = computed(() => (key.value ? failures.value[key.value] : undefined));
  // What failed in a conversation's composer says so on its line, and the line goes once the next try starts.
  const fail = (key: string, sentence: string): void => {
    failures.value = { ...failures.value, [key]: sentence };
  };
  const retry = (key: string): void => {
    failures.value = omit(failures.value, [key]);
  };
  const commandsOf = (at?: string): SessionCommand[] => listed.value[at ?? ""]?.list ?? [];
  const commands = computed(() => commandsOf(key.value));

  const text = computed({
    get: () => held.value?.text ?? "",
    set: (value: string) => {
      const draft = front();
      if (draft) draft.text = value;
    },
  });
  const files = computed(() => held.value?.files ?? []);
  const blocks = computed(() => held.value?.blocks ?? []);
  const picks = computed(() => blocks.value.flatMap((one) => (one.pick ? [one.pick] : [])));
  const isEmpty = computed(() => !held.value || PromptDrafts.isEmpty(held.value));
  const isBang = computed(() => !!held.value && !!PromptDrafts.bangOf(held.value));
  const isReading = (at: string): boolean =>
    wakingKey.value !== at &&
    sent.value.some((one) => one.key === at && !one.isQueued && !SlashCommand.parse(one.text));
  const isInFlight = (key: string): boolean => !!busy.keys[key]?.doing;

  const focus = (): void => {
    stage.reveal();
    focusAsked.value += 1;
  };

  const mention = ({ key, title }: PromptMention): void => {
    const draft = front();
    if (!draft) return;
    const gap = draft.text && !/\s$/.test(draft.text) ? " " : "";
    draft.text = `${draft.text}${gap}@${title} (${key}) `;
    focus();
  };

  const attach = ({ id = crypto.randomUUID(), label, note, pick: element, text: body }: PromptAttach): void => {
    const draft = front();
    if (!draft) return;
    draft.blocks = [...draft.blocks.filter((one) => one.id !== id), { id, label, note, pick: element, text: body }];
    focusAsked.value += 1;
  };

  const remark = (next: PromptRemarking): void => {
    remarking.value = next;
  };

  const reopen = (id: string, at: ViewBox): void => {
    const kept = blocks.value.find((one) => one.id === id)?.remark;
    if (kept) remarking.value = { at, id, remark: kept };
  };

  const keepRemark = (note: string): void => {
    const open = remarking.value;
    const draft = front();
    remarking.value = undefined;
    if (!open || !draft) return;
    const kept = { ...open.remark, note: note.trim() };
    const block: PromptBlock = {
      id: open.id ?? crypto.randomUUID(),
      label: nameOf(kept.note || kept.quote),
      remark: kept,
      text: kept.quote,
    };
    draft.blocks = draft.blocks.some((one) => one.id === block.id)
      ? draft.blocks.map((one) => (one.id === block.id ? block : one))
      : [...draft.blocks, block];
    focusAsked.value += 1;
  };

  const reply = ({ key: at, message, quote, source }: PromptReplyOptions): void => {
    if (key.value !== at) chief.dismiss();
    const draft = draftOf(at);
    const block: PromptBlock = {
      id: crypto.randomUUID(),
      isReply: true,
      label: quote,
      remark: { message, note: "", quote, source },
      text: quote,
    };
    draft.blocks = [block, ...draft.blocks.filter((one) => !one.isReply)];
    focus();
  };

  const dropRemark = (): void => {
    remarking.value = undefined;
  };

  const picture = (id: string, coming: Promise<string | undefined>): void => {
    const land = async (): Promise<void> => {
      const path = await coming.catch(() => undefined);
      landing.delete(id);
      const block = Object.values(drafts.value)
        .flatMap((one) => one?.blocks ?? [])
        .find((one) => one.id === id);
      if (block?.pick && path) block.pick = { ...block.pick, picture: path };
    };
    landing.set(id, land());
  };

  const edit = ({ key, text: said, files: pictures, blocks: picked }: PromptEdit): void => {
    const draft = draftOf(key);
    draft.text = [said, draft.text].filter((one) => one.trim()).join("\n\n");
    draft.files = [...pictures, ...draft.files];
    draft.blocks = [...picked, ...draft.blocks];
    endAsked.value += 1;
    focus();
  };

  let uploads: Promise<void> = Promise.resolve();

  // Uploads run side by side, and each lands after the one dropped before it, so the pieces keep the drop's order.
  const upload = (file: File): Promise<void> => {
    const draft = front();
    const at = key.value;
    if (at) retry(at);
    const asked = Attachments.upload(file).catch((error: unknown) => {
      if (at) fail(at, failLine(error, `${file.name} did not attach`));
      return undefined;
    });
    const before = uploads;
    const land = async (): Promise<void> => {
      await before;
      const got = await asked;
      if (got) draft?.files.push(got);
    };
    uploads = land();
    return uploads;
  };

  const unattach = (id: string): void => {
    const draft = front();
    if (!draft) return;
    Attachments.release(draft.files.filter((one) => one.path === id));
    draft.blocks = draft.blocks.filter((one) => one.id !== id);
    draft.files = draft.files.filter((one) => one.path !== id);
  };

  // What was sent before Chief of Staff had a conversation moves to the one it starts.
  const startChief = async (at: string, text: string): Promise<boolean> => {
    retry(at);
    wakingKey.value = at;
    const reply = await chief.start(text);
    wakingKey.value = undefined;
    if (!reply.started) fail(at, failSentence("Chief of Staff did not start", reply.reason));
    else if (reply.key) {
      const to = reply.key;
      sent.value = sent.value.map((one) => (one.key === at ? { ...one, key: to } : one));
    }
    return reply.started;
  };

  const deliver = async ({ key, send: asks, text: said = "" }: PromptDeliverOptions): Promise<boolean> => {
    if (chief.isUnsaid(key)) return startChief(key, said);
    retry(key);
    wakingKey.value = isOffline(sidecar.sessions, key) ? key : undefined;
    const reply = await replyOf(asks());
    wakingKey.value = undefined;
    if (!reply.delivered) fail(key, FAILED[reply.reason]);
    return reply.delivered;
  };

  const loadCommands = (key: string): Promise<SessionCommand[]> => {
    if (chief.isUnsaid(key)) return Promise.resolve([]);
    const kept = listed.value[key];
    if (kept && Date.now() - kept.at < COMMANDS_FRESH_MS) return Promise.resolve(kept.list);
    const ask = async (): Promise<SessionCommand[]> => {
      const fetched = await readCommands(key).catch((): SessionCommand[] => []);
      asking.delete(key);
      const list = fetched.length ? fetched : (kept?.list ?? []);
      listed.value = { ...listed.value, [key]: { at: fetched.length ? Date.now() : 0, list } };
      return list;
    };
    const pending = asking.get(key) ?? ask();
    asking.set(key, pending);
    return pending;
  };

  const heard = ({ key: changed }: Topics["commands.changed"]): void => {
    const stale = Object.entries(listed.value).flatMap(([at, kept]) =>
      kept && (!changed || at === changed) ? [[at, { ...kept, at: 0 }] as const] : [],
    );
    listed.value = { ...listed.value, ...Object.fromEntries(stale) };
    const shown = changed ?? key.value;
    if (shown && listed.value[shown]) void loadCommands(shown);
  };

  // The / list offers first what was typed or picked last, and a button that runs a command says nothing about it.
  const used = ({ name }: CommandCall): void => void sendUsed(name).catch(() => undefined);

  const dockIn = async (key: string, command: CommandCall): Promise<PromptRun> => {
    retry(key);
    try {
      await dock.attach(key, SlashCommand.line(command));
    } catch (error) {
      fail(
        key,
        withNextStep(
          failReason(error) ?? `/${command.name} did not open in the terminal`,
          "Open the terminal and type it there.",
        ),
      );
      return "failed";
    }
    return "docked";
  };

  const run = async ({ key, command, where = {} }: PromptRunOptions): Promise<PromptRun> => {
    const claude = key ? await loadCommands(key) : [];
    const ours = SlashCommand.sidecarOf(claude, command);
    if (ours) {
      const ran = await sidecarCommand.run(ours, where);
      if (key && sidecarCommand.failure.value) fail(key, sidecarCommand.failure.value);
      return ran;
    }
    const known = claude.find((one) => one.name === command.name || one.aliases?.includes(command.name));
    const form = commandForms.of(command);
    if (form && (!known || SlashCommand.isEngines(known))) return form(key);
    if (!key || chief.isUnsaid(key)) return "failed";
    if (known && SlashCommand.needsTerminal(known)) return dockIn(key, command);
    if (!(await deliver({ key, send: () => sendCommand(key, command) }))) return "failed";
    commandScreen.expect(key, command.name);
    if (command.name === "effort" && SessionModels.effortOf(command.args))
      leveled.value = { ...leveled.value, [key]: { level: command.args, at: Date.now() } };
    return "sent";
  };

  const say = async (key: string, text: string): Promise<void> => {
    if (await deliver({ key, send: () => sendMessage(key, { text }), text }))
      sent.value = [...sent.value, { key, text, at: Date.now(), isQueued: isInFlight(key) }];
  };

  const switchMode = async ({ key, mode, command }: PromptSwitchOptions): Promise<void> => {
    const call = { name: command, args: "" };
    if ((await run({ key, command: call })) !== "sent") return;
    const at = Date.now();
    sent.value = [...sent.value, { key, text: SlashCommand.line(call), at, isQueued: isInFlight(key) }];
    moved.value = { ...moved.value, [key]: { mode, at } };
  };

  const bounce = (key: string): void => {
    const failed = outbox.get(key) ?? [];
    outbox.delete(key);
    sent.value = sent.value.filter((one) => one.key !== key || !failed.some((other) => other.one.at === one.at));
    const now = draftOf(key);
    drafts.value = {
      ...drafts.value,
      [key]: {
        text: [...failed.map(({ went }) => went.text), now.text].filter(Boolean).join("\n"),
        files: [...failed.flatMap(({ went }) => went.files), ...now.files],
        blocks: [...failed.flatMap(({ went }) => went.blocks), ...now.blocks],
      },
    };
  };

  // Called from a team's place or over its rules, Chief of Staff is told which one, so "why is this late" needs no name.
  const aboutOf = (at: string): { slug?: string } => {
    if (at !== chief.talk) return {};
    const { rules } = $cover();
    const front = sidecar.sessionKey === at ? undefined : sidecar.sessionKey;
    if (!rules && !front) return {};
    const tree = useOrgTree().value;
    const slug = rules
      ? RulePlaces.of(tree, rules.address).slug
      : ($task().slug ?? SpawnPlace.of(tree, front ?? "").slug);
    return slug ? { slug } : {};
  };

  const drain = async (key: string): Promise<void> => {
    if (isDraining.has(key)) return;
    isDraining.add(key);
    for (let next = outbox.get(key)?.[0]; next; next = outbox.get(key)?.[0]) {
      const { one, reactedTo } = next;
      const body = { text: one.text, ...aboutOf(key), ...filled({ reactedTo }) };
      if (!(await deliver({ key, send: () => sendMessage(key, body), text: one.text }))) {
        reaction.dropped(key);
        bounce(key);
        break;
      }
      Attachments.release(next.went.files);
      outbox.set(key, (outbox.get(key) ?? []).slice(1));
    }
    isDraining.delete(key);
  };

  const enqueue = (key: string, going: Outgoing): void => {
    sent.value = [...sent.value, going.one];
    outbox.set(key, [...(outbox.get(key) ?? []), going]);
    void drain(key);
  };

  /** Sends the reactions its agent has not read as a message of their own, which is how one answers a question. */
  const nod = (key: string): void => {
    const { notes, to } = reaction.take(key);
    if (!notes.length) return;
    const one = { key, text: QuoteNotes.textOf(notes), at: Date.now(), isQueued: isInFlight(key) };
    enqueue(key, { one, reactedTo: to, went: { text: "", files: [], blocks: [] } });
  };

  const sendTo = async (key: string, where: SpawnWhere): Promise<void> => {
    const draft = draftOf(key);
    if (isEmpty.value || isSending.value) return;
    const bang = PromptDrafts.bangOf(draft);
    const words = draft.text.trim();
    const saved = new Map<string, PickThreadRef>(
      draft.blocks.flatMap((one) => (one.thread ? [[one.id, one.thread]] : [])),
    );
    const isTalk = !bang && !SlashCommand.parse(words);
    if (isTalk) {
      isSending.value = true;
      await Promise.all(landing.values());
      const fresh = await pickThreads.save({ anchors: PromptDrafts.anchorsOf(draft.blocks), words });
      isSending.value = false;
      for (const one of draft.blocks) {
        const thread = fresh.get(one.id);
        if (!thread) continue;
        one.thread = thread;
        saved.set(one.id, thread);
      }
    }
    const { notes, to } = isTalk ? reaction.take(key) : { notes: [] };
    const said = PromptDrafts.wordsOf(draft, { reactions: notes, threads: saved });
    const went: Draft = { text: draft.text, files: [...draft.files], blocks: [...draft.blocks] };
    const clear = (): void => {
      drafts.value = { ...drafts.value, [key]: PromptDrafts.leftAfter(draft, went) };
    };
    if (bang) {
      isSending.value = true;
      retry(key);
      const failure = await shell.run({ key, command: bang });
      isSending.value = false;
      if (failure) fail(key, withNextStep(failure, "Send it again once the conversation is awake."));
      else clear();
      return;
    }
    const command = SlashCommand.parse(said);
    if (!command) {
      enqueue(key, { one: { key, text: said, at: Date.now(), isQueued: isInFlight(key) }, reactedTo: to, went });
      comment.disarm();
      clear();
      return;
    }
    isSending.value = true;
    const ran = await run({ key, command, where });
    isSending.value = false;
    if (ran === "failed") return;
    used(command);
    if (ran === "sent")
      sent.value = [
        ...sent.value,
        { key, text: SlashCommand.line(command), at: Date.now(), isQueued: isInFlight(key) },
      ];
    Attachments.release(went.files);
    clear();
  };

  const send = async (where: SpawnWhere = {}): Promise<void> => {
    if (key.value) await sendTo(key.value, where);
  };

  /** Calls Chief of Staff with words already in the prompt, for the changes only it can make. */
  const compose = ({ project, said }: PromptCompose): void => {
    $frontProject().pick(project);
    chief.call();
    draftOf(chief.talk).text = said;
    endAsked.value += 1;
  };

  watch(
    key,
    (at) => {
      remarking.value = undefined;
      if (at) void loadCommands(at);
    },
    { immediate: true },
  );

  const landed = (one: PromptSent): void => {
    sent.value = sent.value.filter((other) => other !== one);
  };

  const stop = async (): Promise<void> => {
    const at = key.value;
    if (!at) return;
    retry(at);
    const reply = await replyOf(sendStop(at));
    if (!reply.delivered) fail(at, FAILED[reply.reason]);
  };

  const land = async ({ key, model, isResent = false }: PromptLandOptions): Promise<boolean> => {
    const reply = await replyOf(sendModel(key, model));
    if (!reply.delivered) {
      toasts.show(
        withNextStep(FAILED[reply.reason], "Pick the model again once the conversation is running."),
        "destructive",
      );
      return false;
    }
    commandScreen.expect(key, "model");
    chosen.value = { ...chosen.value, [key]: { model, at: Date.now(), ...(isResent ? { isResent: true } : {}) } };
    return true;
  };

  const resend = async (key: string): Promise<void> => {
    const pick = chosen.value[key];
    if (!pick || pick.isResent) return;
    chosen.value = { ...chosen.value, [key]: { ...pick, isResent: true } };
    await land({ key, model: pick.model, isResent: true });
  };

  const pick = async ({ key, model }: PromptModelOptions): Promise<boolean> => {
    if (!busy.keys[key]?.doing) return land({ key, model });
    holding.value = { ...holding.value, [key]: model };
    return true;
  };

  watch(
    () => Object.keys(holding.value).filter((key) => !busy.keys[key]?.doing),
    (keys) => {
      for (const key of keys) {
        const model = holding.value[key];
        holding.value = omit(holding.value, [key]);
        if (model) void land({ key, model });
      }
    },
  );

  return {
    attach,
    blocks,
    chosen,
    edit,
    fail,
    failure,
    retry,
    picks,
    commands,
    compose,
    holding,
    commandsOf,
    dropRemark,
    files,
    focus,
    focusAsked,
    endAsked,
    heard,
    isBang,
    isEmpty,
    isReading,
    isSending,
    keepRemark,
    key,
    landed,
    leveled,
    load: loadCommands,
    mention,
    moved,
    nod,
    pick,
    picture,
    remark,
    remarking,
    reopen,
    reply,
    resend,
    run,
    say,
    send,
    sent,
    stop,
    switchMode,
    text,
    unattach,
    upload,
    used,
    wakingKey,
  };
});

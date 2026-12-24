import type { SessionCommand } from "~~/shared/types/command";
import type { Topics } from "~~/shared/types/events";
import type { ElementPick, PickAnchor } from "~~/shared/types/pick";
import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { Delivery, DeliveryRefusal } from "~~/shared/types/conversation/status";
import type { ViewBox } from "~/types/frame";
import type { Attachment } from "~/utils/attachments";
import type { PickThreadRef } from "~~/shared/utils/pick-block";
import type { CommandCall } from "~~/shared/utils/command";

/** Where a note sits on its surface, which the gutters and the lines of a diff or file draw while it waits. */
export interface PromptNote {
  anchor?: PickAnchor;
  block?: string;
  canEdit?: boolean;
  file?: string;
  mark?: string;
  path?: string;
  quote?: string;
  source?: string;
  top?: number;
}

/** A note on a passage of a message, the user's or an agent's, which goes as the passage quoted with the note under it. */
export interface PromptRemark {
  message: string;
  note: string;
  quote: string;
  source: string;
}

export interface PromptBlock {
  id: string;
  label: string;
  note?: PromptNote;
  pick?: ElementPick;
  remark?: PromptRemark;
  text: string;
  thread?: PickThreadRef;
}

export interface PromptRemarking {
  at: ViewBox;
  id?: string;
  remark: PromptRemark;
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

interface Draft {
  text: string;
  files: Attachment[];
  blocks: PromptBlock[];
}

interface Outgoing {
  one: PromptSent;
  went: Draft;
}

// A send can take seconds, so what he typed or attached while it was on its way stays and only what went is gone.
const leftAfter = (now: Draft, went: Draft): Draft => ({
  text: now.text.startsWith(went.text) ? now.text.slice(went.text.length).trimStart() : now.text,
  files: now.files.filter((one) => !went.files.includes(one)),
  blocks: now.blocks.filter((one) => !went.blocks.includes(one)),
});

type Unanswered = "no-answer";

const FAILED: Record<DeliveryRefusal | Unanswered, string> = {
  "no-answer": "Sidecar did not answer, so your message did not go. Try again in a moment.",
  "no-live-session": "This conversation isn't running and didn't wake, so it never got the message.",
  "refused-by-inbox": "The conversation refused the message, try again in a moment.",
  "dropped-as-repeat":
    "Claude Code dropped it as a repeat of your last message, so change the words and send it again.",
  "mod-not-ready": "This conversation hasn't finished starting, so it never got the message. Try again in a moment.",
};

export interface PromptPostOptions {
  key: string;
  path: string;
  body?: Record<string, string>;
}

type PromptReply = { delivered: true } | { delivered: false; reason: DeliveryRefusal | Unanswered };

const isAnswered = (error: unknown): boolean => error instanceof Error && "response" in error && !!error.response;

const post = ({ key, path, body }: PromptPostOptions): Promise<PromptReply> =>
  $fetch<Delivery>(`/api/sessions/${encodeURIComponent(key)}/${path}`, { body, method: "POST" }).catch(
    (error: unknown): PromptReply => ({
      delivered: false,
      reason: isAnswered(error) ? "refused-by-inbox" : "no-answer",
    }),
  );

const quoteOf = (one: PromptBlock, thread?: PickThreadRef): string =>
  [
    `${one.label}:\n\n\`\`\`\n${one.text}\n\`\`\``,
    ...(thread ? [`Saved as note ${thread.n} on ${thread.slug}`] : []),
  ].join("\n");

const wordsOf = ({ text, files, blocks }: Draft, threads: Map<string, PickThreadRef> = new Map()): string => {
  const picks = blocks.flatMap((one) => (one.pick ? [one.pick] : []));
  return AttachedFiles.append(
    [
      PickBlock.of(picks, threads),
      QuoteNotes.textOf(
        blocks.flatMap((one) => (one.remark ? [one.remark] : [])),
        text.trim(),
      ),
      ...blocks.filter((one) => !one.pick && !one.remark).map((one) => quoteOf(one, threads.get(one.id))),
    ]
      .filter(Boolean)
      .join("\n\n"),
    [...files.map((one) => one.path), ...picks.flatMap((one) => one.picture ?? [])],
  );
};

const anchorsOf = (blocks: PromptBlock[]): Map<string, PickAnchor> =>
  new Map(
    blocks.flatMap((one) => {
      const anchor = one.pick?.anchor ?? one.note?.anchor;
      return anchor && !one.thread ? [[one.id, anchor] as const] : [];
    }),
  );

const nameOf = (text: string): string => shorten(text.split(/\s+/).filter(Boolean).slice(0, 4).join(" "), 28);

const bangOf = ({ text, files, blocks }: Draft): string | undefined =>
  files.length || blocks.length ? undefined : ShellBlock.bangOf(text);

export interface PromptDeliverOptions {
  key: string;
  path: "message" | "command";
  body: Record<string, string>;
}

export interface PromptLandOptions {
  key: string;
  model: string;
  isResent?: boolean;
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
  const sc = useSidecar();
  const chief = $chief();
  const chrome = useChrome();
  const stage = $face();
  const shell = $shell();
  const sidecar = useSidecarCommand();
  const dock = $dock();
  const pickThreads = usePickThreads();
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
  const key = computed(() => (chief.isHearing ? chief.talk : sc.sessionKey.value));
  const front = (): Draft | undefined => (key.value ? draftOf(key.value) : undefined);
  const held = computed(() => (key.value ? drafts.value[key.value] : undefined));
  const failures = ref<Record<string, string>>({});
  const failure = computed(() => (key.value ? failures.value[key.value] : undefined));
  // What failed in a conversation's composer says so on its line, and the line goes once the next try starts.
  const fail = (key: string, sentence: string): void => {
    failures.value = { ...failures.value, [key]: sentence };
  };
  const retry = (key: string): void => {
    failures.value = Object.fromEntries(Object.entries(failures.value).filter(([other]) => other !== key));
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
  const isEmpty = computed(() => !text.value.trim() && !files.value.length && !blocks.value.length);
  const isBang = computed(() => !!held.value && !!bangOf(held.value));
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

  const deliver = async ({ key, path, body }: PromptDeliverOptions): Promise<boolean> => {
    if (chief.isUnsaid(key)) return startChief(key, body.text ?? "");
    retry(key);
    wakingKey.value = isOffline(sc.sessions.value, key) ? key : undefined;
    const reply = await post({ key, path, body });
    wakingKey.value = undefined;
    if (!reply.delivered) fail(key, FAILED[reply.reason]);
    return reply.delivered;
  };

  const loadCommands = (key: string): Promise<SessionCommand[]> => {
    if (chief.isUnsaid(key)) return Promise.resolve([]);
    const kept = listed.value[key];
    if (kept && Date.now() - kept.at < COMMANDS_FRESH_MS) return Promise.resolve(kept.list);
    const ask = async (): Promise<SessionCommand[]> => {
      const fetched = await $fetch<SessionCommand[]>(`/api/sessions/${encodeURIComponent(key)}/commands`).catch(
        (): SessionCommand[] => [],
      );
      asking.delete(key);
      const list = fetched.length ? fetched : (kept?.list ?? []);
      listed.value = { ...listed.value, [key]: { at: fetched.length ? Date.now() : 0, list } };
      return list;
    };
    const pending = asking.get(key) ?? ask();
    asking.set(key, pending);
    return pending;
  };

  const heard = ({ key }: Topics["commands.changed"]): void => {
    const kept = listed.value[key];
    if (!kept) return;
    listed.value = { ...listed.value, [key]: { ...kept, at: 0 } };
    void loadCommands(key);
  };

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
      const ran = await sidecar.run(ours, where);
      if (key && sidecar.failure.value) fail(key, sidecar.failure.value);
      return ran;
    }
    const known = claude.find((one) => one.name === command.name || one.aliases?.includes(command.name));
    const form = commandForms.of(command);
    if (form && (!known || SlashCommand.isEngines(known))) return form(key);
    if (!key || chief.isUnsaid(key)) return "failed";
    if (known && SlashCommand.needsTerminal(known)) return dockIn(key, command);
    if (!(await deliver({ key, path: "command", body: { ...command } }))) return "failed";
    commandScreen.expect(key, command.name);
    if (command.name === "effort" && SessionModels.effortOf(command.args))
      leveled.value = { ...leveled.value, [key]: { level: command.args, at: Date.now() } };
    return "sent";
  };

  const say = async (key: string, text: string): Promise<void> => {
    if (await deliver({ key, path: "message", body: { text } }))
      sent.value = [...sent.value, { key, text, at: Date.now(), isQueued: isInFlight(key) }];
  };

  const switchMode = async ({ id, command }: { id: string; command: string }): Promise<void> => {
    const key = sc.sessionKey.value;
    const call = { name: command, args: "" };
    if (!key || (await run({ key, command: call })) !== "sent") return;
    const at = Date.now();
    sent.value = [...sent.value, { key, text: SlashCommand.line(call), at, isQueued: isInFlight(key) }];
    moved.value = { ...moved.value, [key]: { mode: id, at } };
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
    const front = sc.sessionKey.value === at ? undefined : sc.sessionKey.value;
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
      if (!(await deliver({ key, path: "message", body: { text: next.one.text, ...aboutOf(key) } }))) {
        bounce(key);
        break;
      }
      Attachments.release(next.went.files);
      outbox.set(key, (outbox.get(key) ?? []).slice(1));
    }
    isDraining.delete(key);
  };

  const enqueue = (key: string, { one, went }: Outgoing): void => {
    sent.value = [...sent.value, one];
    outbox.set(key, [...(outbox.get(key) ?? []), { one, went }]);
    void drain(key);
  };

  const sendTo = async (key: string, where: SpawnWhere): Promise<void> => {
    const draft = draftOf(key);
    if (isEmpty.value || isSending.value) return;
    const bang = bangOf(draft);
    const words = draft.text.trim();
    const saved = new Map<string, PickThreadRef>(
      draft.blocks.flatMap((one) => (one.thread ? [[one.id, one.thread]] : [])),
    );
    if (!bang && !SlashCommand.parse(words)) {
      isSending.value = true;
      await Promise.all(landing.values());
      const fresh = await pickThreads.save({ anchors: anchorsOf(draft.blocks), words });
      isSending.value = false;
      for (const one of draft.blocks) {
        const thread = fresh.get(one.id);
        if (!thread) continue;
        one.thread = thread;
        saved.set(one.id, thread);
      }
    }
    const said = wordsOf(draft, saved);
    const went: Draft = { text: draft.text, files: [...draft.files], blocks: [...draft.blocks] };
    const clear = (): void => {
      drafts.value = { ...drafts.value, [key]: leftAfter(draft, went) };
    };
    if (bang) {
      isSending.value = true;
      retry(key);
      const failure = await shell.run({ key, command: bang });
      isSending.value = false;
      if (failure) fail(key, withNextStep(failure, "Send it again once the conversation is online."));
      else clear();
      return;
    }
    const command = SlashCommand.parse(said);
    if (!command) {
      enqueue(key, { one: { key, text: said, at: Date.now(), isQueued: isInFlight(key) }, went });
      chrome.comment.disarm();
      clear();
      return;
    }
    isSending.value = true;
    const ran = await run({ key, command, where });
    isSending.value = false;
    if (ran === "failed") return;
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
    const reply = await post({ key: at, path: "stop" });
    if (!reply.delivered) fail(at, FAILED[reply.reason]);
  };

  const land = async ({ key, model, isResent = false }: PromptLandOptions): Promise<boolean> => {
    const reply = await post({ key, path: "model", body: { model } });
    if (!reply.delivered) {
      chrome.toast(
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
    if (pick && !pick.isResent) await land({ key, model: pick.model, isResent: true });
  };

  const pick = async (model: string): Promise<boolean> => {
    const key = sc.sessionKey.value;
    if (!key) return false;
    if (!busy.keys[key]?.doing) return land({ key, model });
    holding.value = { ...holding.value, [key]: model };
    return true;
  };

  watch(
    () => Object.keys(holding.value).filter((key) => !busy.keys[key]?.doing),
    (keys) => {
      for (const key of keys) {
        const model = holding.value[key];
        holding.value = Object.fromEntries(Object.entries(holding.value).filter(([other]) => other !== key));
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
    pick,
    picture,
    remark,
    remarking,
    reopen,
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
    wakingKey,
  };
});

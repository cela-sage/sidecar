import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { CommandCall } from "~~/shared/utils/command";
import type { Draft } from "~/utils/composer";
import type { PromptSent } from "./delivery";
import { $delivery } from "./delivery.ts";
import { $draft } from "./draft.ts";

interface Outgoing {
  one: PromptSent;
  /** The newest reaction it carries, which its agent has read once it lands. */
  reactedTo?: number;
  went: Draft;
}

interface CommandGoing {
  key: string;
  command: CommandCall;
  went: Draft;
  where: SpawnWhere;
}

export interface PromptCompose {
  project: string;
  said: string;
}

/** Sending what the draft holds: a message, a command or a shell line. */
export const $prompt = defineStore(() => {
  const sidecar = $sidecar();
  const chief = $chief();
  const comment = $comment();
  const { list } = $command();
  const delivery = $delivery();
  const draft = $draft();
  const reaction = $reaction();
  const shell = $shell();
  const pickThreads = usePickThreads();
  const outbox = new Map<string, Outgoing[]>();
  const isDraining = new Set<string>();

  // Called from a team's place or over its rules, Chief of Staff is told which one, so "why is this late" needs no name.
  const aboutOf = (at: string): string | undefined => {
    if (at !== chief.talk) return undefined;
    const { rules } = $cover();
    const front = sidecar.sessionKey === at ? undefined : sidecar.sessionKey;
    if (!rules && !front) return undefined;
    const tree = useOrgTree().value;
    if (rules) return RulePlaces.of(tree, rules.address).slug;
    return $task().slug ?? SpawnPlace.of(tree, front ?? "").slug;
  };

  const bounce = (key: string): void => {
    const failed = outbox.get(key) ?? [];
    outbox.delete(key);
    reaction.dropped(key);
    delivery.drop(...failed.map(({ one }) => one));
    draft.putBack(
      key,
      failed.map(({ went }) => went),
    );
  };

  const drain = async (key: string): Promise<void> => {
    if (isDraining.has(key)) return;
    isDraining.add(key);
    for (let next = outbox.get(key)?.[0]; next; next = outbox.get(key)?.[0]) {
      const { one, reactedTo, went } = next;
      if (await delivery.message(key, { text: one.text, ...filled({ reactedTo, slug: aboutOf(key) }) })) {
        Attachments.release(went.files);
        outbox.set(key, (outbox.get(key) ?? []).slice(1));
      } else bounce(key);
    }
    isDraining.delete(key);
  };

  const enqueue = (key: string, { text, ...going }: Omit<Outgoing, "one"> & { text: string }): void => {
    outbox.set(key, [...(outbox.get(key) ?? []), { ...going, one: delivery.note(key, text) }]);
    void drain(key);
  };

  /** Sends the reactions its agent has not read as a message of their own, which is how one answers a question. */
  const nod = (key: string): void => {
    const { notes, to } = reaction.take(key);
    if (notes.length)
      enqueue(key, { reactedTo: to, text: QuoteNotes.textOf(notes), went: { text: "", files: [], blocks: [] } });
  };

  // A pick or a note on a page is kept as a thread there before it goes, so its agent can answer it in place.
  const keepThreads = async ({ blocks, text }: Draft): Promise<void> => {
    await draft.picturesLanded();
    const kept = await pickThreads.save({ anchors: PromptDrafts.anchorsOf(blocks), words: text.trim() });
    for (const one of blocks) one.thread ??= kept.get(one.id);
  };

  const sendMessage = async (key: string): Promise<void> => {
    await keepThreads(draft.of(key));
    const { notes, to } = reaction.take(key);
    const went = { ...draft.of(key) };
    enqueue(key, { reactedTo: to, text: PromptDrafts.wordsOf(went, notes), went });
    comment.disarm();
    draft.clear(key, went);
  };

  const sendShell = async (key: string, command: string): Promise<void> => {
    const went = { ...draft.of(key) };
    draft.retry(key);
    const failure = await shell.run({ key, command });
    if (failure) draft.fail(key, withNextStep(failure, "Send it again once the conversation is awake."));
    else draft.clear(key, went);
  };

  const sendCommand = async ({ key, command, went, where }: CommandGoing): Promise<void> => {
    const ran = await list.run({ key, command, where });
    if (ran === "failed") return;
    list.used(command);
    if (ran === "sent") delivery.note(key, SlashCommand.line(command));
    Attachments.release(went.files);
    draft.clear(key, went);
  };

  const { isPending: isSending, run: sendTo } = useAction(async (key: string, where: SpawnWhere): Promise<void> => {
    const went = { ...draft.of(key) };
    const bang = PromptDrafts.bangOf(went);
    if (bang) return sendShell(key, bang);
    const command = SlashCommand.parse(went.text.trim()) && SlashCommand.parse(PromptDrafts.wordsOf(went));
    return command ? sendCommand({ key, command, went, where }) : sendMessage(key);
  });

  const send = async (where: SpawnWhere = {}): Promise<void> => {
    if (draft.key && !draft.isEmpty && !isSending.value) await sendTo(draft.key, where);
  };

  /** Calls Chief of Staff with words already in the prompt, for the changes only it can make. */
  const compose = ({ project, said }: PromptCompose): void => {
    $frontProject().pick(project);
    chief.call();
    draft.write(chief.talk, said);
  };

  return { compose, isSending, nod, send };
});

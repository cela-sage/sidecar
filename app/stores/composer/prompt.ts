import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { CommandCall } from "~~/shared/utils/command";
import type { Draft } from "~/utils/composer";
import type { PromptSent } from "./delivery";
import { $delivery } from "./delivery.ts";
import { $draft } from "./draft.ts";

interface Outgoing {
  one: PromptSent;
  went: Draft;
}

interface CommandGoing {
  key: string;
  command: CommandCall;
  went: Draft;
  where: SpawnWhere;
}

export interface PromptCompose {
  /** Whose lead hears it, and Chief of Staff where none is named. */
  project?: string;
  said: string;
}

/** Sending what the draft holds: a message, a command or a shell line. */
export const $prompt = defineStore(() => {
  const sidecar = $sidecar();
  const chief = $chief();
  const { lead: projectLead } = $project();
  const comment = $comment();
  const { list } = $command();
  const delivery = $delivery();
  const draft = $draft();
  const shell = $shell();
  const pickThreads = usePickThreads();
  const outbox = new Map<string, Outgoing[]>();
  const isDraining = new Set<string>();

  // Asked from a team's place or over its rules, Chief of Staff and the Project Lead are told which one, so "why is this late" needs no name.
  const aboutOf = (at: string): string | undefined => {
    if (at !== chief.talk && at !== projectLead.talk) return undefined;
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
      const { one, went } = next;
      if (await delivery.message(key, { text: one.text, ...filled({ slug: aboutOf(key) }) })) {
        Attachments.release(went.files);
        outbox.set(key, (outbox.get(key) ?? []).slice(1));
      } else bounce(key);
    }
    isDraining.delete(key);
  };

  const enqueue = (key: string, went: Draft): void => {
    outbox.set(key, [...(outbox.get(key) ?? []), { one: delivery.note(key, PromptDrafts.wordsOf(went)), went }]);
    void drain(key);
  };

  // A pick or a note on a page is kept as a thread there before it goes, so its agent can answer it in place.
  const keepThreads = async ({ blocks, text }: Draft): Promise<void> => {
    await draft.picturesLanded();
    const kept = await pickThreads.save({ anchors: PromptDrafts.anchorsOf(blocks), words: text.trim() });
    for (const one of blocks) one.thread ??= kept.get(one.id);
  };

  const sendMessage = async (key: string): Promise<void> => {
    await keepThreads(draft.of(key));
    const went = { ...draft.of(key) };
    enqueue(key, went);
    comment.disarm();
    draft.clear(key, went);
  };

  const sendShell = async (key: string, command: string): Promise<void> => {
    const went = { ...draft.of(key) };
    draft.retry(key);
    const failure = await shell.run({ key, command });
    if (failure) draft.fail(key, failure);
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

  /** Puts words in the prompt of whoever makes that change, which the user then sends. */
  const compose = ({ project, said }: PromptCompose): void => {
    if (project) {
      $frontProject().pick(project);
      projectLead.open();
    } else chief.call();
    draft.write(project ? projectLead.talk : chief.talk, said);
  };

  return { compose, isSending, send };
});

import type { Delivery } from "~~/shared/types/conversation/status";
import { $draft } from "./draft.ts";

export interface PromptSent {
  key: string;
  text: string;
  at: number;
  isQueued: boolean;
}

export interface DeliverOptions {
  key: string;
  send: () => Promise<Delivery>;
  /** What the user wrote, which starts the Project Lead where it has no conversation yet. */
  text?: string;
}

export interface MessageBody {
  slug?: string;
  text: string;
}

/** What went to each conversation, until its chat shows it. */
export const $delivery = defineStore(() => {
  const sidecar = $sidecar();
  const lasting = [$chief(), $project().lead];
  const { busy } = $conversation();
  const draft = $draft();
  const { run: sendMessage } = useAction(api.conversation.message);
  const { run: sendStop } = useAction(api.conversation.stop);
  const sent = shallowRef<PromptSent[]>([]);
  const wakingKey = ref<string>();

  const note = (key: string, text: string): PromptSent => {
    const one = { key, text, at: Date.now(), isQueued: !!busy.keys[key]?.doing };
    sent.value = [...sent.value, one];
    return one;
  };

  const drop = (...gone: PromptSent[]): void => {
    sent.value = sent.value.filter((one) => !gone.includes(one));
  };

  const isReading = (at: string): boolean =>
    wakingKey.value !== at &&
    sent.value.some((one) => one.key === at && !one.isQueued && !SlashCommand.parse(one.text));

  // What was sent before its chat had a conversation moves to the one it starts.
  const begin = async (at: string, text: string): Promise<boolean> => {
    const chat = lasting.find((one) => one.isIts(at));
    if (!chat) return false;
    wakingKey.value = at;
    const reply = await chat.start(text);
    wakingKey.value = undefined;
    const to = reply.started && reply.key;
    if (!reply.started) draft.fail(at, failSentence(`${chat.face.name} did not start`, reply.reason));
    if (to) sent.value = sent.value.map((one) => (one.key === at ? { ...one, key: to } : one));
    return reply.started;
  };

  const deliver = async ({ key, send, text = "" }: DeliverOptions): Promise<boolean> => {
    draft.retry(key);
    if (Unsaid.is(key)) return begin(key, text);
    wakingKey.value = isOffline(sidecar.sessions, key) ? key : undefined;
    const failure = await Deliveries.failure(send());
    wakingKey.value = undefined;
    if (failure) draft.fail(key, failure);
    return !failure;
  };

  const message = (key: string, body: MessageBody): Promise<boolean> =>
    deliver({ key, send: () => sendMessage(key, body), text: body.text });

  const say = async (key: string, text: string): Promise<void> => {
    if (await message(key, { text })) note(key, text);
  };

  const stop = async (): Promise<void> => {
    const at = draft.key;
    if (!at) return;
    draft.retry(at);
    const failure = await Deliveries.failure(sendStop(at));
    if (failure) draft.fail(at, failure);
  };

  return { deliver, drop, isReading, message, note, say, sent, stop, wakingKey };
});

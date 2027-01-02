import { omit } from "es-toolkit";
import type { ElementPick } from "~~/shared/types/pick";
import type { Draft, PromptBlock, PromptNote, PromptRemark } from "~/utils/composer";

export interface DraftAttach {
  id?: string;
  key?: string;
  label: string;
  note?: PromptNote;
  pick?: ElementPick;
  text: string;
}

export interface DraftEdit extends Draft {
  key: string;
}

export interface DraftMention {
  key: string;
  title: string;
}

export interface DraftReply extends Pick<PromptRemark, "message" | "quote" | "source"> {
  key: string;
}

export const $draft = defineStore(() => {
  const sidecar = $sidecar();
  const chief = $chief();
  const { lead: projectLead } = $project();
  const stage = $face();
  const drafts = ref<Partial<Record<string, Draft>>>({});
  const failures = ref<Record<string, string>>({});
  const focusAsked = shallowRef<{ key?: string }>({});
  const endAsked = ref(0);
  const landing = new Map<string, Promise<void>>();
  let uploads: Promise<void> = Promise.resolve();

  const below = computed(() => (projectLead.isHearing ? projectLead : undefined));
  const hearer = computed(() => (chief.isHearing ? chief : below.value));
  const key = computed(() => hearer.value?.talk ?? sidecar.sessionKey);
  const of = (at: string): Draft => (drafts.value[at] ??= { text: "", files: [], blocks: [] });
  const heldOf = (at?: string): Draft | undefined => (at ? drafts.value[at] : undefined);
  const keys = computed(() =>
    Object.entries(drafts.value)
      .flatMap(([at, draft]) => (draft && !Unsaid.is(at) && !PromptDrafts.isEmpty(draft) ? [at] : []))
      .toSorted(),
  );
  const front = (): Draft | undefined => (key.value ? of(key.value) : undefined);
  const held = computed(() => heldOf(key.value));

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

  const failureOf = (at?: string): string | undefined => (at ? failures.value[at] : undefined);
  const fail = (at: string, sentence: string): void => {
    failures.value = { ...failures.value, [at]: sentence };
  };
  const retry = (at: string): void => {
    failures.value = omit(failures.value, [at]);
  };

  const focus = (at = key.value): void => {
    if (at === key.value) stage.reveal();
    focusAsked.value = filled({ key: at });
  };

  const mention = ({ key: agent, title }: DraftMention): void => {
    const draft = front();
    if (!draft) return;
    const gap = draft.text && !/\s$/.test(draft.text) ? " " : "";
    draft.text = `${draft.text}${gap}@${title} (${agent}) `;
    focus();
  };

  const place = (at: string, block: PromptBlock): void => {
    const draft = of(at);
    draft.blocks = draft.blocks.some((one) => one.id === block.id)
      ? draft.blocks.map((one) => (one.id === block.id ? block : one))
      : [...draft.blocks, block];
  };

  const put = (block: PromptBlock, at = key.value): void => {
    if (!at) return;
    place(at, block);
    focusAsked.value = { key: at };
  };

  const attach = ({ id = crypto.randomUUID(), key: at, ...piece }: DraftAttach): void => put({ id, ...piece }, at);

  const reply = ({ key: at, message, quote, source }: DraftReply): void => {
    if (key.value !== at && chief.job?.id !== at) chief.dismiss();
    const draft = of(at);
    const remark: PromptRemark = { message, note: "", quote, source };
    const block: PromptBlock = { id: crypto.randomUUID(), isReply: true, label: quote, remark, text: quote };
    draft.blocks = [block, ...draft.blocks.filter((one) => !one.isReply)];
    focus(at);
  };

  const remove = (id: string, at = key.value): void => {
    const draft = heldOf(at);
    if (!draft) return;
    Attachments.release(draft.files.filter((one) => one.path === id));
    draft.blocks = draft.blocks.filter((one) => one.id !== id);
    draft.files = draft.files.filter((one) => one.path !== id);
  };

  const putBack = (at: string, went: Draft[]): void => {
    const now = of(at);
    const all = [...went, now];
    drafts.value = {
      ...drafts.value,
      [at]: {
        text: all
          .map((one) => one.text)
          .filter((one) => one.trim())
          .join("\n\n"),
        files: all.flatMap((one) => one.files),
        blocks: all.flatMap((one) => one.blocks),
      },
    };
  };

  /** Puts words in the field of a chat, above what stands there, for the user to send. */
  const keepWords = (at: string, words: string): void => {
    putBack(at, [{ text: words, files: [], blocks: [] }]);
    focus(at);
  };

  const edit = ({ key: at, ...said }: DraftEdit): void => {
    putBack(at, [said]);
    endAsked.value += 1;
    focus();
  };

  const write = (at: string, words: string): void => {
    of(at).text = words;
    endAsked.value += 1;
  };

  const clear = (at: string, went: Draft): void => {
    drafts.value = { ...drafts.value, [at]: PromptDrafts.leftAfter(of(at), went) };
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

  const picturesLanded = async (): Promise<void> => {
    await Promise.all(landing.values());
  };

  // Uploads run side by side, and each lands after the one dropped before it, so the pieces keep the drop's order.
  const upload = (file: File, at = key.value): Promise<void> => {
    if (!at) return Promise.resolve();
    retry(at);
    const asked = Attachments.upload(file).catch((error: unknown) => {
      fail(at, failLine(error, `${file.name} did not attach`));
      return undefined;
    });
    const before = uploads;
    const land = async (): Promise<void> => {
      await before;
      const got = await asked;
      const draft = of(at);
      if (got) draft.files = Attachments.added(draft.files, got);
    };
    uploads = land();
    return uploads;
  };

  return {
    attach,
    below,
    blocks,
    clear,
    edit,
    endAsked,
    fail,
    failureOf,
    files,
    focus,
    focusAsked,
    hearer,
    heldOf,
    isBang,
    isEmpty,
    keepWords,
    key,
    keys,
    mention,
    of,
    picks,
    picture,
    picturesLanded,
    place,
    put,
    putBack,
    remove,
    reply,
    retry,
    text,
    upload,
    write,
  };
});

import type { ViewBox } from "~/types/frame";
import type { PromptBlock, PromptRemark } from "~/utils/composer";
import { $draft } from "./draft.ts";

export interface RemarkWords {
  pane: HTMLElement;
  range: Range;
}

export interface RemarkStart {
  at: ViewBox;
  id?: string;
  key?: string;
  remark: PromptRemark;
  words?: RemarkWords;
}

export interface OpenRemark extends RemarkStart {
  id: string;
  key: string;
}

export interface RemarkReopen extends Pick<RemarkStart, "at" | "key"> {
  id: string;
}

export const $remark = defineStore(() => {
  const draft = $draft();
  const open = shallowRef<OpenRemark>();
  const note = ref("");
  const isBlank = computed(() => !note.value.trim());

  const drop = (): void => {
    open.value = undefined;
    note.value = "";
  };

  const take = ({ id, remark: on }: OpenRemark): PromptBlock => {
    const remark = { ...on, note: note.value.trim() };
    drop();
    return { id, label: shorten(remark.note || remark.quote, 40), remark, text: remark.quote };
  };

  const setAside = (): void => {
    const now = open.value;
    if (now && (!now.words || !isBlank.value)) draft.place(now.key, take(now));
    else drop();
  };

  /** A press elsewhere closes it, except where that would take a new note out of sight. */
  const leave = (): void => {
    if (isBlank.value || !open.value?.words) setAside();
  };

  const start = ({ id = crypto.randomUUID(), key = draft.key, ...next }: RemarkStart): void => {
    setAside();
    if (!key) return;
    open.value = { ...next, id, key };
    note.value = next.remark.note;
  };

  const reopen = ({ at, id, key = draft.key }: RemarkReopen): void => {
    const remark = draft.heldOf(key)?.blocks.find((one) => one.id === id)?.remark;
    if (remark) start({ at, id, key, remark });
  };

  const keep = (): void => {
    const now = open.value;
    if (now) draft.put(take(now), now.key);
  };

  watch(() => draft.key, setAside);

  return { drop, isBlank, keep, leave, note, open, reopen, setAside, start };
});

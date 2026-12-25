import type { ViewBox } from "~/types/frame";
import type { PromptRemark } from "~/utils/composer";
import { $draft } from "./draft.ts";

export interface OpenRemark {
  /** The piece in the composer it was opened again from, which it stands over. */
  at?: ViewBox;
  id?: string;
  remark: PromptRemark;
  /** The bubble it is written under. */
  spot?: string;
}

const nameOf = (text: string): string => shorten(text.split(/\s+/).filter(Boolean).slice(0, 4).join(" "), 28);

/** The note being written on a passage, which becomes a piece of the draft. */
export const $remark = defineStore(() => {
  const draft = $draft();
  const open = ref<OpenRemark>();

  const start = (next: OpenRemark): void => {
    open.value = next;
  };

  const reopen = (id: string, at: ViewBox): void => {
    const remark = draft.blocks.find((one) => one.id === id)?.remark;
    if (remark) start({ at, id, remark });
  };

  const drop = (): void => {
    open.value = undefined;
  };

  const keep = (note: string): void => {
    if (!open.value) return;
    const { id = crypto.randomUUID(), remark: on } = open.value;
    const remark = { ...on, note: note.trim() };
    drop();
    draft.put({ id, label: nameOf(remark.note || remark.quote), remark, text: remark.quote });
  };

  watch(() => draft.key, drop);

  return { drop, keep, open, reopen, start };
});

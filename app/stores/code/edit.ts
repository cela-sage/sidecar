import { CodeEditLine, type CodeEditAsk } from "~~/shared/types/code";
import type { CodeEdit, CodePicked } from "~/types/code";
import { $place } from "./place.ts";

/** One change of picked lines at a time. Nothing is in the file until the editor that shows it puts it there. */
export const $edit = defineStore(() => {
  const place = $place();
  const offered = shallowRef<CodePicked>();
  const pointed = shallowRef<CodePicked>();
  const current = ref<CodeEdit>();
  const { run: write } = useAction(api.code.edit);
  const { delivery, draft } = $composer();
  let stopper = new AbortController();

  const step = computed(() => current.value && CodeEdits.stepOf(current.value));

  const offer = (next?: CodePicked): void => {
    offered.value = next;
  };

  const point = (next?: CodePicked): void => {
    pointed.value = next;
  };

  const halt = (): AbortSignal => {
    stopper.abort();
    stopper = new AbortController();
    return stopper.signal;
  };

  const close = (): void => {
    halt();
    current.value = undefined;
  };

  /** True where lines were picked in the code on screen or a mistake is pointed at, which is what ⌘K is for then. */
  const open = (): boolean => {
    const at = pointed.value ?? offered.value;
    if (!at || !place.isOpen) return false;
    halt();
    offered.value = undefined;
    pointed.value = undefined;
    const words = at.words ?? "";
    current.value = { asked: "", at, isLost: false, isWriting: false, said: [], tried: [], words };
    return true;
  };

  const land = (line: CodeEditLine): void => {
    const one = current.value;
    if (!one) return;
    if (line.kind === "failed") return failWith(line.failure);
    if (line.kind === "said") one.said.push(line.text);
    else if (line.kind === "row") one.coming = [...(one.coming ?? []), line.text];
    else if (line.isChanged) one.tried.push({ rows: one.coming ?? [], words: one.asked });
  };

  const settle = (failure?: string): void => {
    if (!current.value) return;
    const { asked } = current.value;
    Object.assign(current.value, { coming: undefined, failure, isWriting: false, words: failure ? asked : "" });
  };

  /** `text` is the whole file as the editor holds it. */
  const ask = async (words: string, text: string): Promise<void> => {
    const one = current.value;
    if (!one || !place.at || one.isLost) return;
    const signal = halt();
    const { from, path, rows, tree } = one.at;
    const asked: CodeEditAsk = { from, path, text, to: from + rows.length - 1, tree, tried: [...one.tried], words };
    Object.assign(one, { asked: words, failure: undefined, isWriting: true, said: [] });
    try {
      await jsonLines(await write(place.at, { asked, signal }), { onLine: land, shape: CodeEditLine, signal });
      if (!signal.aborted) settle();
    } catch (error) {
      if (!signal.aborted) settle(failLine(error, "Claude didn't change it. Try again in a moment."));
    }
  };

  const stop = (): void => {
    halt();
    if (!current.value) return;
    settle();
    current.value.words = current.value.asked;
  };

  /** One step back, to the change before or to the picked lines, with what was asked in the field again. */
  const undo = (): void => {
    const last = current.value?.tried.pop();
    if (last) Object.assign(current.value ?? {}, { failure: undefined, said: [], words: last.words });
  };

  const move = (from?: number): void => {
    if (!current.value) return;
    current.value.isLost = !from;
    if (from) current.value.at = { ...current.value.at, from };
  };

  const type = (words: string): void => {
    if (current.value) current.value.words = words;
  };

  const send = async (words: string): Promise<void> => {
    const one = current.value;
    const { hearer } = one?.at ?? {};
    if (!one || !hearer || !words.trim()) return;
    const text = CodeEdits.messageOf(one, words.trim());
    Object.assign(one, { failure: undefined, telling: "going", words });
    if (await delivery.message(hearer.key, { text })) {
      delivery.note(hearer.key, text);
      one.telling = "there";
      return;
    }
    Object.assign(one, { failure: draft.failureOf(hearer.key), telling: undefined });
    draft.retry(hearer.key);
  };

  return { ask, close, current, move, offer, offered, open, point, send, step, stop, type, undo };
});

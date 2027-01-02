<script lang="ts" setup>
import { Button } from "@cela/design";
import type * as MonacoApi from "monaco-editor";
import type { CodeBlameAsk } from "~~/shared/api/code";
import type { CodePicked } from "~/types/code";
import { EditRows } from "~/utils/monaco/edit-rows";
import { PickedLines } from "~/utils/monaco/picked-lines";
import { SideZones } from "~/utils/monaco/side-zones";

const {
  api: monaco,
  ask,
  editor,
  file,
  isDirty = false,
  save,
} = defineProps<{
  api: typeof MonacoApi;
  ask: CodeBlameAsk;
  editor: MonacoApi.editor.ICodeEditor;
  file: string;
  isDirty?: boolean;
  save?: () => Promise<void>;
}>();

const ID = "code-edit";

const { edit } = $code();
const hearer = useCodeHearer();
const host = document.createElement("div");
host.className = "side-zone";
host.dataset.surface = "code";
const zones = SideZones.attach({ api: monaco, editor });
const written = EditRows.attach({ api: monaco, editor });
const sizes = new ResizeObserver(([entry]) => zones.fit(ID, Math.ceil(entry?.borderBoxSize[0]?.blockSize ?? 0)));
sizes.observe(host);

const own = computed(() => (edit.current?.at.file === file ? edit.current : undefined));
const offered = computed(() => (edit.offered?.file === file ? edit.offered : undefined));

const linesOf = (): string[] => editor.getModel()?.getLinesContent() ?? [];

const picks = PickedLines.attach({
  api: monaco,
  editor,
  onPick: (lines) => {
    const rows = lines ? linesOf().slice(lines[0] - 1, lines[1]) : [];
    const canPick = rows.some((row) => row.trim()) && (!!save || !!hearer.value);
    if (!lines || !canPick) return offered.value && edit.offer();
    const at = { canWrite: !!save, file, from: lines[0], path: ask.path, rows, tree: ask.tree };
    edit.offer({ ...at, ...filled({ hearer: hearer.value }) });
  },
});

const write = (words: string): void => {
  const { from = 1, rows = [] } = own.value?.at ?? {};
  const last = from + rows.length - 1;
  editor.setSelection(new monaco.Range(last, 1, last, 1));
  void edit.ask(words, linesOf().join("\n"));
};

/** A run of lines with nothing in its place goes with the line break before or after it. */
const rangeOf = ({ from, rows: picked }: CodePicked, isGone: boolean): MonacoApi.IRange => {
  const to = from + picked.length - 1;
  const model = editor.getModel();
  const count = model?.getLineCount() ?? to;
  if (isGone && to < count) return new monaco.Range(from, 1, to + 1, 1);
  const end = model?.getLineMaxColumn(to) ?? 1;
  return isGone && from > 1
    ? new monaco.Range(from - 1, model?.getLineMaxColumn(from - 1) ?? 1, to, end)
    : new monaco.Range(from, 1, to, end);
};

const close = (): void => {
  const { at, isLost } = own.value ?? {};
  edit.close();
  editor.focus();
  if (at && !isLost) editor.setSelection(rangeOf(at, false));
  picks.again();
};

const keep = async (): Promise<void> => {
  const rows = own.value && CodeEdits.rowsOf(own.value);
  if (!own.value || !rows || own.value.isLost) return;
  const range = rangeOf(own.value.at, !rows.length);
  const isAlone = !isDirty;
  edit.close();
  editor.focus();
  editor.pushUndoStop();
  editor.executeEdits(ID, [{ range, text: rows.join("\n") }]);
  editor.pushUndoStop();
  if (isAlone) await save?.();
};

watch(own, (now, was) => {
  const { canWrite, words } = now?.at ?? {};
  if (!was && canWrite && words) write(words);
});
watch(
  () => own.value?.at.from,
  (from, was) => {
    if (!from) zones.remove(ID);
    else if (was) zones.move(ID, from - 1);
    else zones.place({ afterLine: from - 1, host, id: ID });
  },
  { immediate: true },
);
watchEffect(() => {
  const { at, isLost } = own.value ?? {};
  const isBare = !!own.value && !CodeEdits.rowsOf(own.value);
  zones.light(at && isBare && !isLost ? [{ isPointed: false, lines: [at.from, at.from + at.rows.length - 1] }] : []);
});
watchEffect(() => {
  const rows = own.value && CodeEdits.rowsOf(own.value);
  const isShown = own.value && rows && !own.value.isLost;
  void written.paint(isShown ? { changes: CodeEdits.changesOf(own.value), from: own.value.at.from, rows } : undefined);
});

const heard = editor.onDidChangeModelContent(() => {
  if (own.value) edit.move(CodeEdits.placeOf(linesOf(), own.value.at));
});

onBeforeUnmount(() => {
  heard.dispose();
  picks.dispose();
  sizes.disconnect();
  written.dispose();
  zones.dispose();
});
</script>

<template>
  <Teleport v-if="offered" :to="picks.host">
    <Button kbd="⌘K" size="sm" @click="edit.open()" @mousedown.prevent>
      {{ offered.canWrite ? "Change" : `Ask ${offered.hearer?.face.name}` }}
    </Button>
  </Teleport>
  <Teleport v-if="own" :to="host">
    <CodeEditBar :edit="own" @close="close" @keep="keep" @write="write" />
  </Teleport>
</template>

<script lang="ts" setup>
import type { PopoverPoint } from "@cela/design";
import type * as MonacoApi from "monaco-editor";
import type { CodeMistake, CodeName, CodeSpot, CodeWay } from "~~/shared/types/code";
import { Mistakes } from "~/utils/monaco/mistakes";
import { PointedName, type NameSpan } from "~/utils/monaco/pointed-name";

interface Card {
  isReading: boolean;
  known?: CodeName;
  mistake?: CodeMistake;
}

interface Used {
  name: string;
  point: PopoverPoint;
  uses: Extract<CodeWay, { kind: "uses" }>["uses"];
}

const {
  api: monaco,
  canWrite = false,
  editor,
  file,
  path,
  tree,
} = defineProps<{
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  file: string;
  path: string;
  tree: string;
  canWrite?: boolean;
}>();

const TYPED_MS = 400;
const SLOW_MS = 600;

const { edit, place, tabs } = $code();
const hearer = useCodeHearer();
const turn = useCodeTurn();
const changes = ref(0);
const card = shallowRef<Card>();
const used = shallowRef<Used>();
const isListing = ref(false);

/** The text of this file, and nothing while the editor still holds another one or none. */
const textOf = (): string | undefined => {
  const model = editor.getModel();
  const { fsPath = "", scheme } = model?.uri ?? {};
  const isIts = scheme === "file" ? fsPath === file : basename(fsPath) === basename(file);
  return isIts ? model?.getValue() : undefined;
};

const { data: mistakes, isLoaded } = useApi(
  () => {
    const text = textOf();
    return place.at && typeof text === "string" ? api.code.sense.mistakes(place.at, { path, text, tree }) : undefined;
  },
  { debounce: TYPED_MS, watch: [changes, turn] },
);
const isKnown = computed(() => !isLoaded.value || !!mistakes.value);
const marked = Mistakes.attach({ api: monaco, editor });
watchEffect(() => marked.paint(mistakes.value ?? []));
watchEffect(() => editor.updateOptions({ hover: { enabled: isKnown.value ? "off" : "on" } }));

const { run: nameOf } = useAction(api.code.sense.name);
const { run: wayOf } = useAction(api.code.sense.way);

const spotOf = ({ column, line }: NameSpan): CodeSpot & { text: string; tree: string } => ({
  column,
  line,
  path,
  text: textOf() ?? "",
  tree,
});

const offer = (mistake?: CodeMistake): void => {
  if (!mistake || (!canWrite && !hearer.value)) return edit.point();
  const rows =
    editor
      .getModel()
      ?.getLinesContent()
      .slice(mistake.line - 1, mistake.toLine) ?? [];
  edit.point({
    canWrite,
    file,
    from: mistake.line,
    path,
    rows,
    tree,
    words: `Fix this: ${mistake.words}`,
    ...filled({ hearer: hearer.value }),
  });
};

let asked = 0;
let pointed: NameSpan | undefined;

const point = async (name?: NameSpan): Promise<void> => {
  const mine = ++asked;
  pointed = name;
  const mistake = name && marked.at({ column: name.column, lineNumber: name.line });
  card.value = mistake && { isReading: false, mistake };
  offer(mistake);
  if (!name || !place.at || !isKnown.value) return;
  const slow = setTimeout(() => {
    if (mine === asked && !mistake) card.value = { isReading: true };
  }, SLOW_MS);
  const known = await nameOf(place.at, spotOf(name)).catch(() => undefined);
  clearTimeout(slow);
  if (mine === asked) card.value = known || mistake ? { isReading: false, ...filled({ known, mistake }) } : undefined;
};

// A file is read a moment after it opens, and by then the pointer may already rest on one of its mistakes.
watch(mistakes, () => pointed && void point(pointed), { flush: "post" });

let led: { at: string; way: Promise<CodeWay | undefined> } | undefined;

const askWay = (name: NameSpan): Promise<CodeWay | undefined> => {
  const at = `${changes.value}:${name.line}:${name.column}`;
  if (led?.at !== at && place.at) led = { at, way: wayOf(place.at, spotOf(name)).catch(() => undefined) };
  return led?.way ?? Promise.resolve(undefined);
};

const lead = async (name?: NameSpan): Promise<void> => {
  if (!name || !isKnown.value) return;
  if (await askWay(name)) pointer.underline(name);
};

const pointOf = ({ column, line }: NameSpan): PopoverPoint => {
  const at = editor.getScrolledVisiblePosition({ column, lineNumber: line });
  const { left = 0, top = 0 } = editor.getDomNode()?.getBoundingClientRect() ?? {};
  return { x: left + (at?.left ?? 0), y: top + (at?.top ?? 0) + (at?.height ?? 0) };
};

const go = (to: CodeSpot): void => {
  const { column = 1, lineNumber: line = 1 } = editor.getPosition() ?? {};
  isListing.value = false;
  tabs.goTo({ column: to.column, line: to.line, path: to.path, tree }, { column, line });
};

const follow = async (name: NameSpan): Promise<void> => {
  editor.setPosition({ column: name.column, lineNumber: name.line });
  const way = await askWay(name);
  if (!way) return;
  if (way.kind === "source") return go(way.at);
  const [first, ...others] = way.uses;
  if (first && !others.length) return go(first);
  used.value = { name: way.name, point: pointOf(name), uses: way.uses };
  isListing.value = true;
};

const pointer = PointedName.attach({
  api: monaco,
  editor,
  onGo: (name) => void follow(name),
  onLead: (name) => void lead(name),
  onPoint: (name) => void point(name),
  spanAt: (at) => marked.at(at),
});

watch(
  () => edit.current,
  (now) => now && pointer.close(),
);

// The editor stays hidden until its file is read, and a hidden one takes no focus.
const arrive = async (): Promise<void> => {
  const spot = typeof textOf() === "string" ? tabs.arrive(path) : undefined;
  if (!spot) return;
  await nextTick();
  Monaco.goTo(editor, { column: spot.column, lineNumber: spot.line });
  editor.focus();
};

watch(() => tabs.landing, arrive, { immediate: true });

const heard = [
  editor.onDidChangeModelContent(() => (changes.value += 1)),
  editor.onDidChangeModel(() => {
    changes.value += 1;
    void arrive();
  }),
  editor.onKeyDown((event) => {
    const isBack = (event.metaKey || event.ctrlKey) && event.keyCode === monaco.KeyCode.BracketLeft;
    if (!isBack || !tabs.back()) return;
    event.preventDefault();
    event.stopPropagation();
  }),
];

onBeforeUnmount(() => {
  asked += 1;
  edit.point();
  for (const one of heard) one.dispose();
  pointer.dispose();
  marked.dispose();
});
</script>

<template>
  <Teleport v-if="card" :to="pointer.host">
    <CodeSenseCard
      :fixer="canWrite ? undefined : hearer?.face.name"
      :can-fix="canWrite || !!hearer"
      :is-reading="card.isReading"
      :known="card.known"
      :mistake="card.mistake"
      @fix="edit.open()"
    />
  </Teleport>
  <Popover v-if="used" v-model:open="isListing" align="start" :at="used.point" :offset="4" :width="176">
    <CodeSenseUses :name="used.name" :uses="used.uses" @go="go" />
  </Popover>
</template>

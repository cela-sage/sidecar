<script lang="ts" setup>
import { Bubble, Tooltip } from "@cela/design";
import type * as MonacoApi from "monaco-editor";
import type { CodeBlameAsk } from "~~/shared/api/code";
import type { CodeSaid } from "~~/shared/types/code";
import { EditorFile } from "~/utils/monaco/file";

const {
  api: monaco,
  ask,
  editor,
  file,
  isDirty = false,
  rows,
} = defineProps<{
  api: typeof MonacoApi;
  ask: CodeBlameAsk;
  editor: MonacoApi.editor.ICodeEditor;
  file: string;
  isDirty?: boolean;
  rows?: [number, number][];
}>();

const SETTLE_MS = 100;

const { place } = $code();
const events = useEvents();
const turn = useCodeTurn();
const changes = ref(0);
const { hosts, sync } = useZoneHosts({ api: monaco, editor, surface: "code" });

const { data } = useApi(
  () => {
    const text = EditorFile.textOf(editor, file);
    const { path, tree } = ask;
    return place.at && typeof text === "string"
      ? api.code.said(place.at, { path, text, tree, ...filled({ rows }) })
      : undefined;
  },
  { debounce: SETTLE_MS, watch: [changes, turn, () => JSON.stringify([ask, rows])] },
);
const names = $names();
const idOf = ({ agent, at, to }: CodeSaid): string => `${agent.key}:${at}:${to}`;
const said = computed(() => new Map((data.value ?? []).map((one) => [idOf(one), one])));
watch(said, (now) => sync([...now].map(([id, { to }]) => ({ afterLine: to, id }))), { immediate: true });

const shown = computed(() =>
  hosts.value.flatMap(({ host, id }) => {
    const one = said.value.get(id);
    return one ? [{ host, id, one }] : [];
  }),
);

const again = (): void => {
  changes.value += 1;
};
events.on("code.said", again);
watch(
  () => isDirty,
  (now) => now || again(),
);
// Monaco carries what stands under a line along while the user types, so it is asked again once that is saved.
const heard = [
  editor.onDidChangeModel(again),
  editor.onDidChangeModelContent(({ isFlush }) => {
    if (isFlush) again();
  }),
];
onBeforeUnmount(() => {
  for (const one of heard) one.dispose();
});

const open = ({ agent: { key }, turn: at }: CodeSaid): void =>
  $follow().arrive({ key, kind: "conversation", ...filled({ at: at ? { turn: at } : undefined }) });
</script>

<template>
  <Teleport v-for="{ host, id, one } in shown" :key="id" :to="host">
    <div class="said" data-region="code-said">
      <CodeFace :agent="one.agent" :size="24" />
      <Tooltip label="Open in the chat">
        <button class="open plain-button focusable" type="button" @click="open(one)">
          <Bubble :color="one.agent.face.color" class="bubble">
            <span class="words">{{ names.named(Plain.of(one.text)) }}</span>
          </Bubble>
        </button>
      </Tooltip>
    </div>
  </Teleport>
</template>

<style scoped>
.said {
  @apply flex items-end gap-2 font-sans;
}

.open {
  @apply flex max-w-xl min-w-0 rounded-xl text-left;
}

.bubble {
  @apply max-w-full;
}

.words {
  @apply line-clamp-4;
}
</style>

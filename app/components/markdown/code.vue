<script lang="ts" setup>
import { Tag, IconButton, Tooltip } from "@cela/design";
import { Syntax } from "@cela/design/syntax";
import { escape } from "es-toolkit";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const {
  filename,
  isOpen = false,
  language,
  meta,
} = defineProps<{ filename?: string; isOpen?: boolean; language?: string; meta?: string }>();
const slots = useSlots();
const isFramed = inject(ProseKeys.framed, false);
const isTyped = inject(ProseKeys.typed, false);
const copy = useCopy();
const links = useLinks();

// The fence's raw text sits in `code`'s array children, since comark renders nothing inside a fence as markdown.
const written = (): string => {
  const [node] = slots.default?.() ?? [];
  const children = node?.children;
  return Array.isArray(children) ? children.filter((one) => typeof one === "string").join("") : "";
};
const text = ref(written());

// A slot wakes nothing when its words change, and a fence grows line by line while its message is being written.
onBeforeUpdate(() => {
  text.value = written();
});
const reader = computed(() => Syntax.reader(language));
const colored = ref<string>();
const html = computed(() => colored.value || escape(text.value));
const diagram = shallowRef<DrawnDiagram>();
const isDrawing = ref(false);
const showsSource = ref(false);

const caption = computed(() => ProseTree.captionOf({ filename, meta }));
// A fence that names its file quotes code, so it stays code even when the code is html.
const isDrawn = computed(() => !isTyped && !isOpen);
const visual = computed(() => (VisualFrame.isKind(language) && isDrawn.value && !caption.value ? language : undefined));
const picture = computed(() =>
  diagram.value
    ? ({ icon: "workflow", label: "Show the diagram" } as const)
    : ({ icon: "appWindow", label: "Show the visual" } as const),
);
const diffFile = computed(() => (language === "diff" ? /(?:^|\s)file=(\S+)/.exec(meta ?? "")?.[1] : undefined));

const open = (): void => {
  const at = caption.value;
  if (at) void links.open(at.path, at.lines ? { lines: at.lines } : {});
};

watch(
  [text, reader],
  async ([value, read]) => {
    colored.value = await read(value);
  },
  { immediate: true },
);

watch(
  [text, () => language === "mermaid" && isDrawn.value],
  async ([source, isClosed]) => {
    isDrawing.value = isClosed && !diagram.value;
    const got = isClosed ? await Diagrams.of(source) : undefined;
    if (source !== text.value) return;
    diagram.value = got;
    isDrawing.value = false;
  },
  { immediate: true },
);
</script>

<template>
  <MarkdownCardDiff v-if="diffFile && !isOpen" :file="diffFile" :text="text" />
  <figure v-else-if="(diagram || visual) && !showsSource" class="drawn group/block">
    <DiagramView v-if="diagram" :diagram="diagram" />
    <MarkdownVisual v-else-if="visual" :kind="visual" :text="text" />
    <BlockTools>
      <Tooltip label="Show the source">
        <IconButton icon="code" label="Show the source" size="sm" @click="showsSource = true" />
      </Tooltip>
      <Tooltip label="Copy">
        <IconButton icon="copy" label="Copy" size="sm" @click="copy(text)" />
      </Tooltip>
    </BlockTools>
  </figure>
  <DiagramDrawing v-else-if="isDrawing" />
  <figure v-else-if="isFramed || diagram || visual" class="code">
    <figcaption class="bar">
      <Tooltip v-if="caption" class="fill" label="Open in Files">
        <Tag :file="caption.path" kind="file" :title="caption.path" @click="open">
          {{ caption.path }}
          <span class="file-range">{{ caption.range }}</span>
        </Tag>
      </Tooltip>
      <span v-else class="language">{{ language }}</span>
      <Tooltip v-if="diagram || visual" :label="picture.label">
        <IconButton :icon="picture.icon" :label="picture.label" size="sm" @click="showsSource = false" />
      </Tooltip>
      <Tooltip label="Copy">
        <IconButton icon="copy" label="Copy" size="sm" @click="copy(text)" />
      </Tooltip>
    </figcaption>
    <pre class="body"><MarkdownScroll><code v-html="html" /></MarkdownScroll></pre>
  </figure>
  <div v-else class="bare group/block">
    <pre><MarkdownScroll><code v-html="html" /></MarkdownScroll></pre>
    <BlockTools>
      <Tooltip label="Copy">
        <IconButton icon="copy" label="Copy" size="sm" @click="copy(text)" />
      </Tooltip>
    </BlockTools>
  </div>
</template>

<style scoped>
.fill {
  @apply flex min-w-0 flex-1;
}

.bare {
  @apply relative min-w-0;
}

.drawn {
  @apply relative mx-0 mt-0 mb-2 min-w-0;
}

.code {
  @apply mx-0 mt-0 mb-2 flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface-raised;
}

.bar {
  @apply flex h-8.5 min-w-0 items-center gap-2 border-b border-b-line pr-1.5 pl-3.5;
}

.file-range {
  @apply text-ink-tertiary;
}

.language {
  @apply min-w-0 flex-1 truncate ink-text-meta font-mono text-ink-tertiary;
}

.code .body {
  @apply m-0 rounded-none border-0 bg-transparent px-3.5 py-2.5;
}
</style>

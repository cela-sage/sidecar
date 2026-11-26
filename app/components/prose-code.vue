<script lang="ts">
import { AppWindow, Code, Copy, FileText, Workflow } from "@lucide/vue";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const drawn = new Map<string, Promise<DrawnDiagram | undefined>>();
</script>

<script lang="ts" setup>
const {
  filename,
  isOpen = false,
  language,
  meta,
} = defineProps<{ filename?: string; isOpen?: boolean; language?: string; meta?: string }>();
const slots = useSlots();
const isFramed = inject(ProseKeys.framed, false);
const canRun = inject(ProseKeys.canRun, false);
const copy = useCopy();
const links = useLinks();

// The fence's raw text sits in `code`'s array children, since comark renders nothing inside a fence as markdown.
const text = computed(() => {
  const [node] = slots.default?.() ?? [];
  const children = node?.children;
  return Array.isArray(children) ? children.filter((one) => typeof one === "string").join("") : "";
});
const html = ref<string>();
const diagram = shallowRef<DrawnDiagram>();
const showsSource = ref(false);

const caption = computed(() => ProseTree.captionOf({ filename, meta }));
// A fence that names its file quotes code, so it stays code even when the code is html.
const visual = computed(() => (VisualFrame.isKind(language) && !isOpen && !caption.value ? language : undefined));
const picture = computed(() =>
  diagram.value ? { icon: Workflow, label: "Show the diagram" } : { icon: AppWindow, label: "Show the visual" },
);
const isShell = computed(() => canRun && !caption.value && ShellBlock.isShell(language, text.value));

const open = (): void => {
  const at = caption.value;
  if (at) void links.open(at.path, at.lines ? { lines: at.lines } : {});
};

watch(
  text,
  async (value) => {
    html.value = await Syntax.code(value, language);
  },
  { immediate: true },
);

const drawOf = (source: string): Promise<DrawnDiagram | undefined> => {
  const known = drawn.get(source);
  if (known) return known;
  const asked = $fetch<DrawnDiagram>("/api/diagram", { body: { text: source }, method: "POST" }).catch(() => undefined);
  drawn.set(source, asked);
  return asked;
};

// The code stays up until the svg is in hand, so a fence never passes through an empty box on its way to a diagram.
watch(
  [text, () => language === "mermaid" && !isOpen],
  async ([source, isClosed]) => {
    const got = isClosed ? await drawOf(source) : undefined;
    if (source === text.value) diagram.value = got;
  },
  { immediate: true },
);
</script>

<template>
  <ProseShell v-if="isShell" :is-open="isOpen" :language="language" :text="text" />
  <figure v-else-if="(diagram || visual) && !showsSource" class="drawn group/block">
    <ProseDiagram v-if="diagram" :diagram="diagram" />
    <ProseVisual v-else-if="visual" :kind="visual" :text="text" />
    <BlockTools>
      <UiIconButton
        :icon="Code"
        aria-label="Show the source"
        data-tip="Show the source"
        size="xs"
        @click="showsSource = true"
      />
      <UiIconButton :icon="Copy" aria-label="Copy" data-tip="Copy" size="xs" @click="copy(text)" />
    </BlockTools>
  </figure>
  <figure v-else-if="isFramed || diagram || visual" class="code">
    <figcaption class="bar">
      <button v-if="caption" class="file plain-button focusable" data-tip="Open in Files" type="button" @click="open">
        <UiIcon class="file-icon" :icon="FileText" size="xs" />
        <span class="file-path">{{ caption.path }}</span>
        <span class="file-range">{{ caption.range }}</span>
      </button>
      <span v-else class="language">{{ language }}</span>
      <UiIconButton
        v-if="diagram || visual"
        :aria-label="picture.label"
        :data-tip="picture.label"
        :icon="picture.icon"
        size="xs"
        @click="showsSource = false"
      />
      <UiIconButton :icon="Copy" aria-label="Copy" data-tip="Copy" size="xs" @click="copy(text)" />
    </figcaption>
    <pre class="body"><code v-if="html" v-html="html" /><code v-else>{{ text }}</code></pre>
  </figure>
  <pre v-else><code v-if="html" v-html="html" /><code v-else>{{ text }}</code></pre>
</template>

<style scoped>
.drawn {
  @apply relative mx-0 mt-0 mb-2 min-w-0;
}

.code {
  @apply mx-0 mt-0 mb-2 flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-sunken;
}

.bar {
  @apply flex h-8.5 min-w-0 items-center gap-2 border-b border-b-border pr-1.5 pl-3.5;
}

.file {
  @apply flex min-w-0 flex-1 items-center gap-1.75 border-0 bg-transparent p-0 text-left font-mono typo-mono-micro font-medium text-fg;
}

@media (hover: hover) and (pointer: fine) {
  .file:hover .file-path {
    @apply underline underline-offset-3;
  }
}

.file-icon {
  @apply flex-none text-muted;
}

.file-path {
  @apply min-w-0 truncate;
}

.file-range {
  @apply flex-none text-subtle;
}

.language {
  @apply min-w-0 flex-1 truncate font-mono typo-mono-micro text-subtle;
}

.code .body {
  @apply m-0 rounded-none border-0 bg-transparent px-3.5 py-2.5;
}
</style>

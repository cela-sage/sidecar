<script lang="ts">
import type { DrawnDiagram } from "~~/shared/types/diagram";

const drawn = new Map<string, Promise<DrawnDiagram | undefined>>();
</script>

<script lang="ts" setup>
import { Code, Copy, FileText, Workflow } from "@lucide/vue";

const {
  filename,
  isOpen = false,
  language,
  meta,
} = defineProps<{ filename?: string; isOpen?: boolean; language?: string; meta?: string }>();
const slots = useSlots();
const isFramed = inject(ProseKeys.framed, false);
const canRun = inject(ProseKeys.canRun, false);
const chrome = useChrome();
const links = useLinks();

// A fence names its file as ```ts [src/menu.ts:3-9], which comark hands over as filename, or bare after the language as meta.
const CAPTION = /^([^\s"'`=[\]{}]+?)(?::(\d+)(?:[-–](\d+))?)?$/;

// The fence's raw text sits in `code`'s array children, since comark renders nothing inside a fence as markdown.
const text = computed(() => {
  const [node] = slots.default?.() ?? [];
  const children = node?.children;
  return Array.isArray(children) ? children.filter((one) => typeof one === "string").join("") : "";
});
const html = ref<string>();
const diagram = shallowRef<DrawnDiagram>();
const showsSource = ref(false);

const caption = computed(() => {
  const [, path, from, to] = CAPTION.exec((filename ?? meta ?? "").trim()) ?? [];
  if (!path || !/[./]/.test(path)) return undefined;
  const lines: [number, number] | undefined = from ? [Number(from), Number(to || from)] : undefined;
  return { path, lines, range: lines ? `:${lines[0]}–${lines[1]}` : "" };
});
const isShell = computed(() => canRun && !caption.value && ShellBlock.isShell(language, text.value));

const open = (): void => {
  const at = caption.value;
  if (at) void links.open(at.path, at.lines ? { lines: at.lines } : {});
};

const copy = async (): Promise<void> => {
  await navigator.clipboard
    .writeText(text.value)
    .then(() => chrome.toast("Copied"))
    .catch(() => chrome.toast("The clipboard refused the copy", "destructive"));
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
  <figure v-else-if="isFramed || diagram" class="code">
    <figcaption class="bar">
      <button v-if="caption" class="file plain-button focusable" data-tip="Open in Files" type="button" @click="open">
        <UiIcon class="file-icon" :icon="FileText" size="xs" />
        <span class="file-path">{{ caption.path }}</span>
        <span class="file-range">{{ caption.range }}</span>
      </button>
      <span v-else class="language">{{ language }}</span>
      <UiIconButton
        v-if="diagram"
        :aria-label="showsSource ? 'Show the diagram' : 'Show the source'"
        :data-tip="showsSource ? 'Show the diagram' : 'Show the source'"
        :icon="showsSource ? Workflow : Code"
        size="xs"
        @click="showsSource = !showsSource"
      />
      <UiIconButton :icon="Copy" aria-label="Copy" data-tip="Copy" size="xs" @click="copy" />
    </figcaption>
    <ProseDiagram v-if="diagram && !showsSource" :diagram="diagram" />
    <pre v-else class="body"><code v-if="html" v-html="html" /><code v-else>{{ text }}</code></pre>
  </figure>
  <pre v-else><code v-if="html" v-html="html" /><code v-else>{{ text }}</code></pre>
</template>

<style scoped>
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

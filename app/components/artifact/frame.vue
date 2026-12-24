<script lang="ts" setup>
import type { FindTarget } from "~/stores/find";
import type { FrameAnchor, FrameMark, FramePending } from "~/types/frame";

const {
  canAsk = false,
  canEdit = false,
  edition,
  file,
  inset = 0,
  slug,
  src,
  version,
} = defineProps<{
  canAsk?: boolean;
  canEdit?: boolean;
  edition?: number;
  file?: string;
  /** Pixels at the page's inline end that something laid over it holds, which the page's content leaves clear. */
  inset?: number;
  slug: string;
  src?: string;
  version?: number;
}>();

const emit = defineEmits<{
  anchors: [anchors: FrameAnchor[]];
  edit: [];
  marks: [marks: FrameMark[]];
  pending: [edits: FramePending[]];
  ready: [];
}>();

const look = useTheme();
const find = $find();

const { run: readStatus } = useAction(api.artifact.status);
const frame = ref<HTMLIFrameElement>();
const height = ref(0);
const loaded = ref(false);
/** The status line of a page the server refused, which the frame says in place of the error page the browser loaded. */
const failure = ref<string>();
const theme = ref(look.theme.value);
let isAgent = false;
let loadGen = 0;

const address = computed(() => PageFrame.srcOf(src || `/artifact/${slug}`, theme.value));

const page = useFramedPage({ fit: true, frame });
const pick = useCommentPick({
  edit: () => emit("edit"),
  frame,
  inset: () => inset,
  owner: () => ({ canAsk, canEdit, file, slug }),
  page,
});
const browser = useBrowserFrame({ base: () => file && file.slice(0, file.lastIndexOf("/")), page });

const findTarget: FindTarget = {
  clear: () => page.tell({ type: "find-stop", clear: true }),
  focus: () => frame.value?.contentWindow?.focus(),
  search: (query, { forward, fresh }) => page.tell({ type: "find", forward, fresh, query }),
  stop: () => page.tell({ type: "find-stop", clear: false }),
};

const reset = (): void => {
  loadGen += 1;
  isAgent = false;
  loaded.value = false;
  failure.value = undefined;
  height.value = 0;
  theme.value = look.theme.value;
  pick.reset();
  browser.reset();
  emit("anchors", []);
  emit("pending", []);
};

const reveal = (top: number): void => {
  const el = frame.value;
  const pane = scrollerOf(el);
  if (!el || !pane) return;
  const from = pane === document.scrollingElement ? 0 : pane.getBoundingClientRect().top;
  pane.scrollTop += el.getBoundingClientRect().top + top - from - pane.clientHeight / 2;
};

// A refused page has no agent to say so, and the browser shows the server's error page in its place.
const onLoad = async (): Promise<void> => {
  if (isAgent) return;
  const gen = loadGen;
  const status = await readStatus(address.value).catch(() => 0);
  if (gen !== loadGen || isAgent || status < 400) return;
  failure.value = `This page could not be read (${status}).`;
};

page.on({
  found: ({ active, matches }) => {
    find.result = { active, matches };
  },
  layout: ({ anchors, height: tall, marks, pending }) => {
    height.value = tall;
    emit("anchors", anchors);
    emit("marks", marks);
    emit("pending", pending);
    if (loaded.value) return;
    loaded.value = true;
    const gen = loadGen;
    void nextTick(() => {
      if (gen === loadGen) emit("ready");
    });
  },
  ready: () => {
    isAgent = true;
  },
  reveal: ({ top }) => reveal(top),
});

watch(() => [edition, slug, src, version], reset);

defineExpose({
  clearPick: pick.clearPick,
  element: (): HTMLIFrameElement | undefined => frame.value,
  find: findTarget,
  page,
});
</script>

<template>
  <div class="sheet" :data-loaded="loaded ? '' : undefined">
    <iframe
      ref="frame"
      :key="`${slug}:${version ?? 'head'}:${edition ?? 0}`"
      sandbox="allow-scripts allow-forms"
      :src="address"
      :style="{ height: height ? `${height}px` : undefined }"
      :title="`Artifact ${slug}`"
      loading="eager"
      @load="onLoad"
    />
    <p v-if="failure" class="pending" role="alert">{{ failure }}</p>
    <p v-else-if="!loaded" class="pending" role="status">Rendering the page…</p>
  </div>
</template>

<style scoped>
/* No card: a border and a shadow here read as a document sitting on a surface, and what this
   is meant to read as is the file itself. It never shrinks, because the page inside cannot scroll
   and a flex column that squeezed it would clip the rest with nothing to scroll. */
.sheet {
  @apply relative flex min-h-full shrink-0 flex-col overflow-hidden;
}

/* The frame boots taller than the page; clip it until the real height is measured. */
.sheet:not([data-loaded]) {
  @apply max-h-[60vh];
}

/* Boots tall so the artifact's own reveal observer sees the whole page in view, then shrinks to fit. */
iframe {
  @apply block h-600 w-full shrink-0 grow border-0 opacity-0 transition-opacity duration-base ease-out;
}

.sheet[data-loaded] iframe {
  @apply opacity-100;
}

.pending {
  @apply absolute top-6 left-6 m-0 ink-text-small text-ink-secondary;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>

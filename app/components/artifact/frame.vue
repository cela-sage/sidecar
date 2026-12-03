<script lang="ts" setup>
import type { FrameAnchor, FrameMark, FramePending } from "~/types/frame";
import { framesIn, measure, readAnchors, readPending } from "~~/lib/web/page/blocks";

const {
  canAsk = false,
  canEdit = false,
  edition,
  file,
  html,
  inset = 0,
  slug,
  src,
  version,
} = defineProps<{
  canAsk?: boolean;
  canEdit?: boolean;
  edition?: number;
  file?: string;
  html?: string;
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

const SUPPRESS_ID = "sidecar-suppress";
const EDIT_ID = "sidecar-edit";

const look = useTheme();

const frame = ref<HTMLIFrameElement>();
const height = ref(0);
const loaded = ref(false);
/** The status line of a page the server refused, which the frame says in place of the error page the browser loaded. */
const failure = ref<string>();
let loadGen = 0;

const pick = useCommentPick({
  edit: () => emit("edit"),
  frame,
  inset: () => inset,
  // documentElement.scrollHeight floors at the viewport, so a tall boot frame would never shrink back.
  measure: (doc, indexed) => {
    height.value = doc.body?.scrollHeight || doc.documentElement.scrollHeight;
    emit("anchors", readAnchors(doc, doc.documentElement.scrollTop));
    emit("marks", measure(indexed, { root: doc, scroll: doc.documentElement.scrollTop }));
    emit("pending", readPending(doc, doc.documentElement.scrollTop));
  },
  owner: () => ({ canAsk, canEdit, file, slug }),
});

const docs = (): Document[] => {
  const root = frame.value?.contentDocument;
  return root ? framesIn(root) : [];
};

const browser = useBrowserFrame({ base: () => file && file.slice(0, file.lastIndexOf("/")), docs });

const reset = (): void => {
  loadGen += 1;
  loaded.value = false;
  failure.value = undefined;
  height.value = 0;
  pick.detach();
  browser.detach();
  emit("anchors", []);
  emit("pending", []);
};

// A refused page still fires `load` with the server's error page in it, so its status is read from the navigation.
const statusOf = (): number => {
  const [nav] = frame.value?.contentWindow?.performance.getEntriesByType("navigation") ?? [];
  return nav && "responseStatus" in nav && typeof nav.responseStatus === "number" ? nav.responseStatus : 0;
};

const onLoad = (): void => {
  const doc = frame.value?.contentDocument;
  if (!doc) return;
  const status = statusOf();
  if (status >= 400) {
    failure.value = `This page could not be read (${status}).`;
    return;
  }
  const gen = loadGen;
  syncTheme(doc);
  suppressPageChrome(doc);
  injectEditStyle(doc);
  browser.attach();
  pick.attach();
  loaded.value = true;
  void nextTick(() => {
    if (gen !== loadGen) return;
    emit("ready");
  });
};

// The page follows the sidecar's toggle, scheme included, or Chrome paints a light box behind a dark app.
const syncTheme = (doc: Document): void => {
  doc.documentElement.setAttribute("data-theme", look.theme.value);
  doc.documentElement.style.colorScheme = look.theme.value;
};

// The page ships its own theme toggle and the frame is sized to its content: both would be a second one over the app.
const suppressPageChrome = (doc: Document): void => {
  if (doc.getElementById(SUPPRESS_ID)) return;
  const style = doc.createElement("style");
  style.id = SUPPRESS_ID;
  style.textContent = ".theme-toggle{display:none !important}html{overflow:hidden !important}";
  doc.head?.append(style);
};

const injectEditStyle = (doc: Document): void => {
  if (doc.getElementById(EDIT_ID)) return;
  const style = doc.createElement("style");
  style.id = EDIT_ID;
  style.textContent = `del[data-sc-edit]{color:var(--danger);text-decoration:line-through}ins[data-sc-edit]{background:color-mix(in oklch,var(--success) 16%,transparent);color:var(--success);text-decoration:none}`;
  doc.head?.append(style);
};

watch(look.theme, () => {
  const doc = frame.value?.contentDocument;
  if (doc) syncTheme(doc);
});

watch(() => [edition, html, slug, version], reset);

defineExpose({ clearPick: pick.clearPick, docs, element: (): HTMLIFrameElement | undefined => frame.value });
</script>

<template>
  <div class="sheet" :data-loaded="loaded ? '' : undefined">
    <iframe
      ref="frame"
      :key="`${slug}:${version ?? 'head'}:${edition ?? 0}`"
      :src="html ? undefined : src || `/artifact/${slug}`"
      :srcdoc="html"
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
  @apply relative min-h-60 shrink-0 overflow-hidden;
}

/* The frame boots taller than the page; clip it until the real height is measured. */
.sheet:not([data-loaded]) {
  @apply max-h-[60vh];
}

/* Boots tall so the artifact's own reveal observer sees the whole page in view, then shrinks to fit. */
iframe {
  @apply block h-600 w-full border-0 opacity-0 transition-opacity duration-base ease-out;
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

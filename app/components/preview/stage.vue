<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";
import type { FrameAnchor, FrameMark } from "~/types/frame";
import { EditorTheme } from "~/utils/monaco/theme";
import type { PreviewScroll } from "~/utils/preview";
import type { FileKind } from "~~/shared/utils/file-kind";
import { Zoom } from "~~/shared/utils/zoom";

const {
  file,
  inset = 0,
  kind,
  src,
} = defineProps<{
  /** Given only where notes on the rendering have somewhere to show, which turns block picking on. */
  file?: string;
  inset?: number;
  kind: FileKind;
  src: string;
}>();
const zoom = defineModel<number>("zoom", { required: true });
const emit = defineEmits<{
  anchors: [anchors: FrameAnchor[]];
  engage: [];
  marks: [marks: FrameMark[]];
  scrolled: [at: PreviewScroll];
}>();

const look = useTheme();
const scroller = useTemplateRef<HTMLElement>("scroller");
const content = useTemplateRef<HTMLElement>("content");
const frame = ref<HTMLIFrameElement>();
const theme = ref(look.theme.value);

const page = useFramedPage({ fit: false, frame });
const pick = useCommentPick({ frame, inset: () => inset, isOn: () => !!file, owner: () => ({ file }), page });
const browser = useBrowserFrame({ base: () => file && file.slice(0, file.lastIndexOf("/")), page });
const { width: room } = useElementSize(scroller);
const { height: tall } = useElementSize(content);
const natural = ref(0);
const isLoaded = ref(false);
const isBroken = ref(false);

const isFramed = computed(() => kind === "markdown" || kind === "notebook" || kind === "page" || kind === "pdf");
// The browser's PDF viewer will not run in a sandbox, and a PDF runs no script on the app's origin.
const isPaged = computed(() => isFramed.value && kind !== "pdf");
const framedSrc = computed(() => (isPaged.value ? PageFrame.srcOf(src, theme.value) : src));
// Never wider than it really is, so a small icon is not blown up into a blur.
const width = computed(() => (natural.value ? Math.min(natural.value, room.value) : room.value));
const title = computed(() => decodeURIComponent(src.split("?")[0]?.split("/").pop() ?? ""));

const positionOf = (el: Element): PreviewScroll => {
  const x = el.scrollWidth - el.clientWidth;
  const y = el.scrollHeight - el.clientHeight;
  return { x: x > 0 ? el.scrollLeft / x : 0, y: y > 0 ? el.scrollTop / y : 0 };
};

// A page scrolls inside its own frame, sized to the pane, so its 100vh sections keep their height.
const follow = (at: PreviewScroll): void => {
  if (isFramed.value) return page.tell({ type: "scroll", ...at });
  const el = scroller.value;
  if (!el) return;
  el.scrollLeft = at.x * (el.scrollWidth - el.clientWidth);
  el.scrollTop = at.y * (el.scrollHeight - el.clientHeight);
};

const onScroll = (): void => {
  if (scroller.value) emit("scrolled", positionOf(scroller.value));
};

// The content point under the pointer is put back under it once the new size has laid out.
const zoomAt = async (event: WheelEvent): Promise<void> => {
  const box = content.value?.getBoundingClientRect();
  const was = zoom.value;
  const next = Zoom.pinch(was, event.deltaY);
  if (!box || next === was) return;
  const x = (event.clientX - box.left) / was;
  const y = (event.clientY - box.top) / was;
  zoom.value = next;
  await nextTick();
  const after = content.value?.getBoundingClientRect();
  if (!after || !scroller.value) return;
  scroller.value.scrollLeft += after.left + x * next - event.clientX;
  scroller.value.scrollTop += after.top + y * next - event.clientY;
};

const onWheel = (event: WheelEvent): void => {
  emit("engage");
  if (!(event.ctrlKey || event.metaKey) || !Preview.isZoomable(kind)) return;
  event.preventDefault();
  void zoomAt(event);
};

const onMedia = (event: Event): void => {
  const el = event.target;
  if (el instanceof HTMLImageElement) natural.value = el.naturalWidth;
  else natural.value = el instanceof HTMLVideoElement ? el.videoWidth : 0;
  isLoaded.value = true;
};

page.on({
  engage: () => emit("engage"),
  layout: ({ anchors, marks }) => {
    if (!file) return;
    emit("marks", marks);
    emit("anchors", anchors);
  },
  ready: () => page.tell({ type: "zoom", zoom: zoom.value }),
  scrolled: (at) => emit("scrolled", { x: at.x, y: at.y }),
  wheel: ({ delta }) => {
    zoom.value = Zoom.pinch(zoom.value, delta);
  },
});

watch(
  () => src,
  () => {
    isLoaded.value = false;
    isBroken.value = false;
    natural.value = 0;
    theme.value = look.theme.value;
    pick.reset();
    browser.reset();
  },
);

watch(zoom, (next) => {
  if (isPaged.value) page.tell({ type: "zoom", zoom: next });
});

defineExpose({ follow });
</script>

<template>
  <div
    class="stage"
    data-region="preview-stage"
    :data-kind="kind"
    :data-loaded="isLoaded"
    :style="EditorTheme.cssVars"
    @focusin="emit('engage')"
    @pointerdown="emit('engage')"
    @pointerenter="emit('engage')"
  >
    <iframe
      v-if="isFramed"
      ref="frame"
      class="frame"
      data-theme="light"
      :sandbox="isPaged ? 'allow-scripts allow-forms' : undefined"
      :src="framedSrc"
      :title="title"
      @load="isLoaded = true"
    />
    <div v-else ref="scroller" class="scroller" @scroll.passive="onScroll" @wheel="onWheel">
      <div class="sizer" :style="{ height: `${tall * zoom}px`, width: `${width * zoom}px` }">
        <div ref="content" class="content" :style="{ transform: `scale(${zoom})`, width: `${width}px` }">
          <img v-if="kind === 'image'" :alt="title" :src="src" @error="isBroken = true" @load="onMedia" />
          <video
            v-else-if="kind === 'video'"
            controls
            preload="metadata"
            :src="src"
            @error="isBroken = true"
            @loadedmetadata="onMedia"
          />
          <audio v-else controls preload="metadata" :src="src" @error="isBroken = true" @loadedmetadata="onMedia" />
        </div>
      </div>
    </div>
    <p v-if="isBroken" class="state">This file can't be drawn here.</p>
    <p v-else-if="!isLoaded" class="state breathe">Rendering…</p>
  </div>
</template>

<style scoped>
.stage {
  @apply relative flex h-full min-h-0 min-w-0 flex-1 bg-ed-bg;
}

/* A page that paints no background of its own would show the editor's dark through it. */
.frame {
  @apply min-w-0 flex-1 border-0 bg-canvas opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.scroller {
  @apply flex min-h-0 min-w-0 flex-1 overflow-auto p-5;
  scrollbar-gutter: stable;
}

/* Auto margins centre the media while it fits and fall to zero once it overflows, so no edge is ever cut off. */
.sizer {
  @apply m-auto flex-none;
}

.content {
  @apply origin-top-left opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.stage[data-loaded="true"] .frame,
.stage[data-loaded="true"] .content {
  @apply opacity-100;
}

/* A checkerboard behind an image, so its transparent parts read as transparent. */
.stage[data-kind="image"] .content {
  background: repeating-conic-gradient(var(--ed-button) 0 25%, transparent 0 50%) 0 0 / 16px 16px;
}

img,
video,
audio {
  @apply block h-auto w-full;
}

.state {
  @apply pointer-events-none absolute inset-0 m-0 text-center ink-text-body text-ink-secondary;
  --ink: var(--ed-ink);
  --muted: var(--ed-muted);
  --subtle: var(--ed-muted);
}

@media (prefers-reduced-motion: reduce) {
  .frame,
  .content {
    @apply transition-none;
  }
}
</style>

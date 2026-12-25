<script lang="ts" setup>
import { Icon, Quote, Tooltip } from "@cela/design";
import { onClickOutside, useResizeObserver } from "@vueuse/core";
import type { OpenRemark } from "~/stores/composer/remark";

const { remarking } = defineProps<{ remarking: OpenRemark }>();

const { remark } = $composer();
const talker = useTalker(() => remarking.key);
const place = useNotePlace(remarking);
const root = useTemplateRef<HTMLElement>("root");
const field = useTemplateRef<HTMLTextAreaElement>("field");

const label = computed(() => `Reply to ${talker.value.name}`);
const does = computed(() => (remarking.words ? "Add the reply to your message" : "Save the note"));

const onEnter = (event: KeyboardEvent): void => {
  if (event.shiftKey || event.isComposing) return;
  event.preventDefault();
  remark.keep();
};

// The field took the selection from the passage, so with nothing selected in it a copy is still the passage's.
const onCopy = (event: ClipboardEvent): void => {
  if (!field.value || field.value.selectionStart !== field.value.selectionEnd) return;
  event.preventDefault();
  event.clipboardData?.setData("text/plain", remarking.remark.quote);
};

// The bar rides over the chat, so a scroll that starts on it is the chat's unless its own text has more to show.
const onWheel = ({ deltaY }: WheelEvent): void => {
  const isTall = !!field.value && field.value.scrollHeight > field.value.clientHeight;
  if (!isTall) remarking.words?.pane.scrollBy({ top: deltaY });
};

// A chat that goes out of sight, for a page or another chat, leaves its pane with no size.
useResizeObserver(
  () => remarking.words?.pane,
  ([entry]) => !entry?.contentRect.width && remark.setAside(),
);
onClickOutside(root, remark.leave);
onMounted(() => field.value?.focus({ preventScroll: true }));
</script>

<template>
  <div ref="root" class="box" data-region="note-box" :style="place.style" @wheel.passive="onWheel">
    <div class="fold" :data-open="place.isAway">
      <div class="clip">
        <Quote class="passage" :lines="2" size="sm">{{ remarking.remark.quote }}</Quote>
      </div>
    </div>
    <div class="row">
      <textarea
        ref="field"
        v-model="remark.note"
        :aria-label="label"
        class="field"
        :placeholder="label"
        rows="1"
        @copy="onCopy"
        @keydown.enter.stop="onEnter"
        @keydown.esc.prevent.stop="remark.drop"
      />
      <Tooltip v-if="!remark.isBlank" kbd="↵" :label="does">
        <button class="ink-composer__send" :aria-label="does" type="button" @click="remark.keep">
          <Icon name="arrowUp" />
        </button>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.box {
  @apply pointer-events-auto fixed z-35 box-border flex flex-col rounded-xl bg-surface-raised p-1.5 font-sans text-ink shadow-float [--ink-fill:var(--surface)];
  animation: bubble-in var(--duration-base) var(--ease-out) both;
}

/* A 0fr row opening to 1fr is the one height transition that needs no measuring. */
.fold {
  @apply grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-base ease-out motion-reduce:transition-none;
}

.fold[data-open="true"] {
  @apply grid-rows-[1fr] opacity-100;
}

.clip {
  @apply min-h-0 overflow-hidden;
}

.passage {
  @apply mx-2.5 mt-1.5 mb-1 whitespace-pre-line select-none;
}

.row {
  @apply flex items-end gap-0.5;
}

.field {
  @apply m-0 box-border [field-sizing:content] max-h-26 min-h-8 min-w-0 flex-1 resize-none border-0 bg-transparent px-2.5 py-1.5 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}
</style>

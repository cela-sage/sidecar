<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const comment = $comment();
</script>

<template>
  <div v-if="comment.isArmed || comment.hover || comment.rings.length" class="armed" data-region="comment-mode">
    <template v-for="(ring, at) in comment.rings" :key="at">
      <template v-if="ring.width && ring.height">
        <span
          class="ring"
          data-region="pick-outline"
          :style="{
            height: `${ring.height}px`,
            left: `${ring.left}px`,
            top: `${ring.top}px`,
            width: `${ring.width}px`,
          }"
        />
        <span class="chip" data-at="corner" :style="{ left: `${ring.left}px`, top: `${ring.top}px` }">
          {{ ring.label }}
        </span>
      </template>
    </template>

    <template v-if="comment.hover">
      <span
        class="ring"
        :data-selected="Boolean(comment.pick)"
        :style="{
          height: `${comment.hover.height}px`,
          left: `${comment.hover.left}px`,
          top: `${comment.hover.top}px`,
          width: `${comment.hover.width}px`,
        }"
      />
      <span class="chip" :style="{ left: `${comment.hover.x}px`, top: `${comment.hover.y}px` }">
        <span class="tag">{{ comment.hover.label }}</span>
        <Tooltip v-if="comment.canEdit" kbd="⌘⇧K" label="Change this block in place, not in a message">
          <button class="edit plain-button focusable" data-region="pick-edit" type="button" @click="comment.edit()">
            Edit
          </button>
        </Tooltip>
      </span>
    </template>
  </div>
</template>

<style scoped>
.armed {
  @apply pointer-events-none fixed inset-0 z-34;
}

/* Drawn beside the element, never in a view's DOM; content-box puts the border outside the block on every side. */
.ring {
  @apply absolute -m-0.5 box-content block rounded-md border-2 border-line-strong;
}

.chip {
  @apply absolute inline-flex h-6.5 max-w-85 items-center gap-2 rounded-lg bg-invert px-2.5 py-0 ink-text-meta text-canvas;
}

.tag {
  @apply min-w-0 truncate;
}

.edit {
  @apply pointer-events-auto flex-none cursor-pointer rounded-sm border-0 bg-canvas/20 px-1.5 py-0 ink-text-caption text-canvas;
}

.ring[data-selected="true"] {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

/* Sat on the outline's corner, above it, so the tag never covers what was picked. */
.chip[data-at="corner"] {
  @apply -translate-y-full rounded-b-none;
}
</style>

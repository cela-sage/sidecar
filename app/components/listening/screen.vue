<script lang="ts" setup>
import { Icon } from "@cela/design";
import { AppWindow, ArrowRight, Keyboard, ListTree, Terminal } from "@lucide/vue";
import type { ListeningState } from "~/components/listening/tag.vue";

const { state = "listening" } = defineProps<{ state?: ListeningState }>();

const sc = useSidecar();

const last = computed(() => sc.sessions.value.find((session) => session.key === sc.sessionKey.value));
const lastLabel = computed(() => {
  const ago = last.value && ageOf(last.value);
  return ago ? `Last conversation · ${ago}` : "Last conversation";
});

const resume = (key: string): void => {
  sc.sessionKey.value = key;
  void navigateTo(`/c/${key}`);
};
</script>

<template>
  <main class="stage" data-region="listening-stage">
    <div class="column">
      <!-- Down, nothing on offer works without the server, so the screen says only that. -->
      <div v-if="state === 'reconnecting'" class="lead" role="alert">
        <ListeningTag state="reconnecting" />
        <h1 class="title">Reconnecting…</h1>
        <p class="hint">
          Can't reach the sidecar server, retrying every few seconds. If it stays down, run
          <code>sidecar</code> in a terminal.
        </p>
      </div>

      <template v-else>
        <div class="lead">
          <ListeningTag />
          <h1 class="title">Waiting for Claude Code</h1>
          <p class="hint">The sidecar follows whichever conversation Claude Code points it at.</p>
        </div>

        <UiSurface v-if="last" class="last" data-region="listening-last" pad="none" variant="raised">
          <div class="last-text">
            <span class="eyebrow mono-meta">{{ lastLabel }}</span>
            <span class="last-name">{{ nameOf(last) }}</span>
            <span class="last-place mono-meta">{{ placeOf(last) }}</span>
          </div>
          <button v-press class="resume focusable" type="button" @click="resume(last.key)">
            Resume
            <Icon name="arrowRight" :size="12" />
          </button>
        </UiSurface>

        <div class="ways">
          <span v-if="sc.ready.value" class="eyebrow mono-meta">
            {{ last ? "Or point it from Claude Code" : "Point it from Claude Code" }}
          </span>
          <div class="way">
            <span class="way-icon"><Icon name="terminal" :size="12" /></span>
            <span>Run <code>sidecar open</code> in a conversation</span>
          </div>
          <div class="way">
            <span class="way-icon"><Icon name="keyboard" :size="12" /></span>
            <span>Type in a conversation's prompt</span>
          </div>
          <div class="way">
            <span class="way-icon"><Icon name="appWindow" :size="12" /></span>
            <span>Bring a conversation to the front in Terminal</span>
          </div>
          <div class="way">
            <span class="way-icon"><Icon name="listTree" :size="12" /></span>
            <span>Pick one in the tree on the left</span>
          </div>
        </div>
      </template>
    </div>
  </main>
</template>

<style scoped>
/* Margin auto centres the column and still lets a short window scroll it from the top. */
.stage {
  @apply absolute inset-0 grid overflow-y-auto;
}

.column {
  @apply m-auto flex w-110 max-w-[calc(100%_-_2_*_var(--gutter))] flex-col gap-6 px-0 py-(--stage-top);
}

.lead {
  @apply flex flex-col gap-2.5;
}

.title {
  @apply m-0 ink-text-title font-medium text-ink;
}

.hint {
  @apply m-0 ink-text-body text-pretty text-ink-secondary;
}

code {
  @apply rounded-sm bg-surface-raised px-1.5 py-px font-mono ink-text-caption text-ink;
}

.last {
  @apply -mx-1.5 my-0 flex items-center gap-3.5 p-4;
}

.last-text {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.eyebrow {
  @apply text-ink-tertiary;
}

.last-name {
  @apply truncate ink-text-heading;
}

.last-place {
  @apply truncate text-ink-tertiary normal-case;
}

.resume {
  @apply inline-flex h-8.5 flex-none cursor-pointer items-center gap-1.5 rounded-full border-0 bg-invert px-4 py-0 ink-text-small font-medium text-on-invert;
}

.ways {
  @apply flex flex-col gap-2.5;
}

.way {
  @apply flex items-center gap-3 ink-text-small;
}

.way-icon {
  @apply grid size-7 flex-none place-items-center rounded-full bg-surface-raised text-ink-secondary;
}
</style>

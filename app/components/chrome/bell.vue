<script lang="ts" setup>
import { Bell, Check } from "@lucide/vue";
import type { NoticeEntry } from "~~/shared/types/notices";

const notices = $notices();
const stack = $noticeStack();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");

const stopped = computed(() => stack.stoppedCard);
const count = computed(() => notices.open.length + (stopped.value ? 1 : 0));

const go = (row: NoticeEntry): void => {
  popover.value?.close();
  notices.go(row);
};

const goStopped = (key: string): void => {
  popover.value?.close();
  stack.openLine(key);
};

watch(
  () => notices.asked,
  async (ask) => {
    if (!ask) return;
    popover.value?.open();
    await nextTick();
    if (ask.line) document.querySelector(`[data-line="${CSS.escape(ask.line)}"]`)?.scrollIntoView({ block: "nearest" });
  },
);
</script>

<template>
  <UiPopover ref="popover" :estimated-height="420" placement="bottom" width="w-96">
    <template #trigger="{ open }">
      <span class="bell">
        <UiIconButton
          aria-haspopup="dialog"
          data-region="org-notices"
          data-tip="What waits on you"
          :aria-expanded="open"
          :aria-label="count ? `${count} waiting on you` : 'Nothing waits on you'"
          :icon="Bell"
          size="sm"
        />
        <span v-if="count" class="count" aria-hidden="true">{{ count }}</span>
      </span>
    </template>
    <div class="panel" role="dialog" aria-label="What waits on you">
      <header class="head">
        <span class="title">Waits on you</span>
        <UiButton
          v-if="notices.raises.length"
          data-tip="Marks every open raise done. It tells no one, and escalations, hires and prompts stay"
          size="xs"
          variant="ghost"
          @click="notices.done(notices.raises)"
          >Clear all raises</UiButton
        >
      </header>
      <div class="scroll">
        <p v-if="!count" class="empty">Nothing waits on you</p>
        <ul v-else class="rows">
          <li v-if="stopped" class="row stopped" data-kind="stopped">
            <div class="open">
              <span class="line">
                <span class="who">{{ stopped.name }}</span>
                <span class="where">{{ stopped.where }}</span>
              </span>
              <span class="what">{{ stopped.text }}</span>
              <ul class="lines">
                <li v-for="line in stopped.lines" :key="line.key" class="past-line">
                  <button class="to" type="button" @click="goStopped(line.key)">
                    <span class="who">{{ line.name }}</span>
                    <span class="where">{{ line.where }}</span>
                  </button>
                  <span class="how">{{ line.note ?? (stopped.isMixed ? line.cause : "") }}</span>
                </li>
              </ul>
              <UiButton
                v-if="stopped.pressable.length"
                data-tip="Sends continue, as if you typed it"
                :disabled="stopped.isSending"
                size="xs"
                @click="stack.continueAll(stopped)"
                >{{ stopped.act }}</UiButton
              >
              <span v-if="stopped.status" class="what">{{ stopped.status }}</span>
            </div>
          </li>
          <li
            v-for="row in notices.open"
            :key="row.ask.id"
            class="row"
            :data-asked="notices.asked?.line === row.ask.id"
            :data-kind="row.ask.kind"
            :data-line="row.ask.id"
          >
            <button class="open" type="button" @click="go(row)">
              <span class="line">
                <span class="who">{{ row.who }}</span>
                <span class="where">{{ row.where }}</span>
              </span>
              <span class="what">{{ row.what }}</span>
            </button>
            <UiIconButton
              aria-label="Done"
              class="done"
              data-tip="Done, without answering"
              :icon="Check"
              size="xs"
              @click="notices.done([row])"
            />
          </li>
        </ul>
        <section v-if="notices.earlier.length" class="earlier" aria-label="Earlier">
          <h3 class="label">Earlier</h3>
          <ul class="rows">
            <li v-for="row in notices.earlier" :key="row.id" class="past">
              <span class="line">
                <span class="who">{{ row.who }}</span>
                <span class="where">{{ row.where }}</span>
                <span class="how">{{ row.how }}</span>
              </span>
              <span class="what">{{ row.what }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </UiPopover>
</template>

<style scoped>
.bell {
  @apply relative inline-flex;
}

.count {
  @apply text-danger-content pointer-events-none absolute -top-0.5 -right-0.5 min-w-3.5 rounded-full bg-danger px-1 text-center ink-text-meta;
}

.panel {
  @apply flex flex-col;
}

.head {
  @apply flex items-center justify-between gap-2 px-3.5 pt-3 pb-1.5;
}

.title {
  @apply ink-text-caption font-medium;
}

.scroll {
  @apply flex max-h-96 flex-col gap-3 overflow-y-auto px-1 pb-1;
}

.empty {
  @apply px-2.5 py-3 ink-text-caption text-ink-secondary;
}

.rows {
  @apply flex flex-col gap-0.5;
}

.row {
  @apply relative flex items-start gap-1 rounded-sm hover:bg-surface-raised;
}

.row[data-asked="true"] {
  @apply bg-surface-raised;
}

.open {
  @apply flex min-w-0 flex-1 flex-col gap-0.5 px-2.5 py-1.5 text-left;
}

.done {
  @apply mt-1 mr-1 flex-none opacity-0;
}

.row:hover .done,
.row:focus-within .done {
  @apply opacity-100;
}

.line {
  @apply flex min-w-0 items-baseline gap-1.5 ink-text-caption;
}

.who {
  @apply truncate font-medium;
}

.where,
.how {
  @apply flex-none text-ink-secondary;
}

.what {
  @apply line-clamp-2 ink-text-caption break-words text-ink-secondary;
}

.lines {
  @apply flex flex-col gap-0.5;
}

.past-line {
  @apply flex items-baseline justify-between gap-2;
}

.to {
  @apply flex min-w-0 items-baseline gap-1.5 text-left ink-text-caption;
}

.row.stopped .open {
  @apply items-start gap-1;
}

.earlier {
  @apply flex flex-col gap-1;
}

.label {
  @apply px-2.5 ink-text-caption font-medium text-ink-secondary;
}

.past {
  @apply flex flex-col gap-0.5 px-2.5 py-1 opacity-70;
}
</style>

<script lang="ts" setup>
import { Bell, Check } from "@lucide/vue";
import type { NoticeRow } from "~~/shared/types/notices";

const notices = $notices();
const popover = useTemplateRef<{ close: () => void }>("popover");

const count = computed(() => notices.open.length);

const go = (row: NoticeRow): void => {
  popover.value?.close();
  notices.go(row.target);
};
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
          <li v-for="row in notices.open" :key="row.id" class="row" :data-kind="row.kind">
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
  @apply typo-mono-pico bg-error text-error-content pointer-events-none absolute -top-0.5 -right-0.5 min-w-3.5 rounded-full px-1 text-center;
}

.panel {
  @apply flex flex-col;
}

.head {
  @apply flex items-center justify-between gap-2 px-3.5 pt-3 pb-1.5;
}

.title {
  @apply typo-caption font-bold;
}

.scroll {
  @apply flex max-h-96 flex-col gap-3 overflow-y-auto px-1 pb-1;
}

.empty {
  @apply typo-caption text-muted px-2.5 py-3;
}

.rows {
  @apply flex flex-col gap-0.5;
}

.row {
  @apply hover:bg-sunken relative flex items-start gap-1 rounded-sm;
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
  @apply typo-caption flex min-w-0 items-baseline gap-1.5;
}

.who {
  @apply truncate font-bold;
}

.where,
.how {
  @apply text-muted flex-none;
}

.what {
  @apply typo-caption text-muted line-clamp-2 break-words;
}

.earlier {
  @apply flex flex-col gap-1;
}

.label {
  @apply typo-caption text-muted px-2.5 font-bold;
}

.past {
  @apply flex flex-col gap-0.5 px-2.5 py-1 opacity-70;
}
</style>

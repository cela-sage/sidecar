<script lang="ts" setup>
import { AgentAvatar, AskCard, Badge, Button, ErrorLine, Icon, type Agent, type AskRow } from "@cela/design";
import type { PressLook } from "~/composables/press";

const {
  error,
  face,
  go,
  isDanger = false,
  isReady = true,
  line,
  no = "Not now",
  pressed,
  rows = [],
  state,
} = defineProps<
  PressLook & {
    title: string;
    /** Who asks, read out for the card. */
    label: string;
    face?: Agent;
    line?: string;
    risk?: string;
    /** The press that does it, and a card with none is answered in its own body. */
    go?: string;
    no?: string;
    /** What a sent card opens. */
    open?: string;
    isDanger?: boolean;
    isReady?: boolean;
    rows?: AskRow[];
  }
>();

const emit = defineEmits<{ go: []; no: []; open: []; row: [id: string] }>();

const slots = defineSlots<{
  default?: () => unknown;
  face?: (held: { isLocked: boolean }) => unknown;
  line?: () => unknown;
  aside?: () => unknown;
  place?: (held: { row: AskRow; isLocked: boolean }) => unknown;
}>();

const isClosed = computed(() => state === "sent" || state === "replaced" || state === "returned");
const held = computed(() => (state === "pressing" ? pressed : undefined));
const isLocked = computed(() => !!held.value || rows.some((row) => row.pressing));
const isRetrying = computed(() => state === "failed" || (state === "pressing" && !!error));
const isSettled = (row: AskRow): boolean => !!(row.sent || row.returned);
const canPress = (row: AskRow): boolean => !isSettled(row) && (!slots.place || !!row.target);
const left = computed(() => rows.filter(canPress).length);
const does = computed(() => {
  if (isRetrying.value) return "Try again";
  return rows.length ? `${go} ${left.value}` : go;
});
</script>

<template>
  <AskCard
    v-if="isClosed"
    action=""
    :error="error"
    :open="open"
    :rows="rows"
    :sent="sent"
    :state="state"
    :title="title"
    :when="when"
    @open="emit('open')"
  />
  <section v-else class="ink-ask card" :aria-label="label" data-region="press-card">
    <div class="head">
      <slot :is-locked="isLocked" name="face">
        <AgentAvatar v-if="face" v-bind="face" class="face" :size="44" />
      </slot>
      <div class="says">
        <h3 class="title">
          {{ title }}
          <Badge v-if="risk">{{ risk }}</Badge>
        </h3>
        <p v-if="line || $slots.line" class="line">
          <slot name="line">{{ line }}</slot>
        </p>
      </div>
      <slot name="aside" />
    </div>
    <slot />
    <div v-if="rows.length" class="rows">
      <div v-for="row in rows" :key="row.id" class="ink-ask__row row">
        <span class="ink-ask__line">
          <span class="ink-ask__head">
            <Badge v-if="row.badge">{{ row.badge }}</Badge>
            <span class="ink-ask__name">{{ row.title }}</span>
          </span>
          <span v-if="row.detail" class="ink-ask__detail">{{ row.detail }}</span>
          <slot v-if="!isSettled(row)" :is-locked="isLocked" name="place" :row="row" />
        </span>
        <span v-if="isSettled(row)" class="ink-ask__done" :class="{ 'ink-ask__returned': row.returned }">
          <Icon :name="row.sent ? 'check' : 'x'" :size="14" />
          <span>{{ row.sent ?? row.returned }}</span>
        </span>
        <Button
          v-else
          :aria-busy="row.pressing"
          :aria-disabled="row.pressing"
          :disabled="!canPress(row) || (isLocked && !row.pressing)"
          size="sm"
          @click="!isLocked && emit('row', row.id)"
        >
          {{ row.action }}
        </Button>
      </div>
    </div>
    <ErrorLine v-if="isRetrying && error" :text="error" />
    <div v-if="earlier" class="ink-ask__done">
      <Icon name="check" :size="14" />
      <span class="ink-ask__said">An earlier version was sent</span>
      <span class="ink-ask__when">{{ earlier }}</span>
    </div>
    <div v-if="go" class="acts">
      <Button
        :aria-busy="held === 'action'"
        :aria-disabled="held === 'action'"
        :disabled="!isReady || (!!rows.length && !left) || (isLocked && held !== 'action')"
        :variant="isDanger ? 'danger' : 'primary'"
        @click="!isLocked && emit('go')"
      >
        {{ does }}
      </Button>
      <Button
        :aria-busy="held === 'dismiss'"
        :aria-disabled="held === 'dismiss'"
        :disabled="isLocked && held !== 'dismiss'"
        variant="ghost"
        @click="!isLocked && emit('no')"
      >
        {{ no }}
      </Button>
    </div>
  </section>
</template>

<style scoped>
.card {
  --ink-fill: var(--surface-raised);
  @apply flex flex-col gap-4 rounded-lg p-4;
}

.head {
  @apply flex items-center gap-3;
}

.face {
  @apply flex-none;
}

.says {
  @apply min-w-0 flex-1;
}

.title {
  @apply m-0 ink-text-body-strong text-ink;
}

.line {
  @apply m-0 ink-text-small text-ink-secondary;
}

.rows {
  @apply flex flex-col divide-y divide-line border-t border-t-line;
}

.row {
  @apply px-0;
}

.acts {
  @apply flex flex-wrap items-center gap-2;
}
</style>

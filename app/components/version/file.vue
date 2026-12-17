<script lang="ts" setup>
import { Badge, Button, Icon, Tooltip } from "@cela/design";
import type { FileBody, RestoreNotice } from "~/composables/version/restore";
import type { RestorePlan, Turn, TurnFile } from "~/utils/conversation/turn/list";

const {
  file,
  turn,
  body,
  plan,
  notice,
  cwd,
  isRestoring = false,
  isCompact = true,
  isWrapped = true,
} = defineProps<{
  file: TurnFile;
  turn: Turn;
  body: FileBody;
  plan: RestorePlan;
  notice?: RestoreNotice;
  cwd?: string;
  isRestoring?: boolean;
  isCompact?: boolean;
  isWrapped?: boolean;
}>();
const emit = defineEmits<{ restore: [force: boolean]; undo: [] }>();

const point = computed(() => Turns.pointOf(turn));
const shown = computed(() =>
  cwd && file.path.startsWith(`${cwd}/`) ? file.path.slice(cwd.length + 1) : homePath(file.path),
);
const paired = computed(() => (body.kind === "paired" ? body.file : undefined));
// Only a diff that was waited on fades in, so stepping through turns already read stays instant.
const waited = ref(body.kind === "reading");
watch(
  () => body.kind,
  (kind) => {
    if (kind === "reading") waited.value = true;
  },
);
const note = computed(() => (body.kind === "reading" || body.kind === "pending" ? undefined : Diff.stateNote(body)));

const said = computed(() => {
  if (!notice) return "";
  const lines: Record<RestoreNotice["kind"], string> = {
    restored: `Put ${file.name} back the way it was before ${point.value}.`,
    undone: `${file.name} is back to what it was before the restore.`,
    conflict: `${file.name} changed outside this conversation since, by hand or from another session. Restoring overwrites that.`,
    failed: `Couldn't restore ${file.name}, because ${"reason" in notice ? notice.reason : ""}.`,
  };
  return lines[notice.kind];
});

const tell = computed(() => {
  const churn = file.churn
    ? `+${file.churn.added} −${file.churn.removed} in ${point.value}`
    : `changed in ${point.value}`;
  return `About ${homePath(file.path)}, ${churn}:`;
});
</script>

<template>
  <section class="file" :data-path="file.path" :data-kind="file.kind">
    <header
      class="head"
      data-cmt="file"
      :data-cmt-label="file.name"
      :data-cmt-tell="tell"
      :data-cmt-excerpt="homePath(file.path)"
    >
      <Icon class="icon" name="file" :size="12" />
      <Tooltip :label="homePath(file.path)">
        <span class="path">{{ shown }}</span>
      </Tooltip>
      <span v-if="file.churn" class="churn mono-meta">
        <span data-tone="add">+{{ file.churn.added }}</span>
        <span data-tone="remove">−{{ file.churn.removed }}</span>
      </span>
      <Badge v-if="file.kind === 'created' || file.kind === 'deleted'">
        {{ file.kind === "created" ? "new" : "deleted" }} in {{ turn.isOpen ? "this work" : "this turn" }}
      </Badge>
      <span class="spacer" />
      <Tooltip :label="plan.tip">
        <Button
          :aria-disabled="!plan.isEnabled"
          :disabled="isRestoring"
          size="sm"
          variant="secondary"
          @click="plan.isEnabled && emit('restore', false)"
        >
          {{ isRestoring ? "Restoring…" : "Restore" }}
        </Button>
      </Tooltip>
    </header>

    <div
      v-if="notice"
      class="notice"
      role="status"
      :data-tone="notice.kind === 'restored' || notice.kind === 'undone' ? 'success' : 'warning'"
    >
      <span>{{ said }}</span>
      <Button
        v-if="notice.kind === 'restored' && typeof notice.was === 'number'"
        class="act"
        :disabled="isRestoring"
        size="sm"
        variant="secondary"
        @click="emit('undo')"
      >
        Undo
      </Button>
      <!-- Overwriting work we never wrote is a second, deliberate act, never a retry of the first. -->
      <Button
        v-else-if="notice.kind === 'conflict'"
        class="act"
        :disabled="isRestoring"
        size="sm"
        variant="danger"
        @click="emit('restore', true)"
      >
        Overwrite anyway
      </Button>
    </div>

    <DiffSideBySide
      v-if="paired"
      class="diff"
      :data-waited="waited"
      :file="paired"
      :is-compact="isCompact"
      :is-wrapped="isWrapped"
      is-readonly
    />
    <p v-else-if="body.kind === 'reading'" class="note" aria-busy="true">Reading…</p>
    <p v-else-if="body.kind === 'pending'" class="note">
      Not in the version store yet. It shows up once the store catches up.
    </p>
    <div v-else-if="note?.tone === 'loud'" class="notice" data-tone="warning">
      {{ note.text }}
    </div>
    <p v-else-if="note" class="note">{{ note.text }}</p>
  </section>
</template>

<style scoped>
.head {
  @apply sticky top-0 z-2 flex items-center gap-2 border-t border-b border-t-line border-b-line bg-surface-raised py-1.5 pr-2.5 pl-3.5 text-ink-tertiary [--ink-fill:var(--surface)];
}

.icon {
  @apply flex-none;
}

.path {
  @apply min-w-0 truncate ink-text-caption font-mono font-medium text-ink;
}

.churn {
  @apply inline-flex flex-none gap-1.5;
}

[data-tone="add"] {
  @apply text-success;
}

[data-tone="remove"] {
  @apply text-danger;
}

.spacer {
  @apply flex-1;
}

.notice {
  @apply m-2 flex items-center gap-2 rounded-xl bg-surface ink-text-body font-sans;
}

.notice[data-tone="success"] {
  @apply text-success;
}

.act {
  @apply ml-auto;
}

.note {
  @apply m-0 px-3.5 py-2.5 ink-text-meta leading-normal text-ink-tertiary;
}

.note[aria-busy="true"] {
  @apply settle-late;
}

.diff[data-waited="true"] {
  @apply settle;
}
</style>

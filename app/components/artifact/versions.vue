<script lang="ts" setup>
import { Button, Chip, Tooltip } from "@cela/design";
import type { BaselineOrigin, FileVersion } from "~~/shared/types/version";

const {
  baseline,
  head,
  list,
  reading = false,
  skipped,
  slug,
  unreachable = false,
} = defineProps<{
  baseline?: BaselineOrigin;
  head?: FileVersion;
  list: FileVersion[];
  reading?: boolean;
  skipped?: string;
  slug: string;
  unreachable?: boolean;
}>();

const at = defineModel<number>();

// Short labels for the strip only; the sentence and its tone come from the vocabulary History shares.
const BASELINE_SHORT: Record<BaselineOrigin, string> = {
  absent: "",
  exact: "",
  reconstructed: "reconstructed",
  unknown: "unknown baseline",
};

const note = computed(() => (baseline ? Diff.baselineNote(baseline) : undefined));
const short = computed(() => (baseline ? BASELINE_SHORT[baseline] : ""));

const onHead = computed(() => !at.value || at.value === head?.turn);
// One version is the page itself, so the strip comes with the second one.
const isBare = computed(() => list.length < 2 && !unreachable && !skipped && !short.value);

const pick = (version: FileVersion): void => {
  at.value = version.turn === head?.turn ? undefined : version.turn;
};

const ageOf = (version: FileVersion): string => {
  return version.at ? relativeAge(new Date(version.at).toISOString()) : "";
};

// The baseline belongs to the first version, so its sentence rides there rather than on every tab.
const titleOf = (version: FileVersion, index: number): string => {
  const age = ageOf(version);
  const head = `${version.by} · t${version.turn}${age ? ` · ${age}` : ""} · +${version.added} −${version.removed}`;
  return index === 0 && note.value ? `${head} · ${note.value.text}` : head;
};

const tellOf = (version: FileVersion, index: number): string => {
  return `On v${index + 1} of ${slug}, written at turn ${version.turn} by ${version.by}`;
};
</script>

<template>
  <div v-if="!isBare" class="strip" data-region="version-tabs">
    <div class="tabs" aria-label="Versions of this artifact">
      <Tooltip v-for="(version, index) in list" :key="version.turn" :label="titleOf(version, index)" side="bottom">
        <Chip
          class="tab"
          data-cmt="version"
          :data-cmt-label="`v${index + 1}`"
          :data-cmt-tell="tellOf(version, index)"
          :pressed="version.turn === (at ?? head?.turn)"
          @click="pick(version)"
        >
          v{{ index + 1 }}
        </Chip>
      </Tooltip>

      <span v-if="unreachable" class="note" data-tone="loud">the version store could not be read</span>
      <span v-else-if="skipped" class="note">not versioned, {{ skipped }}</span>
      <Tooltip v-else-if="short" :label="note?.text ?? ''" :open="note?.text ? undefined : false">
        <span class="note" :data-tone="note?.tone" tabindex="0">{{ short }}</span>
      </Tooltip>
    </div>

    <span class="spacer" />

    <span v-if="reading" class="note reading">reading…</span>
    <Button v-if="!onHead" size="sm" @click="at = undefined">Latest</Button>
  </div>
</template>

<style scoped>
.strip {
  @apply flex items-center gap-2 border-b border-b-line px-0 pt-2 pb-2.5;
}

.tabs {
  @apply flex min-w-0 scrollbar-none items-center gap-1 overflow-x-auto;
}

.tab {
  @apply flex-none whitespace-nowrap;
}

.spacer {
  @apply flex-1;
}

.note {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink-tertiary;
}

/* Loud is a warning, never an error: an honest gap is not a failure. */
.note[data-tone="loud"] {
  @apply text-ink;
}
</style>

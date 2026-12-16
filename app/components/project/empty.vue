<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
const { dropping } = defineProps<{ dropping: number }>();
const emit = defineEmits<{ choose: [] }>();

const flow = $projectFlow();
const canPick = ShellPicks.canPick();
</script>

<template>
  <section class="empty" aria-label="Your first project">
    <div class="stack">
      <div class="said">
        <h1 class="headline">Folders in, an organisation out.</h1>
        <p class="sub">
          Pick the folders of one project. The sidecar reads them and proposes how the work divides. You decide, and it
          starts one lead for each part.
        </p>
      </div>
      <div class="well" :data-on="dropping > 0">
        <template v-if="dropping">
          <span class="drop">Drop to add {{ plural(dropping, "folder") }}</span>
        </template>
        <template v-else>
          <ProjectPickGate is-labelled tip="Opens your system's folder picker · ⌘O">
            <Button :disabled="!canPick" size="sm" @click="emit('choose')">{{
              canPick ? "Choose folders" : ShellPicks.staleFor("folders")
            }}</Button>
          </ProjectPickGate>
          <span v-if="canPick" class="or">or drop them anywhere in this window</span>
          <ErrorLine v-if="flow.isDropRefused" :text="flow.staleTip('folders')" />
        </template>
      </div>
      <span class="foot">It only reads your folders. Nothing starts until you press Create.</span>
    </div>
  </section>
</template>

<style scoped>
.empty {
  @apply flex size-full flex-col items-center justify-center bg-surface p-6;
}

.stack {
  @apply flex w-140 max-w-full flex-col items-center gap-7 text-center;
}

.said {
  @apply flex flex-col items-center gap-2.5;
}

.headline {
  @apply m-0 ink-text-display font-medium tracking-tight text-balance;
}

.sub {
  @apply m-0 max-w-118 ink-text-body-lg text-pretty text-ink-secondary;
}

.well {
  @apply box-border flex w-full flex-col items-center gap-3 rounded-lg border-2 border-dashed border-line-strong p-8 transition-colors duration-quick ease-out;
}

.well[data-on="true"] {
  @apply border-line-strong bg-surface-raised;
}

.drop {
  @apply ink-text-body-lg font-medium text-ink;
}

.or {
  @apply ink-text-caption text-ink-secondary;
}

.foot {
  @apply ink-text-caption text-ink-tertiary;
}
</style>

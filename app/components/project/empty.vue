<script lang="ts" setup>
const { dropping } = defineProps<{ dropping: number }>();
const emit = defineEmits<{ choose: [] }>();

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
          <UiButton
            :data-tip="canPick ? `Opens your system's folder picker · ⌘O` : undefined"
            :disabled="!canPick"
            size="sm"
            @click="emit('choose')"
            >{{ canPick ? "Choose folders" : ShellPicks.staleFor("folders") }}</UiButton
          >
          <span v-if="canPick" class="or">or drop them anywhere in this window</span>
        </template>
      </div>
      <span class="foot">It only reads your folders. Nothing starts until you press Create.</span>
    </div>
  </section>
</template>

<style scoped>
.empty {
  @apply flex size-full flex-col items-center justify-center bg-raised p-6;
}

.stack {
  @apply flex w-140 max-w-full flex-col items-center gap-7 text-center;
}

.said {
  @apply flex flex-col items-center gap-2.5;
}

.headline {
  @apply m-0 typo-display font-extrabold tracking-tight text-balance;
}

.sub {
  @apply m-0 max-w-118 typo-body-lg text-muted text-pretty;
}

.well {
  @apply box-border flex w-full flex-col items-center gap-3 rounded-box border-2 border-dashed border-border-strong p-8 transition-colors duration-(--duration-fast) ease-out;
}

.well[data-on="true"] {
  @apply border-primary bg-primary-soft;
}

.drop {
  @apply typo-body-lg font-bold text-primary-deep;
}

.or {
  @apply typo-caption text-muted;
}

.foot {
  @apply typo-caption text-subtle;
}
</style>

<script lang="ts" setup>
const { branches, place } = $code();
</script>

<template>
  <div class="window" data-region="git-window">
    <template v-if="branches.view?.root">
      <CodeWindowBranches class="branches" />
      <CodeWindowLog class="log" />
      <CodeWindowPicked class="picked" />
      <CodeWindowAsk />
    </template>
    <p v-else-if="branches.view" class="none">{{ basename(place.folder) }} isn't in git yet</p>
  </div>
</template>

<style scoped>
.window {
  @apply @container/git flex size-full min-h-0;
}

.branches {
  @apply w-68 flex-none border-r border-r-line;
}

.log {
  @apply min-w-0 flex-1;
}

.picked {
  @apply w-87 flex-none border-l border-l-line;
}

.none {
  @apply state-pane;
}

@container git (max-width: 62rem) {
  .branches {
    @apply w-52;
  }

  .picked {
    @apply w-68;
  }
}
</style>

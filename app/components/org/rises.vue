<script lang="ts" setup>
import { Film } from "@cela/design";

const leaving = $leaving();
</script>

<template>
  <Teleport to="body">
    <Film
      v-for="[key, one] in leaving.rises"
      :key="key"
      class="rise"
      aria-hidden="true"
      :make="(root) => ProjectFilms.rise(root, one)"
      @end="leaving.settle(key)"
    />
  </Teleport>
</template>

<style scoped>
.rise {
  @apply pointer-events-none fixed inset-0 z-30;
}
</style>

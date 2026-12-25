<script lang="ts" setup>
import { MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";

const emit = defineEmits<{ close: [] }>();

const sidecar = $sidecar();
const stage = $face();
const web = $web();
const review = $review();
const made = useMade();
const talker = useTalker(() => sidecar.sessionKey);
const { go, here, places } = useFacePlaces();

const changed = computed(() => review.files.length);
// The pill is the list's own first line, so what is open stands there alone.
const pages = computed(() => made.entries.value.filter((one) => here.value || one.slug !== made.selected.value));
const others = computed(() => places.value.filter((one) => one !== here.value));

const openPage = (slug: string): void => {
  made.selected.value = slug;
  stage.set("artifacts");
  emit("close");
};

const openPlace = (place: FacePlace): void => {
  go(place);
  emit("close");
};
</script>

<template>
  <MenuList :label="`What ${talker.name} made`" data-region="face-menu">
    <template v-if="pages.length">
      <MenuLabel>{{ talker.name }} made</MenuLabel>
      <div class="pages">
        <MenuItem
          v-for="meta in pages"
          :key="meta.slug"
          data-region="artifact-row"
          :data-kind="meta.kind"
          :data-slug="meta.slug"
          @click="openPage(meta.slug)"
        >
          <template #lead>
            <ArtifactKindIcon :meta="meta" :page="meta.slug === made.selected.value ? web.page : undefined" />
          </template>
          <span class="name">{{ Artifacts.nameOf(meta) }}</span>
          <template v-if="meta.updated" #end>
            <time class="end" :datetime="meta.updated">{{ When.brief(meta.updated) }}</time>
          </template>
        </MenuItem>
      </div>
      <MenuSeparator />
    </template>
    <MenuItem v-for="place in others" :key="place" :icon="FACE_PLACES[place].icon" @click="openPlace(place)">
      {{ FACE_PLACES[place].label }}
      <template v-if="place === 'changes' && changed" #end>
        <span class="end">{{ plural(changed, "file") }}</span>
      </template>
    </MenuItem>
    <MenuSeparator />
    <FaceOpenLink @opened="emit('close')" />
  </MenuList>
</template>

<style scoped>
.pages {
  @apply max-h-80 overflow-y-auto;
}

.name {
  @apply truncate;
}

.end {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums;
}
</style>

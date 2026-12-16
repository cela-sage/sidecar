<script lang="ts" setup>
import { Button, MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";

const {
  current,
  effort,
  hasHistory = false,
  scope,
} = defineProps<{
  current?: string;
  effort?: string;
  hasHistory?: boolean;
  scope: string;
}>();

const emit = defineEmits<{ done: []; level: [level: string]; pick: [id: string] }>();

const models = $models();
const isOlder = ref(false);
const asking = ref<string>();

const running = computed(() => (effort ? SessionModels.levelOn(effort, current) : undefined));
const olderName = computed(() => (current && models.isOlder(current) ? models.nameOf(current) : ""));
// Measured on 2.1.317: Claude Code warns of the re-read on every older model that takes effort, and on no 5.5 or 5.1.
const rereads = computed(() => hasHistory && models.isOlder(current) && SessionModels.takesEffort(current));

onMounted(() => void models.load());

const pick = (id: string): void => {
  if (id === current) return emit("done");
  if (!hasHistory) return emit("pick", id);
  asking.value = id;
};

const confirm = (): void => {
  if (asking.value) emit("pick", asking.value);
};

const pickLevel = (level: string): void => {
  if (!SessionModels.lacks(level, current)) emit("level", level);
};
</script>

<template>
  <div v-if="asking" class="confirm" role="alertdialog" :aria-label="`Switch to ${models.nameOf(asking)}?`">
    <span class="title">Switch to {{ models.nameOf(asking) }}?</span>
    <span class="about">The next reply re-reads the whole history, so it is slower and uses more tokens.</span>
    <span class="actions">
      <Button size="sm" variant="ghost" @click="asking = undefined">Back</Button>
      <Button size="sm" variant="primary" @click="confirm">Switch</Button>
    </span>
  </div>
  <MenuList v-else label="Model and effort">
    <slot name="lead" />
    <MenuLabel>Model for {{ scope }}</MenuLabel>
    <MenuItem
      v-for="one in models.list.current"
      :key="one.id"
      :checked="one.id === current"
      :detail="one.about"
      radio
      @click="pick(one.id)"
    >
      {{ one.name }}
    </MenuItem>
    <template v-if="isOlder">
      <template v-for="group in models.list.older" :key="group.family">
        <MenuLabel>{{ group.family }}</MenuLabel>
        <MenuItem v-for="one in group.models" :key="one.id" :checked="one.id === current" radio @click="pick(one.id)">
          {{ one.name }}
        </MenuItem>
      </template>
    </template>
    <MenuItem v-else opens @click="isOlder = true">
      Older models
      <template v-if="olderName" #end>
        <span class="value">{{ olderName }}</span>
      </template>
    </MenuItem>
    <MenuSeparator />
    <ModelLevels :current="current" :running="running?.id" @pick="pickLevel" />
    <p v-if="rereads" class="rereads" role="note">
      On this model the next reply re-reads the history, so it is slower and uses more tokens.
    </p>
  </MenuList>
</template>

<style scoped>
.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}

.title {
  @apply ink-text-caption font-medium;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.value {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.rereads {
  @apply m-0 px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}
</style>

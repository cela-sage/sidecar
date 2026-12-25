<script lang="ts" setup>
import {
  AgentAvatar,
  Icon,
  MenuField,
  MenuHead,
  MenuItem,
  MenuLabel,
  MenuList,
  type AskTargetGroup,
} from "@cela/design";

const {
  find,
  groups,
  leftOut = [],
} = defineProps<{
  find: string;
  groups: AskTargetGroup[];
  /** Where it goes already, which the button says. */
  leftOut?: string[];
}>();
const emit = defineEmits<{ pick: [id: string] }>();

const isOpen = ref(false);
const query = ref("");
const shown = computed(() => {
  const words = query.value.trim().toLowerCase();
  return groups.flatMap(({ label, targets }) => {
    const found = targets.filter(
      ({ id, label: name, note = "" }) => !leftOut.includes(id) && `${name} ${note}`.toLowerCase().includes(words),
    );
    return found.length ? [{ label, targets: found }] : [];
  });
});

const pick = (id?: string): void => {
  if (!id) return;
  isOpen.value = false;
  emit("pick", id);
};

watch(isOpen, () => (query.value = ""));
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :label="find" placement="bottom" width="w-72">
    <template #trigger><slot /></template>
    <MenuList :label="find" :rows="9">
      <MenuHead>
        <MenuField v-model="query" :label="find" :placeholder="find" @enter="pick(shown[0]?.targets[0]?.id)" />
      </MenuHead>
      <template v-for="group in shown" :key="group.label">
        <MenuLabel>{{ group.label }}</MenuLabel>
        <MenuItem v-for="one in group.targets" :key="one.id" @click="pick(one.id)">
          <template #lead>
            <AgentAvatar v-if="one.agent" v-bind="one.agent" :animated="false" :size="20" />
            <span v-else class="hash"><Icon name="hash" :size="14" /></span>
          </template>
          {{ one.label }}
          <template #end>
            <span v-if="one.note" class="note">{{ one.note }}</span>
          </template>
        </MenuItem>
      </template>
      <p v-if="!shown.length" class="state-list">Nobody matches {{ query.trim() }}</p>
    </MenuList>
  </Popover>
</template>

<style scoped>
.hash {
  @apply grid size-5 flex-none place-items-center;
}

.note {
  @apply ink-text-caption text-ink-tertiary;
}
</style>

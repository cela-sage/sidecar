<script lang="ts" setup>
import { MenuItem, MenuSeparator } from "@cela/design";
import type { ConversationAction } from "~/composables/conversation/actions";

const { groups } = defineProps<{ groups: ConversationAction[][] }>();
const emit = defineEmits<{ act: [action: ConversationAction] }>();
</script>

<template>
  <template v-for="group in groups" :key="group[0]?.id">
    <MenuSeparator />
    <MenuItem
      v-for="action in group"
      :key="action.id"
      :danger="action.danger"
      :detail="action.detail"
      :disabled="action.disabled"
      @click="emit('act', action)"
    >
      {{ action.label }}
    </MenuItem>
  </template>
</template>

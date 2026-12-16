<script lang="ts" setup>
import { MenuItem } from "@cela/design";

const {
  ariaPressed,
  danger = false,
  disabled = false,
  kbd,
} = defineProps<{
  ariaPressed?: boolean;
  danger?: boolean;
  disabled?: boolean;
  kbd?: string;
}>();
</script>

<template>
  <MenuItem :checked="ariaPressed" :danger="danger" :disabled="disabled" :kbd="kbd"><slot /></MenuItem>
</template>

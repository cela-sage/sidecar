<script lang="ts" setup>
import { Chip, IconButton, type IconName, Tooltip } from "@cela/design";

// An inset one sits with others inside a single island instead of being an island of its own.
export type ActionShape = "inset" | "island" | "pill";

const KEYCAP: Record<string, string> = { alt: "⌥", cmd: "⌘", ctrl: "⌃", enter: "↵", esc: "esc", opt: "⌥", shift: "⇧" };

const {
  icon,
  isDisabled,
  isOn,
  isPressed,
  label,
  shape,
  size = "md",
  tip,
} = defineProps<{
  icon: IconName;
  isDisabled?: boolean;
  isOn?: boolean;
  isPressed?: boolean;
  label?: string;
  shape: ActionShape;
  size?: "sm" | "md";
  tip: string;
}>();

const emit = defineEmits<{ click: [event: MouseEvent] }>();

const capsOf = (keys: string): string =>
  keys
    .split(/\s+/)
    .map((key) => KEYCAP[key.toLowerCase()] ?? key)
    .join("");

// A tip names its keys in braces, "Close · {cmd W}": one key cap goes to the tooltip's kbd, several stay in the words.
const keys = computed(() => [...tip.matchAll(/\{([^}]+)\}/g)].map(([, one = ""]) => one));
const kbd = computed(() => (keys.value.length === 1 && keys.value[0] ? capsOf(keys.value[0]) : undefined));
const words = computed(() =>
  kbd.value
    ? tip.replace(/\s*·?\s*\{[^}]+\}/, "").trim()
    : tip.replace(/\{([^}]+)\}/g, (_, one: string) => capsOf(one)),
);
</script>

<template>
  <Tooltip :kbd="kbd" :label="words">
    <Chip
      v-if="label || shape === 'pill'"
      :aria-label="label ? undefined : words"
      :class="shape"
      :disabled="isDisabled"
      :icon="icon"
      :pressed="isOn || isPressed"
      :value="label"
      @click="emit('click', $event)"
    />
    <IconButton
      v-else
      :class="shape"
      :disabled="isDisabled"
      :icon="icon"
      :label="words"
      :pressed="isOn || isPressed"
      :size="size === 'sm' || shape === 'inset' ? 'sm' : 'md'"
      @click="emit('click', $event)"
    />
  </Tooltip>
</template>

<style scoped>
.island {
  @apply bg-surface-raised hover:bg-line;
}
</style>

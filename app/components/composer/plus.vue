<script lang="ts" setup>
import { IconButton, MenuItem, MenuList, Tooltip, type IconName } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { MentionSign } from "~/utils/mentions";

const {
  label = "Add to your message",
  shelf,
  signs = [],
} = defineProps<{
  label?: string;
  /** Where the rows stand inside the prompt. */
  shelf?: HTMLElement;
  signs?: MentionSign[];
}>();
const emit = defineEmits<{ files: [files: File[]]; sign: [sign: MentionSign] }>();

const isOpen = defineModel<boolean>("open", { default: false });

const SIGNS: Record<MentionSign, { icon: IconName; label: string }> = {
  "@": { icon: "atSign", label: "Mention someone" },
  "!": { icon: "ticket", label: "Point at a ticket" },
  "#": { icon: "hash", label: "Point at a team" },
};

const picker = useTemplateRef<HTMLInputElement>("picker");
const toggle = useTemplateRef<HTMLElement>("toggle");

const close = (): void => {
  isOpen.value = false;
};

const attach = (): void => {
  close();
  picker.value?.click();
};

const point = (sign: MentionSign): void => {
  close();
  emit("sign", sign);
};

const onPicked = (): void => {
  emit("files", [...(picker.value?.files ?? [])]);
  if (picker.value) picker.value.value = "";
};

onClickOutside(() => shelf, close, { ignore: [toggle] });
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });
</script>

<template>
  <span class="plus">
    <input ref="picker" class="picker" multiple type="file" @change="onPicked" />
    <span ref="toggle">
      <Tooltip :label="isOpen ? 'Close' : label">
        <IconButton
          :aria-expanded="isOpen"
          class="toggle"
          :data-open="isOpen"
          icon="plus"
          :label="isOpen ? 'Close' : label"
          @click="isOpen = !isOpen"
        />
      </Tooltip>
    </span>
    <ComposerShelf :open="isOpen" :to="shelf">
      <slot :close="close">
        <MenuList data-region="composer-plus" flat :label="label">
          <MenuItem icon="paperclip" @click="attach">Attach a file</MenuItem>
          <MenuItem v-for="sign in signs" :key="sign" :icon="SIGNS[sign].icon" @click="point(sign)">
            {{ SIGNS[sign].label }}
            <template #end>
              <span class="sign">{{ sign }}</span>
            </template>
          </MenuItem>
          <slot name="more" />
        </MenuList>
      </slot>
    </ComposerShelf>
  </span>
</template>

<style scoped>
.plus {
  @apply flex flex-none items-center;
}

.picker {
  @apply hidden;
}

.toggle {
  @apply transition-[rotate] duration-quick ease-out;
}

.toggle[data-open="true"] {
  @apply rotate-45;
}

.sign {
  @apply px-1 ink-text-caption text-ink-tertiary;
}

@media (prefers-reduced-motion: reduce) {
  .toggle {
    @apply transition-none;
  }
}
</style>

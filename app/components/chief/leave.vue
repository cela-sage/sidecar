<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const chief = $chief();
const comment = $comment();
const front = $frontProject();
const says = computed(() => `Back to ${front.project?.name ?? "the project"}`);

useShortcuts({}, { dismiss: chief.leave, layer: Layer.Surface, when: () => !chief.job && !comment.isArmed });
</script>

<template>
  <Tooltip kbd="esc" :label="says">
    <IconButton icon="minimize" :label="says" @click="chief.leave" />
  </Tooltip>
</template>

<script lang="ts" setup>
import { IconButton, Tabs, Tooltip } from "@cela/design";
import type { RuleAddress } from "~~/lib/rule/store";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { address, from } = defineProps<{ address: RuleAddress; from: RuleAddress }>();

const cover = $cover();
const tree = useOrgTree();

const place = computed(() => RulePlaces.of(tree.value, address));
const idOf = ({ domain, project, team }: RuleAddress): string => team ?? domain ?? project;
const levels = computed(() => RulePlaces.of(tree.value, from).levels);
const tabs = computed(() => levels.value.map((one) => ({ id: idOf(one.address), label: one.name })));
const here = computed(() => idOf(address));

const go = (id?: string): void => {
  const level = levels.value.find((one) => idOf(one.address) === id);
  if (level) cover.openRules(level.address, from);
};

useShortcuts({}, { dismiss: cover.close, layer: Layer.Surface });
</script>

<template>
  <section class="rules" :aria-label="`${place.name}'s rules`" data-region="rules">
    <header class="head window-head">
      <div class="whose">
        <h1 class="title">Rules</h1>
        <Tabs v-if="tabs.length > 1" label="Whose rules" :model-value="here" :tabs="tabs" @update:model-value="go" />
      </div>
      <Tooltip kbd="esc" label="Close">
        <IconButton icon="minimize" label="Close rules" @click="cover.close()" />
      </Tooltip>
    </header>
    <RuleCard :key="here" :address="address" class="card" :place="place" />
    <ConversationPrompt is-quiet />
  </section>
</template>

<style scoped>
.rules {
  @apply absolute inset-0 z-23 flex flex-col bg-surface;
}

.head {
  @apply flex h-16 flex-none items-center justify-between gap-3 border-b border-b-line pr-3 pl-5;
}

.title {
  @apply m-0 ink-text-subheading;
}

.whose {
  @apply flex min-w-0 items-center gap-4;
}

.card {
  @apply min-h-0 flex-1;
}
</style>

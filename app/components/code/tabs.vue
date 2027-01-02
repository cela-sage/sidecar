<script lang="ts" setup>
import { FileIcon, Icon, IconButton, Tooltip } from "@cela/design";
import type { CodeTab } from "~/types/code";

const actions = defineModel<HTMLElement>("actions");

const { picked, tabs } = $code();
const ticket = $ticket();
const row = useTemplateRef<HTMLElement>("row");
const place = useTemplateRef<HTMLElement>("place");
watch(place, (el) => (actions.value = el ?? undefined));

const isCurrent = (tab: CodeTab): boolean => tab.path === tabs.current?.path;

const nameOf = ({ path }: CodeTab): string => {
  const name = basename(path);
  const isTwin = tabs.all.some((one) => one.path !== path && basename(one.path) === name);
  return isTwin ? path.split("/").slice(-2).join("/") : name;
};

const hasOthers = computed(
  () => picked.files.length > 1 && picked.files.some((one) => one.path === tabs.current?.path),
);

watch(
  () => tabs.current?.path,
  () => void nextTick(() => row.value?.querySelector('[data-current="true"]')?.scrollIntoView({ inline: "nearest" })),
);
</script>

<template>
  <header class="tabs window-head">
    <div ref="row" class="row" role="tablist" aria-label="Open files">
      <div
        v-for="tab in tabs.all"
        :key="tab.path"
        class="tab"
        :data-current="isCurrent(tab)"
        :data-loose="!!tab.isLoose"
        @auxclick.middle="tabs.close(tab.path)"
      >
        <Tooltip :delay="700" :label="tab.path">
          <button
            class="name plain-button focusable"
            role="tab"
            type="button"
            :aria-selected="isCurrent(tab)"
            @click="tabs.show(tab.path)"
            @dblclick="tabs.fix(tab.path)"
          >
            <FileIcon :name="tab.path" />
            <span class="words">{{ nameOf(tab) }}</span>
            <CodeFace v-if="tab.agent" :agent="tab.agent" />
          </button>
        </Tooltip>
        <button class="shut plain-button focusable" type="button" aria-label="Close" @click="tabs.close(tab.path)">
          <Icon name="x" :size="12" />
        </button>
      </div>
    </div>
    <template v-if="hasOthers">
      <Tooltip label="File before">
        <IconButton icon="chevronUp" label="File before" size="sm" @click="picked.step(-1)" />
      </Tooltip>
      <Tooltip label="Next file">
        <IconButton icon="chevronDown" label="Next file" size="sm" @click="picked.step(1)" />
      </Tooltip>
    </template>
    <div ref="place" class="actions" />
    <CodeChatOpen v-if="!ticket.hasChat" />
  </header>
</template>

<style scoped>
.tabs {
  @apply flex h-12 flex-none items-center gap-1 border-b border-b-line px-3;
}

.row {
  @apply flex min-w-0 flex-1 scrollbar-none items-center gap-1 overflow-x-auto;
}

.tab {
  @apply flex h-8 flex-none items-center rounded-lg text-ink-secondary;
}

.tab:is(:hover, [data-current="true"]) {
  @apply bg-surface-raised text-ink [--ink-fill:var(--surface)];
}

.name {
  @apply inline-flex h-full items-center gap-2 rounded-lg pr-3 pl-3 ink-text-body;
}

.tab[data-loose="true"] .words {
  @apply italic;
}

.shut {
  @apply hidden;
}

.tab[data-current="true"] .name {
  @apply pr-1.5;
}

.tab[data-current="true"] .shut {
  @apply mr-1.5 inline-flex rounded-md p-1 text-ink-secondary;
}

.shut:hover {
  @apply bg-ink/10 text-ink;
}

.actions {
  @apply flex flex-none items-center gap-2 pl-2;
}

.actions:empty {
  @apply hidden;
}
</style>

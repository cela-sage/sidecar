<script lang="ts" setup>
import { Button } from "@cela/design";
import type { PluginOffer, PluginScope } from "~~/shared/types/plugins";

const { offers, refused, working, workingWord } = defineProps<{
  offers: PluginOffer[];
  refused: Partial<Record<string, string>>;
  working?: string;
  workingWord: string;
}>();
const emit = defineEmits<{ install: [offer: PluginOffer, scope: PluginScope] }>();

const SHOWN_MAX = 60;
const WHERE: { scope: PluginScope; name: string }[] = [
  { scope: "user", name: "All projects" },
  { scope: "project", name: "This project, shared" },
  { scope: "local", name: "This project, only you" },
];

const installs = new Intl.NumberFormat("en", { maximumFractionDigits: 1, notation: "compact" });
const shown = computed(() => offers.slice(0, SHOWN_MAX));

const installsOf = ({ installs: count }: PluginOffer): string | undefined =>
  count ? `${installs.format(count).toLowerCase().replace("m", "M")} installs` : undefined;
</script>

<template>
  <ConversationSheetRow
    v-for="offer in shown"
    :key="offer.id"
    :name="offer.name"
    :sub="offer.description"
    :tag="installsOf(offer)"
  >
    <template #end>
      <span v-if="working === offer.id" class="working" role="status">{{ workingWord }}</span>
      <UiPopover v-else :estimated-height="170" placement="bottom" width="w-74">
        <template #trigger="{ open: isPicking }">
          <Button :aria-expanded="isPicking" aria-haspopup="menu" size="sm">Install</Button>
        </template>
        <template #default="{ close: done }">
          <div class="where" role="menu" aria-label="Where it installs">
            <span class="where-title">Install it for</span>
            <button
              v-for="place in WHERE"
              :key="place.scope"
              class="place plain-button focusable"
              role="menuitem"
              type="button"
              @click="
                done();
                emit('install', offer, place.scope);
              "
            >
              <span class="place-name">{{ place.name }}</span>
              <span class="place-flag">--scope {{ place.scope }}</span>
            </button>
          </div>
        </template>
      </UiPopover>
    </template>
    <span v-if="refused[offer.id]" class="refused" role="status">{{ refused[offer.id] }}</span>
  </ConversationSheetRow>
  <div v-if="offers.length > shown.length" class="cut" role="status">
    The first {{ SHOWN_MAX }} of {{ offers.length }}, so search for the rest
  </div>
</template>

<style scoped>
.working {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.refused {
  @apply px-2 pb-2 ink-text-caption text-pretty text-danger;
}

.where {
  @apply flex flex-col gap-0.5 p-1;
}

.where-title {
  @apply px-2 pt-1.5 pb-1 ink-text-caption font-medium;
}

.place {
  @apply flex flex-col gap-0.5 rounded-md border-0 bg-transparent px-2 py-1.75 text-left;
}

.place:hover {
  @apply bg-surface-raised;
}

.place-name {
  @apply ink-text-small font-medium text-ink;
}

.place-flag {
  @apply font-mono ink-text-caption text-ink-secondary;
}

.cut {
  @apply px-2 py-3 text-center ink-text-caption text-ink-secondary;
}
</style>

<script lang="ts" setup>
import { Button, MenuItem, MenuLabel, MenuList } from "@cela/design";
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
      <Popover v-else align="end" placement="bottom" width="w-74">
        <template #trigger="{ open: isPicking }">
          <Button :aria-expanded="isPicking" aria-haspopup="menu" size="sm">Install</Button>
        </template>
        <template #default="{ close: done }">
          <MenuList label="Where it installs">
            <MenuLabel>Install it for</MenuLabel>
            <MenuItem
              v-for="place in WHERE"
              :key="place.scope"
              :detail="`--scope ${place.scope}`"
              @click="
                done();
                emit('install', offer, place.scope);
              "
            >
              {{ place.name }}
            </MenuItem>
          </MenuList>
        </template>
      </Popover>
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

.cut {
  @apply px-2 py-3 text-center ink-text-caption text-ink-secondary;
}
</style>

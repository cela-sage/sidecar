<script lang="ts" setup>
import { Button, ErrorLine, MenuItem, MenuLabel, MenuList } from "@cela/design";
import type { PluginOffer, PluginScope } from "~~/shared/types/conversation/plugin";

const { offers, refused, scopes, working, workingWord } = defineProps<{
  offers: PluginOffer[];
  refused: Partial<Record<string, string>>;
  scopes: PluginScope[];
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
const places = computed(() => WHERE.filter(({ scope }) => scopes.includes(scope)));

const installsOf = ({ installs: count }: PluginOffer): string | undefined =>
  count ? `${installs.format(count).toLowerCase().replace("m", "M")} installs` : undefined;
</script>

<template>
  <CommandSheetRow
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
              v-for="place in places"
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
    <ErrorLine v-if="refused[offer.id]" class="refused" :text="refused[offer.id] ?? ''" />
  </CommandSheetRow>
  <div v-if="offers.length > shown.length" class="cut" role="status">
    The first {{ SHOWN_MAX }} of {{ offers.length }}, so search for the rest
  </div>
</template>

<style scoped>
.working {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.refused {
  @apply px-2 pb-2;
}

.cut {
  @apply px-2 py-3 text-center ink-text-caption text-ink-secondary;
}
</style>

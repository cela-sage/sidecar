<script lang="ts" setup>
import type { LookColor } from "~~/shared/types/look";
import type { OrgConversation } from "~/utils/org";

const MEMBERS = 5;

const { domain } = defineProps<{ domain: string }>();

const tree = useOrgTree();
const { data: picks, error, refresh } = useApi(() => api.look.colors(domain));
const { run: paint } = useAction(api.look.paint);
useEvents().on("look.changed", () => void refresh());

const failure = ref<string>();
const pointed = ref<LookColor>();
const said = ref<string>();

const home = computed(() => tree.value.projects.flatMap((one) => one.domains).find((one) => one.meta.slug === domain));
const people = computed((): OrgConversation[] => {
  const { leads = [], teams = [] } = home.value ?? {};
  return [...leads, ...teams.flatMap((team) => team.leads)].filter(({ agent }) => agent).slice(0, MEMBERS + 1);
});

const line = computed(() => {
  if (!picks.value) return "";
  if (!pointed.value) return said.value ?? capital(picks.value.color);
  const holder = picks.value.choices.find(({ color }) => color === pointed.value)?.holder;
  return holder ? `${capital(pointed.value)} is ${holder}'s. Pick it and they trade.` : capital(pointed.value);
});

const pick = async (color: LookColor): Promise<void> => {
  if (!picks.value || picks.value.color === color) return;
  const { choices, color: was } = picks.value;
  const holder = choices.find((one) => one.color === color)?.holder;
  failure.value = await failureOf(
    () => paint(domain, color),
    (reason) => failLine(reason, "The color did not change."),
  );
  if (failure.value) return;
  said.value = holder ? `${capital(color)}. ${holder} has ${was} now.` : capital(color);
  pointed.value = undefined;
};
</script>

<template>
  <ConversationAttachedColorCard
    v-if="picks"
    :failure="failure"
    :label="`Colors for ${picks.title}`"
    :line="line"
    :wearers="people.map(({ agent, key }) => ({ key, name: agent?.name ?? '' }))"
  >
    <template #wearer="{ at }">
      <OrgAgentIcon
        v-if="people[at]"
        :face="people[at].agent"
        :name="people[at].agent?.name"
        :presence="Org.presenceOf(people[at])"
        :role="people[at].role"
        :size="at ? 40 : 64"
      />
    </template>
    <ConversationAttachedSwatches
      :chosen="picks.color"
      role="radiogroup"
      aria-label="Color"
      @pick="pick"
      @point="pointed = $event"
    />
  </ConversationAttachedColorCard>
  <p v-else-if="error" class="gone">{{ failLine(error, "These colors can't be shown.") }}</p>
</template>

<style scoped>
.gone {
  @apply state-line;
}
</style>

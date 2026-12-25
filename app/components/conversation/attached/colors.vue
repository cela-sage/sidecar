<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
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
  <section v-if="picks" class="card" :aria-label="`Colors for ${picks.title}`">
    <div class="people">
      <div v-for="(one, at) in people" :key="one.key" class="person" :data-lead="at === 0">
        <OrgAgentIcon
          :face="one.agent"
          :name="one.agent?.name"
          :presence="Org.presenceOf(one)"
          :role="one.role"
          :size="at ? 40 : 64"
        />
        <span class="name">{{ one.agent?.name }}</span>
      </div>
    </div>
    <div class="colors" role="radiogroup" aria-label="Color" @pointerleave="pointed = undefined">
      <button
        v-for="{ color } in picks.choices"
        :key="color"
        class="color plain-button focusable"
        role="radio"
        type="button"
        :aria-checked="color === picks.color"
        :aria-label="capital(color)"
        :style="{ '--color': `var(--agent-${color})` }"
        @blur="pointed = undefined"
        @click="pick(color)"
        @focus="pointed = color"
        @pointerenter="pointed = color"
      />
    </div>
    <ErrorLine v-if="failure" :text="failure" />
    <p v-else class="line" aria-live="polite">{{ line }}</p>
  </section>
  <p v-else-if="error" class="gone">{{ failLine(error, "These colors can't be shown.") }}</p>
</template>

<style scoped>
.card {
  @apply box-border flex w-full flex-col gap-4 rounded-lg bg-surface p-4;
}

.people {
  @apply flex min-h-24 items-end gap-4 pt-3;
}

.person {
  @apply flex min-w-0 flex-col items-center gap-2;
}

.name {
  @apply max-w-full truncate ink-text-small text-ink-secondary;
}

.person[data-lead="true"] .name {
  @apply text-ink;
}

.colors {
  @apply -mx-1 flex justify-between;
}

.color {
  @apply grid size-7.5 place-items-center rounded-full border-0 bg-transparent p-0 ring-ink ring-inset aria-checked:ring-2;
}

.color::before {
  content: "";
  @apply size-5.5 rounded-full bg-(--color) transition-transform duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .color:hover::before {
    @apply scale-110;
  }
}

.line {
  @apply ink-text-small text-ink-secondary;
}

.gone {
  @apply state-line;
}
</style>

<script lang="ts" setup>
import { Agent, AgentAvatar } from "@cela/design";
import type { GivenColor } from "~~/shared/types/look";

const { project: key } = defineProps<{ project: string }>();

const task = $task();
const { run: tint } = useAction(api.look.tint);

const failure = ref<string>();
const pointed = ref<GivenColor>();
const typed = ref("");

const project = computed(() => task.projects.find((one) => one.key === key));
const lead = computed(() => project.value?.lead);
const worn = computed(() => projectColorOf(lead.value));
const picked = computed(() => lead.value?.picked);
const own = computed(() => Palette.Logo.safeParse(picked.value).data);
watch(own, (now) => (typed.value = now ?? ""), { immediate: true });

const wearers = computed(() => [
  { key: "lead", name: lead.value?.name ?? ROLE_NAME.PL },
  { key: "aide", name: ROLE_NAME.OA },
  ...(project.value && !project.value.image ? [{ key: "icon", name: project.value.name }] : []),
]);

const auto = computed(() => {
  const { color } = lead.value ?? {};
  if (!color) return "Auto. Claude is looking at the logo.";
  return Palette.Logo.safeParse(color).success
    ? `Auto, from ${project.value?.name}'s logo`
    : `Auto, which is ${color} here`;
});
const line = computed(() => {
  const shown = pointed.value ?? picked.value ?? "auto";
  if (shown === "auto") return auto.value;
  return shown === own.value ? "Your own" : capital(shown);
});

const pick = async (color: GivenColor): Promise<void> => {
  if (color === (picked.value ?? "auto")) return;
  failure.value = await failureOf(
    () => tint(key, color),
    (reason) => failLine(reason, "The color did not change."),
  );
};

const typedColor = computed(() => Palette.Logo.safeParse(`#${typed.value.trim().replace(/^#/, "")}`).data);
watch(typed, () => (failure.value = undefined));
watch(typedColor, (color) => color && pick(color));

const check = (): void => {
  if (typedColor.value || !typed.value.trim()) return;
  failure.value = "A color of your own is six digits after a #, such as #D97757.";
};
</script>

<template>
  <ConversationAttachedColorCard
    v-if="project && lead"
    :failure="failure"
    :label="`Colors for ${project.name}`"
    :line="line"
    :wearers="wearers"
  >
    <template #wearer="{ at }">
      <AgentAvatar v-if="at === 0" :size="64" v-bind="faceOf({ name: lead.name, role: 'PL', color: worn })" />
      <AgentAvatar v-else-if="at === 1" :size="40" v-bind="faceOf({ name: ROLE_NAME.OA, role: 'OA', color: worn })" />
      <ProjectFace v-else :icon="project.icon" :lead="lead" :name="project.name" :project="project.key" size="lg" />
    </template>
    <div class="choices" role="radiogroup" aria-label="Color">
      <button
        class="auto plain-button focusable"
        role="radio"
        type="button"
        :aria-checked="!picked"
        @blur="pointed = undefined"
        @click="pick('auto')"
        @focus="pointed = 'auto'"
        @pointerenter="pointed = 'auto'"
        @pointerleave="pointed = undefined"
      >
        <span class="dot" :style="{ backgroundColor: Agent.body(projectColorOf({ ...lead, picked: undefined })) }" />
        Auto
      </button>
      <label class="own ink-input ink-input--sm" :data-chosen="!!own">
        <span class="dot" :style="{ backgroundColor: typedColor && Agent.body(typedColor) }" />
        <input
          v-model="typed"
          aria-label="A color of your own"
          class="ink-input__el"
          maxlength="7"
          placeholder="Your own hex"
          spellcheck="false"
          type="text"
          @change="check"
        />
      </label>
      <ConversationAttachedSwatches class="swatches" :chosen="picked" @pick="pick" @point="pointed = $event" />
    </div>
  </ConversationAttachedColorCard>
  <p v-else class="gone">This project is gone, and its color with it.</p>
</template>

<style scoped>
.choices {
  @apply flex flex-wrap items-center gap-3;
}

.auto {
  @apply flex h-7.5 flex-none items-center gap-2 rounded-full border-0 bg-(--ink-fill) pr-3 pl-1 ink-text-small text-ink ring-ink ring-inset aria-checked:ring-2;
}

.own {
  @apply h-7.5 w-36 rounded-full pl-1 ring-ink ring-inset;
}

.own[data-chosen="true"]:not(:focus-within) {
  @apply ring-2;
}

.swatches {
  @apply mx-0 w-full;
}

.dot {
  @apply size-5.5 flex-none rounded-full bg-ink/12 transition-transform duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .auto:hover .dot {
    @apply scale-110;
  }
}

.gone {
  @apply state-line;
}
</style>

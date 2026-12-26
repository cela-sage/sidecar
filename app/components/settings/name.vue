<script lang="ts" setup>
import { TextField } from "@cela/design";
import { useDebounceFn } from "@vueuse/core";

const SAVE_MS = 600;

const name = ref("");
const failure = ref<string>();
const { run: readUser } = useAction(api.person.user);
const { run: rename } = useAction(api.person.rename);

const load = async (): Promise<void> => {
  const saved = await readUser().catch(() => undefined);
  name.value = saved?.name ?? "";
};

const save = useDebounceFn(async (): Promise<void> => {
  const said = name.value.trim();
  if (!said) return;
  failure.value = undefined;
  await rename(said).catch((error: unknown) => {
    failure.value = failLine(error, "Your name was not saved");
  });
}, SAVE_MS);

useEvents().on("settings.changed", load);
void load();
</script>

<template>
  <SettingsRow name="Agents call you">
    <TextField
      v-model="name"
      aria-label="Agents call you"
      autocomplete="off"
      class="field"
      :error="failure"
      maxlength="60"
      placeholder="Your name"
      @input="save"
    />
  </SettingsRow>
</template>

<style scoped>
.field {
  @apply w-45 flex-none;
}
</style>

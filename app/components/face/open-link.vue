<script lang="ts" setup>
import { ErrorLine, MenuItem } from "@cela/design";
import { isLocalPath } from "~~/lib/web/target";

const emit = defineEmits<{ opened: [] }>();

const web = $web();
const links = useLinks();
const follow = $follow();
const address = ref("");
const failure = ref<string>();
const isAsking = ref(false);
const isOpening = ref(false);
const field = useTemplateRef<HTMLInputElement>("field");

const ask = async (): Promise<void> => {
  isAsking.value = true;
  await nextTick();
  field.value?.focus();
};

const open = async (): Promise<void> => {
  const to = address.value.trim();
  if (!to || isOpening.value) return;
  isOpening.value = true;
  failure.value = undefined;
  try {
    if (isLocalPath(to)) failure.value = await links.open(to, { quiet: true });
    else follow.show({ slug: (await web.open(to)).slug });
    if (!failure.value) emit("opened");
  } catch {
    failure.value = "Sidecar could not open that. Try again in a moment.";
  } finally {
    isOpening.value = false;
  }
};
</script>

<template>
  <MenuItem v-if="!isAsking" icon="link" @click.stop="ask">Open a link or a file</MenuItem>
  <template v-else>
    <div class="ink-menu__field" data-region="open-url">
      <WebFavicon class="globe" :address="address" />
      <input
        ref="field"
        v-model="address"
        aria-label="Open a link or a file"
        autocomplete="off"
        class="ink-menu__input"
        :disabled="isOpening"
        inputmode="url"
        placeholder="Paste a link or a path"
        spellcheck="false"
        type="text"
        @input="failure = undefined"
        @keydown.enter.prevent="open"
      />
    </div>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </template>
</template>

<style scoped>
.globe {
  @apply flex-none text-ink-tertiary;
}

.failure {
  @apply px-2.5 pb-1;
}
</style>

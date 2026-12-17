<script lang="ts" setup>
import type { RulesTab } from "~/components/conversation/config/rules.vue";

const { mode } = defineProps<{ mode?: string }>();

const sc = useSidecar();
const blocked = $blocked();
const forms = $commandForms();
const panel = useTemplateRef<{ open: () => void }>("panel");
const opensOn = ref<RulesTab>();

const open = (tab: RulesTab): void => {
  opensOn.value = tab;
  panel.value?.open();
};

watchEffect(() => {
  if (!panel.value || forms.rulesAsked !== sc.sessionKey.value) return;
  forms.rulesAsked = undefined;
  open(blocked.rows.length ? "blocked" : "allow");
});

defineExpose({ open });
</script>

<template>
  <Popover ref="panel" placement="top" width="w-115">
    <template #trigger><span class="anchor" aria-hidden="true" /></template>
    <ConversationConfigRules :mode="mode" :opens-on="opensOn" />
  </Popover>
</template>

<style scoped>
.anchor {
  @apply block size-0;
}
</style>

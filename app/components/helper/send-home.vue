<script lang="ts" setup>
import { Button } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";

const { helper } = defineProps<{ helper: Helper }>();

const { isPending, run } = useAction(api.helper.home);
const hasFailed = ref(false);

const send = async (): Promise<void> => {
  hasFailed.value = false;
  await run(helper.id).catch(() => (hasFailed.value = true));
};
</script>

<template>
  <Button :disabled="isPending" size="sm" variant="secondary" @click="send">
    {{ hasFailed ? "Didn't work, try again" : "Send home" }}
  </Button>
</template>

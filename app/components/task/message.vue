<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { CommandCall } from "~~/shared/utils/slash-command";
import type { Delivery } from "~~/shared/types/session";

const { conversation, name, slug } = defineProps<{ conversation: string; name: string; slug: string }>();

const prompt = $prompt();
const chrome = useChrome();
const tree = useOrgTree();
const words = ref("");
const isSending = ref(false);
const failure = ref<string>();

const candidates = computed(() => Org.mentionable(tree.value, conversation));
const commands = computed(() => prompt.commandsOf(conversation));

const FAILED: Record<Exclude<Delivery, { delivered: true }>["reason"], string> = {
  "no-live-session": "isn't running and didn't wake, so the message stays here.",
  "refused-by-inbox": "refused the message. It stays here, try again in a moment.",
  "mod-not-ready": "hasn't finished starting, so the message stays here. Try again in a moment.",
  "dropped-as-repeat":
    "never read it, since Claude Code dropped it as a repeat of your last message. It stays here, change the words and send it again.",
};

const run = async (command: CommandCall): Promise<void> => {
  const ran = await prompt.run({ key: conversation, command, where: { slug } });
  if (ran === "failed") return;
  words.value = "";
  if (ran === "docked") return chrome.toast(`/${command.name} is open in ${name}'s terminal below`, "success");
  if (!SlashCommand.sidecarOf(commands.value, command)) chrome.toast(`Ran /${command.name} in ${name}`, "success");
};

const send = async (): Promise<void> => {
  const text = words.value.trim();
  if (!text) return;
  const command = SlashCommand.parse(text);
  if (command) return run(command);
  isSending.value = true;
  failure.value = undefined;
  const reply = await $fetch<Delivery>(`/api/sessions/${encodeURIComponent(conversation)}/message`, {
    body: { slug, text },
    method: "POST",
  })
    .catch(() => undefined)
    .finally(() => {
      isSending.value = false;
    });
  if (!reply) {
    failure.value = "The sidecar could not reach its server. Send it again once the sidecar is back.";
    return;
  }
  if (!reply.delivered) {
    failure.value = `${name} ${FAILED[reply.reason]}`;
    return;
  }
  words.value = "";
  chrome.toast(`Sent to ${name}, and it's in the workstream's history`, "success");
};

onMounted(() => void prompt.load(conversation));
</script>

<template>
  <div @click.stop>
    <form class="message" data-region="task-message" @submit.prevent="send">
      <ComposerInput
        v-model="words"
        :candidates="candidates"
        class="entry"
        :commands="commands"
        label="Message this Individual Contributor"
        opens="down"
        placeholder="Message this Individual Contributor"
        @send="send"
      />
      <Tooltip label="It lands in the workstream's history" kbd="↵">
        <Button :disabled="!words.trim() || isSending" size="sm" type="submit" variant="secondary">Send</Button>
      </Tooltip>
    </form>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </div>
</template>

<style scoped>
.message {
  @apply relative ml-4 flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.75 pr-0.75 pl-3;
}

.message:focus-within {
  @apply border-line-strong;
}

.entry {
  @apply flex-1;
}

.failure {
  @apply mt-1.5 ml-4;
}
</style>

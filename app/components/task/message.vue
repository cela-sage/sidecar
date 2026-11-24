<script lang="ts" setup>
import type { CommandCall } from "~~/shared/utils/slash-command";
import type { Delivery } from "~~/shared/types/session";

const { conversation, name, slug } = defineProps<{ conversation: string; name: string; slug: string }>();

const prompt = $prompt();
const chrome = useChrome();
const tree = useOrgTree();
const words = ref("");
const isSending = ref(false);

const candidates = computed(() => Org.mentionable(tree.value, conversation));
const commands = computed(() => prompt.commandsOf(conversation));

const FAILED: Record<Exclude<Delivery, { delivered: true }>["reason"], string> = {
  "no-live-session": "isn't running and didn't wake, so the message stays here",
  "refused-by-inbox": "refused the message. It stays here, try again in a moment",
  "mod-not-ready": "hasn't finished starting, so the message stays here. Try again in a moment",
  "dropped-as-repeat":
    "never read it, since Claude Code dropped it as a repeat of your last message. It stays here, change the words and send it again",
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
  const reply = await $fetch<Delivery>(`/api/sessions/${encodeURIComponent(conversation)}/message`, {
    body: { slug, text },
    method: "POST",
  })
    .catch(() => undefined)
    .finally(() => {
      isSending.value = false;
    });
  if (!reply) return chrome.toast("The sidecar could not reach its server.", "destructive");
  if (!reply.delivered) return chrome.toast(`${name} ${FAILED[reply.reason]}`, "warning");
  words.value = "";
  chrome.toast(`Sent to ${name}, and it's in the workstream's history`, "success");
};

onMounted(() => void prompt.load(conversation));
</script>

<template>
  <form class="message" data-region="task-message" @click.stop @submit.prevent="send">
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
    <UiButton
      data-tip="Send · {↵}. It lands in the workstream's history"
      :disabled="!words.trim() || isSending"
      size="xs"
      type="submit"
      variant="secondary"
      >Send</UiButton
    >
  </form>
</template>

<style scoped>
.message {
  @apply relative ml-4 flex items-center gap-1.5 rounded-full border border-border bg-raised py-0.75 pr-0.75 pl-3;
}

.message:focus-within {
  @apply border-border-strong;
}

.entry {
  @apply flex-1;
}
</style>

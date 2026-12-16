<script lang="ts" setup>
import { ErrorLine, Icon, Switch, Tooltip } from "@cela/design";
import type { CommandCall } from "~~/shared/utils/slash-command";
import type { Aim } from "~/utils/channel-cast";
import type { Typed } from "~/utils/mentions";
import { TicketBoard } from "~/utils/ticket/board";

const { placeholder, thread } = defineProps<{ placeholder: string; thread?: string }>();

const channel = $channel();
const task = $task();
const sc = useSidecar();
const tree = useOrgTree();
const prompt = $prompt();
const chrome = useChrome();
const sidecar = useSidecarCommand();
const { attach, clear, failure, files, isPending, pieces, remove } = useAttached();
const commandFailure = ref<string>();
// The composer's one line names whatever failed last here: a file that did not attach, a command or the post.
const line = computed(() => failure.value ?? commandFailure.value ?? channel.postFailure);
const text = ref("");
const isBroadcast = ref(false);
const isRunning = ref(false);
const input = useTemplateRef<{ edit: (change: (from: Typed) => Typed) => void; focus: () => void }>("input");

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => {
  const project = sc.catalogue.value.find((one) => one.slug === task.slug)?.task?.project;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project) : [];
});

const reader = computed(() => channel.room?.members.find((one) => one.presence === "online")?.key);
const commands = computed(() => prompt.commandsOf(reader.value));

const command = computed<CommandCall | undefined>(() => {
  const typed = files.value.length ? undefined : SlashCommand.parse(text.value);
  const listed =
    typed &&
    SlashCommand.menu(commands.value).some((one) => one.name === typed.name || one.aliases?.includes(typed.name));
  return listed ? typed : undefined;
});

const hint = computed(() => {
  const reach = ChannelPicker.reachOf(text.value, channel.cast);
  const said = reach === ChannelPicker.quiet ? "notifies no one" : reach;
  const words = command.value ? "runs as a command" : said;
  return words.charAt(0).toUpperCase() + words.slice(1);
});
const isEmpty = computed(() => !text.value.trim() && !files.value.length);

watchEffect(() => {
  const handle = channel.asked;
  if (!handle || thread || !input.value) return;
  channel.asked = undefined;
  input.value.edit((from) => Mentions.put(from, handle));
  input.value.focus();
});

const readerAim = (typed: CommandCall): Aim | undefined => {
  const speaker = reader.value ? channel.cast.get(reader.value) : undefined;
  return speaker && SlashCommand.isAccountWide(typed.name)
    ? { key: speaker.key, name: speaker.name, presence: speaker.presence, rest: typed.args }
    : undefined;
};

const runCommand = async (typed: CommandCall): Promise<boolean> => {
  const ours = SlashCommand.sidecarOf(commands.value, typed);
  if (ours) {
    commandFailure.value = undefined;
    const isSent = (await sidecar.run(ours, task.slug ? { slug: task.slug } : {})) === "sent";
    commandFailure.value = sidecar.failure.value;
    return isSent;
  }
  const aim = ChannelCast.aimOf(typed.args, channel.cast) ?? readerAim(typed);
  if (!aim) {
    chrome.toast(`Name the agent: /${typed.name} @name`, "warning");
    return false;
  }
  if (aim.presence === "removed") {
    chrome.toast(`${aim.name} was removed, so /${typed.name} can't run there`, "warning");
    return false;
  }
  const ran = await prompt.run({ key: aim.key, command: { name: typed.name, args: aim.rest } });
  if (ran === "docked") chrome.toast(`/${typed.name} is open in ${aim.name}'s terminal below`, "success");
  if (ran === "sent") chrome.toast(`Ran /${typed.name} in ${aim.name}`, "success");
  return ran !== "failed";
};

const send = async (): Promise<void> => {
  if (isEmpty.value || isPending.value || channel.isSending || isRunning.value) return;
  if (command.value) {
    isRunning.value = true;
    const isRun = await runCommand(command.value);
    isRunning.value = false;
    if (isRun) text.value = "";
    return;
  }
  const said = AttachedFiles.append(
    text.value,
    files.value.map((one) => one.path),
  );
  const saying = { text: said, ...(thread ? { thread, broadcast: isBroadcast.value } : {}) };
  if (!(await channel.post(saying))) return;
  text.value = "";
  isBroadcast.value = false;
  clear();
};

watch(
  reader,
  (key) => {
    if (key) void prompt.load(key);
  },
  { immediate: true },
);

defineExpose({ focus: () => input.value?.focus() });
</script>

<template>
  <div class="composer" :data-reply="!!thread">
    <div class="ink-composer pill">
      <ComposerPlus @files="attach" />
      <ComposerInput
        ref="input"
        v-model="text"
        class="input"
        :candidates="candidates"
        :commands="commands"
        :label="placeholder"
        :pieces="pieces"
        :placeholder="placeholder"
        :roster="channel.roster"
        :tickets="tickets"
        @files="attach"
        @remove="remove"
        @send="send"
      />
      <Tooltip v-if="!thread" label="No @ notifies no one, @name wakes that agent and @all wakes everyone online">
        <span class="ink-composer__hint">{{ hint }}</span>
      </Tooltip>
      <button
        class="ink-composer__send"
        :aria-label="thread ? 'Reply' : 'Send'"
        :disabled="isEmpty || isPending || channel.isSending || isRunning"
        type="button"
        @click="send"
      >
        <Icon name="arrowUp" />
      </button>
    </div>
    <ErrorLine v-if="line" class="failed" :text="line" />
    <Switch
      v-if="thread"
      v-model="isBroadcast"
      class="broadcast"
      :label="`Also show in # ${channel.room ? ChannelNames.said(sc.catalogue.value, channel.room.slug) : ''}`"
    />
  </div>
</template>

<style scoped>
.failed {
  @apply mt-2 px-1;
}

.composer {
  @apply flex flex-col gap-2;
}

.pill {
  @apply min-h-12 items-center;
}

.input {
  @apply min-w-0 flex-1;
}

.composer[data-reply="true"] .pill {
  @apply min-h-11;
}

.broadcast {
  @apply px-2;
}
</style>

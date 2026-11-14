<script lang="ts" setup>
import { ArrowUp, AtSign, Bell, BellOff } from "@lucide/vue";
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
const { attach, clear, files, isPending, pieces, remove } = useAttached();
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

const hint = computed(() => (command.value ? "runs as a command" : ChannelPicker.reachOf(text.value, channel.cast)));
const isEmpty = computed(() => !text.value.trim() && !files.value.length);

const mention = (): void =>
  input.value?.edit(({ text: was, caret }) => {
    const lead = caret && !/\s$/.test(was.slice(0, caret)) ? " @" : "@";
    return { text: `${was.slice(0, caret)}${lead}${was.slice(caret)}`, caret: caret + lead.length };
  });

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
  if (ours) return (await sidecar.run(ours, task.slug ? { slug: task.slug } : {})) === "sent";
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
    <ComposerInput
      ref="input"
      v-model="text"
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
    <div class="bar">
      <UiIconButton
        v-if="!thread"
        :icon="AtSign"
        aria-label="Mention"
        data-tip="Mention someone · @"
        size="xs"
        @click="mention"
      />
      <ComposerAttach @files="attach" />
      <label
        v-if="thread"
        class="broadcast"
        data-tip="The reply shows in the channel too, marked as a reply to this thread. It notifies once"
      >
        <input v-model="isBroadcast" class="check" type="checkbox" />
        Also send to #{{ channel.room?.slug }}
      </label>
      <span class="spacer" />
      <span
        v-if="!thread"
        class="hint"
        data-tip="No @ notifies no one. @name notifies that agent and interrupts its turn; @all does it to everyone"
        ><UiIcon :icon="hint === ChannelPicker.quiet || command ? BellOff : Bell" size="xs" />{{ hint }}</span
      >
      <button
        class="send plain-button focusable"
        :aria-label="thread ? 'Reply' : 'Send'"
        :data-tip="thread ? 'Reply · {enter}' : 'Send · {enter}'"
        :disabled="isEmpty || isPending || channel.isSending || isRunning"
        type="button"
        @click="send"
      >
        <UiIcon :icon="ArrowUp" size="sm" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.composer {
  @apply relative flex flex-col gap-1.5 rounded-2xl border border-border-strong bg-raised pt-2.5 pr-2.5 pb-2 pl-3.5 shadow-sm transition-colors duration-(--duration-fast) ease-out;
}

.composer:focus-within {
  @apply border-fg;
}

.bar {
  @apply flex items-center gap-2;
}

.bar > :first-child {
  @apply -ml-1.5;
}

.spacer {
  @apply flex-1;
}

.broadcast {
  @apply inline-flex min-w-0 cursor-pointer items-center gap-1.75 truncate typo-caption text-muted;
}

.check {
  @apply m-0 size-3.25 flex-none cursor-pointer accent-fg;
}

.hint {
  @apply inline-flex flex-none items-center gap-1.5 typo-mono-micro font-medium whitespace-nowrap text-muted;
}

.send {
  @apply inline-flex size-7.5 flex-none items-center justify-center rounded-full border-0 bg-fg text-canvas transition-colors duration-(--duration-fast) ease-out;
}

.composer[data-reply="true"] .send {
  @apply size-7;
}

.send:disabled {
  @apply bg-sunken text-subtle;
}

@media (prefers-reduced-motion: reduce) {
  .composer,
  .send {
    @apply transition-none;
  }
}
</style>

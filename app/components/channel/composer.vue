<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { CommandCall } from "~~/shared/utils/command";
import type { Aim } from "~/utils/channel/cast";
import type { PostItem } from "~/utils/channel/post";
import type { ComposerInput } from "~/types/composer";
import { TicketBoard } from "~/utils/ticket/board";

const { channelName } = defineProps<{ channelName: string }>();

const channel = $channel();
const chief = $chief();
const task = $task();
const sc = useSidecar();
const tree = useOrgTree();
const prompt = $prompt();
const chrome = useChrome();
const sidecar = useSidecarCommand();
const { attach, clear, failure, files, isPending, pieces, remove } = useAttached();
const commandFailure = ref<string>();
// The prompt's one line names whatever failed last here: a file that did not attach, a command or the post.
const line = computed(() => failure.value ?? commandFailure.value ?? channel.postFailure);
const isRunning = ref(false);
const input = useTemplateRef<ComposerInput>("input");

// Who sits here leads the list, asleep or not, since an @ wakes a member.
const candidates = computed(() => {
  const members = channel.roster?.members ?? [];
  const seated = members.flatMap((key) => Org.placeOf(tree.value, key)?.row ?? []);
  return [...seated, ...Org.everyone(tree.value).filter((one) => !members.includes(one.key))];
});
const tickets = computed(() => {
  const project = sc.catalogue.value.find((one) => one.slug === task.slug)?.task?.project;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project) : [];
});

const hearer = computed(() => {
  const { room, thread } = channel;
  if (!room || !thread) return undefined;
  const head = room.lines.flatMap((one) => (one.kind === "post" && one.id === thread ? [one] : []));
  const key = Hearer.of({
    isDomain: channel.kind === "domain",
    members: room.members,
    thread: [...head, ...(room.threads[thread] ?? [])],
  });
  return key ? channel.cast.get(key) : undefined;
});
const placeholder = computed(() => {
  if (!channel.thread) return `New thread in # ${channelName}`;
  return hearer.value ? `Reply to ${hearer.value.name}` : "Reply";
});

// A question in the thread is answered at the prompt, where a longer answer is typed too.
const asking = computed(() => {
  const { cast, room, thread } = channel;
  if (!room || !thread) return undefined;
  return ChannelView.paneOf({ channel: room, cast, root: thread }).findLast(
    (one): one is PostItem => one.kind === "post" && one.raise === "waiting",
  );
});
const answers = computed(() => {
  if (!asking.value) return [];
  const { options, speaker, text } = asking.value;
  return ChannelRaise.answers({ name: speaker.name, options, text });
});

const answer = ({ reply: { pick, text } }: RaiseAnswer): void => {
  const { thread } = channel;
  if (asking.value && pick) void channel.react({ post: asking.value.id, emoji: pick });
  if (text && thread) void channel.post({ text, thread });
};

const reader = computed(() => channel.room?.members.find((one) => one.presence === "online")?.key);
const commands = computed(() => prompt.commandsOf(reader.value));

const command = computed<CommandCall | undefined>(() => {
  const typed = files.value.length ? undefined : SlashCommand.parse(channel.draft);
  const listed =
    typed &&
    SlashCommand.menu(commands.value).some((one) => one.name === typed.name || one.aliases?.includes(typed.name));
  return listed ? typed : undefined;
});
const isEmpty = computed(() => !channel.draft.trim() && !files.value.length);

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
  if (isEmpty.value || isPending.value || isRunning.value) return;
  if (command.value) {
    isRunning.value = true;
    const isRun = await runCommand(command.value);
    isRunning.value = false;
    if (isRun) channel.draft = "";
    return;
  }
  const { draft, thread } = channel;
  const text = AttachedFiles.append(
    draft,
    files.value.map((one) => one.path),
  );
  channel.draft = "";
  clear();
  if (!(await channel.post({ text, ...(thread ? { thread } : {}) })) && !channel.draft) channel.draft = text;
};

watch(
  reader,
  (key) => {
    if (key) void prompt.load(key);
  },
  { immediate: true },
);
watch(
  () => channel.focusAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
onMounted(() => input.value?.focusEnd());
</script>

<template>
  <ComposerDock
    data-region="channel-prompt"
    :calls="!chief.isCalled"
    :can-send="!(isEmpty || isPending || isRunning)"
    :error="line"
    :leaves="channel.thread ? 'Back to the channel' : undefined"
    @leave="channel.back()"
    @send="send"
  >
    <template #tray>
      <div v-if="answers.length" class="answers">
        <Tooltip
          v-for="one in answers"
          :key="one.label"
          :label="one.reason ?? ''"
          :open="one.reason ? undefined : false"
        >
          <Button size="sm" variant="secondary" @click="answer(one)">{{ one.label }}</Button>
        </Tooltip>
      </div>
    </template>
    <template #start>
      <ChannelFace v-if="hearer" :key="hearer.key" class="face" look="faded" :size="28" :speaker="hearer" />
      <span v-else class="hash" aria-hidden="true">#</span>
    </template>
    <template #input="{ shelf }">
      <ComposerInput
        ref="input"
        v-model="channel.draft"
        :candidates="candidates"
        :commands="commands"
        is-tall
        :label="placeholder"
        :pieces="pieces"
        :placeholder="placeholder"
        :roster="channel.roster"
        :shelf="shelf"
        :tickets="tickets"
        @files="attach"
        @remove="remove"
        @send="send"
      />
    </template>
    <template #plus="{ shelf }">
      <ComposerPlus :shelf="shelf" :signs="input?.signs" @files="attach" @sign="input?.start($event)" />
    </template>
  </ComposerDock>
</template>

<style scoped>
.answers {
  @apply flex flex-wrap gap-1.5 px-0.5 pt-1 pb-2 [--ink-fill:var(--surface)];
}

.face {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.hash {
  @apply grid size-7 place-items-center rounded-full bg-surface ink-text-body text-ink-tertiary;
}
</style>

import type { Ref } from "vue";
import type { Spawned, SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { LeadRole } from "~~/shared/types/workstream/state";
import type { SidecarCall, SidecarName } from "~~/shared/utils/command";
import type { PromptRun } from "~/stores/composer/prompt";

type Runner = (call: SidecarCall, where: SpawnWhere) => Promise<boolean>;

export interface SidecarCommand {
  /** The last run's failure, for the composer that ran it to show. */
  failure: Ref<string | undefined>;
  run: (call: SidecarCall, where: SpawnWhere) => Promise<PromptRun>;
}

const SEATS: Record<LeadRole, string> = {
  IC: "an Individual Contributor",
  SL: "the Solution Lead",
  AL: "the Accountable Lead",
};

const MOVES = {
  sleep: { act: "go to sleep", done: "asleep" },
  wake: { act: "wake up", done: "awake" },
} as const;

const spawnedText = ({ role, note, landed }: Spawned): string => {
  const said = landed ? "It landed on the Domain Lead" : `Started ${role ? SEATS[role] : "a conversation"}`;
  return note ? `${said}. ${note}` : said;
};

export const useSidecarCommand = (): SidecarCommand => {
  const sc = useSidecar();
  const chrome = useChrome();
  const channel = $channel();
  const reset = $contextReset();
  const { run: spawnAgent } = useAction(api.conversation.spawn);
  const { run: sleep } = useAction(api.conversation.sleep);
  const { run: wake } = useAction(api.conversation.wake);
  const { run: invite } = useAction(api.channel.invite);
  const { run: uninvite } = useAction(api.channel.uninvite);
  const moves = { sleep, wake };
  const guests = { invite, uninvite };

  const failure = ref<string>();
  const fail =
    (fallback: string) =>
    (error: unknown): undefined => {
      failure.value = failLine(error, fallback);
      return undefined;
    };

  // The channel's own cast puts its members first, and anywhere else a name must belong to one agent alone.
  const castOf = (slug?: string): Cast =>
    slug && channel.room?.slug === slug
      ? channel.cast
      : ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value);

  const spawn: Runner = async ({ args }, where) => {
    const made = await spawnAgent({ text: args, ...where }).catch(fail("The agent did not start"));
    if (made) chrome.toast(spawnedText(made), made.note ? "warning" : "success");
    return !!made;
  };

  const move =
    (way: keyof typeof MOVES): Runner =>
    async ({ name, args }, where) => {
      const aim = ChannelCast.aimOf(args, castOf(where.slug));
      if (!aim) {
        failure.value = `Name the agent: /${name} @name.`;
        return false;
      }
      if (aim.presence === "removed") {
        failure.value = `${aim.name} was removed, so it can't ${MOVES[way].act}.`;
        return false;
      }
      const changed = await moves[way](aim.key).catch(fail(`${aim.name} did not ${MOVES[way].act}`));
      if (changed?.stopping) chrome.toast(`${aim.name} is still stopping, and goes to sleep when it ends`, "warning");
      else if (changed) chrome.toast(`${aim.name} is ${MOVES[way].done}`, "success");
      return !!changed;
    };

  const guest =
    (verb: "invite" | "uninvite"): Runner =>
    async ({ name, args }, { slug }) => {
      if (!slug) {
        failure.value = `/${name} works in a workstream's channel. Send it from that channel's composer.`;
        return false;
      }
      const aim = ChannelCast.aimOf(args, castOf(slug));
      if (!aim) {
        failure.value = `Name the agent: /${name} @name.`;
        return false;
      }
      const done = await guests[verb](slug, aim.key).catch(fail(`/${name} did not reach ${aim.name}`));
      if (done)
        chrome.toast(
          verb === "invite" ? `${done.name} is a guest of #${slug}` : `${done.name} left #${slug}`,
          "success",
        );
      return !!done;
    };

  const respawn: Runner = async ({ name, args }, { slug }) => {
    const aim = ChannelCast.aimOf(args, castOf(slug));
    const key = aim?.key ?? (slug ? undefined : sc.sessionKey.value);
    if (!key) {
      failure.value = `Name the agent: /${name} @name.`;
      return false;
    }
    if (aim?.presence === "removed") {
      failure.value = `${aim.name} was removed, so it can't respawn.`;
      return false;
    }
    const called = aim?.name ?? sc.sessions.value.find((one) => one.key === key)?.agent?.name ?? key;
    const failed = await reset.respawnConversation({ key, name: called });
    if (failed) failure.value = failed;
    return !failed;
  };

  const RUN: Record<SidecarName, Runner> = {
    spawn,
    offline: move("sleep"),
    online: move("wake"),
    invite: guest("invite"),
    uninvite: guest("uninvite"),
    respawn,
  };

  const run = async (call: SidecarCall, where: SpawnWhere): Promise<PromptRun> => {
    failure.value = undefined;
    return (await RUN[call.name](call, where)) ? "sent" : "failed";
  };

  return { failure, run };
};

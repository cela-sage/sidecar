import type { SessionCommand } from "~~/shared/types/command";
import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { Topics } from "~~/shared/types/events";
import type { CommandCall } from "~~/shared/utils/command";
import { $forms } from "./forms.ts";
import { $screen } from "./screen.ts";

export type CommandRan = "sent" | "docked" | "shown" | "failed";

export interface CommandRun {
  key?: string;
  command: CommandCall;
  where?: SpawnWhere;
}

const FRESH_MS = 60_000;
const NONE: SessionCommand[] = [];

/** The slash commands each conversation has, and running one. */
export const $list = defineStore(() => {
  const { lead: projectLead } = $project();
  const { delivery, draft } = $composer();
  const { choice } = $conversation();
  const dock = $dock();
  const screen = $screen();
  const forms = $forms();
  const sidecarCommand = useSidecarCommand();
  const { run: readList } = useAction(api.command.list);
  const { run: sendCommand } = useAction(api.command.run);
  const { run: sendUsed } = useAction(api.command.used);
  const lists = ref<Partial<Record<string, SessionCommand[]>>>({});
  const readAt = new Map<string, number>();
  const reading = new Map<string, Promise<void>>();

  const of = (key = ""): SessionCommand[] => lists.value[key] ?? NONE;

  const read = async (key: string): Promise<void> => {
    const list = await readList(key).catch(() => []);
    reading.delete(key);
    if (!list.length) return;
    readAt.set(key, Date.now());
    lists.value = { ...lists.value, [key]: list };
  };

  const load = async (key: string): Promise<void> => {
    if (projectLead.isUnsaid(key) || Date.now() - (readAt.get(key) ?? 0) < FRESH_MS) return;
    const asked = reading.get(key) ?? read(key);
    reading.set(key, asked);
    await asked;
  };

  const heard = ({ key }: Topics["commands.changed"]): void => {
    if (key) readAt.delete(key);
    else readAt.clear();
    const shown = key ?? draft.key;
    if (shown && lists.value[shown]) void load(shown);
  };

  // The / list offers first what was typed or picked last, and a button that runs a command says nothing about it.
  const used = ({ name }: CommandCall): void => void sendUsed(name).catch(() => undefined);

  const dockIn = async (key: string, command: CommandCall): Promise<CommandRan> => {
    draft.retry(key);
    try {
      await dock.attach(key, SlashCommand.line(command));
      return "docked";
    } catch (error) {
      const failure = failReason(error) ?? `/${command.name} did not open in the terminal`;
      draft.fail(key, withNextStep(failure, "Open the terminal and type it there."));
      return "failed";
    }
  };

  const run = async ({ key, command, where = {} }: CommandRun): Promise<CommandRan> => {
    if (key) await load(key);
    const claude = of(key);
    const ours = SlashCommand.sidecarOf(claude, command);
    if (ours) {
      const ran = await sidecarCommand.run(ours, where);
      if (key && sidecarCommand.failure.value) draft.fail(key, sidecarCommand.failure.value);
      return ran;
    }
    const known = claude.find((one) => one.name === command.name || one.aliases?.includes(command.name));
    const form = forms.of(command);
    if (form && (!known || SlashCommand.isEngines(known))) return form(key);
    if (!key || projectLead.isUnsaid(key)) return "failed";
    if (known && SlashCommand.needsTerminal(known)) return dockIn(key, command);
    if (!(await delivery.deliver({ key, send: () => sendCommand(key, command) }))) return "failed";
    screen.expect(key, command.name);
    if (command.name === "effort" && SessionModels.effortOf(command.args))
      choice.noteEffort({ key, effort: command.args });
    return "sent";
  };

  watch(
    () => draft.key,
    (key) => key && void load(key),
    { immediate: true },
  );

  return { heard, load, of, run, used };
});

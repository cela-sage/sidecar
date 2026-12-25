import { omit } from "es-toolkit";
import { $busy } from "./busy.ts";

interface Chosen {
  at: number;
  value: string;
}

export interface ChosenModel extends Chosen {
  isResent?: true;
}

export interface ModelChoice {
  key: string;
  model: string;
}

export interface EffortChoice {
  key: string;
  effort: string;
}

export interface ModeChoice {
  key: string;
  mode: string;
  /** What switches to it, without the slash. */
  command: string;
}

/** The model, effort and mode picked for each conversation, which stand in until a turn names what runs. A model picked in the middle of a turn waits for its end. */
export const $choice = defineStore(() => {
  const busy = $busy();
  const toasts = $toasts();
  const { screen } = $command();
  const { run: sendEffort } = useAction(api.model.effort);
  const { run: sendModel } = useAction(api.model.pick);
  const models = ref<Partial<Record<string, ChosenModel>>>({});
  const efforts = ref<Partial<Record<string, Chosen>>>({});
  const modes = ref<Partial<Record<string, Chosen>>>({});
  const waiting = ref<Partial<Record<string, string>>>({});

  /** A level the conversation took, from the menu or from an /effort the user typed. */
  const noteEffort = ({ key, effort }: EffortChoice): void => {
    efforts.value = { ...efforts.value, [key]: { at: Date.now(), value: effort } };
  };

  const setEffort = async (choice: EffortChoice): Promise<void> => {
    const failure = await Deliveries.failure(sendEffort(choice.key, choice.effort));
    if (failure)
      toasts.show(withNextStep(failure, "Pick the effort again once the conversation is running."), "destructive");
    else noteEffort(choice);
  };

  const setMode = async ({ key, mode, command }: ModeChoice): Promise<void> => {
    const call = { name: command, args: "" };
    if ((await $command().list.run({ key, command: call })) !== "sent") return;
    const { at } = $composer().delivery.note(key, SlashCommand.line(call));
    modes.value = { ...modes.value, [key]: { at, value: mode } };
  };

  const send = async ({ key, model }: ModelChoice, isResent?: true): Promise<void> => {
    const failure = await Deliveries.failure(sendModel(key, model));
    if (failure) {
      toasts.show(withNextStep(failure, "Pick the model again once the conversation is running."), "destructive");
      return;
    }
    screen.expect(key, "model");
    models.value = { ...models.value, [key]: { at: Date.now(), value: model, ...filled({ isResent }) } };
  };

  const setModel = async (choice: ModelChoice): Promise<void> => {
    if (busy.keys[choice.key]?.doing) waiting.value = { ...waiting.value, [choice.key]: choice.model };
    else await send(choice);
  };

  /** Sends a model that Claude Code lost once more. */
  const resendModel = async (key: string): Promise<void> => {
    const lost = models.value[key];
    if (!lost || lost.isResent) return;
    models.value = { ...models.value, [key]: { ...lost, isResent: true } };
    await send({ key, model: lost.value }, true);
  };

  watch(
    () => Object.keys(waiting.value).filter((key) => !busy.keys[key]?.doing),
    (keys) => {
      for (const key of keys) {
        const model = waiting.value[key];
        waiting.value = omit(waiting.value, [key]);
        if (model) void send({ key, model });
      }
    },
  );

  return { efforts, models, modes, noteEffort, resendModel, setEffort, setMode, setModel, waiting };
});

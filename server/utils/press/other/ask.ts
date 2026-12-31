import { Refusal } from "../../../../lib/refusal.ts";
import { errorText } from "../../../../lib/text.ts";
import type { PressOther, PressRecord, PressSpot } from "../../../../shared/types/press.ts";
import type { Answer } from "../../../../shared/types/question.ts";
import { PressCards, type PressQuestionCard } from "../../../../shared/utils/press/index.ts";
import { Moves } from "../../conversation/list/move.ts";
import { Agent } from "../../model/agent.ts";
import { PressSettle, type PressContext } from "../settle.ts";
import { PressStore } from "../store.ts";
import { OthersBefore } from "./before.ts";
import { OthersTold } from "./told.ts";

type Context = PressContext<PressQuestionCard>;

const TIMEOUT_MS = 180_000;

const now = (): string => new Date().toISOString();

const bring = async ({ card, name, spot }: Context, at: string): Promise<PressOther> => {
  const { options } = card;
  const about = PressCards.aboutOf(card);
  const asked = { asker: name, before: OthersBefore.of(spot, name), options, question: about };
  const { ideas, line } = await Agent.opusShaped({
    effort: "medium",
    prompt: OthersTold.promptOf(asked),
    shape: OthersTold.shapeOf(asked),
    system: OthersTold.systemOf(asked),
    timeoutMs: TIMEOUT_MS,
  });
  const isNew = ({ label }: Answer): boolean => !options.some((one) => one.label === label);
  return { state: "done", about, at, cameAt: now(), ideas: ideas.filter(isNew), line };
};

// Somebody may clear the conversation while this looks, and its cards then stand under the new key.
const land = ({ conversation, ...spot }: PressSpot, other: PressOther): PressRecord =>
  PressStore.heard({ ...spot, conversation: Moves.latest(conversation) }, other);

const look = async (context: Context, at: string): Promise<void> => {
  const other = await bring(context, at).catch((error: unknown): PressOther => {
    console.error("[press] Sprout could not look at the ideas", error);
    return { state: "failed", at, line: errorText(error) };
  });
  land(context.spot, other);
};

const ask = (context: Context): PressRecord => {
  const { card, spot } = context;
  const was = PressStore.of(spot);
  if (!card.isIdeas) throw new Refusal("this question holds no ideas, so Sprout has nothing to look at", 2);
  if (!PressSettle.isOpen(was, "card"))
    throw new Refusal("this was answered already, so Sprout has nothing to look at", 2);
  if (was.other && was.other.state !== "failed") throw new Refusal("Sprout was asked already", 2);
  const at = now();
  const record = land(spot, { state: "looking", at });
  void look(context, at);
  return record;
};

const ideaOf = (spot: PressSpot, label?: string): Answer | undefined => {
  const { other } = PressStore.of(spot);
  return other?.state === "done" ? other.ideas.find((one) => one.label === label) : undefined;
};

export const PressOthers = { ask, ideaOf };

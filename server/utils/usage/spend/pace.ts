import z from "zod";
import { filled } from "../../../../shared/utils/filled.ts";
import { foldEntry, foldFrom, leftIn, turnIn, type WorkFold } from "../../conversation/worked/fold.ts";

const Left = z.object({
  at: z.number(),
  until: z.number(),
  stop: z.string().optional(),
  isSettled: z.boolean().optional(),
});
const Saved = z.object({
  counted: z.number(),
  repliedAt: z.number().optional(),
  model: z.string().optional(),
  turn: Left.optional(),
});

type Saved = z.infer<typeof Saved>;

export interface Heard {
  model: string;
  isNew: boolean;
}

interface Turn {
  at: number;
  until: number;
}

export interface Stretch extends Turn {
  model: string;
}

export interface SpendPace {
  hear: (entry: Record<string, unknown>, heard?: Heard) => Stretch[];
  saved: () => Saved;
}

/** How long a conversation works, by its turns that got a reply, each stretch on the model whose reply ended it. */
const from = (kept: unknown): SpendPace => {
  const was = Saved.safeParse(kept).data;
  const fold: WorkFold = foldFrom(was?.turn);
  let counted = was?.counted ?? 0;
  let model = was?.model;
  let repliedAt = was?.repliedAt;

  const upTo = (turn?: Turn): Stretch[] => {
    const at = Math.max(counted, turn?.at ?? 0);
    if (!turn || turn.at !== repliedAt || turn.until <= at) return [];
    counted = turn.until;
    return model ? [{ at, model, until: turn.until }] : [];
  };

  // A turn whose first reply was counted before is a copy, and so is the time it took.
  const hear = (entry: Record<string, unknown>, heard?: Heard): Stretch[] => {
    const before = turnIn(fold);
    const left = before && { ...before };
    foldEntry(fold, entry);
    const now = turnIn(fold);
    const ended = left && left.at !== now?.at ? upTo(left) : [];
    if (heard) {
      if (heard.isNew) ({ model } = heard);
      else if (repliedAt !== now?.at) model = undefined;
      repliedAt = now?.at;
    }
    fold.closed.splice(0, fold.closed.length - 1);
    return [...ended, ...(heard || !fold.open ? upTo(now) : [])];
  };

  const saved = (): Saved => ({
    counted,
    ...filled({ model, repliedAt, turn: leftIn(fold) }),
  });

  return { hear, saved };
};

export const SpendPaces = { from };

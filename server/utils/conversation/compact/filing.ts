import { Choices } from "../../person/choices.ts";
import { People } from "../../person/people.ts";
import { CompactionRules } from "../../team/compaction-rule.ts";
import { Seating } from "../../team/seating.ts";
import { Compacted } from "../../usage/compacted.ts";
import { StartRules } from "../../rule/start.ts";

const land = async (key: string): Promise<void> => {
  const summary = await Compacted.land(key);
  const seat = Seating.of(key);
  if (!summary || !seat) return;
  const { choices, promised } = CompactionRules.keptIn(summary);
  if (!choices && !promised) return;
  if (choices) Choices.add({ key, seat, lines: choices });
  if (promised) People.promise({ key, promised });
  StartRules.summed(key, seat);
};

export const SummaryFiling = { land };

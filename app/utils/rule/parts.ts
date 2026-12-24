import type { RulePart } from "@cela/design";
import type { RuleSection } from "~~/shared/utils/rule";

export type RuleVoice = "i" | "we";

type Known = "leaves" | "opening" | "owns" | "rules";

const LABELS: Record<RuleVoice, Record<Known, string>> = {
  i: { leaves: "I leave to others", opening: "In short", owns: "I take care of", rules: "My rules" },
  we: { leaves: "We leave to others", opening: "In short", owns: "We take care of", rules: "Our rules" },
};

const isKnown = (id: string): id is Known => id in LABELS.i;

export interface RulePartsOf {
  hasTakers: boolean;
  sections: RuleSection[];
  voice: RuleVoice;
}

/** The parts the editor draws, in the owner's voice, where one the file has under a head of its own keeps its name. */
const of = ({ hasTakers, sections, voice }: RulePartsOf): RulePart[] =>
  sections
    .filter(({ blocks, id }) => blocks.length || id !== "opening")
    .map(({ id, name }) => ({
      add: id === "rules" ? "Add a rule" : "Add one",
      hasTaker: hasTakers && id === "leaves",
      id,
      label: isKnown(id) ? LABELS[voice][id] : name,
    }));

export const RuleParts = { of };

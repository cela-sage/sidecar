import { Refusal } from "../../../lib/refusal.ts";
import type { Recalled } from "../../../shared/types/conversation/status.ts";
import { oneLine, plural } from "../../../shared/utils/text.ts";
import { ForgetTool, RememberTool } from "../../../shared/utils/tool/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { Choices } from "../person/choices.ts";
import { Fixes } from "../person/fix.ts";
import { People } from "../person/people.ts";
import { Trust } from "../person/trust.ts";
import { Seating } from "../team/seating.ts";
import { ToolRuns } from "./bind.ts";

const ownKey = (session: string): string => {
  const key = keyOf(session);
  if (!key) throw new Refusal("an agent remembers and forgets from its own conversation", 2);
  return key;
};

const footOf = ({ lines, size, cap }: Recalled): string => `${plural(lines, "line")}, ${size} of ${cap} characters`;

export const RememberRuns = ToolRuns.bind(RememberTool, {
  remember: ({ line, as, source }, session) => {
    const key = ownKey(session);
    if (!line) {
      const recalled = People.recall(key);
      const memory = recalled.lines ? `${recalled.text}\n${footOf(recalled)}` : "your memory is empty";
      const seat = Seating.of(key);
      return [memory, seat && Choices.textOf(seat)].filter(Boolean).join("\n\n");
    }
    if (!as || !source) throw new Refusal("a new line needs `as` and `source` too", 2);
    const before = as === "fix" ? Fixes.toldBefore(key) : undefined;
    const recalled = People.remember({ key, as, text: oneLine(line), source: oneLine(source) });
    const kept = `remembered as line ${recalled.lines}, ${footOf(recalled)}`;
    return [kept, as === "trust" ? Trust.ALONE : before].filter(Boolean).join("\n\n");
  },
});

export const ForgetRuns = ToolRuns.bind(ForgetTool, {
  forget: ({ n, isChoice, reason: given }, session) => {
    const key = ownKey(session);
    const reason = oneLine(given);
    if (isChoice) return `took out choice ${n}: ${Choices.drop({ seat: Seating.of(key), n, reason })}`;
    return `forgot line ${n}, ${footOf(People.forget({ key, n, reason }))}`;
  },
});

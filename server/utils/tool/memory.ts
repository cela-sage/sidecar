import { Refusal } from "../../../lib/refusal.ts";
import type { Recalled } from "../../../shared/types/conversation/status.ts";
import { oneLine, plural } from "../../../shared/utils/text.ts";
import { ForgetTool, RememberTool } from "../../../shared/utils/tool/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { Fixes } from "../person/fix.ts";
import { People } from "../person/people.ts";
import { Trust } from "../person/trust.ts";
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
      return recalled.lines ? `${recalled.text}\n${footOf(recalled)}` : "your memory is empty";
    }
    if (!as || !source) throw new Refusal("a new line needs `as` and `source` too", 2);
    const before = as === "fix" ? Fixes.toldBefore(key) : undefined;
    const recalled = People.remember({ key, as, text: oneLine(line), source: oneLine(source) });
    const kept = `remembered as line ${recalled.lines}, ${footOf(recalled)}`;
    return [kept, as === "trust" ? Trust.ALONE : before].filter(Boolean).join("\n\n");
  },
});

export const ForgetRuns = ToolRuns.bind(ForgetTool, {
  forget: ({ n, reason }, session) =>
    `forgot line ${n}, ${footOf(People.forget({ key: ownKey(session), n, reason: oneLine(reason) }))}`,
});

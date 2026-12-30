import { Refusal } from "../../../lib/refusal.ts";
import type { RelayOutcome, RelayRow } from "../../../shared/types/conversation/relay.ts";
import { Count } from "../../../shared/utils/count.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { RelayTool } from "../../../shared/utils/tool/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { RelayCli, type RelayStarted } from "../conversation/reach/relay.ts";
import { ToolRuns } from "./bind.ts";

const row = ({ key, status, name, cwd, isSelf }: RelayRow): string =>
  `${key}  ${status}  ${name}  ${cwd}${isSelf ? "  (this session)" : ""}`;

const listed = (rows: RelayRow[]): string => rows.map(row).join("\n") || "no live session";

const sent = (outcome: RelayOutcome): string => {
  if (outcome.kind === "unmatched") throw new Refusal(`${outcome.why}\n${listed(outcome.rows)}`);
  const { said, woke } = outcome;
  if (said === "dropped")
    throw new Refusal(
      "Claude Code dropped it as a repeat of your last message there, so change the words and send it again",
      2,
    );
  const line = `${said}  ${row(outcome.row)}`;
  if (said !== "delivered") throw new Refusal(line, 2);
  return woke ? `woke  ${outcome.row.key}\n${line}` : line;
};

const started = ({ key, cwd, note, raised }: RelayStarted): string =>
  [
    `started  ${key}  ${cwd}`,
    ...(raised ? [`raised  ${raised.model} ${raised.effort}  ${Count.whole(raised.line)}`] : []),
    ...(note ? [`note  ${note}`] : []),
  ].join("\n");

export const RelaySaid = { listed, sent, started };

export const RelayRuns = ToolRuns.bind(RelayTool, {
  send: async ({ domain, project, text, to }, session) => {
    const me = keyOf(session);
    if ([domain, project, to].filter(Boolean).length !== 1)
      throw new Refusal("`send` needs one of `to`, `project` and `domain`, to know who gets it", 2);
    if (project) return sent(await RelayCli.toProject({ me, project, text }));
    if (domain) return sent(await RelayCli.toDomain({ me, domain, text }));
    return sent(await RelayCli.send({ me, who: to ?? "", text }));
  },
  list: (_, session) => listed(RelayCli.list(keyOf(session))),
  start: async ({ raised, ...asked }, session) =>
    started(await RelayCli.start({ me: keyOf(session), ...asked, ...filled({ isRaised: raised }) })),
});

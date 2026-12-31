import { FollowedEvent } from "../../types/wait.ts";

export interface PartTold {
  example: string;
  summary: string;
}

const PARTS = {
  chart: {
    example: '::chart{title="Trips shared, by week" main="Nov 24"}\n- Nov 17: 14\n- Nov 24: 41\n- Dec 1: 63\n::',
    summary: 'numbers side by side or over time, as bars or with `as="line"` as a line, `main` the label to look at',
  },
  stat: {
    example: '::stat{value="88"}\ntrips shared last week\n::',
    summary: "one number that matters, and under it what it counts",
  },
  progress: {
    example: "::progress{value=70}\nDolomites\n::",
    summary: "how far something is, from 0 to 100, and its name",
  },
  steps: {
    example: '::steps{now="Test"}\n- Build\n- Test\n- Send\n::',
    summary: "a few steps in order and the one it is at, with no `now` once all are done",
  },
  status: {
    example: '::status{of="fernway/app#64"}\n::',
    summary:
      "how something stands, which keeps itself up to date: a PR as `owner/repo#64`, a ticket's id or an agent's name or key",
  },
  when: {
    example: '::when{event="pull.shipped" of="fernway/app#64"}\n- show: Out now, update and try it\n::',
    summary: `a status that tells you when it happens, even while you sleep, and shows them your words from then on. The event is ${FollowedEvent.map((event) => `\`${event}\``).join(", ")}`,
  },
  field: {
    example: '::field{name="note" label="What\'s new"}\nMaps pick up where they stopped.\n::',
    summary: "words they write or change, which a button in the same message reads as `$note`",
  },
  choice: {
    example: '::choice{name="size" label="Size" value="Medium"}\n- Small\n- Medium\n- Large\n::',
    summary: "one of a few options, which a button reads",
  },
  switch: {
    example: '::switch{name="mobile" label="Over mobile data" on}\n::',
    summary: "`on` or `off`, which a button reads",
  },
  slider: {
    example: '::slider{name="zoom" label="Zoom" min=13 max=16 value=15}\n::',
    summary: "a number between two, with a `step` and a `unit` where it needs them, which a button reads",
  },
  button: {
    example:
      '::button{label="Send it" warn="Goes to 86 testers, and can\'t be called back"}\n- run: node tools/testers.ts 214 "$note"\n- ticket: close tell-the-testers\n::',
    summary:
      "what they press, each line below it one thing that happens: `- run: <command>` in your folder, `- ticket: start|close <id>` or `create <team>: <title>`, `- pull: merge|squash|rebase|close owner/repo#64`, `- open: <path or address>`, `- tell: <what they say to you>`, `- show: <what stands there after>`",
  },
} satisfies Record<string, PartTold>;

/** Every part a message can hold, each with what it is for and how it is written. */
const TEXT = Object.values(PARTS)
  .map(({ example, summary }) => `${summary}:\n${example}`)
  .join("\n\n");

export const PartsTold = { PARTS, TEXT };

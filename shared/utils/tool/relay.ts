import z from "zod";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const text = Words.describe("All it needs to know, since it sees nothing of this conversation");
const domain = Words.optional().describe("A domain as <project>-<domain>, whose Domain Lead gets it");

const ALL_BUT_SPROUT = ["EA", "PL", "DL", "AL", "IC"] as const;

export const RelayTool = {
  name: "relay",
  title: "Write to an agent",
  words:
    "Writes to one other agent, which reads it at its next step and is woken when it sleeps. Use it for work that has no ticket and no channel you share, because those keep what was said. Write the way you text a colleague, never as an order to somebody above you, and answer here what one asks you, since it never sees your plain reply, while thanks and news get no answer. `do` says what:",
  acts: {
    send: {
      words:
        "sends `text` to one of them: `to` an agent by its key or name, to the lead of a `project`, or to the lead of a `domain`",
      seats: ALL_BUT_SPROUT,
      takes: {
        text,
        to: Words.optional().describe("The key or the name of an agent"),
        project: Words.optional().describe("The key of a project, whose Project Lead gets it"),
        domain,
        ticket: Words.optional().describe(
          "The slug of the ticket you hand to `to` with this, whose card then shows that they build it",
        ),
      },
    },
    list: {
      words: "every agent that runs, with its key, its state and its folder",
      seats: ALL_BUT_SPROUT,
      takes: {},
    },
    memory: {
      words:
        "how much of the Mac's memory Sidecar takes now, with the share of Sidecar itself, of each agent that is awake and of the user's terminals, as Settings shows it",
      seats: ["EA"],
      takes: {},
    },
    start: {
      words:
        "starts a new agent with `text` as its first message, in a `team`, on a `ticket` or on a `domain`, and a `ticket` beside its `team` is the one you hand to it. In a team it is an Individual Contributor unless `agent` says otherwise, and `raised` puts it on the stronger model for research. Where the project has more than one folder, `cwd` says which",
      seats: ["EA", "PL", "DL", "AL"],
      takes: {
        text,
        team: Words.optional().describe("The slug of its team"),
        ticket: Words.optional().describe("The slug of its ticket"),
        domain,
        agent: Words.optional().describe("Its role file, such as domain-lead or accountable-lead"),
        raised: z.boolean().optional(),
        cwd: Words.optional().describe("The full path of the folder it works in"),
        model: Words.optional().describe("Another model than its role has"),
        effort: Words.optional().describe("Another effort than its role has"),
      },
    },
  },
} as const satisfies Tool;

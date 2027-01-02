import { uniq } from "es-toolkit";
import type { ToolAim } from "../../../../shared/types/conversation/tool.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { andList } from "../../../../shared/utils/text.ts";
import { SidecarTool, type ToolName } from "../../../../shared/utils/tool/name.ts";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { ToolCalled } from "./name.ts";

/** What the app calls an agent, a team or domain, and a project, with nothing for one it doesn't know. */
export interface AimNames {
  agent: (written: string) => string | undefined;
  place: (slug: string) => string;
  project: (key: string) => string | undefined;
}

type Verb = [did: string, doing: string, any?: string];

interface OwnVerbs {
  did: string;
  doing: string;
  any?: string;
  acts?: Record<string, Verb>;
}

const KEY = /^[0-9a-f]{8}$/i;

const VERBS: Record<ToolName, OwnVerbs> = {
  task: {
    did: "Updated",
    doing: "Updating",
    any: "a ticket",
    acts: {
      allocate: ["Gave more context to", "Giving more context to", "an agent"],
      comment: ["Commented on", "Commenting on", "a ticket"],
      comments: ["Read the comments on", "Reading the comments on", "a ticket"],
      confirm: ["Confirmed the report of", "Confirming the report of", "an agent"],
      done: ["Finished", "Finishing", "a ticket"],
      escalate: ["Asked a question on", "Asking a question on", "a ticket"],
      invite: ["Invited", "Inviting", "an agent"],
      new: ["Filed", "Filing", "a ticket"],
      raise: ["Gave a stronger model to", "Giving a stronger model to", "an agent"],
      read: ["Read", "Reading", "a ticket"],
      uninvite: ["Ended the visit of", "Ending the visit of", "an agent"],
    },
  },
  relay: {
    did: "Wrote to",
    doing: "Writing to",
    any: "an agent",
    acts: {
      list: ["Looked at who is running", "Looking at who is running"],
      start: ["Started an agent for", "Starting an agent for", "a job"],
    },
  },
  search: { did: "Searched Sidecar for", doing: "Searching Sidecar for", any: "something" },
  wait: {
    did: "Started a wait for",
    doing: "Starting a wait for",
    any: "something",
    acts: {
      list: ["Looked at what waits", "Looking at what waits"],
      stop: ["Stopped a wait", "Stopping a wait"],
    },
  },
  routine: {
    did: "Set up work that starts by itself",
    doing: "Setting up work that starts by itself",
    acts: {
      change: ["Changed work that starts by itself", "Changing work that starts by itself"],
      list: ["Looked at what starts by itself", "Looking at what starts by itself"],
      pause: ["Paused work that starts by itself", "Pausing work that starts by itself"],
      resume: ["Let work start by itself again", "Letting work start by itself again"],
      run: ["Started a job now", "Starting a job now"],
      stop: ["Removed work that starts by itself", "Removing work that starts by itself"],
    },
  },
  project: {
    did: "Changed",
    doing: "Changing",
    any: "a project",
    acts: {
      folders: ["Opened the folders of", "Opening the folders of", "a project"],
      new: ["Opened New project", "Opening New project"],
      onboard: ["Read all of", "Reading all of", "a project"],
      remove: ["Asked you to remove", "Asking you to remove", "a project"],
    },
  },
  helper: {
    did: "Started a little one for",
    doing: "Starting a little one for",
    any: "a job",
    acts: {
      done: ["Finished the job", "Finishing the job"],
      home: ["Sent a little one home", "Sending a little one home"],
      list: ["Looked at the little ones", "Looking at the little ones"],
    },
  },
  remember: { did: "Remembered", doing: "Remembering" },
  forget: { did: "Forgot a line", doing: "Forgetting a line" },
  personality: { did: "Changed how it texts", doing: "Changing how it texts" },
  comments: { did: "Went through the comments on", doing: "Going through the comments on", any: "a page" },
};

const CHANNEL = new Map<string, Verb>([
  [ChannelTool.POST.ID, ["Posted in", "Posting in", "a channel"]],
  [ChannelTool.READ.ID, ["Read", "Reading", "a channel"]],
]);

const verbOf = (tool: string, act = ""): Verb | undefined => {
  const name = SidecarTool.nameOf(tool);
  if (!name) return CHANNEL.get(tool);
  const { acts, any, did, doing } = VERBS[name];
  return acts?.[act] ?? [did, doing, any];
};

const agentNamed = (written: string, names: AimNames): string | undefined =>
  names.agent(written) ?? (KEY.test(written) ? "an agent" : undefined);

const AIMED: Record<ToolAim["kind"], (of: string, names: AimNames) => string> = {
  agent: (of, names) => {
    const written = of.replace(/^@/, "");
    return agentNamed(written, names) ?? written;
  },
  place: (of, names) => names.place(of),
  project: (of, names) => names.project(of) ?? "a project",
};

const aimed = ({ isLead, kind, of }: ToolAim, names: AimNames): string => {
  const name = AIMED[kind](of, names);
  return isLead ? `the lead of ${name}` : name;
};

const posted = ({ aims = [], arg = "" }: ConversationTurn, names: AimNames): string => {
  const to = uniq(aims.flatMap(({ of }) => agentNamed(of, names) ?? []));
  return arg && to.length ? `${arg}, to ${andList(to)}` : arg;
};

const whatOf = (turn: ConversationTurn, names: AimNames): string => {
  if (turn.tool === ChannelTool.POST.ID) return posted(turn, names);
  return turn.aims ? andList(turn.aims.map((aim) => aimed(aim, names))) : (turn.arg ?? "");
};

const of = (turn: ConversationTurn, names: AimNames): ToolCalled | undefined => {
  const verb = verbOf(turn.tool ?? "", turn.act);
  if (!verb) return undefined;
  const [did, doing, any = ""] = verb;
  const what = whatOf(turn, names) || any;
  return { did, doing, what, target: what };
};

export const OwnTool = { of };

import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { SidecarTool, type ToolName } from "../../../../shared/utils/tool/name.ts";
import type { ToolCalled } from "./name.ts";

interface OwnVerbs {
  did: string;
  doing: string;
  acts?: Record<string, [did: string, doing: string]>;
}

const VERBS: Record<ToolName, OwnVerbs> = {
  task: {
    did: "Updated",
    doing: "Updating",
    acts: {
      comment: ["Commented on", "Commenting on"],
      comments: ["Read the comments on", "Reading the comments on"],
      done: ["Finished", "Finishing"],
      escalate: ["Asked a question on", "Asking a question on"],
      new: ["Filed", "Filing"],
      read: ["Read", "Reading"],
    },
  },
  relay: {
    did: "Wrote to",
    doing: "Writing to",
    acts: {
      list: ["Looked at who is running", "Looking at who is running"],
      start: ["Started an agent for", "Starting an agent for"],
    },
  },
  search: { did: "Searched Sidecar for", doing: "Searching Sidecar for" },
  wait: {
    did: "Started a wait for",
    doing: "Starting a wait for",
    acts: {
      list: ["Looked at what waits", "Looking at what waits"],
      stop: ["Stopped a wait", "Stopping a wait"],
    },
  },
  project: {
    did: "Changed",
    doing: "Changing",
    acts: {
      folders: ["Opened the folders of", "Opening the folders of"],
      new: ["Opened New project", "Opening New project"],
      onboard: ["Read all of", "Reading all of"],
      remove: ["Asked you to remove", "Asking you to remove"],
    },
  },
  helper: {
    did: "Started a little one for",
    doing: "Starting a little one for",
    acts: {
      done: ["Finished the job", "Finishing the job"],
      home: ["Sent a little one home", "Sending a little one home"],
      list: ["Looked at the little ones", "Looking at the little ones"],
    },
  },
  remember: { did: "Remembered", doing: "Remembering" },
  forget: { did: "Forgot a line", doing: "Forgetting a line" },
  comments: { did: "Went through the comments on", doing: "Going through the comments on" },
};

const CHANNEL = new Map<string, ToolCalled>([
  [ChannelTool.POST.ID, { did: "Posted in", doing: "Posting in", what: "" }],
  [ChannelTool.READ.ID, { did: "Read", doing: "Reading", what: "" }],
]);

const of = (tool: string, act = ""): ToolCalled | undefined => {
  const name = SidecarTool.nameOf(tool);
  if (!name) return CHANNEL.get(tool);
  const { acts, ...any } = VERBS[name];
  const [did, doing] = acts?.[act] ?? [any.did, any.doing];
  return { did, doing, what: "" };
};

export const OwnTool = { of };

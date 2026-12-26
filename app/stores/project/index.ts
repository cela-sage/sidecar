import { $acts } from "./talk/acts.ts";
import { $ask } from "./talk/ask.ts";
import { $chart } from "./chart.ts";
import { $chiefTalk } from "./talk/chief.ts";
import { $creation } from "./creation.ts";
import { $editor } from "./editor.ts";
import { $flow } from "./flow.ts";
import { $folders } from "./folders.ts";
import { $hand } from "./hand.ts";
import { $icons } from "./icons.ts";
import { $lead } from "./lead.ts";
import { $lines } from "./talk/lines.ts";
import { $outfits } from "./outfits.ts";
import { $proposal } from "./proposal.ts";
import { $replies } from "./talk/replies.ts";
import { $rules } from "./rules.ts";
import { $voices } from "./voices.ts";

export const $project = defineStores({
  acts: $acts,
  ask: $ask,
  chart: $chart,
  chief: $chiefTalk,
  creation: $creation,
  editor: $editor,
  flow: $flow,
  folders: $folders,
  hand: $hand,
  icons: $icons,
  lead: $lead,
  lines: $lines,
  outfits: $outfits,
  proposal: $proposal,
  replies: $replies,
  rules: $rules,
  voices: $voices,
});

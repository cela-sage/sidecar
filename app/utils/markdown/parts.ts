import { Table } from "@cela/design";
import type { Component } from "vue";
import { type InkWritten, MarkdownTree } from "~~/shared/utils/markdown/index.ts";
import MarkdownCardAgent from "~/components/markdown/card/agent.vue";
import MarkdownCardBrief from "~/components/markdown/card/brief.vue";
import MarkdownCardFiles from "~/components/markdown/card/files.vue";
import MarkdownCardTerminal from "~/components/markdown/card/terminal.vue";
import MarkdownCardTicket from "~/components/markdown/card/ticket.vue";
import MarkdownCardTimeline from "~/components/markdown/card/timeline.vue";
import MarkdownCardTool from "~/components/markdown/card/tool.vue";
import MarkdownCheck from "~/components/markdown/check/index.vue";
import ProseCode from "~/components/markdown/code.vue";
import MarkdownControlChoice from "~/components/markdown/control/choice.vue";
import MarkdownControlField from "~/components/markdown/control/field.vue";
import MarkdownControlSlider from "~/components/markdown/control/slider.vue";
import MarkdownControlSwitch from "~/components/markdown/control/switch.vue";
import MarkdownFigureChart from "~/components/markdown/figure/chart.vue";
import MarkdownFigureProgress from "~/components/markdown/figure/progress.vue";
import MarkdownFigureStat from "~/components/markdown/figure/stat.vue";
import MarkdownFigureStatus from "~/components/markdown/figure/status.vue";
import MarkdownFigureSteps from "~/components/markdown/figure/steps.vue";
import MarkdownFigureWhen from "~/components/markdown/figure/when.vue";
import MarkdownInlineBadge from "~/components/markdown/inline/badge.vue";
import MarkdownInlineCommand from "~/components/markdown/inline/command.vue";
import MarkdownInlineKey from "~/components/markdown/inline/key.vue";
import MarkdownInlineState from "~/components/markdown/inline/state.vue";
import MarkdownInlineTone from "~/components/markdown/inline/tone.vue";
import ProseLine from "~/components/markdown/line.vue";
import ProseLink from "~/components/markdown/link.vue";
import ProseMediaRef from "~/components/markdown/media/ref.vue";
import ProseMediaSet from "~/components/markdown/media/set.vue";
import ProseMention from "~/components/markdown/mention.vue";
import ProsePage from "~/components/markdown/page.vue";
import MarkdownTag from "~/components/markdown/tag.vue";
import MarkdownTextCallout from "~/components/markdown/text/callout.vue";
import MarkdownTextColumn from "~/components/markdown/text/column.vue";
import MarkdownTextColumns from "~/components/markdown/text/columns.vue";
import MarkdownTextToggle from "~/components/markdown/text/toggle.vue";
import MarkdownWritten from "~/components/markdown/written/index.vue";
import ConversationYouImageRef from "~/components/conversation/you/image-ref.vue";
import PressAction from "~/components/press/action.vue";
import PressAsk from "~/components/press/ask.vue";
import PressButton from "~/components/press/button.vue";
import PressQuestion from "~/components/press/question.vue";
import PressRoute from "~/components/press/route.vue";
import PressRow from "~/components/press/row.vue";

const INK = {
  action: PressRow,
  ask: PressAsk,
  button: PressButton,
  chart: MarkdownFigureChart,
  choice: MarkdownControlChoice,
  field: MarkdownControlField,
  progress: MarkdownFigureProgress,
  slider: MarkdownControlSlider,
  stat: MarkdownFigureStat,
  status: MarkdownFigureStatus,
  steps: MarkdownFigureSteps,
  switch: MarkdownControlSwitch,
  question: PressQuestion,
  route: PressRow,
  "route-ask": PressRoute,
  "ticket-action": PressAction,
  agent: MarkdownCardAgent,
  badge: MarkdownInlineBadge,
  brief: MarkdownCardBrief,
  callout: MarkdownTextCallout,
  column: MarkdownTextColumn,
  columns: MarkdownTextColumns,
  command: MarkdownInlineCommand,
  files: MarkdownCardFiles,
  key: MarkdownInlineKey,
  state: MarkdownInlineState,
  tag: MarkdownTag,
  terminal: MarkdownCardTerminal,
  ticket: MarkdownCardTicket,
  timeline: MarkdownCardTimeline,
  toggle: MarkdownTextToggle,
  tone: MarkdownInlineTone,
  tool: MarkdownCardTool,
  when: MarkdownFigureWhen,
} satisfies Record<InkWritten, Component>;

/** What each name in a message draws as. */
export const ProseParts = {
  ...INK,
  a: ProseLink,
  buttons: PressButton,
  [MarkdownTree.WRITTEN]: MarkdownWritten,
  "image-ref": ConversationYouImageRef,
  input: MarkdownCheck,
  "line-ref": ProseLine,
  "media-ref": ProseMediaRef,
  "media-set": ProseMediaSet,
  "mention-ref": ProseMention,
  "page-frame": ProsePage,
  pre: ProseCode,
  table: Table,
};

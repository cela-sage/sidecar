import { Terminals } from "./live.ts";
import { DockOpening } from "./open.ts";

export type { DockViewer } from "./live.ts";

export const DockTabs = {
  close: Terminals.close,
  isWaiting: DockOpening.isWaiting,
  join: Terminals.join,
  leave: Terminals.leave,
  list: Terminals.list,
  resize: Terminals.resize,
  run: DockOpening.run,
  session: DockOpening.session,
  shell: DockOpening.shell,
  shellPid: Terminals.shellPid,
  stop: Terminals.stop,
  write: Terminals.write,
};

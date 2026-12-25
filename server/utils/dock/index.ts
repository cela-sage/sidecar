import { Terminals } from "./live.ts";
import { Opening } from "./open.ts";

export type { DockViewer } from "./live.ts";

export const DockTabs = {
  close: Terminals.close,
  isWaiting: Opening.isWaiting,
  join: Terminals.join,
  leave: Terminals.leave,
  list: Terminals.list,
  resize: Terminals.resize,
  row: Opening.row,
  run: Opening.run,
  session: Opening.session,
  shell: Opening.shell,
  stop: Terminals.stop,
  write: Terminals.write,
};

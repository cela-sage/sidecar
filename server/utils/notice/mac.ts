import { existsSync } from "node:fs";
import { Command } from "../../../lib/command.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Desktop } from "../../../lib/desktop.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import type { MacLine, MacNotice } from "../../../shared/types/notice.ts";
import type { Place } from "../../../shared/types/place.ts";
import { Handles } from "../../../shared/utils/handles.ts";

type Show = (line: MacLine) => void;

const SHOWS_MS = 60_000;
const MOST_KEPT = 100;

const shells = new Set<Show>();

const places = new Map<string, Place>();

const keepPlace = ({ id, place }: MacNotice): void => {
  if (!place) return;
  places.set(id, place);
  const [oldest = id] = places.keys();
  if (places.size > MOST_KEPT) places.delete(oldest);
};

const placeOf = (id: string): Place | undefined => places.get(id);

// It ends by its own kill once the Mac has the notification, so how it ended says nothing, and it logs a failure itself.
const viaApp = (notice: MacNotice): void => {
  const program = Desktop.program(Desktop.app());
  if (!existsSync(program)) return console.warn("[notice] not shown, because Sidecar's app is not installed");
  void Command.ask([program, Desktop.noticeFlag, JSON.stringify(notice)], { timeoutMs: SHOWS_MS });
};

const join = (show: Show): (() => void) => {
  shells.add(show);
  return () => void shells.delete(show);
};

const isAppOpen = (): boolean => !!shells.size;

const isOn = (): boolean => SidecarConfig.read().macNotices ?? true;

// Always the app, running or not, since macOS names whoever shows a notification and opens that on a click.
const show = ({ body, ...said }: MacNotice): void => {
  if (!isOn()) return;
  const notice = { ...said, body: Handles.named(body) };
  if (!isLiveRoot()) return console.info(`[notice] not shown, from a test server: ${notice.title}: ${notice.body}`);
  keepPlace(notice);
  if (!isAppOpen()) return viaApp(notice);
  for (const shell of shells) shell(notice);
};

const clear = (id: string): void => {
  for (const shell of shells) shell({ clear: id });
};

const open = async (path: string): Promise<void> => void (await Command.run(["open", path]));

export const Mac = { clear, isAppOpen, isOn, join, open, placeOf, show };

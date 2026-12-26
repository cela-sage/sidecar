import { existsSync } from "node:fs";
import { Command } from "../../../lib/command.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Desktop } from "../../../lib/desktop.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";
import type { Place } from "../../../shared/types/place.ts";
import { Handles } from "../../../shared/utils/handles.ts";

type Show = (notice: MacNotice) => void;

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

/** Where the click of a notification goes, for one the app that got the click did not show itself. */
const placeOf = (id: string): Place | undefined => places.get(id);

// It ends by its own kill once the Mac has the notification, so how it ended says nothing, and it logs a failure itself.
const viaApp = (notice: MacNotice): void => {
  const program = Desktop.program(Desktop.app());
  if (!existsSync(program)) return console.warn("[notice] not shown, because Sidecar's app is not installed");
  void Command.ask([program, Desktop.noticeFlag, JSON.stringify(notice)], { timeoutMs: SHOWS_MS });
};

/** Hands an app that runs every notification, until it leaves. */
const join = (show: Show): (() => void) => {
  shells.add(show);
  return () => void shells.delete(show);
};

const isOn = (): boolean => SidecarConfig.read().macNotices ?? true;

// Always the app, running or not, since macOS names whoever shows a notification and opens that on a click.
const show = ({ body, ...said }: MacNotice): void => {
  if (!isOn()) return;
  const notice = { ...said, body: Handles.named(body) };
  keepPlace(notice);
  if (!shells.size) return viaApp(notice);
  for (const shell of shells) shell(notice);
};

/** Opens a file in the app the Mac opens it with. */
const open = async (path: string): Promise<void> => void (await Command.run(["open", path]));

export const Mac = { isOn, join, open, placeOf, show };

import { isEqual, minBy } from "es-toolkit";
import { SidecarConfig } from "../../lib/config.ts";
import { Pace } from "../../lib/pace.ts";
import type { ConfigSwitch } from "../../shared/types/config.ts";
import type { MenuBarLine, MenuBarSeen } from "../../shared/types/desktop.ts";
import { clip, does, plural } from "../../shared/utils/text.ts";
import { When } from "../../shared/utils/when.ts";
import * as Events from "../db/events.ts";
import { SameAsks } from "./asks/same.ts";
import { TurnBus } from "./conversation/turn/bus.ts";
import { Coming } from "./routine/index.ts";

const TITLE_CHARS = 40;
const SEEN = "seen";

const shown = (): ConfigSwitch => ({ isOn: SidecarConfig.read().showsMenuBarIcon ?? true });

const show = ({ isOn }: ConfigSwitch): void => {
  SidecarConfig.write({ showsMenuBarIcon: isOn });
  Events.publish({ topic: "settings.changed", key: "", data: {} });
};

const nextLine = (): MenuBarLine | undefined => {
  const { reminders, routines } = Coming.all();
  const dated = [
    ...reminders.map(({ about, at, key, project }) => ({ at, key, project, title: about })),
    ...routines.flatMap(({ key, next, project, title }) => (next ? [{ at: next, key, project, title }] : [])),
  ];
  const next = minBy(dated, ({ at }) => at);
  if (!next) return undefined;
  return {
    label: `Next: ${clip(next.title, TITLE_CHARS)}, ${When.coming(next.at)}`,
    place: next.project ? { kind: "coming", project: next.project } : { kind: "conversation", key: next.key },
  };
};

const seen = (): MenuBarSeen => {
  const waiting = SameAsks.shown().length;
  const working = Object.values(TurnBus.snapshot()).filter(({ asking, doing }) => doing && !asking).length;
  const next = nextLine();
  return {
    isShown: shown().isOn,
    lines: [
      ...(waiting ? [{ label: `${plural(waiting, "thing")} ${does(waiting, "waits")} for you` }] : []),
      ...(working ? [{ label: `${plural(working, "agent")} working` }] : []),
      ...(next ? [next] : []),
    ],
    waiting,
  };
};

const follow = (tell: (now: MenuBarSeen) => void): (() => void) => {
  let told: MenuBarSeen | undefined;
  const look = (): void => {
    const now = seen();
    if (isEqual(now, told)) return;
    told = now;
    tell(now);
  };
  const looks = Pace.spaced({ apartMs: 1000, settleMs: 100 }, look);
  look();
  const unfollow = Events.follow(
    ["conversation.changed", "notices.changed", "routine.changed", "settings.changed", "wait.changed"],
    () => looks.soon(SEEN),
  );
  return () => {
    unfollow();
    looks.drop(SEEN);
  };
};

export const MenuBar = { follow, show, shown };

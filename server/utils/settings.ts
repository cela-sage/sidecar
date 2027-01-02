import z from "zod";
import { SidecarConfig } from "../../lib/config.ts";
import { Refusal } from "../../lib/refusal.ts";
import { NoticeWay } from "../../shared/types/notice.ts";
import { ThemePick, type ChatDetail, type SettingRow, type WindowSettings } from "../../shared/types/settings.ts";
import { filled } from "../../shared/utils/filled.ts";
import * as Events from "../db/events.ts";
import { MenuBar } from "./menu-bar.ts";
import { NoticeWays } from "./notice/way.ts";
import { Power } from "./power.ts";
import { Resuming } from "./wrap/resume.ts";
import { TaskCaller } from "./workstream/caller.ts";

const Body = z.object({
  session: z.string(),
  name: z.string().min(1).optional(),
  value: z.string().trim().min(1).optional(),
});

type Body = z.infer<typeof Body>;

interface Setting {
  about: string;
  now?: () => string;
  takes?: readonly string[];
  set: (value: string) => WindowSettings;
}

const NAME_MAX = 60;
const SWITCH = ["on", "off"] as const;
const WORK: Record<string, ChatDetail> = { hidden: "answers", folded: "default", all: "verbose" };

const kept = (config: object): WindowSettings => {
  SidecarConfig.write(config);
  return {};
};

const SETTINGS: Record<string, Setting> = {
  name: {
    about: "what agents call the user",
    now: () => SidecarConfig.user(),
    set: (value) => kept({ user: value.slice(0, NAME_MAX) }),
  },
  theme: { about: "the window's theme", takes: ThemePick.options, set: (value) => ({ theme: ThemePick.parse(value) }) },
  latest: {
    about: "the last messages in the sidebar",
    takes: SWITCH,
    set: (value) => ({ hasLatest: value === "on" }),
  },
  notices: {
    about: "Mac notifications, off or as macOS shows them",
    now: NoticeWays.now,
    takes: NoticeWay.options,
    set: (value) => {
      NoticeWays.pick(NoticeWay.parse(value));
      return {};
    },
  },
  awake: {
    about: "keeps the Mac awake while Sidecar is open",
    now: () => (Power.awake().isOn ? "on" : "off"),
    takes: SWITCH,
    set: (value) => kept({ keepMacAwake: value === "on" }),
  },
  "menu-bar": {
    about: "the icon in the menu bar, where Sidecar stays once its window is closed",
    now: () => (MenuBar.shown().isOn ? "on" : "off"),
    takes: SWITCH,
    set: (value) => kept({ showsMenuBarIcon: value === "on" }),
  },
  resume: {
    about: "has agents go on by themselves after a limit or a lost connection",
    now: () => (Resuming.isOn() ? "on" : "off"),
    takes: SWITCH,
    set: (value) => {
      Resuming.set(value === "on");
      return {};
    },
  },
  work: {
    about: "the agents' work in a chat",
    takes: Object.keys(WORK),
    set: (value) => filled({ chatDetail: WORK[value] }),
  },
};

const rowOf = (name: string, { about, now, takes }: Setting): SettingRow => ({
  name,
  about,
  takes: takes?.join("|") ?? '"<words>"',
  ...filled({ now: now?.() }),
});

const change = ({ session, name, value }: Body): SettingRow[] => {
  TaskCaller.demandChief(session, "changing a setting");
  if (!name) return Object.entries(SETTINGS).map(([one, setting]) => rowOf(one, setting));
  const setting = SETTINGS[name];
  if (!setting) throw new Refusal(`there is no setting ${name}. One of: ${Object.keys(SETTINGS).join(", ")}`, 2);
  const row = rowOf(name, setting);
  if (!value) return [row];
  if (setting.takes && !setting.takes.includes(value))
    throw new Refusal(`${name} is one of ${setting.takes.join(", ")}`, 2);
  Events.publish({ topic: "settings.changed", data: setting.set(value) });
  return [{ ...row, now: value }];
};

export const UserSettings = { Body, change };

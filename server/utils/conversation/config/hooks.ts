import { existsSync } from "node:fs";
import { homedir } from "node:os";
import z from "zod";
import type { HookList, HookPlace, SettingsHook } from "../../../../shared/types/conversation/hooks.ts";
import { cwdOf } from "../../file/tree.ts";
import { GlobalConfig } from "../../claude/global-config.ts";
import { Rules } from "../../permission/rule.ts";
import { SettingsFile } from "./settings-file.ts";

const PLACES: HookPlace[] = ["user", "project", "local"];

const Entry = z.object({
  type: z.string().optional(),
  command: z.string().optional(),
  prompt: z.string().optional(),
  url: z.string().optional(),
});

const Settings = z.object({
  hooks: z
    .record(z.string(), z.array(z.object({ matcher: z.string().optional(), hooks: z.array(Entry).default([]) })))
    .optional(),
});

const parsed = (file: string): z.infer<typeof Settings> => {
  try {
    return Settings.safeParse(SettingsFile.read(file)).data ?? {};
  } catch {
    return {};
  }
};

const hooksIn = (file: string, place: HookPlace): SettingsHook[] =>
  Object.entries(parsed(file).hooks ?? {}).flatMap(([event, groups]) =>
    groups.flatMap(({ matcher, hooks }, group) =>
      hooks.map(({ command, prompt, url, type }, at) => ({
        id: `${place}:${event}:${group}:${at}`,
        event,
        matcher: !matcher || matcher === "*" ? "all" : matcher,
        command: command ?? prompt ?? url ?? type ?? "",
        place,
      })),
    ),
  );

const list = (key: string): HookList => {
  const cwd = cwdOf(key) ?? homedir();
  const places = PLACES.filter((place) => place !== "user" || !GlobalConfig.isWithout(key));
  const files = places.map((place) => Rules.fileOf(place, cwd));
  return {
    file: files.find((path) => existsSync(path)) ?? "",
    hooks: places.flatMap((place) => hooksIn(Rules.fileOf(place, cwd), place)),
  };
};

export const Hooks = { list };

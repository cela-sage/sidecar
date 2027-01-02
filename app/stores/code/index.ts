import { $act } from "./act.ts";
import { $ask } from "./ask.ts";
import { $branches } from "./branches.ts";
import { $chat } from "./chat.ts";
import { $edit } from "./edit.ts";
import { $filter } from "./filter.ts";
import { $log } from "./log.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";
import { $tabs } from "./tabs.ts";
import { $ticks } from "./ticks.ts";

export const $code = defineStores({
  act: $act,
  ask: $ask,
  branches: $branches,
  chat: $chat,
  edit: $edit,
  filter: $filter,
  log: $log,
  picked: $picked,
  place: $place,
  tabs: $tabs,
  ticks: $ticks,
});

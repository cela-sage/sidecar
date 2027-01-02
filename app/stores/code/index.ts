import { $act } from "./act.ts";
import { $branches } from "./branches.ts";
import { $filter } from "./filter.ts";
import { $log } from "./log.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";
import { $tabs } from "./tabs.ts";

export const $code = defineStores({
  act: $act,
  branches: $branches,
  filter: $filter,
  log: $log,
  picked: $picked,
  place: $place,
  tabs: $tabs,
});

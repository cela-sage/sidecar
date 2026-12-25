import { $arm } from "./arm.ts";
import { $branches } from "./branches.ts";
import { $commit } from "./commit.ts";
import { $diff } from "./diff.ts";
import { $land } from "./land.ts";
import { $list } from "./list.ts";
import { $log } from "./log.ts";
import { $rollback } from "./rollback.ts";
import { $stage } from "./stage.ts";
import { $tab } from "./tab.ts";
import { $trees } from "./trees.ts";
import { $view } from "./view.ts";

/** Review's git tab, one store for each thing it holds: `const { commit, log } = $git()`. */
export const $git = defineStores({
  arm: $arm,
  branches: $branches,
  commit: $commit,
  diff: $diff,
  land: $land,
  list: $list,
  log: $log,
  rollback: $rollback,
  stage: $stage,
  tab: $tab,
  trees: $trees,
  view: $view,
});

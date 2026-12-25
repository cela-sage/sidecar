import { $busy } from "./busy.ts";
import { $choice } from "./choice.ts";
import { $menu } from "./menu.ts";
import { $offline } from "./offline.ts";
import { $presence } from "./presence.ts";
import { $seen } from "./seen.ts";
import { $stopped } from "./stopped.ts";
import { $turn } from "./turn.ts";

export const $conversation = defineStores({
  busy: $busy,
  choice: $choice,
  menu: $menu,
  offline: $offline,
  presence: $presence,
  seen: $seen,
  stopped: $stopped,
  turn: $turn,
});

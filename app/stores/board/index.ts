import { $acts } from "./acts.ts";
import { $list } from "./list.ts";
import { $talk } from "./talk.ts";

export const $board = defineStores({ acts: $acts, list: $list, talk: $talk });

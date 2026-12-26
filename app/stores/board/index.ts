import { $acts } from "./acts.ts";
import { $talk } from "./talk.ts";

export const $board = defineStores({ acts: $acts, talk: $talk });

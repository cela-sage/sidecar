import { $acts } from "./acts.ts";
import { $cards } from "./cards.ts";
import { $talk } from "./talk.ts";

export const $board = defineStores({ acts: $acts, cards: $cards, talk: $talk });

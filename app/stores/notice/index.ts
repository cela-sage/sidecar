import { $bell } from "./bell.ts";
import { $needs } from "./needs.ts";
import { $waiting } from "./waiting.ts";

export const $notice = defineStores({ bell: $bell, needs: $needs, waiting: $waiting });

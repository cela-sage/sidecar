import { $blocked } from "./blocked.ts";
import { $rules } from "./rules.ts";

export const $permission = defineStores({ blocked: $blocked, rules: $rules });

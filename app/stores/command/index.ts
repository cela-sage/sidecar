import { $forms } from "./forms.ts";
import { $list } from "./list.ts";
import { $screen } from "./screen.ts";

export const $command = defineStores({ forms: $forms, list: $list, screen: $screen });

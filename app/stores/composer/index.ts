import { $delivery } from "./delivery.ts";
import { $draft } from "./draft.ts";
import { $prompt } from "./prompt.ts";
import { $remark } from "./remark.ts";

export const $composer = defineStores({ delivery: $delivery, draft: $draft, prompt: $prompt, remark: $remark });

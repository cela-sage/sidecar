import type { InjectionKey, Ref } from "vue";
import type { Cast } from "./channel-cast.ts";

const cast: InjectionKey<Ref<Cast>> = Symbol("prose-cast");
const conversation: InjectionKey<string> = Symbol("prose-conversation");
const files: InjectionKey<string> = Symbol("prose-files");
const framed: InjectionKey<boolean> = Symbol("prose-framed");

// Its own module, since prose.vue provides these and the parts prose.vue imports read them.
export const ProseKeys = { cast, conversation, files, framed };

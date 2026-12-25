import type { ComputedRef, InjectionKey, Ref } from "vue";
import type { Cast } from "../channel/cast.ts";
import type { ShellShown } from "../shell/look.ts";

const byline: InjectionKey<Ref<string>> = Symbol("prose-byline");
const canRun: InjectionKey<boolean> = Symbol("prose-can-run");
const cast: InjectionKey<Ref<Cast>> = Symbol("prose-cast");
const conversation: InjectionKey<string> = Symbol("prose-conversation");
const shellEnds: InjectionKey<Ref<Map<string, ShellShown>>> = Symbol("prose-shell-ends");
const files: InjectionKey<string> = Symbol("prose-files");
/** The file whose lines the words name, where each one lights in it. */
const linesOf: InjectionKey<Ref<string | undefined>> = Symbol("prose-lines-of");
const framed: InjectionKey<boolean> = Symbol("prose-framed");
const reply: InjectionKey<ComputedRef<ProseReply | undefined>> = Symbol("prose-reply");

export interface ProseReply {
  conversation: string;
  turn: string;
  channel?: string;
}

export interface ProsePost {
  by: string;
  id: string;
  channel: string;
}

// Its own module, since prose.vue provides these and the parts prose.vue imports read them.
export const ProseKeys = { byline, canRun, cast, conversation, files, framed, linesOf, reply, shellEnds };

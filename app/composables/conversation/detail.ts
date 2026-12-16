import { createSharedComposable, useLocalStorage } from "@vueuse/core";
import type { Ref } from "vue";

export type ChatDetail = "answers" | "default" | "verbose";

export interface ChatDetailSwitch {
  detail: Ref<ChatDetail>;
}

export const useChatDetail = createSharedComposable((): ChatDetailSwitch => {
  const detail = useLocalStorage<ChatDetail>("cela-chat-view", "default");
  return { detail };
});

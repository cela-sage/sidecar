import { refDebounced } from "@vueuse/core";
import type { CodeLogFilter } from "~~/shared/types/code";
import type { CodeAuthor } from "~/types/code";
import { $place } from "./place.ts";

const TYPING_MS = 200;

export const $filter = defineStore(() => {
  const place = $place();
  const text = ref("");
  const author = ref<CodeAuthor>();
  const path = ref<string>();
  const typed = refDebounced(text, TYPING_MS);

  const asked = computed((): CodeLogFilter => {
    const { maker, name } = author.value ?? {};
    return filled({ author: maker ? undefined : name, maker: maker?.key, path: path.value, text: typed.value.trim() });
  });
  const isOn = computed(() => Object.keys(asked.value).length > 0);

  watch(
    () => place.folder,
    () => {
      text.value = "";
      author.value = undefined;
      path.value = undefined;
    },
  );

  return { asked, author, isOn, path, text };
});

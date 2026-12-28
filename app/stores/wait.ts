import type { Wait, Waited } from "~~/shared/types/wait";
import { Waiting } from "~~/shared/utils/wait";

export const $wait = defineStore(() => {
  const { book, read: load } = useApiBook(api.wait.list);
  const events = useEvents();

  events.on("wait.changed", ({ data: { key } }) => {
    if (book.value[key]) void load(key);
  });

  const of = (key: string, waited: Waited): Wait | undefined =>
    book.value[key]?.findLast((one) => Waiting.isSame(one, waited));

  return { load, of };
});

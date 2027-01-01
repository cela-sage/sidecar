import { Handles } from "~~/shared/utils/handles";
import { Seated } from "~~/shared/utils/seated";

/** Every agent's name by its key, also of one that was removed, for a place that draws no tag. */
export const $names = defineStore(() => {
  const sidecar = $sidecar();
  const known = shallowRef<Record<string, string>>({});

  const of = (key: string): string | undefined => {
    const session = sidecar.sessionOf(key);
    return session ? Seated.nameOf(session) : known.value[key];
  };

  return { known, named: (text: string): string => Handles.named(text, of), of };
});

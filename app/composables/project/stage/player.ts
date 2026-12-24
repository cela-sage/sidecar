import type { Film } from "@cela/design/film";
import type { ShallowRef } from "vue";
import type { StageFilm } from "~/stores/project/flow";

export interface StageShowing {
  id: number;
  make: (root: HTMLElement) => Film;
}

export interface StagePlay {
  kind: StageFilm;
  make: StageShowing["make"];
  onEnd?: () => void;
  /** The faces that are hidden before the film draws its first picture, by name. */
  veiled?: string[];
}

export interface StagePlayer {
  cut: () => void;
  end: (id: number) => void;
  play: (film: StagePlay) => void;
  showing: Readonly<ShallowRef<StageShowing[]>>;
}

/** Plays one film after another over the stage, where the last picture of one stays until the next has drawn its first. */
export const useStagePlayer = (scene: () => HTMLElement | undefined): StagePlayer => {
  const flow = $projectFlow();
  const showing = shallowRef<StageShowing[]>([]);
  let count = 0;
  let onEnd: (() => void) | undefined;

  const faces = (names?: string[]): HTMLElement[] =>
    [...(scene()?.querySelectorAll<HTMLElement>("[data-film]") ?? [])].filter(
      ({ dataset: { film = "" } }) => !names || names.includes(film),
    );

  const cut = (): void => {
    showing.value = [];
    flow.filming = undefined;
    onEnd = undefined;
    for (const face of faces()) face.style.visibility = "";
  };

  const veil = async (names: string[]): Promise<void> => {
    await nextTick();
    for (const face of faces(names)) face.style.visibility = "hidden";
  };

  const play = ({ kind, make, onEnd: then, veiled = [] }: StagePlay): void => {
    count += 1;
    const id = count;
    const drawn = (root: HTMLElement): Film => {
      requestAnimationFrame(() => (showing.value = showing.value.filter((one) => one.id >= id)));
      return make(root);
    };
    showing.value = [...showing.value, { id, make: drawn }];
    flow.filming = kind;
    onEnd = then;
    void veil(veiled);
  };

  const end = (id: number): void => {
    if (showing.value.at(-1)?.id !== id) return;
    const then = onEnd;
    cut();
    then?.();
  };

  onScopeDispose(cut);

  return { cut, end, play, showing };
};

import type { ComputedRef } from "vue";

export interface TrayItem {
  block?: string;
  file?: string;
  id: string;
  mark?: string;
  path?: string;
  quote?: string;
  source?: string;
  text: string;
  top?: number;
}

export interface Tray {
  items: ComputedRef<TrayItem[]>;
}

export const useTray = (): Tray => {
  const { draft } = $composer();

  const items = computed<TrayItem[]>(() =>
    draft.blocks.flatMap(({ id, label, note }) =>
      note
        ? [
            {
              block: note.block,
              file: note.file,
              id,
              mark: note.mark,
              path: note.path,
              quote: note.quote,
              source: note.source,
              text: label,
              top: note.top,
            },
          ]
        : [],
    ),
  );

  return { items };
};

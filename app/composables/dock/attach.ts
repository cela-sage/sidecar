import type { ComputedRef } from "vue";

export interface Attaching {
  attach: (key: string) => Promise<void>;
  holds: (key: string) => boolean;
  tip: ComputedRef<string>;
}

export const useAttach = (): Attaching => {
  const dock = $dock();
  const copyText = useCopy();

  const tip = computed(() =>
    dock.isOpen ? "Opens it in the terminal below" : "Copies the claude attach line, to paste in your terminal",
  );

  const holds = (key: string): boolean => dock.isOpen && dock.holds(key);

  const attach = async (key: string): Promise<void> => {
    if (dock.isOpen) return dock.attach(key);
    const line = `claude attach ${key}`;
    await copyText(line, `Copied ${line}. Paste it in your terminal`);
  };

  return { attach, holds, tip };
};

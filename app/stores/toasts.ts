export type ToastTone = "destructive" | "neutral" | "success" | "warning";

export interface Toast {
  action?: string;
  id: number;
  open?: () => void;
  stays?: boolean;
  text: string;
  tip?: string;
  tone: ToastTone;
}

export type Notice = Omit<Toast, "id" | "tone"> & { tone?: ToastTone };

export const $toasts = defineStore(() => {
  const list = ref<Toast[]>([]);
  let count = 0;

  // A colour asserts an outcome, and most of these only say a message left.
  const notify = ({ tone = "neutral", ...notice }: Notice): number => {
    const id = ++count;
    list.value = [...list.value, { id, tone, ...notice }];
    return id;
  };

  const retract = (id: number): void => {
    list.value = list.value.filter((one) => one.id !== id);
  };

  const show = (text: string, tone?: ToastTone): void => {
    notify({ text, tone });
  };

  return { list, notify, retract, show };
});

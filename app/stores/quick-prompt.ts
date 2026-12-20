export interface QuickCompose {
  project: string;
  said: string;
}

export const $quickPrompt = defineStore(() => {
  const door = $door();
  const front = $frontProject();
  const isOpen = ref(false);
  const text = ref("");
  const failure = ref<string>();
  const isSending = ref(false);

  const open = (): void => {
    isOpen.value = true;
  };

  // The door asks the front project's Chief of Staff, so a project named elsewhere comes to the front first.
  const compose = ({ project, said }: QuickCompose): void => {
    front.pick(project);
    text.value = said;
    open();
  };

  const close = (): void => {
    isOpen.value = false;
    text.value = "";
    failure.value = undefined;
  };

  const send = async (): Promise<void> => {
    if (!text.value.trim() || isSending.value) return;
    isSending.value = true;
    const made = await door.deliver({ text: text.value }).finally(() => {
      isSending.value = false;
    });
    if (made?.step === "failed") {
      failure.value = made.failure;
      return;
    }
    close();
  };

  return { close, compose, failure, isOpen, isSending, open, send, text };
});

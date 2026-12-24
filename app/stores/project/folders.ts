const LEAVE_OUT = /^(?:please\s+)?(?:leave out|leave|remove|drop|delete|skip|ignore|without)\s+(?:the\s+)?/i;

const plainOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The folders of the draft, as the user names them in a message. */
export const $projectFolders = defineStore(() => {
  const np = $newProject();
  const flow = $projectFlow();

  const named = (told: string): string | undefined => {
    const asked = plainOf(told.replace(LEAVE_OUT, ""));
    return np.scanned.find(({ name }) => asked.includes(plainOf(name)))?.path;
  };

  const find = async (told: string): Promise<string | undefined> => {
    const body = { folders: np.draft.folders, text: told };
    const count = np.draft.folders.length;
    const { path } = await $fetch<{ path: string }>("/api/projects/find", { body, method: "POST" });
    await np.addFolders([path]);
    return np.draft.folders.length > count ? np.scanned.at(-1)?.name : undefined;
  };

  const leave = async (path: string): Promise<string | undefined> => {
    const name = np.scanned.find((one) => one.path === path)?.name;
    np.removeFolder(path);
    if (flow.step === "reading") await flow.goTo("folders");
    return name;
  };

  /** Does what a message says about a folder, and answers nothing where it says nothing about one. */
  const tell = async (told: string): Promise<string | undefined> => {
    const left = LEAVE_OUT.test(told) ? named(told) : undefined;
    if (left) return `ok, ${await leave(left)} is out`;
    if (flow.step !== "folders") return undefined;
    const found = await find(told).catch(() => undefined);
    return found && `got it, ${found} is in`;
  };

  return { find, leave, named, tell };
});

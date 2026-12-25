import { $editor } from "./editor.ts";
import { $flow } from "./flow.ts";

const LEAVE_OUT = /^(?:please\s+)?(?:leave out|leave|remove|drop|delete|skip|ignore|without)\s+(?:the\s+)?/i;

const plainOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The folders of the draft, as the user names them in a message. */
export const $folders = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const { run: findFolder } = useAction(api.project.find);

  const named = (told: string): string | undefined => {
    const asked = plainOf(told.replace(LEAVE_OUT, ""));
    return editor.scanned.find(({ name }) => asked.includes(plainOf(name)))?.path;
  };

  const find = async (told: string): Promise<string | undefined> => {
    const count = editor.draft.folders.length;
    await editor.addFolders([await findFolder({ folders: editor.draft.folders, text: told })]);
    return editor.draft.folders.length > count ? editor.scanned.at(-1)?.name : undefined;
  };

  const leave = async (path: string): Promise<string | undefined> => {
    const name = editor.scanned.find((one) => one.path === path)?.name;
    editor.removeFolder(path);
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

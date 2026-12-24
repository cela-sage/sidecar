import type { Ref } from "vue";
import type { FileOpenReply } from "~~/shared/types/file";

export interface LinkOpenOptions {
  /** The folder a relative link is read against: the page's own, else the conversation's. */
  base?: string;
  lines?: [number, number];
  /** The caller shows a failure on what it pressed, so open() hands the sentence back instead of a toast. */
  quiet?: boolean;
}

export interface FileLines {
  path: string;
  lines: [number, number];
}

export const useFileLines = (): Ref<FileLines | undefined> => useState<FileLines | undefined>("fl:lines");

export interface Links {
  describe: (href: string, options?: LinkOpenOptions) => string | undefined;
  open: (href: string, options?: LinkOpenOptions) => Promise<string | undefined>;
  /** True for what open() takes over: a web address or a file, never an in-page anchor or a mail link. */
  owns: (href: string) => boolean;
}

const WEB = /^https?:\/\//i;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const pathOf = (href: string): string => {
  if (/^file:/i.test(href)) return decodeURIComponent(new URL(href).pathname);
  return decodeURIComponent(href.split(/[?#]/)[0] ?? "");
};

// Every link in Sidecar lands in Artifacts, since following one in place would leave the conversation behind.
export const useLinks = (): Links => {
  const sc = useSidecar();
  const chrome = useChrome();
  const web = $web();
  const follow = $follow();
  const task = $task();
  const ticket = $ticket();
  const channel = $channel();
  const filesPick = useConversationPick("fl:picks");
  const fileLines = useFileLines();

  const owns = (href: string): boolean => {
    const raw = href.trim();
    return !!raw && !raw.startsWith("#") && (WEB.test(raw) || /^file:/i.test(raw) || !SCHEME.test(raw));
  };

  const cwd = (): string | undefined => sc.sessions.value.find((one) => one.key === sc.sessionKey.value)?.cwd;

  const describe = (href: string, { base }: LinkOpenOptions = {}): string | undefined => {
    const raw = href.trim();
    if (!raw || !owns(raw) || WEB.test(raw)) return raw || undefined;
    const path = pathOf(raw);
    if (/^[/~]/.test(path)) return homePath(path);
    return homePath(decodeURIComponent(new URL(path, `file://${base ?? cwd() ?? ""}/`).pathname));
  };

  const open = async (
    href: string,
    { base, lines, quiet = false }: LinkOpenOptions = {},
  ): Promise<string | undefined> => {
    const raw = href.trim();
    const key = sc.sessionKey.value;
    if (!owns(raw) || !key) return;
    try {
      if (WEB.test(raw)) {
        const opened = await web.open(raw, { reuse: true });
        if (ticket.showBeside(opened.slug)) return;
        task.close();
        follow.show({ key, slug: opened.slug });
        return;
      }
      const got = await $fetch<FileOpenReply>("/api/files/open", {
        body: { base: base ?? cwd(), path: pathOf(raw), session: key },
        method: "POST",
      });
      if (got.at === "artifacts" && (ticket.showBeside(got.slug) || channel.showPage(got.slug))) return;
      task.close();
      ticket.close();
      if (got.at === "files") {
        fileLines.value = lines ? { path: got.path, lines } : undefined;
        filesPick.value = got.path;
        follow.show({ face: "files", key });
        return;
      }
      sc.sessions.value = sc.sessions.value.map((one) =>
        one.key === key && !one.artifacts.includes(got.slug)
          ? { ...one, artifacts: [got.slug, ...one.artifacts] }
          : one,
      );
      follow.show({ key, slug: got.slug });
    } catch (error) {
      const failure = withNextStep(
        failLine(error, "That link could not be opened here"),
        "Copy the path and open it from Finder.",
      );
      if (quiet) return failure;
      chrome.toast(failure, "destructive");
    }
    return undefined;
  };

  return { describe, open, owns };
};

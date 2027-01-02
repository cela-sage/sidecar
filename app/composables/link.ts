export interface LinkOpenOptions {
  base?: string;
  lines?: [number, number];
  quiet?: boolean;
}

export interface Links {
  describe: (href: string, options?: LinkOpenOptions) => string | undefined;
  open: (href: string, options?: LinkOpenOptions) => Promise<string | undefined>;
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
  const sidecar = $sidecar();
  const toasts = $toasts();
  const web = $web();
  const follow = $follow();
  const task = $task();
  const ticket = $ticket();
  const channel = $channel();
  const picks = $picks();
  const code = $code();
  const { run: openFile } = useAction(api.file.open);

  const owns = (href: string): boolean => {
    const raw = href.trim();
    return !!raw && !raw.startsWith("#") && (WEB.test(raw) || /^file:/i.test(raw) || !SCHEME.test(raw));
  };

  const folder = (): string | undefined => sidecar.session?.folder;

  const describe = (href: string, { base }: LinkOpenOptions = {}): string | undefined => {
    const raw = href.trim();
    if (!raw || !owns(raw) || WEB.test(raw)) return raw || undefined;
    const path = pathOf(raw);
    if (/^[/~]/.test(path)) return homePath(path);
    return homePath(decodeURIComponent(new URL(path, `file://${base ?? folder() ?? ""}/`).pathname));
  };

  const open = async (
    href: string,
    { base, lines, quiet = false }: LinkOpenOptions = {},
  ): Promise<string | undefined> => {
    const raw = href.trim();
    const key = sidecar.sessionKey;
    if (!owns(raw) || !key) return;
    try {
      if (WEB.test(raw)) {
        const opened = await web.open(raw, { reuse: true });
        if (ticket.showBeside(opened.slug)) return;
        task.close();
        follow.show({ key, slug: opened.slug });
        return;
      }
      const got = await openFile({ base: base ?? folder(), path: pathOf(raw), session: key });
      if (got.at === "artifacts" && (ticket.showBeside(got.slug) || channel.showPage(got.slug))) return;
      if (got.at === "files" && ticket.hasChat && code.tabs.openAt(got.path, lines)) return;
      task.close();
      if (got.at === "files" || !ticket.hasChat) ticket.close();
      if (got.at === "files") {
        picks.lines = lines ? { path: got.path, lines } : undefined;
        picks.file = got.path;
        follow.show({ face: "files", key });
        return;
      }
      sidecar.addArtifact(key, got.slug);
      follow.show({ key, slug: got.slug });
    } catch (error) {
      const failure = withNextStep(
        failLine(error, "That link could not be opened here"),
        "Copy the path and open it from Finder.",
      );
      if (quiet) return failure;
      toasts.show(failure, "destructive");
    }
    return undefined;
  };

  return { describe, open, owns };
};

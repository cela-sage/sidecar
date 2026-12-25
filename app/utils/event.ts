interface Place {
  protocol: string;
  hostname: string;
  port: string;
}

export interface StreamUrlOptions {
  path: string;
  here: Place;
  id: string;
}

// Chrome gives a host six connections and a stream holds one for good, so each stream gets a host of its own.
const urlOf = ({ path, here, id }: StreamUrlOptions): string => {
  const { protocol, hostname, port } = here;
  if (hostname !== "localhost" && !hostname.endsWith(".localhost")) return path;
  return `${protocol}//stream-${id}.${hostname}${port ? `:${port}` : ""}${path}`;
};

const at = (path: string): string => urlOf({ path, here: window.location, id: crypto.randomUUID().slice(0, 8) });

const open = (path: string): EventSource => new EventSource(at(path));

export interface StreamKeepOptions {
  /** Asked at every try, so a path can say where the last stream stopped. */
  pathOf: () => string;
  onOpen: (source: EventSource) => void;
  onLost?: () => void;
}

const RETRY_MS = 2000;

// A restarting server can answer with its loading page, which closes an EventSource for good.
const keep = ({ pathOf, onOpen, onLost }: StreamKeepOptions): (() => void) => {
  let retry = 0;
  let source: EventSource;
  const connect = (): void => {
    source = open(pathOf());
    onOpen(source);
    source.addEventListener("error", () => {
      onLost?.();
      if (source.readyState === EventSource.CLOSED) retry = window.setTimeout(connect, RETRY_MS);
    });
  };
  connect();
  return () => {
    window.clearTimeout(retry);
    source.close();
  };
};

export const Stream = { at, keep, open };

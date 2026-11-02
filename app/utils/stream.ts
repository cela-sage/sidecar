interface Place {
  protocol: string;
  hostname: string;
  port: string;
}

// Chrome gives a host six connections and a stream holds one for good, so each stream gets a host of its own.
const urlOf = (path: string, here: Place, id: string): string => {
  const { protocol, hostname, port } = here;
  if (hostname !== "localhost" && !hostname.endsWith(".localhost")) return path;
  return `${protocol}//stream-${id}.${hostname}${port ? `:${port}` : ""}${path}`;
};

const open = (path: string): EventSource =>
  new EventSource(urlOf(path, window.location, crypto.randomUUID().slice(0, 8)));

export const Stream = { open, urlOf };

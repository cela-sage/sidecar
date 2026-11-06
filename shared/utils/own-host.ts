export interface OwnHostRequest {
  host: string;
  origin?: string;
  site?: string;
}

const NAME = /^(stream-[a-z0-9-]+\.)?(sidecar\.)?localhost$/;
const ADDRESSES = new Set(["127.0.0.1", "[::1]"]);

// A name rebound to this machine still says its own name here, and an address can't be rebound.
const isHost = (host: string): boolean => {
  const hostname = URL.parse(`http://${host}`)?.hostname ?? "";
  return NAME.test(hostname) || ADDRESSES.has(hostname);
};

const isOrigin = ({ host, origin }: { host: string; origin: string }): boolean => {
  const from = URL.parse(origin);
  return (
    !!from &&
    from.origin === origin &&
    from.protocol === "http:" &&
    NAME.test(from.hostname) &&
    from.port === URL.parse(`http://${host}`)?.port
  );
};

// The CLI and the agents send neither header. Any page on a *.localhost name is same-site with the sidecar, so same-site is refused too.
const allows = ({ host, origin, site }: OwnHostRequest): boolean =>
  origin ? isOrigin({ host, origin }) : !site || site === "same-origin" || site === "none";

// A browser sends its Origin on every write and the CLI and the agents send none, so faking this takes a deliberate header.
const isPage = ({ host, origin }: Omit<OwnHostRequest, "site">): boolean => !!origin && isOrigin({ host, origin });

export const OwnHost = { allows, isHost, isOrigin, isPage };

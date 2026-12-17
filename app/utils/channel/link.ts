export interface ChannelPlace {
  post?: string;
  slug: string;
}

const PLACE = /^#\/?channel\/([^/]+)(?:\/([0-9a-f]{8}))?\/?$/i;

const of = ({ origin, post, slug }: ChannelPlace & { origin: string }): string =>
  `${origin}/#/channel/${encodeURIComponent(slug)}${post ? `/${post}` : ""}`;

const parse = (hash: string): ChannelPlace | undefined => {
  const [, slug, post] = PLACE.exec(hash) ?? [];
  return slug ? { slug: decodeURIComponent(slug), ...(post ? { post } : {}) } : undefined;
};

export const ChannelLink = { of, parse };

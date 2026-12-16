import type { ArtifactMeta } from "~~/shared/types/artifact";

// A team or a domain said in plain words, its name and, where two teams share it, the domain after it.
const said = (catalogue: ArtifactMeta[], slug: string): string => {
  const { name, domain } = Tasks.nameOf(catalogue, slug);
  return domain ? `${name} in ${domain}` : name;
};

export const ChannelNames = { said };

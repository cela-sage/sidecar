import { findPackageJSON } from "node:module";
import { dirname } from "node:path";

/** Where a package stands beside Sidecar's server, for a program of its own to start from there. */
const folderOf = (name: string): string => {
  const manifest = findPackageJSON(name, import.meta.url);
  if (!manifest) throw new Error(`${name} is not in this build`);
  return dirname(manifest);
};

export const Packages = { folderOf };

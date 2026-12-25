const STORE = /^(export\s+const\s+\$(\w+)\s*=\s*defineStore\()(?!\s*["'`])/gm;
const DOMAIN = /\/app\/stores\/([\w-]+)\//;

/** A store's id is its variable, and one inside a domain's folder carries the domain, as in `git/log`. */
export const injectStoreId = (code: string, file: string): string => {
  const domain = DOMAIN.exec(file)?.[1];
  return code.replace(STORE, `$1"${domain ? `${domain}/` : ""}$2", `);
};

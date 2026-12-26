const STORE = /^(export\s+const\s+\$(\w+)\s*=\s*defineStore\()(?!\s*["'`])/gm;
const DOMAIN = /\/app\/stores\/([\w-]+)\//;

export const injectStoreId = (code: string, file: string): string => {
  const domain = DOMAIN.exec(file)?.[1];
  return code.replace(STORE, `$1"${domain ? `${domain}/` : ""}$2", `);
};

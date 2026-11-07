const asNode = (env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv =>
  process.versions.electron ? { ...env, ELECTRON_RUN_AS_NODE: "1" } : env;

export const Runtime = { asNode };

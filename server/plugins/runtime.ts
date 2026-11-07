const forgetElectronRunAsNode = (): void => {
  delete process.env.ELECTRON_RUN_AS_NODE;
};

export default defineNitroPlugin(forgetElectronRunAsNode);

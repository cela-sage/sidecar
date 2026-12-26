/** The Sidecar that runs. A checkout is updated by git, and the installed app by itself. */
export interface RunningBuild {
  isCheckout: boolean;
  version?: string;
}

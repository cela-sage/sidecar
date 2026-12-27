export interface DesktopHello {
  token: string;
}

export interface StillNeeded {
  awake: string[];
  commands: number;
  resuming: number;
  resumesAt?: number;
}

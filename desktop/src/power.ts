import { powerSaveBlocker } from "electron";
import { ConfigSwitch } from "../../shared/types/config.ts";
import { ServerLines } from "./server/lines.ts";

let release: (() => void) | undefined;

// The other kind Electron has would keep the screen on too.
const hold = (): (() => void) => {
  const id = powerSaveBlocker.start("prevent-app-suspension");
  return () => void powerSaveBlocker.stop(id);
};

const keepAwake = ({ isOn }: ConfigSwitch): void => {
  if (isOn) {
    release ??= hold();
    return;
  }
  release?.();
  release = undefined;
};

/** Keeps the Mac awake while the server says to, and macOS lets go of it when the app ends. */
const follow = (): Promise<never> =>
  ServerLines.follow({ onLine: keepAwake, path: "/api/desktop/power", schema: ConfigSwitch });

export const Power = { follow };

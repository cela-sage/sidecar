import { SidecarConfig } from "../../lib/config.ts";
import type { ConfigSwitch } from "../../shared/types/config.ts";
import * as Events from "../db/events.ts";

const awake = (): ConfigSwitch => ({ isOn: SidecarConfig.read().keepMacAwake ?? false });

const setAwake = ({ isOn }: ConfigSwitch): void => {
  SidecarConfig.write({ keepMacAwake: isOn });
  Events.publish({ topic: "settings.changed", key: "", data: {} });
};

/** Tells whether the Mac is to stay awake, now and after each change of the settings, and answers with how to stop. */
const follow = (tell: (now: ConfigSwitch) => void): (() => void) => {
  tell(awake());
  return Events.follow(["settings.changed"], () => tell(awake()));
};

export const Power = { awake, follow, setAwake };

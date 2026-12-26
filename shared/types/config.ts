import z from "zod";

/** A setting of `config.json` that is on or off. */
export const ConfigSwitch = z.object({ isOn: z.boolean() });
export type ConfigSwitch = z.infer<typeof ConfigSwitch>;

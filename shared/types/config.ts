import z from "zod";

export const ConfigSwitch = z.object({ isOn: z.boolean() });
export type ConfigSwitch = z.infer<typeof ConfigSwitch>;

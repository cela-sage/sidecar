import { When } from "../shared/utils/when.ts";

export const clock = (at: string): string => When.stamp(at);

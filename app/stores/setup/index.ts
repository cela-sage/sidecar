import { $scene } from "./scene.ts";
import { $status } from "./status.ts";

export const $setup = defineStores({ scene: $scene, status: $status });

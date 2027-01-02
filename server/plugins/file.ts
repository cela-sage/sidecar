import { Watched } from "~~/server/utils/file/watch";

export default defineNitroPlugin((nitro) => nitro.hooks.hook("close", Watched.close));

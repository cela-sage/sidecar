import { ChannelOffline } from "~~/server/utils/channel/offline";

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("close", ChannelOffline.sweep.start());
});

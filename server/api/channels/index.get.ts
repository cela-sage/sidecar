import type { ChannelSummary } from "~~/shared/types/events";
import { Channels } from "~~/server/utils/channels";

export default defineEventHandler((): Record<string, ChannelSummary> => Channels.summary());

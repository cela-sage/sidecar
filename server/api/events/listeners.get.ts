import { EventListeners } from "~~/server/utils/event";

export default defineEventHandler((): { listeners: number } => ({ listeners: EventListeners.count() }));

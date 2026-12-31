import { TicketTasks } from "~~/server/utils/ticket/card/tasks";
import type { TicketCards } from "~~/shared/utils/ticket/card";

export default defineEventHandler((): TicketCards => TicketTasks.all());

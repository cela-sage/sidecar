import { OpenLogins } from "~~/server/utils/sessions/logins";
import type { LoginChanged } from "~~/shared/types/events";

export default defineEventHandler((): LoginChanged => OpenLogins.state());

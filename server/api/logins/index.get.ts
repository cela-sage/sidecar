import { OpenLogins } from "~~/server/utils/account";
import type { LoginChanged } from "~~/shared/types/events";

export default defineEventHandler((): LoginChanged => OpenLogins.state());

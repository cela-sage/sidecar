import { Account } from "~~/server/utils/account";
import type { AccountHeld } from "~~/shared/types/account";

export default defineEventHandler((): Promise<AccountHeld> => Account.read());

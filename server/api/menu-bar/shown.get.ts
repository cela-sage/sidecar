import { MenuBar } from "~~/server/utils/menu-bar";
import type { ConfigSwitch } from "~~/shared/types/config";

export default defineEventHandler((): ConfigSwitch => MenuBar.shown());

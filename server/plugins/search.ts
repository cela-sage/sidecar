import { Search } from "~~/server/utils/search";

export default defineNitroPlugin(() => {
  Search.start();
});

import agent from "#framed-agent";
import type { H3Event } from "h3";

// Right after whichever opening tags the page has, so nothing runs before it and a doctype keeps standards mode.
const OPENING =
  /^\s*(?:<!--[\s\S]*?-->\s*)*(?:<!doctype[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<html\b[^>]*>\s*)?(?:<head\b[^>]*>)?/i;

const SCRIPT = `<script>${agent.replaceAll("</script", "<\\/script")}</script>`;

// A page served here runs on no origin of its own, even opened straight in a window, so its script never acts as the app.
const guard = (event: H3Event): void => {
  setResponseHeader(event, "content-security-policy", "frame-ancestors 'self'; sandbox allow-scripts allow-forms");
};

const page = (event: H3Event, html: string): string => {
  guard(event);
  return html.replace(OPENING, (opening) => `${opening}${SCRIPT}`);
};

// Only the types a window runs script in, since the same sandbox on every file would also stop the PDF viewer.
const guardRaw = (event: H3Event, type: string): void => {
  const essence = type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (["application/xhtml+xml", "application/xml", "image/svg+xml", "text/html", "text/xml"].includes(essence))
    guard(event);
};

const isAsked = (event: H3Event): boolean => !!getQuery(event).framed;

export const FramedPage = { guardRaw, isAsked, page };

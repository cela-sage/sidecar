const URLS = new Set(["action", "data", "formaction", "href", "src", "xlink:href"]);
const TAGS = new Set(["animate", "script", "set"]);

// An SVG animate or set writes its to, from or values into an attribute after load, past the URL check.
const isTag = (tag: string): boolean => TAGS.has(tag.toLowerCase());

// A handler, a srcdoc page or a javascript: URL runs as script, and the URL parser drops the tabs and controls a browser ignores.
const runs = (name: string, value: unknown): boolean => {
  const attr = name.toLowerCase();
  if (attr.startsWith("on") || attr === "srcdoc") return true;
  return URLS.has(attr) && typeof value === "string" && URL.parse(value)?.protocol === "javascript:";
};

export const Script = { isTag, runs };

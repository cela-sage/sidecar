import { FilePass } from "~~/server/utils/file/pass";
import { Param, route } from "~~/server/utils/route";

// The address a page is framed at ends in its pass and a slash, so a picture or a sound it names beside it carries both.
export default route({ slug: Param }, ({ slug, event }): Promise<void> => {
  const { search } = getRequestURL(event);
  return sendRedirect(event, `/artifact/${encodeURIComponent(slug)}/${FilePass.of({ page: slug })}/${search}`);
});

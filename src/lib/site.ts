/** The public origin visitors and link previews see. */
export const SITE = "https://kahwaty.online";

/** Absolute, percent-encoded address of a page on the public site. */
export function siteUrl(path: string): string {
  return new URL(path, SITE).href;
}

/** Link that opens one specific video on the videos page. */
export function videoShareUrl(id: string): string {
  return `${SITE}/videos?v=${encodeURIComponent(id)}`;
}

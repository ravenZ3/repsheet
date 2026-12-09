/**
 * Browser extension store pages. Leave a link null until its listing is
 * public, so visitors are never sent to a page they cannot open; the UI says
 * "coming soon" for that browser instead.
 *
 * Firefox, once approved: https://addons.mozilla.org/firefox/addon/repsheet/
 */
export const EXTENSION_LINKS: { firefox: string | null; chrome: string | null } = {
  firefox: null,
  chrome: null,
}

/** Where people can reach a human about their account. */
export const SUPPORT_EMAIL = "ramjankhandelwal7@gmail.com"

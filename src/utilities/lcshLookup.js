const HUBS_URI = "urn:ld4p:qa:loc:hubs"

/**
 * @param {string} uri - an authority URI from a property template
 * @return {boolean} true if the authority is an LCSH (subjects) authority
 */
export const isLcshAuthority = (uri) =>
  typeof uri === "string" &&
  (uri.startsWith("urn:ld4p:locsuggest:subjects:") ||
    uri === "urn:ld4p:qa:loc:subjects" ||
    (uri.startsWith("urn:ld4p:qa:") && uri.includes("collection_LCSH")))

/**
 * @param {Array<{uri: string}>} authorities - a lookup's authority configs
 * @return {boolean} true if any authority is LCSH
 */
export const isLcshLookup = (authorities) =>
  (authorities || []).some((authority) => isLcshAuthority(authority.uri))

/**
 * @param {Array<{uri: string}>} authorities - a lookup's authority configs
 * @return {Array<{uri: string}>} authorities other than LCSH and Hubs
 */
export const otherAuthorities = (authorities) =>
  (authorities || []).filter(
    (authority) =>
      !isLcshAuthority(authority.uri) && authority.uri !== HUBS_URI,
  )

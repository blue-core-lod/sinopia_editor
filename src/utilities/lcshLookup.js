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

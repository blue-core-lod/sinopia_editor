import Config from "Config"
import suggest from "utilities/LocSuggest"
import { getLookupResult } from "utilities/Lookup"
import { findAuthorityConfig } from "utilities/authorityConfig"
import { headingText } from "utilities/lcshSelection"

const GEO_URI = "urn:ld4p:locsuggest:subjects:geographicsubdivisions"
// Temporary: Hubs will be managed in Blue Core, so this QA lookup will be
// replaced by a lookup against the Blue Core database
const HUBS_URI = "urn:ld4p:qa:loc:hubs"

const nameTypes = {
  person: "PersonalName",
  corp: "CorporateName",
  conf: "ConferenceName",
  geo: "Geographic",
}

const isSubdivision = (hit) => {
  const collections = hit.more?.collections
  return []
    .concat(collections || [])
    .some((c) => typeof c === "string" && c.includes("collection_Subdivisions"))
}

// One hit per uri: a USE reference and its authorized form share a uri, so
// keep the authorized form (suggestLabel === aLabel) when both are present
const adapt = (response, kind) => {
  const byUri = new Map()
  ;(Array.isArray(response?.hits) ? response.hits : [])
    .filter((hit) => hit.uri && (hit.aLabel || hit.suggestLabel))
    .forEach((hit) => {
      const existing = byUri.get(hit.uri)
      if (existing && existing.suggestLabel === existing.aLabel) return
      if (existing && hit.suggestLabel !== hit.aLabel) return
      byUri.set(hit.uri, hit)
    })
  return [...byUri.values()].map((hit) => ({
    uri: hit.uri,
    label: hit.aLabel || hit.suggestLabel,
    suggestLabel: hit.suggestLabel || hit.aLabel,
    kind: kind || (isSubdivision(hit) ? "subdiv" : "simple"),
  }))
}

const group = (name, promise, adaptFn) =>
  promise.then(
    (response) => ({ hits: adaptFn(response) }),
    (err) => {
      console.error(`Error searching ${name}: ${err.message || err}`)
      return { error: `Couldn't search ${name}` }
    },
  )

/**
 * @param {Object} params
 * @param {string} params.typed - text in the input
 * @param {string[]} params.chips - chip labels
 * @param {string} [params.nameFilter] - all | auth | person | corp | conf | geo
 * @return {Promise<{simple: Object, lcnaf: Object, complex: Object}>} groups
 */
export const searchLcshNaf = async ({ typed, chips, nameFilter = "all" }) => {
  const query = typed.trim()
  // Simple and LCNAF need typed text; Complex can run on chips alone
  const searchable = query.length >= 2
  const none = Promise.resolve({ hits: [] })
  const [simple, lcnaf, complex] = await Promise.all([
    group("Simple", searchable ? suggest(query, "SimpleType") : none, (r) =>
      adapt(r),
    ),
    group(
      "LCNAF",
      searchable
        ? suggest(
            query,
            nameTypes[nameFilter],
            0,
            undefined,
            Config.locNamesSuggestBaseUrl,
          )
        : none,
      (r) =>
        adapt(r, "lcnaf").filter(
          (hit) => nameFilter !== "auth" || hit.suggestLabel === hit.label,
        ),
    ),
    group(
      "Complex",
      suggest(headingText(chips, typed), "ComplexSubject"),
      (r) => adapt(r, "complex"),
    ),
  ])
  return { simple, lcnaf, complex }
}

export const searchGeoSubdivisions = (typed) =>
  group(
    "Geo Subdiv.",
    suggest(typed, undefined, 0, findAuthorityConfig(GEO_URI).memberOf),
    (r) => adapt(r, "geo"),
  )

export const searchHubs = (typed) =>
  group(
    "Hubs",
    getLookupResult(typed, findAuthorityConfig(HUBS_URI), 0).then((result) => {
      if (result.error) throw new Error(result.error)
      return result
    }),
    (result) =>
      (result.results || []).map((r) => ({
        uri: r.uri,
        label: r.label,
        suggestLabel: r.label,
        kind: "hub",
      })),
  )

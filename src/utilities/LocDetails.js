/**
 * Recursively converts an XML element to a plain JS object.
 * Element and attribute names are stripped of their namespace prefix so that,
 * e.g., `madsrdf:authoritativeLabel` becomes `authoritativeLabel`.
 * When the same local name appears more than once the values are collected
 * into an array, preserving hierarchy for nested elements.
 *
 * @param {Element} el
 * @returns {Object}
 */
const elementToJson = (el) => {
  const obj = {}

  for (const attr of el.attributes) {
    obj[attr.localName] = attr.value
  }

  for (const child of el.children) {
    const key = child.localName
    // Prefer text content for leaf elements that have attributes (e.g. xml:lang)
    // but no child elements. Void elements (empty text) still use elementToJson
    // so their attributes (e.g. rdf:resource) are preserved.
    const value =
      child.children.length > 0
        ? elementToJson(child)
        : child.attributes.length > 0 && child.textContent.trim()
          ? child.textContent.trim()
          : child.attributes.length > 0
            ? elementToJson(child)
            : child.textContent

    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      if (!Array.isArray(obj[key])) obj[key] = [obj[key]]
      obj[key].push(value)
    } else {
      obj[key] = value
    }
  }

  return obj
}

/**
 * Fetches the RDF record for an LOC authority and returns a JSON representation
 * with namespace prefixes removed from all field names.
 *
 * @param {string} uri - The LOC authority URI, e.g.
 *   "http://id.loc.gov/authorities/subjects/sh2008110277"
 * @returns {Promise<Object|Object[]>} Parsed JSON. A single top-level resource
 *   is returned as an object; multiple top-level resources as an array.
 */
const fetchLocDetails = (uri) =>
  // suggest2 returns http URIs; an http fetch is blocked as mixed content
  fetch(`${uri.replace(/^http:\/\//, "https://")}.rdf`)
    .then((resp) => {
      if (!resp.ok) throw new Error(`LOC details returned ${resp.statusText}`)
      return resp.text()
    })
    .then((xmlText) => {
      const doc = new DOMParser().parseFromString(xmlText, "application/xml")
      const parseError = doc.querySelector("parsererror")
      if (parseError)
        throw new Error(`Failed to parse RDF: ${parseError.textContent}`)

      const resources = Array.from(doc.documentElement.children).map(
        (child) => ({ type: child.localName, ...elementToJson(child) }),
      )

      return resources.length === 1 ? resources[0] : resources
    })
    .catch((err) => {
      console.error(`Error fetching LOC details: ${err.message || err}`)
      throw err
    })

const MADS_TYPES = [
  "Topic",
  "ComplexSubject",
  "Authority",
  "Name",
  "Geographic",
  "GenreForm",
  "Temporal",
  "CorporateName",
  "PersonalName",
]

// Recursively extract a display label from a parsed RDF object or string value
const extractLabel = (val) => {
  if (!val) return null
  if (typeof val === "string") return val
  if (val.authoritativeLabel)
    return typeof val.authoritativeLabel === "string"
      ? val.authoritativeLabel
      : null
  // rdf:resource attribute style: { resource: "uri" }
  if (val.resource) return val.resource.split("/").pop()
  // Nested MADS type, e.g. { Topic: { about: "...", authoritativeLabel: "..." } }
  for (const t of MADS_TYPES) {
    if (val[t]) return extractLabel(val[t])
  }
  if (val.about) return val.about.split("/").pop()
  return null
}

const toArray = (val) => {
  if (!val) return []
  return Array.isArray(val) ? val : [val]
}

const extractRefs = (val) => toArray(val).map(extractLabel).filter(Boolean)

const strings = (val) => toArray(val).filter((v) => typeof v === "string")

// hasVariant wraps a typed element (Topic, Geographic, etc.): search one level deep
const extractVariantLabel = (item) => {
  if (!item || typeof item !== "object") return null
  if (typeof item.variantLabel === "string") return item.variantLabel
  for (const val of Object.values(item)) {
    if (val && typeof val === "object" && typeof val.variantLabel === "string")
      return val.variantLabel
  }
  return null
}

const extractSource = (item) => {
  const src = item?.Source
  if (!src) return null
  const citation =
    typeof src.citationSource === "string" ? src.citationSource.trim() : null
  if (!citation) return null
  const status =
    typeof src.citationStatus === "string" ? src.citationStatus : ""
  return status ? `${status} : ${citation}` : citation
}

const TYPE_BY_KIND = {
  simple: "Topic",
  complex: "Complex Subject",
  lcnaf: "Name",
}

// Top-level fields rendered in their own sections (or as the header)
const MAPPED_FIELDS = [
  "type",
  "about",
  "authoritativeLabel",
  "prefLabel",
  "note",
  "editorialNote",
  "variantLabel",
  "hasVariant",
  "hasSource",
  "classification",
  "lcClassification",
  "hasBroaderAuthority",
]

// Display value for an unmapped field: resource references keep their full
// URI, skos:related wraps its label in Description, else fall back to a label
const extraValue = (val) => {
  if (val && typeof val === "object") {
    if (typeof val.resource === "string") return val.resource
    if (typeof val.Description?.prefLabel === "string")
      return val.Description.prefLabel
  }
  return extractLabel(val)
}

/**
 * Maps parsed LOC RDF (from fetchLocDetails) into the display model for the
 * modal's details panel. Never throws on missing fields: absent sections are
 * empty arrays.
 *
 * @param {Object|Object[]} parsed - fetchLocDetails result; the first resource
 *   is used when several are returned
 * @param {string} kind - "simple", "complex" or "lcnaf"; sets `type` (the RDF
 *   type is not used)
 * @returns {{label: string, id: string, type: string, uri: string,
 *   notes: string[], variants: string[], sources: string[],
 *   lcClassification: string[], broader: string[],
 *   extra: Array<{property: string, values: string[]}>}}
 */
export const detailsFor = (parsed, kind) => {
  const details = (Array.isArray(parsed) ? parsed[0] : parsed) || {}
  const uri = typeof details.about === "string" ? details.about : ""

  const extra = Object.keys(details)
    .filter((key) => !MAPPED_FIELDS.includes(key))
    .map((property) => ({
      property,
      values: toArray(details[property]).map(extraValue).filter(Boolean),
    }))
    .filter(({ values }) => values.length > 0)

  return {
    label: extractLabel(toArray(details.authoritativeLabel)[0]) || "",
    id: uri.split("/").pop(),
    type: TYPE_BY_KIND[kind] || "",
    uri,
    notes: [...strings(details.note), ...strings(details.editorialNote)],
    variants: [
      ...strings(details.variantLabel),
      ...toArray(details.hasVariant).map(extractVariantLabel).filter(Boolean),
    ],
    sources: toArray(details.hasSource).map(extractSource).filter(Boolean),
    lcClassification: [
      ...extractRefs(details.classification),
      ...extractRefs(details.lcClassification),
    ],
    broader: extractRefs(details.hasBroaderAuthority),
    extra,
  }
}

export default fetchLocDetails
